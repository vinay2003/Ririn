"use client";

import { useEffect, useRef } from "react";
import { saveSharedLocationAction } from "@/lib/actions/location";

const SYNC_INTERVAL_MS = 60_000; // battery-friendly 1 min while app is open
const PREF_KEY = "ririn_loc_auto_share";
const ID_KEY = "ririn_loc_identity";
const CUSTOM_NAME_KEY = "ririn_loc_custom_name";

/**
 * Lightweight app-wide location sync agent.
 * Once the user grants browser location permission and leaves Auto-Share ON,
 * keeps their live pin updated across /, /diary, /gallery, and /location while
 * the app is open in the foreground. Pauses cleanly when tab is hidden or user turns OFF.
 */
export function LocationSyncAgent({
  defaultPerson,
}: {
  defaultPerson: "vinay" | "ririn";
}) {
  const watchIdRef = useRef<number | null>(null);
  const lastPushRef = useRef<number>(0);

  useEffect(() => {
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
            const now = Date.now();
            if (now - lastPushRef.current < SYNC_INTERVAL_MS) return;
            lastPushRef.current = now;

            const who = getIdentity();
            void saveSharedLocationAction({
              person_key: who.person_key,
              display_name: who.display_name,
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: Number.isFinite(pos.coords.accuracy)
                ? pos.coords.accuracy
                : null,
              place_label: "",
            });
          },
          () => {
            // Permission denied or unavailable — stop quietly until user visits /location
            stopWatch();
          },
          { enableHighAccuracy: false, maximumAge: 30_000, timeout: 15_000 }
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
  }, [defaultPerson]);

  return null;
}
