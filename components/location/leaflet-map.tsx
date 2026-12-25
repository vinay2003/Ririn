"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { SharedLocationRow } from "@/lib/types";
import { formatAccuracy, formatRelativeAge, zoomForAccuracy } from "@/lib/geo";
import { escapeHtml, isSafeHttpUrl } from "@/lib/security";

function safeAvatarSrc(raw: string | null): string | null {
  if (!raw) return null;
  if (raw.startsWith("/") && !raw.startsWith("//")) return escapeHtml(raw);
  return isSafeHttpUrl(raw) ? escapeHtml(raw) : null;
}

export interface NearbyPlace {
  id: number;
  name: string;
  type: string;
  lat: number;
  lng: number;
}

interface LeafletMapProps {
  center: { lat: number; lng: number } | null;
  accuracy: number | null;
  heading: number | null;
  isLive: boolean;
  followMe: boolean;
  onUserInteract?: () => void;
  recenterSignal: number;
  fitRouteSignal: number;
  trailPoints: Array<[number, number]>;
  nearbyPlaces: NearbyPlace[];
  sharedPins: SharedLocationRow[];
  routePoints: Array<[number, number]>;
  routeMode: "air" | "road";
  avatarUrls: { vinay: string; ririn: string };
  lang: "id" | "en" | "tl";
}

const DEFAULT_CENTER: [number, number] = [5.0, 95.0]; // Framed gracefully between India & Indonesia

function animateMarkerTo(
  marker: L.Marker,
  to: [number, number],
  durationMs = 650,
  onStart?: (cancel: () => void) => void
) {
  const prefersReduced =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const from = marker.getLatLng();
  const distLat = to[0] - from.lat;
  const distLng = to[1] - from.lng;

  if (
    prefersReduced ||
    (Math.abs(distLat) < 0.000002 && Math.abs(distLng) < 0.000002) ||
    Math.abs(distLat) > 0.5 ||
    Math.abs(distLng) > 0.5
  ) {
    marker.setLatLng(to);
    return;
  }

  let frameId = 0;
  const start = performance.now();
  const cancel = () => {
    if (frameId) cancelAnimationFrame(frameId);
  };
  onStart?.(cancel);

  const step = (now: number) => {
    const t = Math.min(1, (now - start) / durationMs);
    // Ease-out cubic for silky Google Maps glide
    const eased = 1 - Math.pow(1 - t, 3);
    marker.setLatLng([from.lat + distLat * eased, from.lng + distLng * eased]);
    if (t < 1) {
      frameId = requestAnimationFrame(step);
    }
  };
  frameId = requestAnimationFrame(step);
}

function createSelfMarkerIcon(isLive: boolean, heading: number | null) {
  const dotColor = isLive ? "#2563eb" : "#2b221d";
  const ringColor = isLive ? "rgba(37,99,235,0.28)" : "rgba(43,34,29,0.22)";
  const hasHeading = heading !== null && Number.isFinite(heading);
  const coneHtml =
    isLive && hasHeading
      ? `<div style="position:absolute;left:50%;top:50%;width:52px;height:52px;transform:translate(-50%,-50%) rotate(${Math.round(
          heading!
        )}deg);pointer-events:none;">
           <div style="width:0;height:0;margin:0 auto;border-left:16px solid transparent;border-right:16px solid transparent;border-bottom:28px solid rgba(37,99,235,0.24);transform:translateY(-2px);filter:blur(0.5px);"></div>
         </div>`
      : "";

  return L.divIcon({
    className: "",
    html: `
      <div style="position:relative;width:32px;height:32px;display:flex;align-items:center;justify-content:center;">
        ${coneHtml}
        ${
          isLive
            ? `<span class="location-pulse-ring" style="position:absolute;inset:0;border-radius:9999px;background:${ringColor};"></span>`
            : ""
        }
        <span style="position:relative;width:15px;height:15px;border-radius:9999px;background:${dotColor};border:3px solid #ffffff;box-shadow:0 2px 10px rgba(0,0,0,0.42);"></span>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

function getAvatarUrl(
  personKey: string,
  avatarUrls: { vinay: string; ririn: string }
): string | null {
  const lower = personKey.toLowerCase();
  if (lower === "vinay" && avatarUrls.vinay) return avatarUrls.vinay;
  if (lower === "ririn" && avatarUrls.ririn) return avatarUrls.ririn;
  return null;
}

function createPersonMarkerIcon(
  personKey: string,
  label: string,
  avatarUrls: { vinay: string; ririn: string },
  isRecentlyLive: boolean
) {
  const lower = personKey.toLowerCase();
  const isRirin = lower === "ririn";
  const isVinay = lower === "vinay";
  const ring = isRirin ? "#eab848" : isVinay ? "#2b221d" : "#6e8b74";
  const bg = isRirin ? "#eab848" : isVinay ? "#2b221d" : "#6e8b74";
  const fg = isRirin ? "#2b221d" : "#fffaf2";
  const safeLabel = escapeHtml(label);
  const avatar = safeAvatarSrc(getAvatarUrl(personKey, avatarUrls));
  const statusDotColor = isRecentlyLive ? "#10b981" : "#c88f2e";

  if (avatar) {
    return L.divIcon({
      className: "",
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);pointer-events:auto;">
          <div style="position:relative;width:54px;height:54px;display:flex;align-items:center;justify-content:center;">
            ${
              isRecentlyLive
                ? `<span class="location-pulse-ring" style="position:absolute;inset:-3px;border-radius:9999px;background:${
                    isRirin ? "rgba(234,184,72,0.42)" : "rgba(43,34,29,0.34)"
                  };"></span>`
                : ""
            }
            <img
              src="${avatar}"
              alt="${safeLabel}"
              style="position:relative;width:50px;height:50px;border-radius:9999px;object-fit:cover;object-position:center top;border:3px solid ${ring};box-shadow:0 6px 18px rgba(43,34,29,0.42);background:#fcf9f4;"
            />
            <span style="position:absolute;right:1px;bottom:1px;width:12px;height:12px;border-radius:9999px;background:${statusDotColor};border:2px solid #fcf9f4;box-shadow:0 1px 4px rgba(0,0,0,0.3);"></span>
          </div>
          <div style="margin-top:2px;padding:1px 8px;border-radius:9999px;background:${bg};color:${fg};font-size:10px;font-weight:700;border:1.5px solid #fcf9f4;box-shadow:0 2px 8px rgba(43,34,29,0.32);white-space:nowrap;">
            ${isRirin ? "💛 " : "🤍 "}${safeLabel}
          </div>
          <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid ${bg};margin-top:-1px;"></div>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
  }

  return L.divIcon({
    className: "",
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);pointer-events:auto;">
        <div style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:9999px;background:${bg};color:${fg};font-size:11px;font-weight:700;border:2px solid #fcf9f4;box-shadow:0 4px 12px rgba(43,34,29,0.35);white-space:nowrap;">
          <span style="width:7px;height:7px;border-radius:9999px;background:${statusDotColor};"></span>
          <span>${safeLabel}</span>
        </div>
        <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid ${bg};margin-top:-1px;"></div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createPlaceIcon() {
  return L.divIcon({
    className: "",
    html: `<span style="display:block;width:10px;height:10px;border-radius:9999px;background:#746356;border:2px solid #fcf9f4;box-shadow:0 1px 4px rgba(43,34,29,0.35);"></span>`,
    iconSize: [10, 10],
    iconAnchor: [5, 5],
  });
}

export default function LeafletMap({
  center,
  accuracy,
  heading,
  isLive,
  followMe,
  onUserInteract,
  recenterSignal,
  fitRouteSignal,
  trailPoints,
  nearbyPlaces,
  sharedPins,
  routePoints,
  routeMode,
  avatarUrls,
  lang,
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const cancelSelfAnimRef = useRef<(() => void) | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const trailRef = useRef<L.Polyline | null>(null);
  const placesLayerRef = useRef<L.LayerGroup | null>(null);
  const sharedLayerRef = useRef<L.LayerGroup | null>(null);
  const sharedMarkersRef = useRef<
    Map<string, { marker: L.Marker; liveState: boolean; cancelAnim?: () => void }>
  >(new Map());
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const hasAutoFramed = useRef(false);
  const hasZoomedToSharp = useRef(false);
  const onUserInteractRef = useRef(onUserInteract);

  useEffect(() => {
    onUserInteractRef.current = onUserInteract;
  }, [onUserInteract]);

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: center ? [center.lat, center.lng] : DEFAULT_CENTER,
      zoom: center ? zoomForAccuracy(accuracy) : 4,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    placesLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    sharedLayerRef.current = L.layerGroup().addTo(map);

    // Pause follow-me cleanly when user drags the map manually
    map.on("dragstart", () => {
      onUserInteractRef.current?.();
    });

    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(el);

    const markersCache = sharedMarkersRef.current;
    return () => {
      cancelSelfAnimRef.current?.();
      for (const entry of markersCache.values()) {
        entry.cancelAnim?.();
      }
      markersCache.clear();
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
      trailRef.current = null;
      placesLayerRef.current = null;
      sharedLayerRef.current = null;
      routeLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update self live blue dot + heading cone + accuracy circle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !center) return;

    const latLng: [number, number] = [center.lat, center.lng];
    const icon = createSelfMarkerIcon(isLive, heading);
    const popupHtml = `<strong>${isLive ? "Live GPS" : "Selected Location"}</strong><br/>${center.lat.toFixed(
      5
    )}, ${center.lng.toFixed(5)}<br/><span style="opacity:0.75">${
      accuracy ? `Accuracy: ${formatAccuracy(accuracy)}` : ""
    }</span>`;

    if (!markerRef.current) {
      markerRef.current = L.marker(latLng, { icon, zIndexOffset: 500 })
        .addTo(map)
        .bindPopup(popupHtml);
    } else {
      cancelSelfAnimRef.current?.();
      animateMarkerTo(markerRef.current, latLng, 650, (cancel) => {
        cancelSelfAnimRef.current = cancel;
      });
      markerRef.current.setIcon(icon);
      markerRef.current.setPopupContent(popupHtml);
    }

    if (accuracy && accuracy > 0) {
      const clampedRadius = Math.min(accuracy, 25000);
      const circleColor = isLive ? "#2563eb" : "#c88f2e";
      if (!circleRef.current) {
        circleRef.current = L.circle(latLng, {
          radius: clampedRadius,
          color: circleColor,
          weight: 1.5,
          fillColor: circleColor,
          fillOpacity: 0.12,
        }).addTo(map);
      } else {
        circleRef.current.setLatLng(latLng);
        circleRef.current.setRadius(clampedRadius);
        circleRef.current.setStyle({
          color: circleColor,
          fillColor: circleColor,
        });
      }
    } else if (circleRef.current) {
      circleRef.current.remove();
      circleRef.current = null;
    }

    const desiredZoom = zoomForAccuracy(accuracy);
    if (!hasAutoFramed.current && sharedPins.length < 2) {
      map.setView(latLng, desiredZoom, { animate: true });
      hasAutoFramed.current = true;
      if (accuracy !== null && accuracy <= 50) hasZoomedToSharp.current = true;
    } else if (
      followMe &&
      !hasZoomedToSharp.current &&
      accuracy !== null &&
      accuracy <= 50
    ) {
      // Once GPS transitions from coarse Wi-Fi to sharp satellite lock, zoom in like Google Maps
      map.setView(latLng, Math.max(map.getZoom(), 17), { animate: true });
      hasZoomedToSharp.current = true;
    } else if (followMe) {
      map.panTo(latLng, { animate: true, duration: 0.55 });
    }
  }, [accuracy, center, followMe, heading, isLive, sharedPins.length]);

  // Draw walking breadcrumb trail behind live dot
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (trailPoints.length < 2) {
      if (trailRef.current) {
        trailRef.current.remove();
        trailRef.current = null;
      }
      return;
    }

    if (!trailRef.current) {
      trailRef.current = L.polyline(trailPoints, {
        color: "#2563eb",
        weight: 3.5,
        opacity: 0.65,
        lineCap: "round",
        lineJoin: "round",
      }).addTo(map);
    } else {
      trailRef.current.setLatLngs(trailPoints);
    }
  }, [trailPoints]);

  // Update shared avatar pins IN PLACE so images never flicker & pins glide smoothly
  useEffect(() => {
    const layer = sharedLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;

    const cache = sharedMarkersRef.current;
    const activeKeys = new Set<string>();
    const bounds: Array<[number, number]> = [];
    const nowMs = Date.now();

    for (const pin of sharedPins) {
      activeKeys.add(pin.person_key);
      const updatedMs = Date.parse(pin.updated_at);
      const isRecentlyLive =
        Number.isFinite(updatedMs) && nowMs - updatedMs < 2 * 60 * 1000;
      const relativeAge = formatRelativeAge(pin.updated_at, lang, nowMs);
      const avatar = safeAvatarSrc(getAvatarUrl(pin.person_key, avatarUrls));
      const safeName = escapeHtml(pin.display_name);
      const safePlace = escapeHtml(pin.place_label || "");
      const popupHtml = `<div style="display:flex;align-items:center;gap:10px;min-width:185px;">
        ${
          avatar
            ? `<img src="${avatar}" alt="${safeName}" style="width:42px;height:42px;border-radius:9999px;object-fit:cover;object-position:center top;border:2px solid ${
                pin.person_key.toLowerCase() === "ririn" ? "#eab848" : "#2b221d"
              };flex-shrink:0;" />`
            : ""
        }
        <div>
          <strong style="font-size:13px;">${safeName}</strong>${
            safePlace
              ? `<div style="font-size:11px;opacity:0.85">${safePlace}</div>`
              : ""
          }<div style="font-size:10px;opacity:0.7">${pin.lat.toFixed(
            5
          )}, ${pin.lng.toFixed(5)}${
            pin.accuracy ? ` · ${formatAccuracy(pin.accuracy)}` : ""
          }</div><div style="font-size:10px;color:${
            isRecentlyLive ? "#059669" : "#9a6f20"
          };font-weight:600">${
            isRecentlyLive ? "● " : ""
          }${relativeAge}</div>
        </div>
      </div>`;

      const existing = cache.get(pin.person_key);
      if (existing) {
        existing.cancelAnim?.();
        animateMarkerTo(existing.marker, [pin.lat, pin.lng], 750, (cancel) => {
          existing.cancelAnim = cancel;
        });
        if (existing.liveState !== isRecentlyLive) {
          existing.marker.setIcon(
            createPersonMarkerIcon(
              pin.person_key,
              pin.display_name,
              avatarUrls,
              isRecentlyLive
            )
          );
          existing.liveState = isRecentlyLive;
        }
        existing.marker.setPopupContent(popupHtml);
      } else {
        const icon = createPersonMarkerIcon(
          pin.person_key,
          pin.display_name,
          avatarUrls,
          isRecentlyLive
        );
        const marker = L.marker([pin.lat, pin.lng], {
          icon,
          zIndexOffset: 400,
        })
          .bindPopup(popupHtml)
          .addTo(layer);
        cache.set(pin.person_key, { marker, liveState: isRecentlyLive });
      }
      bounds.push([pin.lat, pin.lng]);
    }

    // Remove deleted pins cleanly
    for (const [key, entry] of cache.entries()) {
      if (!activeKeys.has(key)) {
        entry.cancelAnim?.();
        layer.removeLayer(entry.marker);
        cache.delete(key);
      }
    }

    if (!hasAutoFramed.current && bounds.length >= 2) {
      map.fitBounds(bounds, { padding: [64, 64], maxZoom: 16 });
      hasAutoFramed.current = true;
    } else if (!hasAutoFramed.current && bounds.length === 1) {
      map.setView(bounds[0], zoomForAccuracy(sharedPins[0]?.accuracy ?? null), {
        animate: true,
      });
      hasAutoFramed.current = true;
    }
  }, [avatarUrls, lang, sharedPins]);

  // Draw shortest connecting route (curved great-circle air arc OR OSRM road route)
  useEffect(() => {
    const layer = routeLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (routePoints.length < 2) return;

    // Soft outer glow
    L.polyline(routePoints, {
      color: "#eab848",
      weight: routeMode === "road" ? 7 : 5,
      opacity: 0.25,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(layer);

    // Crisp dashed (air) or solid (road) shortest path
    L.polyline(routePoints, {
      color: routeMode === "road" ? "#c88f2e" : "#2b221d",
      weight: routeMode === "road" ? 3.5 : 2.5,
      opacity: 0.85,
      dashArray: routeMode === "road" ? undefined : "7 8",
      lineCap: "round",
      lineJoin: "round",
    }).addTo(layer);
  }, [routeMode, routePoints]);

  // Explicit recenter trigger
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !center || recenterSignal === 0) return;
    map.setView(
      [center.lat, center.lng],
      Math.max(map.getZoom(), zoomForAccuracy(accuracy)),
      { animate: true }
    );
  }, [accuracy, center, recenterSignal]);

  // Explicit fit-route trigger (frame all shared pins + shortest path)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || fitRouteSignal === 0) return;
    const pts: Array<[number, number]> = sharedPins.map((p) => [p.lat, p.lng]);
    if (center) pts.push([center.lat, center.lng]);
    if (pts.length >= 2) {
      map.fitBounds(pts, { padding: [64, 64], maxZoom: 17 });
    } else if (pts.length === 1) {
      map.setView(pts[0], zoomForAccuracy(accuracy), { animate: true });
    }
  }, [accuracy, center, fitRouteSignal, sharedPins]);

  // Update nearby place markers
  useEffect(() => {
    const layer = placesLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const icon = createPlaceIcon();
    for (const p of nearbyPlaces) {
      L.marker([p.lat, p.lng], { icon })
        .bindPopup(
          `<strong>${escapeHtml(p.name)}</strong><br/><span>${escapeHtml(
            p.type
          )}</span>`
        )
        .addTo(layer);
    }
  }, [nearbyPlaces]);

  return (
    <div
      ref={containerRef}
      className="h-full min-h-[260px] w-full rounded-2xl overflow-hidden"
    />
  );
}
