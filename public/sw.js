// Minimal safe service worker for standalone PWA installation.
// Does NOT cache private diary data, API responses, or signed media URLs.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Always let the network handle private authenticated requests.
});
