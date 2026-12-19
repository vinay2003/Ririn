"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { SharedLocationRow } from "@/lib/types";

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
  isLive: boolean;
  recenterSignal: number;
  fitRouteSignal: number;
  nearbyPlaces: NearbyPlace[];
  sharedPins: SharedLocationRow[];
  routePoints: Array<[number, number]>;
  routeMode: "air" | "road";
  avatarUrls: { vinay: string; ririn: string };
}

const DEFAULT_CENTER: [number, number] = [5.0, 95.0]; // Framed gracefully between India & Indonesia

function createSelfMarkerIcon(isLive: boolean) {
  const color = isLive ? "#c88f2e" : "#2b221d";
  return L.divIcon({
    className: "",
    html: `
      <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
        ${
          isLive
            ? `<span class="location-pulse-ring" style="position:absolute;inset:0;border-radius:9999px;background:rgba(200,143,46,0.38);"></span>`
            : ""
        }
        <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:${color};border:3px solid #fcf9f4;box-shadow:0 2px 8px rgba(43,34,29,0.45);"></span>
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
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
  avatarUrls: { vinay: string; ririn: string }
) {
  const lower = personKey.toLowerCase();
  const isRirin = lower === "ririn";
  const isVinay = lower === "vinay";
  const ring = isRirin ? "#eab848" : isVinay ? "#2b221d" : "#6e8b74";
  const bg = isRirin ? "#eab848" : isVinay ? "#2b221d" : "#6e8b74";
  const fg = isRirin ? "#2b221d" : "#fffaf2";
  const safeLabel = label.replace(/[<>&"]/g, "");
  const avatar = getAvatarUrl(personKey, avatarUrls);

  if (avatar) {
    return L.divIcon({
      className: "",
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);pointer-events:auto;">
          <div style="position:relative;width:54px;height:54px;display:flex;align-items:center;justify-content:center;">
            <span class="location-pulse-ring" style="position:absolute;inset:-3px;border-radius:9999px;background:${isRirin ? "rgba(234,184,72,0.42)" : "rgba(43,34,29,0.34)"};"></span>
            <img
              src="${avatar}"
              alt="${safeLabel}"
              style="position:relative;width:50px;height:50px;border-radius:9999px;object-fit:cover;object-position:center top;border:3px solid ${ring};box-shadow:0 6px 18px rgba(43,34,29,0.42);background:#fcf9f4;"
            />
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
          <span>📍</span>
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
  isLive,
  recenterSignal,
  fitRouteSignal,
  nearbyPlaces,
  sharedPins,
  routePoints,
  routeMode,
  avatarUrls,
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const placesLayerRef = useRef<L.LayerGroup | null>(null);
  const sharedLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const hasAutoFramed = useRef(false);

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: center ? [center.lat, center.lng] : DEFAULT_CENTER,
      zoom: center ? 14 : 4,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    placesLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    sharedLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
      placesLayerRef.current = null;
      sharedLayerRef.current = null;
      routeLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update self current marker + accuracy circle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !center) return;

    const latLng: [number, number] = [center.lat, center.lng];
    const icon = createSelfMarkerIcon(isLive);

    if (!markerRef.current) {
      markerRef.current = L.marker(latLng, { icon })
        .addTo(map)
        .bindPopup(
          `<strong>${isLive ? "Live GPS" : "Selected Location"}</strong><br/>${center.lat.toFixed(5)}, ${center.lng.toFixed(5)}`
        );
    } else {
      markerRef.current.setLatLng(latLng);
      markerRef.current.setIcon(icon);
      markerRef.current.setPopupContent(
        `<strong>${isLive ? "Live GPS" : "Selected Location"}</strong><br/>${center.lat.toFixed(5)}, ${center.lng.toFixed(5)}`
      );
    }

    if (accuracy && accuracy > 0) {
      const clampedRadius = Math.min(accuracy, 25000);
      if (!circleRef.current) {
        circleRef.current = L.circle(latLng, {
          radius: clampedRadius,
          color: "#c88f2e",
          weight: 1.5,
          fillColor: "#c88f2e",
          fillOpacity: 0.14,
        }).addTo(map);
      } else {
        circleRef.current.setLatLng(latLng);
        circleRef.current.setRadius(clampedRadius);
      }
    } else if (circleRef.current) {
      circleRef.current.remove();
      circleRef.current = null;
    }

    if (!hasAutoFramed.current && sharedPins.length < 2) {
      map.setView(latLng, 14, { animate: true });
      hasAutoFramed.current = true;
    }
  }, [accuracy, center, isLive, sharedPins.length]);

  // Draw all consented shared user pins (Vinay, Ririn, others)
  useEffect(() => {
    const layer = sharedLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.clearLayers();

    const bounds: Array<[number, number]> = [];
    for (const pin of sharedPins) {
      const icon = createPersonMarkerIcon(pin.person_key, pin.display_name, avatarUrls);
      const updated = new Date(pin.updated_at).toLocaleString();
      const avatar = getAvatarUrl(pin.person_key, avatarUrls);
      const safeName = pin.display_name.replace(/[<>&"]/g, "");
      const safePlace = (pin.place_label || "").replace(/[<>&"]/g, "");
      L.marker([pin.lat, pin.lng], { icon })
        .bindPopup(
          `<div style="display:flex;align-items:center;gap:10px;min-width:170px;">
            ${
              avatar
                ? `<img src="${avatar}" alt="${safeName}" style="width:42px;height:42px;border-radius:9999px;object-fit:cover;object-position:center top;border:2px solid ${
                    pin.person_key.toLowerCase() === "ririn" ? "#eab848" : "#2b221d"
                  };flex-shrink:0;" />`
                : ""
            }
            <div>
              <strong style="font-size:13px;">${safeName}</strong>${
                safePlace ? `<div style="font-size:11px;opacity:0.8">${safePlace}</div>` : ""
              }<div style="font-size:10px;opacity:0.7">${pin.lat.toFixed(
                4
              )}, ${pin.lng.toFixed(4)}</div><div style="font-size:10px;opacity:0.6">${updated}</div>
            </div>
          </div>`
        )
        .addTo(layer);
      bounds.push([pin.lat, pin.lng]);
    }

    if (!hasAutoFramed.current && bounds.length >= 2) {
      map.fitBounds(bounds, { padding: [64, 64], maxZoom: 14 });
      hasAutoFramed.current = true;
    } else if (!hasAutoFramed.current && bounds.length === 1) {
      map.setView(bounds[0], 11, { animate: true });
      hasAutoFramed.current = true;
    }
  }, [avatarUrls, sharedPins]);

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
    map.setView([center.lat, center.lng], Math.max(map.getZoom(), 14), {
      animate: true,
    });
  }, [center, recenterSignal]);

  // Explicit fit-route trigger (frame all shared pins + shortest path)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || fitRouteSignal === 0) return;
    const pts: Array<[number, number]> = sharedPins.map((p) => [p.lat, p.lng]);
    if (center) pts.push([center.lat, center.lng]);
    if (pts.length >= 2) {
      map.fitBounds(pts, { padding: [64, 64], maxZoom: 15 });
    } else if (pts.length === 1) {
      map.setView(pts[0], 13, { animate: true });
    }
  }, [center, fitRouteSignal, sharedPins]);

  // Update nearby place markers
  useEffect(() => {
    const layer = placesLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const icon = createPlaceIcon();
    for (const p of nearbyPlaces) {
      L.marker([p.lat, p.lng], { icon })
        .bindPopup(`<strong>${p.name}</strong><br/><span>${p.type}</span>`)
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
