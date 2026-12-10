/* Static-asset cache only.
   Documents and navigations are not intercepted (network-only, no stale HTML shell).
   Cross-origin requests, including YouTube, are not intercepted. */
const CACHE_VERSION = "clip-tiw-m2-static-v4";
const PRECACHE = [
  "/icons/a9-favicon-32.png?v=4",
  "/icons/a9-icon-192.png?v=4",
  "/icons/a9-icon-512.png?v=4",
  "/icons/a9-icon-maskable-192.png?v=4",
  "/icons/a9-icon-maskable-512.png?v=4",
  "/icons/a9-apple-touch-icon.png?v=4",
  "/manifest.json?v=4",
];
const STATIC_DESTINATIONS = new Set(["script", "style", "image", "font", "manifest"]);

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(PRECACHE)),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  if (request.mode === "navigate" || request.destination === "document") return;

  const accept = request.headers.get("accept") || "";
  if (accept.includes("text/html")) return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js") return;
  if (!STATIC_DESTINATIONS.has(request.destination)) return;

  event.respondWith(networkFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE_VERSION);
  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === "basic") {
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw error;
  }
}
