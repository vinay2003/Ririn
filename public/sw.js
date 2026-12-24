// Safe service worker for standalone PWA installation + offline shell ONLY.
// NEVER caches private diary data, API responses, or signed media URLs.
const OFFLINE_CACHE = "our-space-offline-v2";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== OFFLINE_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(async () => {
        const cache = await caches.open(OFFLINE_CACHE);
        return (await cache.match(OFFLINE_URL)) || Response.error();
      })
    );
  }
});

// Consent-based Web Push notifications (VAPID)
self.addEventListener("push", (event) => {
  let payload = {
    title: "Our Little Space 💛",
    body: "You have a warm new moment waiting inside.",
    url: "/",
    tag: "our-little-space",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object") {
        payload = {
          title: typeof parsed.title === "string" ? parsed.title.slice(0, 120) : payload.title,
          body: typeof parsed.body === "string" ? parsed.body.slice(0, 240) : payload.body,
          url: typeof parsed.url === "string" ? parsed.url : "/",
          tag: typeof parsed.tag === "string" ? parsed.tag.slice(0, 60) : payload.tag,
        };
      }
    } catch {
      const text = event.data.text();
      if (text) payload.body = text.slice(0, 240);
    }
  }

  // Only allow safe same-origin relative navigation targets.
  const safeUrl =
    payload.url.startsWith("/") && !payload.url.startsWith("//")
      ? payload.url
      : "/";

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/apple-icon",
      badge: "/icon",
      tag: payload.tag,
      renotify: true,
      data: { url: safeUrl },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawUrl = event.notification.data && event.notification.data.url;
  const targetPath =
    typeof rawUrl === "string" && rawUrl.startsWith("/") && !rawUrl.startsWith("//")
      ? rawUrl
      : "/";
  const fullUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url.startsWith(self.location.origin) && "focus" in client) {
            if ("navigate" in client && client.url !== fullUrl) {
              client.navigate(fullUrl);
            }
            return client.focus();
          }
        }
        return self.clients.openWindow(fullUrl);
      })
  );
});
