const CACHE_NAME = "pasarap-journey-v1";
const APP_SHELL = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/Pasarap%20Journey%20Fitness%20Icon.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith("pasarap-journey-") && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Never cache authenticated API, database, or Supabase function responses.
  if (url.hostname.includes("supabase.co") || url.pathname.includes("/auth/") || url.pathname.includes("/rest/") || url.pathname.includes("/functions/")) return;

  // HTML uses network-first so users receive the latest deployed app.
  if (url.origin === self.location.origin && (url.pathname === "/" || url.pathname.endsWith(".html"))) {
    event.respondWith(
      fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(async () => (await caches.match(request)) || (await caches.match("/index.html")))
    );
    return;
  }

  // Cache static assets and third-party libraries after first successful load.
  if (request.destination === "script" || request.destination === "style" || request.destination === "font" || request.destination === "image" || url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then(cached => {
        const network = fetch(request).then(response => {
          if (response && (response.ok || response.type === "opaque")) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        });
        return cached || network.catch(() => new Response("", { status: 503, statusText: "Offline asset unavailable" }));
      })
    );
  }
});
