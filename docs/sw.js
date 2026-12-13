const cacheName="family-games-280371537288", assets=["app.js","art/0.webp","art/1.webp","art/2.webp","art/3.webp","art/4.webp","art/5.webp","art/6.webp","art/7.webp","art/8.webp","art/icon180.png","art/icon192.png","art/icon512.png","art/inter.woff2","art/maple.webp","art/portrait.webp","art/table.webp","index.html","manifest.webmanifest","style.css"]
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll(
        assets.map((path) => new Request(path, { cache: "reload" })),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith("family-games-") && k !== cacheName)
          await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    !url.href.startsWith(self.registration.scope)
  )
    return;
  const key = event.request.mode === "navigate" ? "index.html" : event.request;
  event.respondWith(
    caches
      .open(cacheName)
      .then(async (c) => (await c.match(key)) || fetch(event.request)),
  );
});
