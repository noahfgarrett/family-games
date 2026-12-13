const release="9c11b550a607", cacheName="family-games-9c11b550a607", assets=["app.js?v=9c11b550a607","art/0.webp","art/1.webp","art/2.webp","art/3.webp","art/4.webp","art/5.webp","art/6.webp","art/7.webp","art/8.webp","art/icon180.png","art/icon192.png","art/icon512.png","art/inter.woff2","art/maple.webp","art/portrait.webp","art/table.webp","manifest.webmanifest","style.css?v=9c11b550a607"];
const scope = self.registration.scope;
const recoveryURL = new URL("update.html", scope);
const freshURL = new URL("./?update=" + release, scope).href;

self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      // Only activate once the shell and its matching assets are available offline.
      const html = await fetch(new URL("index.html?v=" + release, scope), {
        cache: "no-store",
      });
      if (
        !html.ok ||
        !(await html.clone().text()).includes("app.js?v=" + release)
      )
        throw new Error("Release is still publishing");
      await cache.addAll(
        assets.map((path) => new Request(path, { cache: "reload" })),
      );
      await cache.put("index.html", html);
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
      // The original worker answered *all* navigations with its old index.
      // Only refresh windows that explicitly opened the recovery link.
      const windows = await self.clients.matchAll({ type: "window" });
      // Awaiting navigation here would block the new worker’s own fetch handler.
      void Promise.allSettled(
        windows
          .filter((c) => new URL(c.url).pathname === recoveryURL.pathname)
          .map((c) => c.navigate(freshURL)),
      );
    })(),
  ),
);
async function openGame(request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const html = await fetch(request, {
      cache: "no-store",
      signal: controller.signal,
    });
    if (html.ok) return html;
  } catch {
  } finally {
    clearTimeout(timer);
  }
  return (await caches.open(cacheName)).match("index.html");
}
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(scope)) return;
  if (request.mode === "navigate") {
    if (new URL(request.url).pathname === recoveryURL.pathname) {
      event.respondWith(Response.redirect(freshURL));
    } else event.respondWith(openGame(request));
    return;
  }
  // Query strings are part of the key, so a new page cannot get an old bundle.
  event.respondWith(
    caches
      .open(cacheName)
      .then(async (cache) => (await cache.match(request)) || fetch(request)),
  );
});
