"use client";

import React, { useEffect, useState } from "react";
import { Bell, BellOff, Loader2, Send, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

interface PushStatusState {
  loading: boolean;
  supported: boolean;
  configured: boolean;
  publicKey: string;
  subscribedCount: number;
  thisDeviceSubscribed: boolean;
  permission: NotificationPermission | "unsupported";
}

export function PushSettingsPanel() {
  const { lang } = useLanguage();
  const isId = lang === "id";

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<PushStatusState>({
    loading: true,
    supported: true,
    configured: false,
    publicKey: "",
    subscribedCount: 0,
    thisDeviceSubscribed: false,
    permission: "default",
  });

  useEffect(() => {
    let active = true;
    async function load() {
      const supported =
        typeof window !== "undefined" &&
        "serviceWorker" in navigator &&
        "PushManager" in window &&
        "Notification" in window;

      try {
        const res = await fetch("/api/push/subscribe", { cache: "no-store" });
        const json = res.ok
          ? ((await res.json()) as {
              configured?: boolean;
              publicKey?: string;
              subscribedCount?: number;
            })
          : {};

        let thisDeviceSubscribed = false;
        if (supported) {
          const reg = await navigator.serviceWorker.getRegistration();
          const sub = reg ? await reg.pushManager.getSubscription() : null;
          thisDeviceSubscribed = Boolean(sub);
        }

        if (!active) return;
        setStatus({
          loading: false,
          supported,
          configured: Boolean(json.configured),
          publicKey: json.publicKey ?? "",
          subscribedCount: json.subscribedCount ?? 0,
          thisDeviceSubscribed,
          permission: supported ? Notification.permission : "unsupported",
        });
      } catch {
        if (!active) return;
        setStatus((p) => ({ ...p, loading: false, supported }));
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const handleEnable = async () => {
    if (!status.supported || !status.configured || !status.publicKey) return;
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus((p) => ({ ...p, permission }));
        toast.error(
          isId
            ? "Izin notifikasi ditolak oleh browser."
            : "Notification permission was denied."
        );
        return;
      }

      const reg =
        (await navigator.serviceWorker.getRegistration()) ||
        (await navigator.serviceWorker.register("/sw.js"));
      await navigator.serviceWorker.ready;

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(status.publicKey),
        });
      }

      const saveRes = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });

      if (!saveRes.ok) {
        throw new Error("Failed to save subscription");
      }

      setStatus((p) => ({
        ...p,
        permission,
        thisDeviceSubscribed: true,
        subscribedCount: Math.max(1, p.subscribedCount + (p.thisDeviceSubscribed ? 0 : 1)),
      }));
      toast.success(
        isId
          ? "Notifikasi layar kunci aktif! 🔔"
          : "Lock-screen alerts enabled! 🔔"
      );
    } catch {
      toast.error(
        isId
          ? "Gagal mengaktifkan notifikasi di perangkat ini."
          : "Could not enable push alerts on this device."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      const endpoint = sub?.endpoint;
      if (sub) await sub.unsubscribe();

      await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(endpoint ? { endpoint } : {}),
      });

      setStatus((p) => ({
        ...p,
        thisDeviceSubscribed: false,
        subscribedCount: Math.max(0, p.subscribedCount - 1),
      }));
      toast.success(
        isId ? "Notifikasi dimatikan untuk perangkat ini." : "Push alerts turned off."
      );
    } catch {
      toast.error(isId ? "Gagal mematikan notifikasi." : "Could not disable alerts.");
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      if (res.status === 503) {
        toast.error(
          isId
            ? "Kunci VAPID belum dipasang di server."
            : "VAPID keys are not configured yet on the server."
        );
        return;
      }
      if (!res.ok) throw new Error("Test failed");
      const json = (await res.json()) as { sent?: number };
      if ((json.sent ?? 0) === 0) {
        toast.info(
          isId
            ? "Aktifkan dulu notifikasi di perangkat ini ya."
            : "Enable alerts on this device first to receive the test."
        );
      } else {
        toast.success(
          isId
            ? "Notifikasi percobaan terkirim! 💛"
            : "Test notification sent! 💛"
        );
      }
    } catch {
      toast.error(isId ? "Gagal mengirim tes." : "Could not send test alert.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2.5 rounded-2xl border border-border bg-paper-cream/70 p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="inline-flex items-center gap-1.5 font-serif text-sm font-semibold text-foreground">
            <Bell className="h-4 w-4 text-amber-gold" />
            {isId ? "Notifikasi Layar Kunci" : "Lock-Screen Push Alerts"}
          </h3>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {isId
              ? "Terima notif saat pasangan mengirim Pulse 💛 atau kejutan baru (berdasarkan izin)."
              : "Get gentle phone alerts for new Thinking of You pulses & surprises (consent-based)."}
          </p>
        </div>
        {status.thisDeviceSubscribed && (
          <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
            ON
          </span>
        )}
      </div>

      {status.loading ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {isId ? "Memeriksa status..." : "Checking alert status..."}
        </div>
      ) : !status.supported ? (
        <p className="flex items-start gap-1.5 rounded-xl bg-muted/60 p-2.5 text-[11px] text-muted-foreground">
          <Smartphone className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {isId
            ? "Di iPhone, tambahkan app ini ke Layar Utama (Add to Home Screen) terlebih dahulu untuk notifikasi layar kunci."
            : "On iPhone, add this app to your Home Screen first to enable lock-screen Web Push."}
        </p>
      ) : !status.configured ? (
        <div className="space-y-1.5 rounded-xl border border-amber-gold/35 bg-amber-gold/10 p-2.5 text-[11px] text-foreground/90">
          <p className="font-semibold">
            {isId
              ? "Kunci VAPID belum dikonfigurasi di server"
              : "One-time server setup needed (VAPID keys)"}
          </p>
          <p className="text-muted-foreground">
            {isId ? "Jalankan di terminal lalu simpan di Vercel & .env.local:" : "Run locally and add to Vercel & .env.local:"}
          </p>
          <code className="block overflow-x-auto rounded-lg bg-[#1c1614] px-2.5 py-1.5 text-[10.5px] text-[#faf6f0]">
            npx web-push generate-vapid-keys
          </code>
          <p className="text-[10.5px] text-muted-foreground">
            Env: <code>NEXT_PUBLIC_VAPID_PUBLIC_KEY</code>,{" "}
            <code>VAPID_PRIVATE_KEY</code>
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {status.thisDeviceSubscribed ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={handleTest}
                className="rounded-full text-xs"
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                {isId ? "Kirim Tes" : "Send Test"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={handleDisable}
                className="rounded-full text-xs text-muted-foreground hover:text-rose-600"
              >
                <BellOff className="h-3.5 w-3.5" />
                {isId ? "Matikan" : "Disable"}
              </Button>
            </>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={handleEnable}
              className="rounded-full bg-[#2c2420] text-xs text-[#faf6f0] hover:bg-[#3d322c]"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Bell className="h-3.5 w-3.5" />
              )}
              {isId ? "Aktifkan Notifikasi" : "Enable Lock-Screen Alerts"}
            </Button>
          )}
          {status.subscribedCount > 0 && (
            <span className="text-[10.5px] text-muted-foreground">
              {status.subscribedCount}{" "}
              {isId ? "perangkat aktif" : status.subscribedCount === 1 ? "device" : "devices"}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
