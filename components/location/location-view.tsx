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
import { useAvatars } from "@/components/avatar-context";
import type { SharedLocationRow } from "@/lib/types";
import {
  listSharedLocationsAction,
  removeSharedLocationAction,
  saveSharedLocationAction,
} from "@/lib/actions/location";
import {
  buildGreatCircleArc,
  estimateFlightDuration,
  fetchShortestRoadRoute,
  formatDistance,
  formatDurationSeconds,
  haversineDistanceKm,
} from "@/lib/geo";
import type { NearbyPlace } from "./leaflet-map";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

const LeafletMap = dynamic(() => import("./leaflet-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-full min-h-[260px] w-full rounded-2xl" />,
});

type TrackingStatus = "paused" | "active" | "denied" | "unavailable";

interface CoordsState {
  lat: number;
  lng: number;
  accuracy: number | null;
  source: "gps" | "manual";
  label?: string;
  updatedAt: string;
}

export function LocationView({
  initialSharedPins = [],
  defaultIdentity = "vinay",
}: {
  initialSharedPins?: SharedLocationRow[];
  defaultIdentity?: "vinay" | "ririn";
}) {
  const { lang, dict } = useLanguage();
  const avatars = useAvatars();
  const [status, setStatus] = useState<TrackingStatus>("paused");
  const [coords, setCoords] = useState<CoordsState | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [fitRouteSignal, setFitRouteSignal] = useState(0);

  // Explicit opt-in shared pins (auto-enabled unless user explicitly turned it OFF)
  const [sharedPins, setSharedPins] = useState<SharedLocationRow[]>(initialSharedPins);
  const [identity, setIdentity] = useState<"vinay" | "ririn" | "custom">(defaultIdentity);
  const [customName, setCustomName] = useState("");
  const [autoShare, setAutoShare] = useState(true);
  const [isSharing, setIsSharing] = useState(false);
  const [isRefreshingPins, setIsRefreshingPins] = useState(false);
  const lastSyncRef = useRef<number>(0);

  // Road route cache (falls back seamlessly to great-circle air arc)
  const [roadRoute, setRoadRoute] = useState<{
    coordinates: Array<[number, number]>;
    distanceKm: number;
    durationSec: number;
  } | null>(null);

  // Manual search / coords fallback
  const [searchQuery, setSearchQuery] = useState("");
  const [manualLat, setManualLat] = useState("");
  const [manualLng, setManualLng] = useState("");
  const [isSearching, setIsSearching] = useState(false);

  // Optional nearby places
  const [showNearby, setShowNearby] = useState(false);
  const [nearbyPlaces, setNearbyPlaces] = useState<NearbyPlace[]>([]);
  const [isLoadingNearby, setIsLoadingNearby] = useState(false);

  const watchIdRef = useRef<number | null>(null);

  const clearWatcher = useCallback(() => {
    if (
      watchIdRef.current !== null &&
      typeof navigator !== "undefined" &&
      "geolocation" in navigator
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearWatcher();
    };
  }, [clearWatcher]);

  const stopTracking = useCallback(() => {
    clearWatcher();
    setStatus((prev) => (prev === "active" ? "paused" : prev));
    setAutoShare(false);
    try {
      localStorage.setItem("ririn_loc_auto_share", "0");
      window.dispatchEvent(new Event("ririn:location-pref-change"));
    } catch {
      // Ignore
    }
  }, [clearWatcher]);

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

  const startTracking = useCallback(() => {
    setErrorText(null);
    if (!canUseGeo()) return;

    clearWatcher();
    setStatus("active");

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setStatus("active");
        setErrorText(null);
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Number.isFinite(pos.coords.accuracy)
            ? pos.coords.accuracy
            : null,
          source: "gps",
          updatedAt: new Date().toLocaleTimeString(
            lang === "id" ? "id-ID" : "en-US",
            { hour: "2-digit", minute: "2-digit", second: "2-digit" }
          ),
        });
      },
      (err) => {
        clearWatcher();
        if (err.code === err.PERMISSION_DENIED) {
          setStatus("denied");
          setErrorText(dict.location.permissionHelp);
        } else {
          setStatus("unavailable");
          setErrorText(err.message || dict.location.status.unavailable);
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 }
    );
  }, [canUseGeo, clearWatcher, dict.location.permissionHelp, dict.location.status.unavailable, lang]);

  const refreshLocation = useCallback(() => {
    setErrorText(null);
    if (!canUseGeo()) return;

    setIsRefreshing(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsRefreshing(false);
        setErrorText(null);
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Number.isFinite(pos.coords.accuracy)
            ? pos.coords.accuracy
            : null,
          source: "gps",
          updatedAt: new Date().toLocaleTimeString(
            lang === "id" ? "id-ID" : "en-US",
            { hour: "2-digit", minute: "2-digit", second: "2-digit" }
          ),
        });
        setRecenterSignal((n) => n + 1);
      },
      (err) => {
        setIsRefreshing(false);
        if (err.code === err.PERMISSION_DENIED) {
          setStatus("denied");
          setErrorText(dict.location.permissionHelp);
        } else {
          setStatus("unavailable");
          setErrorText(err.message || dict.location.status.unavailable);
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }, [canUseGeo, dict.location.permissionHelp, dict.location.status.unavailable, lang]);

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

  // Try fetching shortest road route via OSRM when pair is within road range
  useEffect(() => {
    if (!routePair) return;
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

  const selectedDisplayName =
    identity === "vinay"
      ? "Vinay"
      : identity === "ririn"
      ? "Ririn"
      : customName.trim() || "Guest";
  const selectedKey =
    identity === "custom"
      ? selectedDisplayName.toLowerCase().replace(/[^a-z0-9_-]/g, "_")
      : identity;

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

  // Auto-start live GPS & sync on /location unless user explicitly paused/disabled it
  useEffect(() => {
    try {
      const savedId = localStorage.getItem("ririn_loc_identity");
      const savedCustom = localStorage.getItem("ririn_loc_custom_name") ?? "";
      const savedPref = localStorage.getItem("ririn_loc_auto_share");
      // Default to ON unless the user explicitly clicked OFF ("0")
      const shouldAutoStart = savedPref !== "0";

      queueMicrotask(() => {
        if (savedId === "custom" && savedCustom) {
          setIdentity("custom");
          setCustomName(savedCustom);
        } else {
          setIdentity(defaultIdentity);
        }
        setAutoShare(shouldAutoStart);
        if (shouldAutoStart) {
          startTracking();
        }
      });
    } catch {
      queueMicrotask(() => {
        startTracking();
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll shared pins every 10s while on /location so both people see live movement & distance
  useEffect(() => {
    void listSharedLocationsAction().then((res) => {
      if (res.data) setSharedPins(res.data);
    });
    const timer = window.setInterval(() => {
      void listSharedLocationsAction().then((res) => {
        if (res.data) setSharedPins(res.data);
      });
    }, 10000);
    return () => window.clearInterval(timer);
  }, []);

  // Auto-sync live coordinates to Supabase when Auto-Share is ON (throttled 10s)
  useEffect(() => {
    if (!autoShare || !coords) return;
    const now = Date.now();
    if (now - lastSyncRef.current < 10000) return;
    lastSyncRef.current = now;
    void shareMyPin(coords, true);
  }, [autoShare, coords, shareMyPin]);

  const toggleAutoShare = () => {
    const next = !autoShare;
    setAutoShare(next);
    try {
      localStorage.setItem("ririn_loc_auto_share", next ? "1" : "0");
      localStorage.setItem("ririn_loc_identity", identity);
      localStorage.setItem("ririn_loc_custom_name", customName);
      window.dispatchEvent(new Event("ririn:location-pref-change"));
    } catch {
      // Ignore
    }
    if (next) {
      lastSyncRef.current = 0;
      startTracking();
      if (coords) void shareMyPin(coords, false);
    } else {
      stopTracking();
    }
  };

  const removePin = async (personKey: string) => {
    const res = await removeSharedLocationAction(personKey);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setSharedPins((prev) => prev.filter((p) => p.person_key !== personKey));
    if (personKey === selectedKey) {
      setAutoShare(false);
      try {
        localStorage.setItem("ririn_loc_auto_share", "0");
        window.dispatchEvent(new Event("ririn:location-pref-change"));
      } catch {
        // Ignore
      }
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
        source: "manual",
        label: first.display_name.split(",").slice(0, 2).join(", "),
        updatedAt: new Date().toLocaleTimeString(
          lang === "id" ? "id-ID" : "en-US",
          { hour: "2-digit", minute: "2-digit" }
        ),
      });
      setManualLat(lat.toFixed(5));
      setManualLng(lng.toFixed(5));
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
      source: "manual",
      updatedAt: new Date().toLocaleTimeString(
        lang === "id" ? "id-ID" : "en-US",
        { hour: "2-digit", minute: "2-digit" }
      ),
    });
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

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-3 overflow-hidden p-3 sm:p-4 lg:flex-row">
      {/* Left Control Panel */}
      <aside className="pane-scroll flex w-full shrink-0 flex-col gap-3 overflow-y-auto rounded-2xl border border-border bg-paper p-4 paper-shadow lg:h-full lg:w-[345px] xl:w-[370px]">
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
                          : "border-espresso"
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
            {dict.location.whoAmI}
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {(["vinay", "ririn", "custom"] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setIdentity(opt);
                  try {
                    localStorage.setItem("ririn_loc_identity", opt);
                  } catch {
                    // Ignore
                  }
                }}
                className={cn(
                  "min-h-[34px] rounded-xl border text-xs font-medium capitalize cursor-pointer",
                  identity === opt
                    ? "border-amber-gold bg-espresso text-ivory"
                    : "border-border bg-paper text-muted-foreground hover:text-foreground"
                )}
              >
                {opt === "custom" ? (lang === "id" ? "Lainnya" : "Other") : opt}
              </button>
            ))}
          </div>

          {identity === "custom" && (
            <Input
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder={dict.location.customNamePlaceholder}
              className="min-h-[36px] rounded-xl text-xs"
            />
          )}

          <Button
            type="button"
            variant="soft"
            size="sm"
            onClick={() => void shareMyPin()}
            disabled={isSharing || !coords}
            className="w-full min-h-[38px]"
          >
            {isSharing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Share2 className="h-3.5 w-3.5 text-amber-gold" />
            )}
            {isSharing ? dict.location.sharingBtn : dict.location.shareBtn}
          </Button>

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
                return (
                  <div
                    key={pin.person_key}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border/80 bg-paper-cream/65 px-2.5 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {avatarSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={avatarSrc}
                          alt={pin.display_name}
                          className={cn(
                            "h-9 w-9 shrink-0 rounded-full object-cover object-top border-2 shadow-sm",
                            key === "ririn"
                              ? "border-[#eab848]"
                              : "border-espresso"
                          )}
                        />
                      ) : (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card text-sm">
                          📍
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {key === "ririn"
                            ? "💛 "
                            : key === "vinay"
                            ? "🤍 "
                            : ""}
                          {pin.display_name}
                        </p>
                        <p className="truncate text-[10px] text-muted-foreground">
                          {pin.place_label ||
                            `${pin.lat.toFixed(4)}, ${pin.lng.toFixed(4)}`}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removePin(pin.person_key)}
                      aria-label={dict.location.removePinBtn}
                      title={dict.location.removePinBtn}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-destructive cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Manual city / coordinates */}
        <div className="space-y-1.5 border-t border-border/75 pt-2.5">
          <p className="text-[11px] font-semibold text-foreground">
            {dict.location.manualTitle}
          </p>
          <form onSubmit={handleCitySearch} className="flex gap-1.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={dict.location.manualPlaceholder}
                className="min-h-[36px] rounded-xl pl-8 text-xs"
              />
            </div>
            <Button
              type="submit"
              variant="soft"
              size="sm"
              disabled={isSearching}
              className="min-h-[36px] px-3 text-xs"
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
              className="min-h-[34px] rounded-xl px-2 text-xs"
            />
            <Input
              type="number"
              step="any"
              value={manualLng}
              onChange={(e) => setManualLng(e.target.value)}
              placeholder="Lng"
              className="min-h-[34px] rounded-xl px-2 text-xs"
            />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              className="min-h-[34px] px-2 text-[10px]"
            >
              {dict.location.manualApplyCoords}
            </Button>
          </form>
        </div>

        {/* Utility row: Recenter + Nearby */}
        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRecenterSignal((n) => n + 1)}
            disabled={!coords}
            className="min-h-[34px] text-[11px]"
          >
            <LocateFixed className="h-3 w-3" />
            {dict.location.recenter}
          </Button>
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
              "inline-flex min-h-[34px] items-center justify-center gap-1 rounded-full border px-2 text-[11px] font-medium cursor-pointer disabled:opacity-50",
              showNearby
                ? "border-amber-gold bg-espresso text-ivory"
                : "border-border bg-paper text-foreground hover:bg-card"
            )}
          >
            {isLoadingNearby ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Compass className="h-3 w-3 text-amber-gold" />
            )}
            <span>Nearby</span>
          </button>
        </div>
      </aside>

      {/* Right Interactive Map Canvas */}
      <section className="relative flex min-h-[260px] flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-paper p-2 paper-shadow">
        <LeafletMap
          center={coords ? { lat: coords.lat, lng: coords.lng } : null}
          accuracy={coords?.accuracy ?? null}
          isLive={status === "active" && coords?.source === "gps"}
          recenterSignal={recenterSignal}
          fitRouteSignal={fitRouteSignal}
          nearbyPlaces={showNearby ? nearbyPlaces : []}
          sharedPins={sharedPins}
          routePoints={activeRoutePoints}
          routeMode={activeRouteMode}
          avatarUrls={avatars}
        />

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
