"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertCircle,
  Compass,
  Heart,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Plane,
  Radio,
  RefreshCw,
  Route,
  Search,
  Share2,
  ShieldCheck,
  Square,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { useAvatars, useCoupleProfile } from "@/components/avatar-context";
import type { SharedLocationRow } from "@/lib/types";
import {
  listSharedLocationsAction,
  removeSharedLocationAction,
  saveSharedLocationAction,
} from "@/lib/actions/location";
import {
  buildGreatCircleArc,
  computeBearingDeg,
  estimateFlightDuration,
  fetchShortestRoadRoute,
  formatAccuracy,
  formatDistance,
  formatDurationSeconds,
  formatRelativeAge,
  getAccuracyTier,
  haversineDistanceKm,
  reverseGeocodeLabel,
  shouldAcceptGpsFix,
  type GpsFixSample,
} from "@/lib/geo";
import type { NearbyPlace } from "./leaflet-map";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { TripleClock } from "@/components/japan/triple-clock";

const LeafletMap = dynamic(() => import("./leaflet-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-full min-h-[260px] w-full rounded-2xl" />,
});

type TrackingStatus = "paused" | "active" | "denied" | "unavailable";

interface CoordsState {
  lat: number;
  lng: number;
  accuracy: number | null;
  heading: number | null;
  speedKmh: number | null;
  source: "gps" | "manual";
  label?: string;
  timestampMs: number;
}

const MIN_SYNC_GAP_MS = 3_000;
const WALK_SYNC_METERS = 8;
const GEOCODE_MIN_GAP_MS = 25_000;
const GEOCODE_MIN_METERS = 40;
const POLL_INTERVAL_MS = 10_000;
const ROUTE_REFETCH_METERS = 50;
const MAX_TRAIL_POINTS = 120;

export function LocationView({
  initialSharedPins = [],
  defaultIdentity = "vinay",
}: {
  initialSharedPins?: SharedLocationRow[];
  defaultIdentity?: "vinay" | "ririn";
}) {
  const { lang, dict } = useLanguage();
  const avatars = useAvatars();
  const profile = useCoupleProfile();
  const [status, setStatus] = useState<TrackingStatus>("paused");
  const [isAcquiringGps, setIsAcquiringGps] = useState(false);
  const [coords, setCoords] = useState<CoordsState | null>(null);
  const [trailPoints, setTrailPoints] = useState<Array<[number, number]>>([]);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [followMe, setFollowMe] = useState(true);
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [fitRouteSignal, setFitRouteSignal] = useState(0);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [clockNow, setClockNow] = useState<number>(() => Date.now());

  // Explicit opt-in shared pins (strict privacy default: OFF until user turns it ON)
  const [sharedPins, setSharedPins] = useState<SharedLocationRow[]>(initialSharedPins);
  const [autoShare, setAutoShare] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [isRefreshingPins, setIsRefreshingPins] = useState(false);
  const prefKey = `ririn_loc_auto_share_${profile.key}_${defaultIdentity}`;
  const selectedKey = defaultIdentity;
  const selectedDisplayName =
    defaultIdentity === "ririn" ? profile.wifeName : profile.husbandName;

  const lastSyncTimeRef = useRef<number>(0);
  const lastSyncedFixRef = useRef<GpsFixSample | null>(null);
  const trailingSyncTimerRef = useRef<number | null>(null);
  const lastAcceptedFixRef = useRef<GpsFixSample | null>(null);
  const lastGeocodeTimeRef = useRef<number>(0);
  const lastGeocodePosRef = useRef<{ lat: number; lng: number } | null>(null);
  const placeLabelRef = useRef<string>("");
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  // Road route cache (falls back seamlessly to great-circle air arc)
  const [roadRoute, setRoadRoute] = useState<{
    coordinates: Array<[number, number]>;
    distanceKm: number;
    durationSec: number;
  } | null>(null);

  // Manual search / coords fallback (collapsed by default on mobile & desktop)
  const [manualOpen, setManualOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [manualLat, setManualLat] = useState("");
  const [manualLng, setManualLng] = useState("");
  const [isSearching, setIsSearching] = useState(false);

  // Optional nearby places
  const [showNearby, setShowNearby] = useState(false);
  const [nearbyPlaces, setNearbyPlaces] = useState<NearbyPlace[]>([]);
  const [isLoadingNearby, setIsLoadingNearby] = useState(false);

  const watchIdRef = useRef<number | null>(null);

  // Tick relative age labels smoothly every 10s (paused when hidden)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) setClockNow(Date.now());
    }, 10_000);
    const onVis = () => {
      if (!document.hidden) setClockNow(Date.now());
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const releaseWakeLock = useCallback(() => {
    if (wakeLockRef.current) {
      void wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  }, []);

  const acquireWakeLock = useCallback(() => {
    if (
      typeof navigator === "undefined" ||
      typeof document === "undefined" ||
      document.hidden
    ) {
      return;
    }
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
    };
    if (!nav.wakeLock || wakeLockRef.current) return;
    void nav.wakeLock
      .request("screen")
      .then((sentinel) => {
        wakeLockRef.current = sentinel;
      })
      .catch(() => {
        // Unsupported or blocked by battery saver — safe to ignore
      });
  }, []);

  const clearWatcher = useCallback(() => {
    if (trailingSyncTimerRef.current !== null) {
      window.clearTimeout(trailingSyncTimerRef.current);
      trailingSyncTimerRef.current = null;
    }
    if (
      watchIdRef.current !== null &&
      typeof navigator !== "undefined" &&
      "geolocation" in navigator
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    releaseWakeLock();
  }, [releaseWakeLock]);

  useEffect(() => {
    return () => {
      clearWatcher();
    };
  }, [clearWatcher]);

  const stopTracking = useCallback(() => {
    clearWatcher();
    setIsAcquiringGps(false);
    setStatus((prev) => (prev === "active" ? "paused" : prev));
    setAutoShare(false);
    try {
      localStorage.setItem(prefKey, "0");
      window.dispatchEvent(new Event("ririn:location-pref-change"));
    } catch {
      // Ignore
    }
  }, [clearWatcher, prefKey]);

  const canUseGeo = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setStatus("unavailable");
      setErrorText(dict.location.status.unavailable);
      return false;
    }
    if (
      typeof window !== "undefined" &&
      !window.isSecureContext &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1"
    ) {
      setStatus("unavailable");
      setErrorText(dict.location.httpsWarning);
      return false;
    }
    return true;
  }, [dict.location.httpsWarning, dict.location.status.unavailable]);

  const maybeReverseGeocode = useCallback(
    (lat: number, lng: number) => {
      const now = Date.now();
      const prevPos = lastGeocodePosRef.current;
      const movedMeters = prevPos
        ? haversineDistanceKm(prevPos, { lat, lng }) * 1000
        : Infinity;
      const enoughTime = now - lastGeocodeTimeRef.current >= GEOCODE_MIN_GAP_MS;
      const needsFirst = !placeLabelRef.current;

      if (!needsFirst && (movedMeters < GEOCODE_MIN_METERS || !enoughTime)) {
        return;
      }

      lastGeocodeTimeRef.current = now;
      lastGeocodePosRef.current = { lat, lng };
      setIsGeocoding(true);
      void reverseGeocodeLabel(lat, lng, lang).then((label) => {
        setIsGeocoding(false);
        if (!label) return;
        placeLabelRef.current = label;
        setCoords((prev) => (prev ? { ...prev, label } : prev));
      });
    },
    [lang]
  );

  const applyGpsPosition = useCallback(
    (pos: GeolocationPosition, force = false) => {
      const incoming: GpsFixSample = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: Number.isFinite(pos.coords.accuracy)
          ? pos.coords.accuracy
          : null,
        timestampMs: Number.isFinite(pos.timestamp) ? pos.timestamp : Date.now(),
      };

      setIsAcquiringGps(false);
      setStatus("active");
      setErrorText(null);

      if (!force && !shouldAcceptGpsFix(lastAcceptedFixRef.current, incoming)) {
        return false;
      }

      const prevFix = lastAcceptedFixRef.current;
      const movedMeters = prevFix
        ? haversineDistanceKm(prevFix, incoming) * 1000
        : 0;

      // Prefer hardware heading when moving; otherwise compute compass bearing from path
      let heading: number | null =
        pos.coords.heading !== null && Number.isFinite(pos.coords.heading)
          ? pos.coords.heading
          : null;
      if (heading === null && prevFix && movedMeters >= 4) {
        heading = computeBearingDeg(prevFix, incoming);
      }

      const speedKmh =
        pos.coords.speed !== null &&
        Number.isFinite(pos.coords.speed) &&
        pos.coords.speed >= 0
          ? pos.coords.speed * 3.6
          : null;

      lastAcceptedFixRef.current = incoming;
      setClockNow(Date.now());
      setCoords((prev) => ({
        lat: incoming.lat,
        lng: incoming.lng,
        accuracy: incoming.accuracy,
        heading: heading ?? prev?.heading ?? null,
        speedKmh,
        source: "gps",
        label: placeLabelRef.current || prev?.label,
        timestampMs: incoming.timestampMs,
      }));

      // Record sharp walking breadcrumbs (skip blurry Wi-Fi/IP points >100m)
      if (
        incoming.accuracy !== null &&
        incoming.accuracy <= 100 &&
        (!prevFix || movedMeters >= 5)
      ) {
        setTrailPoints((prev) => {
          const next: Array<[number, number]> = [
            ...prev,
            [incoming.lat, incoming.lng],
          ];
          return next.length > MAX_TRAIL_POINTS
            ? next.slice(next.length - MAX_TRAIL_POINTS)
            : next;
        });
      }

      maybeReverseGeocode(incoming.lat, incoming.lng);
      return true;
    },
    [maybeReverseGeocode]
  );

  const startTracking = useCallback(() => {
    setErrorText(null);
    if (!canUseGeo()) return;

    clearWatcher();
    setStatus("active");
    setIsAcquiringGps(true);
    setFollowMe(true);
    acquireWakeLock();

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        applyGpsPosition(pos);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          clearWatcher();
          setIsAcquiringGps(false);
          setStatus("denied");
          setErrorText(dict.location.permissionHelp);
        } else {
          // Transient timeout or weak indoor signal: keep watcher alive like WhatsApp/Google Maps!
          setIsAcquiringGps(true);
          if (!lastAcceptedFixRef.current) {
            setErrorText(dict.location.gpsLocking);
          }
        }
      },
      { enableHighAccuracy: true, timeout: 25_000, maximumAge: 0 }
    );
  }, [
    acquireWakeLock,
    applyGpsPosition,
    canUseGeo,
    clearWatcher,
    dict.location.gpsLocking,
    dict.location.permissionHelp,
  ]);

  const refreshLocation = useCallback(() => {
    setErrorText(null);
    if (!canUseGeo()) return;

    setIsRefreshing(true);
    setFollowMe(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsRefreshing(false);
        applyGpsPosition(pos, true);
        setRecenterSignal((n) => n + 1);
      },
      (err) => {
        setIsRefreshing(false);
        if (err.code === err.PERMISSION_DENIED) {
          setStatus("denied");
          setErrorText(dict.location.permissionHelp);
        } else {
          setErrorText(err.message || dict.location.status.unavailable);
        }
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 }
    );
  }, [
    applyGpsPosition,
    canUseGeo,
    dict.location.permissionHelp,
    dict.location.status.unavailable,
  ]);

  // Re-acquire wake lock when returning to foreground while active
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) releaseWakeLock();
      else if (status === "active") acquireWakeLock();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [acquireWakeLock, releaseWakeLock, status]);

  // Determine active pair for distance & shortest route (prefer Vinay ↔ Ririn!)
  const routePair = useMemo(() => {
    const vinay = sharedPins.find((p) => p.person_key === "vinay");
    const ririn = sharedPins.find((p) => p.person_key === "ririn");
    if (vinay && ririn) return { a: vinay, b: ririn };
    if (sharedPins.length >= 2) return { a: sharedPins[0], b: sharedPins[1] };
    if (sharedPins.length === 1 && coords) {
      return {
        a: sharedPins[0],
        b: {
          ...sharedPins[0],
          id: "self",
          person_key: "you",
          display_name: lang === "id" ? "Kamu" : "You",
          lat: coords.lat,
          lng: coords.lng,
        },
      };
    }
    return null;
  }, [coords, lang, sharedPins]);

  const airDistanceKm = useMemo(() => {
    if (!routePair) return null;
    return haversineDistanceKm(routePair.a, routePair.b);
  }, [routePair]);

  const airArcPoints = useMemo(() => {
    if (!routePair) return [];
    return buildGreatCircleArc(routePair.a, routePair.b, 56);
  }, [routePair]);

  // Cache last coordinates sent to OSRM so polls never refetch unless someone actually moves > 50m
  const lastRouteCoordsRef = useRef<{
    a: { lat: number; lng: number };
    b: { lat: number; lng: number };
  } | null>(null);

  // Try fetching shortest road route via OSRM ONLY when either partner moves >= ROUTE_REFETCH_METERS
  useEffect(() => {
    if (!routePair) {
      lastRouteCoordsRef.current = null;
      return;
    }
    const prev = lastRouteCoordsRef.current;
    if (prev) {
      const movedA = haversineDistanceKm(prev.a, routePair.a) * 1000;
      const movedB = haversineDistanceKm(prev.b, routePair.b) * 1000;
      if (movedA < ROUTE_REFETCH_METERS && movedB < ROUTE_REFETCH_METERS) {
        return;
      }
    }
    lastRouteCoordsRef.current = {
      a: { lat: routePair.a.lat, lng: routePair.a.lng },
      b: { lat: routePair.b.lat, lng: routePair.b.lng },
    };
    let cancelled = false;
    void fetchShortestRoadRoute(routePair.a, routePair.b).then((result) => {
      if (!cancelled) setRoadRoute(result);
    });
    return () => {
      cancelled = true;
    };
  }, [routePair]);

  const activeRoutePoints =
    roadRoute?.coordinates && roadRoute.coordinates.length >= 2
      ? roadRoute.coordinates
      : airArcPoints;
  const activeRouteMode: "road" | "air" =
    roadRoute?.coordinates && roadRoute.coordinates.length >= 2 ? "road" : "air";

  const shareMyPin = useCallback(async (overrideCoords?: CoordsState, silent = false) => {
    const activeCoords = overrideCoords ?? coords;
    if (!activeCoords) {
      if (!silent) toast.error(dict.location.emptyMapHint);
      return;
    }
    if (!silent) setIsSharing(true);
    const res = await saveSharedLocationAction({
      person_key: selectedKey,
      display_name: selectedDisplayName,
      lat: activeCoords.lat,
      lng: activeCoords.lng,
      accuracy: activeCoords.accuracy,
      place_label: activeCoords.label ?? "",
    });
    if (!silent) setIsSharing(false);
    if (res.error || !res.data) {
      if (!silent) toast.error(res.error ?? dict.common.errorGeneric);
      return;
    }
    setSharedPins((prev) => [
      res.data!,
      ...prev.filter((p) => p.person_key !== res.data!.person_key),
    ]);
    if (!silent) {
      setFitRouteSignal((n) => n + 1);
      toast.success(dict.location.sharedSuccess);
    }
  }, [coords, dict.common.errorGeneric, dict.location.emptyMapHint, dict.location.sharedSuccess, selectedDisplayName, selectedKey]);

  // Strict opt-in: only auto-start GPS & live sync if this user explicitly turned it ON ("1")
  useEffect(() => {
    try {
      const savedPref = localStorage.getItem(prefKey);
      const shouldAutoStart = savedPref === "1";

      queueMicrotask(() => {
        setAutoShare(shouldAutoStart);
        if (shouldAutoStart) {
          startTracking();
        }
      });
    } catch {
      queueMicrotask(() => {
        setAutoShare(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefKey]);

  // Poll shared pins every 4s while /location is visible so both people watch smooth live movement
  useEffect(() => {
    const fetchPins = () => {
      if (document.hidden) return;
      void listSharedLocationsAction().then((res) => {
        if (res.data) setSharedPins(res.data);
      });
    };
    fetchPins();
    const timer = window.setInterval(fetchPins, POLL_INTERVAL_MS);
    const onVis = () => {
      if (!document.hidden) fetchPins();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  // Trailing live sync to Supabase:
  // Pushes immediately when walking >= 8m (min 3s gap) OR after a short trailing timer
  // so your exact final stopping spot is ALWAYS saved.
  useEffect(() => {
    if (!autoShare || !coords || coords.source !== "gps") return;

    const now = Date.now();
    const prevSynced = lastSyncedFixRef.current;
    const movedMeters = prevSynced
      ? haversineDistanceKm(prevSynced, coords) * 1000
      : Infinity;
    const accImproved =
      prevSynced?.accuracy != null &&
      coords.accuracy != null &&
      coords.accuracy < prevSynced.accuracy * 0.65;
    const elapsed = now - lastSyncTimeRef.current;

    const doPush = (target: CoordsState) => {
      lastSyncTimeRef.current = Date.now();
      lastSyncedFixRef.current = {
        lat: target.lat,
        lng: target.lng,
        accuracy: target.accuracy,
        timestampMs: target.timestampMs,
      };
      void shareMyPin(target, true);
    };

    if (trailingSyncTimerRef.current !== null) {
      window.clearTimeout(trailingSyncTimerRef.current);
      trailingSyncTimerRef.current = null;
    }

    if (
      !prevSynced ||
      (elapsed >= MIN_SYNC_GAP_MS &&
        (movedMeters >= WALK_SYNC_METERS || accImproved || elapsed >= 15_000))
    ) {
      doPush(coords);
    } else {
      const waitMs = Math.max(500, MIN_SYNC_GAP_MS - elapsed);
      trailingSyncTimerRef.current = window.setTimeout(() => {
        trailingSyncTimerRef.current = null;
        doPush(coords);
      }, waitMs);
    }
  }, [autoShare, coords, shareMyPin]);

  const toggleAutoShare = () => {
    const next = !autoShare;
    setAutoShare(next);
    try {
      localStorage.setItem(prefKey, next ? "1" : "0");
      window.dispatchEvent(new Event("ririn:location-pref-change"));
    } catch {
      // Ignore
    }
    if (next) {
      lastSyncTimeRef.current = 0;
      lastSyncedFixRef.current = null;
      startTracking();
      if (coords) void shareMyPin(coords, false);
    } else {
      stopTracking();
    }
  };

  const removePin = async (personKey: string) => {
    if (personKey !== selectedKey) return;
    const res = await removeSharedLocationAction(personKey);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setSharedPins((prev) => prev.filter((p) => p.person_key !== personKey));
    setAutoShare(false);
    stopTracking();
    try {
      localStorage.setItem(prefKey, "0");
      window.dispatchEvent(new Event("ririn:location-pref-change"));
    } catch {
      // Ignore
    }
    setRoadRoute(null);
    toast.success(dict.location.removedSuccess);
  };

  const refreshAllPins = async () => {
    setIsRefreshingPins(true);
    const res = await listSharedLocationsAction();
    setIsRefreshingPins(false);
    if (res.data) {
      setSharedPins(res.data);
      setFitRouteSignal((n) => n + 1);
    }
  };

  // Manual city search
  const handleCitySearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setIsSearching(true);
    setErrorText(null);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
          q
        )}`,
        { headers: { Accept: "application/json" } }
      );
      if (!res.ok) throw new Error("Search failed");
      const data = (await res.json()) as Array<{
        lat: string;
        lon: string;
        display_name: string;
      }>;
      if (!data.length) {
        toast.error(dict.location.manualNotFound);
        return;
      }
      stopTracking();
      const first = data[0];
      const lat = Number(first.lat);
      const lng = Number(first.lon);
      setCoords({
        lat,
        lng,
        accuracy: null,
        heading: null,
        speedKmh: null,
        source: "manual",
        label: first.display_name.split(",").slice(0, 2).join(", "),
        timestampMs: Date.now(),
      });
      setManualLat(lat.toFixed(5));
      setManualLng(lng.toFixed(5));
      setFollowMe(false);
      setRecenterSignal((n) => n + 1);
    } catch {
      toast.error(dict.location.manualNotFound);
    } finally {
      setIsSearching(false);
    }
  };

  const handleManualCoords = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(manualLat);
    const lng = Number(manualLng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      toast.error(dict.location.manualNotFound);
      return;
    }
    stopTracking();
    setCoords({
      lat,
      lng,
      accuracy: null,
      heading: null,
      speedKmh: null,
      source: "manual",
      timestampMs: Date.now(),
    });
    setFollowMe(false);
    setRecenterSignal((n) => n + 1);
  };

  // Optional nearby places lookup
  useEffect(() => {
    if (!showNearby || !coords) return;
    let cancelled = false;
    const fetchNearby = async () => {
      setIsLoadingNearby(true);
      try {
        const query = `[out:json][timeout:12];(node["amenity"~"cafe|restaurant|park"](around:1500,${coords.lat},${coords.lng});node["leisure"="park"](around:1500,${coords.lat},${coords.lng});node["natural"="beach"](around:3000,${coords.lat},${coords.lng}););out body 15;`;
        const res = await fetch("https://overpass-api.de/api/interpreter", {
          method: "POST",
          body: query,
        });
        if (!res.ok) throw new Error("Overpass error");
        const json = (await res.json()) as {
          elements: Array<{
            id: number;
            lat: number;
            lon: number;
            tags?: {
              name?: string;
              amenity?: string;
              leisure?: string;
              natural?: string;
            };
          }>;
        };
        if (cancelled) return;
        setNearbyPlaces(
          json.elements
            .filter((el) => el.tags?.name)
            .slice(0, 12)
            .map((el) => ({
              id: el.id,
              name: el.tags!.name!,
              type:
                el.tags?.amenity ??
                el.tags?.leisure ??
                el.tags?.natural ??
                "place",
              lat: el.lat,
              lng: el.lon,
            }))
        );
      } catch {
        if (!cancelled) {
          toast.error(dict.location.nearbyError);
          setNearbyPlaces([]);
        }
      } finally {
        if (!cancelled) setIsLoadingNearby(false);
      }
    };
    void fetchNearby();
    return () => {
      cancelled = true;
    };
  }, [coords, dict.location.nearbyError, showNearby]);

  const statusStyles: Record<TrackingStatus, string> = {
    active: "bg-emerald-700/15 text-emerald-700 dark:text-emerald-300 border-emerald-700/30",
    paused: "bg-card text-muted-foreground border-border",
    denied: "bg-destructive/10 text-destructive border-destructive/30",
    unavailable: "bg-amber-gold/15 text-amber-gold border-amber-gold/35",
  };

  const accuracyTier = getAccuracyTier(coords?.accuracy ?? null);
  const accuracyBadgeText =
    accuracyTier === "exact"
      ? dict.location.gpsExact
      : accuracyTier === "good"
      ? dict.location.gpsGood
      : accuracyTier === "approx"
      ? dict.location.gpsApprox
      : accuracyTier === "coarse"
      ? dict.location.gpsCoarse
      : coords?.source === "manual"
      ? dict.location.badgeManual
      : dict.location.gpsLocking;

  const accuracyBadgeClass =
    accuracyTier === "exact"
      ? "bg-emerald-700/15 text-emerald-700 dark:text-emerald-300 border-emerald-600/35"
      : accuracyTier === "good"
      ? "bg-sky-700/15 text-sky-700 dark:text-sky-300 border-sky-600/35"
      : accuracyTier === "approx" || accuracyTier === "coarse"
      ? "bg-amber-gold/15 text-amber-gold border-amber-gold/40"
      : "bg-card text-muted-foreground border-border";

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-2.5 overflow-hidden p-2.5 sm:gap-3 sm:p-4 lg:flex-row">
      {/* Controls Panel (below map on mobile, left sidebar on desktop) */}
      <aside className="pane-scroll page-scroll-pad order-2 flex min-h-0 w-full flex-1 flex-col gap-3 overflow-y-auto rounded-2xl border border-border bg-paper p-3.5 paper-shadow sm:p-4 lg:order-1 lg:h-full lg:w-[345px] lg:flex-none xl:w-[370px]">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-gold">
              {dict.location.eyebrow}
            </p>
            <h1 className="mt-0.5 font-serif text-xl font-semibold text-foreground sm:text-2xl">
              {dict.location.title}
            </h1>
          </div>
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold",
              statusStyles[status]
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                status === "active"
                  ? "bg-emerald-500 animate-pulse"
                  : status === "denied"
                  ? "bg-destructive"
                  : "bg-current"
              )}
            />
            {dict.location.status[status]}
          </span>
        </div>

        {/* Live clocks: Jakarta (WIB) · India (IST) · Tokyo (JST) */}
        <TripleClock />

        {/* Live GPS Signal & Accuracy Card */}
        {(coords || isAcquiringGps) && (
          <div className="rounded-2xl border border-border/90 bg-paper-cream/65 p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Radio
                  className={cn(
                    "h-3 w-3",
                    status === "active"
                      ? "text-emerald-600 animate-pulse"
                      : "text-muted-foreground"
                  )}
                />
                {dict.location.yourSignal}
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                  accuracyBadgeClass
                )}
              >
                {accuracyBadgeText}
                {coords?.accuracy ? ` · ${formatAccuracy(coords.accuracy)}` : ""}
              </span>
            </div>

            {coords ? (
              <>
                <p className="truncate text-xs font-semibold text-foreground">
                  {coords.label
                    ? coords.label
                    : isGeocoding
                    ? dict.location.detectingPlace
                    : `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] text-muted-foreground">
                  <span className="font-mono">
                    {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                  </span>
                  {coords.speedKmh !== null && coords.speedKmh >= 0.5 && (
                    <span>
                      {dict.location.walkingSpeed}: {coords.speedKmh.toFixed(1)} km/h
                    </span>
                  )}
                  <span>
                    {formatRelativeAge(coords.timestampMs, lang, clockNow)}
                  </span>
                </div>
              </>
            ) : (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-gold" />
                {dict.location.gpsLocking}
              </p>
            )}

            {(accuracyTier === "approx" || accuracyTier === "coarse") && (
              <p className="rounded-xl border border-amber-gold/30 bg-amber-gold/10 px-2.5 py-1.5 text-[10.5px] leading-snug text-foreground">
                {dict.location.gpsTipApprox}
              </p>
            )}
          </div>
        )}

        {/* Distance & Shortest Route Highlight Card */}
        {routePair && airDistanceKm !== null && (
          <div className="rounded-2xl border border-amber-gold/40 bg-gradient-to-br from-paper-cream to-card p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-gold">
                <Heart className="h-3 w-3 fill-current" />
                {dict.location.distanceTitle}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-paper px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                {activeRouteMode === "road" ? (
                  <>
                    <Route className="h-2.5 w-2.5 text-amber-gold" />
                    {dict.location.routeRoad}
                  </>
                ) : (
                  <>
                    <Plane className="h-2.5 w-2.5 text-amber-gold" />
                    {dict.location.routeAir}
                  </>
                )}
              </span>
            </div>
            <p className="mt-1.5 font-serif text-2xl font-semibold text-foreground">
              {activeRouteMode === "road" && roadRoute
                ? formatDistance(roadRoute.distanceKm)
                : formatDistance(airDistanceKm)}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <div className="flex -space-x-2">
                {[routePair.a, routePair.b].map((person) => {
                  const key = person.person_key.toLowerCase();
                  const src =
                    key === "vinay"
                      ? avatars.vinay
                      : key === "ririn"
                      ? avatars.ririn
                      : null;
                  return src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={person.person_key}
                      src={src}
                      alt={person.display_name}
                      className={cn(
                        "h-8 w-8 rounded-full object-cover object-top border-2 shadow-sm",
                        key === "ririn"
                          ? "border-[#eab848]"
                          : "border-ink-fixed"
                      )}
                    />
                  ) : null;
                })}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {routePair.a.display_name} ↔ {routePair.b.display_name} ·{" "}
                {activeRouteMode === "road" && roadRoute
                  ? `${dict.location.estDrive} ~${formatDurationSeconds(
                      roadRoute.durationSec
                    )}`
                  : `${dict.location.estFlight} ~${estimateFlightDuration(
                      airDistanceKm
                    )}`}
              </p>
            </div>
            <p className="mt-1 font-hand text-base text-amber-gold">
              {dict.location.sameSkyNote}
            </p>
          </div>
        )}

        {/* GPS Controls */}
        <div className="grid grid-cols-2 gap-1.5">
          {status === "active" ? (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={stopTracking}
              className="min-h-[38px]"
            >
              <Square className="h-3.5 w-3.5" />
              {dict.location.stop}
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={startTracking}
              className="min-h-[38px]"
            >
              <Navigation className="h-3.5 w-3.5" />
              {dict.location.start}
            </Button>
          )}
          <Button
            type="button"
            variant="soft"
            size="sm"
            onClick={refreshLocation}
            disabled={isRefreshing}
            className="min-h-[38px]"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")}
            />
            {dict.location.refresh}
          </Button>
        </div>

        {errorText && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/5 p-2.5 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorText}</span>
          </div>
        )}

        {/* Explicit Opt-in Share Pin Section */}
        <div className="space-y-2 rounded-2xl border border-border/90 bg-paper-cream/55 p-3">
          <div className="flex items-start gap-1.5 text-[10.5px] leading-snug text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-gold" />
            <span>{dict.location.consentNote}</span>
          </div>

          <p className="text-[11px] font-semibold text-foreground">
            {dict.location.whoAmI}:{" "}
            <span className="text-primary">{selectedDisplayName}</span>
          </p>

          <Button
            type="button"
            variant="soft"
            size="sm"
            onClick={() => void shareMyPin()}
            disabled={isSharing || !coords}
            className="w-full min-h-[44px]"
          >
            {isSharing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Share2 className="h-3.5 w-3.5 text-amber-gold" />
            )}
            {isSharing ? dict.location.sharingBtn : dict.location.shareBtn}
          </Button>

          {(autoShare || sharedPins.some((p) => p.person_key === selectedKey)) && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => void removePin(selectedKey)}
              className="w-full min-h-[44px]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {lang === "id"
                ? "Berhenti Berbagi & Hapus Pin"
                : lang === "tl"
                ? "Itigil ang Pag-share at Alisin"
                : "Stop Sharing & Remove My Pin"}
            </Button>
          )}

          {/* Remembered One-Time Consent Auto-Share Toggle */}
          <button
            type="button"
            onClick={toggleAutoShare}
            aria-pressed={autoShare}
            className={cn(
              "flex min-h-[36px] w-full items-center justify-between rounded-xl border px-3 text-[11px] font-medium transition-colors cursor-pointer",
              autoShare
                ? "border-emerald-600/40 bg-emerald-700/12 text-emerald-700 dark:text-emerald-300"
                : "border-border bg-paper text-muted-foreground hover:text-foreground"
            )}
          >
            <span>
              {lang === "id"
                ? "Auto-update live lokasi saya"
                : "Remember & auto-share live"}
            </span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                autoShare
                  ? "bg-emerald-600 text-white"
                  : "bg-secondary text-muted-foreground"
              )}
            >
              {autoShare ? "ON" : "OFF"}
            </span>
          </button>
        </div>

        {/* Shared Pins List */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-foreground">
              {dict.location.peopleTitle} ({sharedPins.length})
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setFitRouteSignal((n) => n + 1)}
                className="rounded-lg px-2 py-1 text-[10px] font-medium text-amber-gold hover:bg-card cursor-pointer"
              >
                {dict.location.fitRoute}
              </button>
              <button
                type="button"
                onClick={refreshAllPins}
                disabled={isRefreshingPins}
                className="rounded-lg px-2 py-1 text-[10px] font-medium text-muted-foreground hover:bg-card cursor-pointer"
              >
                {isRefreshingPins ? "..." : dict.location.refreshPins}
              </button>
            </div>
          </div>

          {sharedPins.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-paper-cream/40 p-2.5 text-[11px] text-muted-foreground">
              {dict.location.noSharedYet}
            </p>
          ) : (
            <div className="space-y-1.5">
              {sharedPins.map((pin) => {
                const key = pin.person_key.toLowerCase();
                const avatarSrc =
                  key === "vinay"
                    ? avatars.vinay
                    : key === "ririn"
                    ? avatars.ririn
                    : null;
                const updatedMs = Date.parse(pin.updated_at);
                const isPinLive =
                  Number.isFinite(updatedMs) && clockNow - updatedMs < 2 * 60 * 1000;
                const relativeAge = formatRelativeAge(pin.updated_at, lang, clockNow);
                return (
                  <div
                    key={pin.person_key}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border/80 bg-paper-cream/65 px-2.5 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="relative shrink-0">
                        {avatarSrc ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={avatarSrc}
                            alt={pin.display_name}
                            className={cn(
                              "h-9 w-9 rounded-full object-cover object-top border-2 shadow-sm",
                              key === "ririn"
                                ? "border-[#eab848]"
                                : "border-ink-fixed"
                            )}
                          />
                        ) : (
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-card text-sm">
                            📍
                          </span>
                        )}
                        <span
                          className={cn(
                            "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-paper",
                            isPinLive ? "bg-emerald-500" : "bg-amber-gold"
                          )}
                          title={isPinLive ? dict.location.liveNow : relativeAge}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate font-semibold text-foreground">
                            {key === "ririn"
                              ? "💛 "
                              : key === "vinay"
                              ? "🤍 "
                              : ""}
                            {pin.display_name}
                          </p>
                          {isPinLive && (
                            <span className="shrink-0 rounded-full bg-emerald-700/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                              {dict.location.liveNow}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[10px] text-muted-foreground">
                          {pin.place_label ||
                            `${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}`}
                        </p>
                        <p className="truncate text-[9.5px] text-muted-foreground/85">
                          {relativeAge}
                          {pin.accuracy ? ` · ${formatAccuracy(pin.accuracy)}` : ""}
                        </p>
                      </div>
                    </div>
                    {pin.person_key === selectedKey && (
                      <button
                        type="button"
                        onClick={() => void removePin(pin.person_key)}
                        aria-label={dict.location.removePinBtn}
                        title={dict.location.removePinBtn}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-destructive cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Manual city / coordinates (collapsed by default) */}
        <div className="space-y-1.5 border-t border-border/75 pt-2.5">
          <button
            type="button"
            onClick={() => setManualOpen((prev) => !prev)}
            aria-expanded={manualOpen}
            className="flex min-h-[40px] w-full items-center justify-between rounded-xl border border-border/80 bg-paper-cream/55 px-3 text-xs font-semibold text-foreground hover:bg-card cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-primary" />
              {dict.location.manualTitle}
            </span>
            <span className="text-muted-foreground">{manualOpen ? "−" : "+"}</span>
          </button>

          {manualOpen && (
            <div className="space-y-2 pt-1">
              <form onSubmit={handleCitySearch} className="flex gap-1.5">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={dict.location.manualPlaceholder}
                    className="min-h-[40px] rounded-xl pl-8 text-sm"
                  />
                </div>
                <Button
                  type="submit"
                  variant="soft"
                  size="sm"
                  disabled={isSearching}
                  className="min-h-[40px] px-3 text-xs"
                >
                  {isSearching ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    dict.location.manualSearch
                  )}
                </Button>
              </form>

              <form onSubmit={handleManualCoords} className="grid grid-cols-3 gap-1.5">
                <Input
                  type="number"
                  step="any"
                  value={manualLat}
                  onChange={(e) => setManualLat(e.target.value)}
                  placeholder="Lat"
                  className="min-h-[40px] rounded-xl px-2 text-xs"
                />
                <Input
                  type="number"
                  step="any"
                  value={manualLng}
                  onChange={(e) => setManualLng(e.target.value)}
                  placeholder="Lng"
                  className="min-h-[40px] rounded-xl px-2 text-xs"
                />
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  className="min-h-[40px] px-2 text-[10px]"
                >
                  {dict.location.manualApplyCoords}
                </Button>
              </form>
            </div>
          )}
        </div>

        {/* Utility row: Nearby places (single Recenter lives on the map) */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() =>
              setShowNearby((prev) => {
                if (prev) setNearbyPlaces([]);
                return !prev;
              })
            }
            disabled={!coords}
            className={cn(
              "inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-medium cursor-pointer disabled:opacity-50",
              showNearby
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-paper text-foreground hover:bg-card"
            )}
          >
            {isLoadingNearby ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Compass className="h-3.5 w-3.5 text-primary" />
            )}
            <span>Nearby</span>
          </button>
        </div>
      </aside>

      {/* Interactive Map Canvas (first on mobile so map & distance show immediately!) */}
      <section className="relative order-1 flex h-[44dvh] min-h-[250px] shrink-0 flex-col overflow-hidden rounded-2xl border border-border bg-paper p-1.5 paper-shadow sm:p-2 lg:order-2 lg:h-full lg:flex-1">
        {/* Compact mobile partner distance badge overlay */}
        {routePair && airDistanceKm !== null && (
          <div className="pointer-events-none absolute left-3 top-3 z-[400] flex items-center gap-2 rounded-full border border-primary/45 bg-paper/92 px-3 py-1.5 text-xs font-semibold text-foreground shadow-md backdrop-blur-sm lg:hidden">
            <Heart className="h-3.5 w-3.5 fill-primary text-primary" />
            <span className="font-serif tabular-nums">
              {activeRouteMode === "road" && roadRoute
                ? formatDistance(roadRoute.distanceKm)
                : formatDistance(airDistanceKm)}
            </span>
            <span className="text-[10.5px] font-normal text-muted-foreground">
              {routePair.a.display_name} ↔ {routePair.b.display_name}
            </span>
          </div>
        )}
        <LeafletMap
          center={coords ? { lat: coords.lat, lng: coords.lng } : null}
          accuracy={coords?.accuracy ?? null}
          heading={coords?.heading ?? null}
          isLive={status === "active" && coords?.source === "gps"}
          followMe={followMe}
          onUserInteract={() => setFollowMe(false)}
          recenterSignal={recenterSignal}
          fitRouteSignal={fitRouteSignal}
          trailPoints={trailPoints}
          nearbyPlaces={showNearby ? nearbyPlaces : []}
          sharedPins={sharedPins}
          routePoints={activeRoutePoints}
          routeMode={activeRouteMode}
          avatarUrls={avatars}
          lang={lang}
        />

        {/* Google Maps / WhatsApp style floating live controls */}
        <div className="pointer-events-none absolute bottom-5 right-5 z-[400] flex flex-col items-end gap-2">
          {trailPoints.length >= 2 && (
            <button
              type="button"
              onClick={() => setTrailPoints([])}
              className="pointer-events-auto inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-border bg-paper/95 px-3 text-[11px] font-medium text-foreground shadow-md backdrop-blur-sm hover:bg-card cursor-pointer"
            >
              {dict.location.clearTrail} ({trailPoints.length})
            </button>
          )}
          {coords && (
            <button
              type="button"
              onClick={() => {
                setFollowMe(true);
                setRecenterSignal((n) => n + 1);
              }}
              aria-label={dict.location.followOff}
              title={followMe ? dict.location.followOn : dict.location.followOff}
              className={cn(
                "pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full border shadow-lg backdrop-blur-sm transition-colors cursor-pointer",
                followMe
                  ? "border-sky-600 bg-sky-600 text-white"
                  : "border-border bg-paper/95 text-foreground hover:bg-card"
              )}
            >
              <LocateFixed className="h-5 w-5" />
            </button>
          )}
        </div>

        {!coords && sharedPins.length === 0 && (
          <div className="pointer-events-none absolute inset-x-4 bottom-4 z-[400] mx-auto max-w-md rounded-2xl border border-amber-gold/35 bg-paper/92 px-4 py-2.5 text-center text-xs text-foreground shadow-md backdrop-blur-sm">
            <MapPin className="mr-1.5 inline h-3.5 w-3.5 text-amber-gold" />
            {dict.location.emptyMapHint}
          </div>
        )}
      </section>
    </div>
  );
}
