export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/**
 * Great-circle Haversine distance in kilometers between two coordinates.
 */
export function haversineDistanceKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Generates smooth points along the shortest great-circle path (spherical interpolation)
 * between two locations on Earth.
 */
export function buildGreatCircleArc(
  a: LatLng,
  b: LatLng,
  segments = 48
): Array<[number, number]> {
  const dist = haversineDistanceKm(a, b);
  if (dist < 0.05) {
    return [
      [a.lat, a.lng],
      [b.lat, b.lng],
    ];
  }

  const lat1 = toRad(a.lat);
  const lng1 = toRad(a.lng);
  const lat2 = toRad(b.lat);
  const lng2 = toRad(b.lng);

  const d =
    2 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.pow(Math.sin((lat1 - lat2) / 2), 2) +
            Math.cos(lat1) *
              Math.cos(lat2) *
              Math.pow(Math.sin((lng1 - lng2) / 2), 2)
        )
      )
    );

  if (d === 0) {
    return [
      [a.lat, a.lng],
      [b.lat, b.lng],
    ];
  }

  const points: Array<[number, number]> = [];
  const sinD = Math.sin(d);
  for (let i = 0; i <= segments; i++) {
    const f = i / segments;
    const A = Math.sin((1 - f) * d) / sinD;
    const B = Math.sin(f * d) / sinD;

    const x =
      A * Math.cos(lat1) * Math.cos(lng1) + B * Math.cos(lat2) * Math.cos(lng2);
    const y =
      A * Math.cos(lat1) * Math.sin(lng1) + B * Math.cos(lat2) * Math.sin(lng2);
    const z = A * Math.sin(lat1) + B * Math.sin(lat2);

    const lat = toDeg(Math.atan2(z, Math.sqrt(x * x + y * y)));
    const lng = toDeg(Math.atan2(y, x));
    points.push([lat, lng]);
  }
  return points;
}

export function formatDistance(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  if (km < 100) {
    return `${km.toFixed(1)} km`;
  }
  return `${Math.round(km).toLocaleString("en-US")} km`;
}

export function estimateFlightDuration(km: number): string {
  // Typical cruising speed ~780 km/h + 30 min takeoff/landing overhead
  const totalMinutes = Math.max(15, Math.round((km / 780) * 60 + 30));
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hrs === 0) return `${mins}m`;
  return `${hrs}h ${mins}m`;
}

export function formatDurationSeconds(seconds: number): string {
  const totalMins = Math.max(1, Math.round(seconds / 60));
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs === 0) return `${mins}m`;
  return `${hrs}h ${mins}m`;
}

/**
 * Fetches shortest driving route via public OSRM when points are reasonably close.
 * Returns null if unreachable (e.g. ocean crossing), allowing clean fallback to great-circle arc.
 */
export async function fetchShortestRoadRoute(
  a: LatLng,
  b: LatLng
): Promise<{
  coordinates: Array<[number, number]>;
  distanceKm: number;
  durationSec: number;
} | null> {
  try {
    const airKm = haversineDistanceKm(a, b);
    if (airKm > 2500 || airKm < 0.05) return null;

    const url = `https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      code?: string;
      routes?: Array<{
        distance: number;
        duration: number;
        geometry?: { coordinates: Array<[number, number]> };
      }>;
    };
    const route = json.routes?.[0];
    if (!route?.geometry?.coordinates?.length) return null;

    return {
      coordinates: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      distanceKm: route.distance / 1000,
      durationSec: route.duration,
    };
  } catch {
    return null;
  }
}

export type AccuracyTier = "exact" | "good" | "approx" | "coarse" | "unknown";

export function getAccuracyTier(accuracy: number | null): AccuracyTier {
  if (accuracy === null || !Number.isFinite(accuracy) || accuracy <= 0) {
    return "unknown";
  }
  if (accuracy <= 25) return "exact";
  if (accuracy <= 100) return "good";
  if (accuracy <= 1000) return "approx";
  return "coarse";
}

export function formatAccuracy(accuracy: number | null): string {
  if (accuracy === null || !Number.isFinite(accuracy) || accuracy <= 0) {
    return "—";
  }
  if (accuracy < 1000) return `±${Math.round(accuracy)} m`;
  return `±${(accuracy / 1000).toFixed(1)} km`;
}

/**
 * Computes compass bearing in degrees [0..360) from point a to point b.
 */
export function computeBearingDeg(a: LatLng, b: LatLng): number {
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/**
 * Smart zoom level matching Google Maps / WhatsApp style based on GPS accuracy.
 */
export function zoomForAccuracy(accuracy: number | null): number {
  if (accuracy === null || !Number.isFinite(accuracy) || accuracy <= 0) {
    return 15;
  }
  if (accuracy <= 35) return 17;
  if (accuracy <= 100) return 16;
  if (accuracy <= 500) return 14;
  if (accuracy <= 2000) return 12;
  return 10;
}

export interface GpsFixSample {
  lat: number;
  lng: number;
  accuracy: number | null;
  timestampMs: number;
}

/**
 * Filters noisy GPS / cell-tower spikes like WhatsApp Live Location & Google Maps:
 * - Always accepts first fix or stale fix (>20s old).
 * - Rejects sudden low-accuracy jumps when we already have a sharp GPS fix.
 * - Rejects sub-3m stationary jitter unless accuracy meaningfully improves.
 */
export function shouldAcceptGpsFix(
  current: GpsFixSample | null,
  incoming: GpsFixSample
): boolean {
  if (!current) return true;

  const ageMs = incoming.timestampMs - current.timestampMs;
  const curAcc = current.accuracy ?? 999_999;
  const nextAcc = incoming.accuracy ?? 999_999;

  // Reject stale cached fixes older than current accepted fix
  if (ageMs < -1000) return false;

  // Always allow refresh if previous fix is getting old (>20s)
  if (ageMs > 20_000) return true;

  // Always accept sharp fixes (<= 35m) unless it's pure stationary jitter
  const movedMeters = haversineDistanceKm(current, incoming) * 1000;
  if (movedMeters < 3 && nextAcc >= curAcc * 0.85) {
    return false;
  }

  // Block noisy cell/Wi-Fi spikes when we already hold a sharper GPS lock
  if (curAcc <= 60 && nextAcc > Math.max(150, curAcc * 3)) {
    return false;
  }

  // Block absurd impossible speed teleports (> 60 m/s = ~216 km/h) when accuracy is mediocre
  if (ageMs > 0 && ageMs < 15_000 && nextAcc > 50) {
    const speedMps = movedMeters / (ageMs / 1000);
    if (speedMps > 60) return false;
  }

  return true;
}

export function formatRelativeAge(
  isoOrMs: string | number,
  lang: "id" | "en" | "tl",
  nowMs = Date.now()
): string {
  const ts = typeof isoOrMs === "number" ? isoOrMs : Date.parse(isoOrMs);
  if (!Number.isFinite(ts)) return "";
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 8) {
    return lang === "id" ? "Baru saja" : lang === "tl" ? "Ngayon lang" : "Just now";
  }
  if (diffSec < 60) {
    return lang === "id"
      ? `${diffSec} dtk lalu`
      : lang === "tl"
      ? `${diffSec} seg. ang nakalipas`
      : `${diffSec}s ago`;
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return lang === "id"
      ? `${diffMin} mnt lalu`
      : lang === "tl"
      ? `${diffMin} min. ang nakalipas`
      : `${diffMin}m ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return lang === "id"
      ? `${diffHr} jam lalu`
      : lang === "tl"
      ? `${diffHr} oras ang nakalipas`
      : `${diffHr}h ago`;
  }
  const diffDays = Math.floor(diffHr / 24);
  return lang === "id"
    ? `${diffDays} hari lalu`
    : lang === "tl"
    ? `${diffDays} araw ang nakalipas`
    : `${diffDays}d ago`;
}

/**
 * Concise reverse geocoding via OpenStreetMap Nominatim.
 * Callers must rate-limit (e.g. only when moved >40m and >=25s apart).
 */
export async function reverseGeocodeLabel(
  lat: number,
  lng: number,
  lang: "id" | "en" | "tl"
): Promise<string | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat.toFixed(6)
    )}&lon=${encodeURIComponent(lng.toFixed(6))}&zoom=17&accept-language=${lang}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      name?: string;
      display_name?: string;
      address?: {
        road?: string;
        neighbourhood?: string;
        suburb?: string;
        village?: string;
        city_district?: string;
        city?: string;
        town?: string;
        county?: string;
      };
    };
    const addr = data.address;
    if (addr) {
      const primary =
        addr.road || data.name || addr.neighbourhood || addr.village;
      const secondary =
        addr.suburb || addr.city_district || addr.city || addr.town || addr.county;
      if (primary && secondary && primary !== secondary) {
        return `${primary}, ${secondary}`.slice(0, 110);
      }
      if (primary || secondary) {
        return (primary || secondary || "").slice(0, 110);
      }
    }
    if (data.display_name) {
      return data.display_name.split(",").slice(0, 2).join(", ").trim().slice(0, 110);
    }
    return null;
  } catch {
    return null;
  }
}
