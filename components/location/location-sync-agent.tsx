"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { saveSharedLocationAction } from "@/lib/actions/location";
import {
  haversineDistanceKm,
  shouldAcceptGpsFix,
  type GpsFixSample,
} from "@/lib/geo";

const SYNC_INTERVAL_MS = 35_000;
const MOVE_SYNC_MIN_GAP_MS = 15_000;
const MOVE_SYNC_METERS = 25;
const PREF_KEY = "ririn_loc_auto_share";
const ID_KEY = "ririn_loc_identity";
const CUSTOM_NAME_KEY = "ririn_loc_custom_name";

/**
 * Lightweight app-wide high-accuracy location sync agent.
 * Pauses on /location where LocationView runs its dedicated real-time live tracker,
 * so coarse updates never overwrite exact walking GPS positions.
 */
export function LocationSyncAgent({
  defaultPerson,
}: {
  defaultPerson: "vinay" | "ririn";
}) {
  const pathname = usePathname();
  const watchIdRef = useRef<number | null>(null);
  const lastPushRef = useRef<number>(0);
  const lastFixRef = useRef<GpsFixSample | null>(null);

  useEffect(() => {
    // Let /location own high-accuracy real-time tracking exclusively
    if (pathname === "/location") {
      return;
    }

    if (
      typeof window === "undefined" ||
      typeof navigator === "undefined" ||
      !("geolocation" in navigator)
    ) {
      return;
    }

    const isSecure =
      window.isSecureContext ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    if (!isSecure) return;

    const getIdentity = () => {
      try {
        const savedId = localStorage.getItem(ID_KEY);
        const savedCustom = (localStorage.getItem(CUSTOM_NAME_KEY) ?? "").trim();
        if (savedId === "custom" && savedCustom) {
          return {
            person_key: savedCustom.toLowerCase().replace(/[^a-z0-9_-]/g, "_"),
            display_name: savedCustom,
          };
        }
      } catch {
        // Ignore storage errors
      }
      return {
        person_key: defaultPerson,
        display_name: defaultPerson === "ririn" ? "Ririn" : "Vinay",
      };
    };

    const isAutoEnabled = () => {
      try {
        return localStorage.getItem(PREF_KEY) !== "0";
      } catch {
        return true;
      }
    };

    const stopWatch = () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };

    const startWatch = () => {
      if (document.hidden || !isAutoEnabled() || watchIdRef.current !== null) {
        return;
      }

      // Only start silently if permission is already "granted" (avoids surprise popup on Home/Diary!)
      const begin = () => {
        if (document.hidden || !isAutoEnabled() || watchIdRef.current !== null) {
          return;
        }
        watchIdRef.current = navigator.geolocation.watchPosition(
          (pos) => {
            if (!isAutoEnabled() || document.hidden) return;
            const incoming: GpsFixSample = {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: Number.isFinite(pos.coords.accuracy)
                ? pos.coords.accuracy
                : null,
              timestampMs: Number.isFinite(pos.timestamp)
                ? pos.timestamp
                : Date.now(),
            };

            if (!shouldAcceptGpsFix(lastFixRef.current, incoming)) {
              return;
            }

            const prev = lastFixRef.current;
            const movedMeters = prev
              ? haversineDistanceKm(prev, incoming) * 1000
              : Infinity;
            lastFixRef.current = incoming;

            const now = Date.now();
            const elapsed = now - lastPushRef.current;
            const shouldPush =
              elapsed >= SYNC_INTERVAL_MS ||
              (movedMeters >= MOVE_SYNC_METERS && elapsed >= MOVE_SYNC_MIN_GAP_MS);
            if (!shouldPush) return;

            lastPushRef.current = now;
            const who = getIdentity();
            void saveSharedLocationAction({
              person_key: who.person_key,
              display_name: who.display_name,
              lat: incoming.lat,
              lng: incoming.lng,
              accuracy: incoming.accuracy,
              place_label: "",
            });
          },
          (err) => {
            // Stop only when permission is explicitly revoked; allow transient GPS timeouts to retry
            if (err.code === err.PERMISSION_DENIED) {
              stopWatch();
            }
          },
          { enableHighAccuracy: true, maximumAge: 5_000, timeout: 25_000 }
        );
      };

      if ("permissions" in navigator && typeof navigator.permissions.query === "function") {
        navigator.permissions
          .query({ name: "geolocation" as PermissionName })
          .then((status) => {
            if (status.state === "granted") {
              begin();
            }
          })
          .catch(() => {
            // Skip silent auto-watch if Permissions API unsupported
          });
      }
    };

    const onVisibility = () => {
      if (document.hidden) stopWatch();
      else startWatch();
    };

    const onPrefChange = () => {
      if (!isAutoEnabled()) stopWatch();
      else {
        lastPushRef.current = 0;
        startWatch();
      }
    };

    startWatch();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("ririn:location-pref-change", onPrefChange);

    return () => {
      stopWatch();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("ririn:location-pref-change", onPrefChange);
    };
  }, [defaultPerson, pathname]);

  return null;
}
