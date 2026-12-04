const CACHE_PREFIX = "aio-shell-";
const CACHE_VERSION = 25;
const CACHE_NAME = `${CACHE_PREFIX}v${CACHE_VERSION}`;
// CACHE_VERSION보다 낮은 판의 정확한 이름(aio-shell-v0부터 CACHE_VERSION - 1까지)만 지운다.
// 더 높은 판, v017 같은 다른 표기, 다른 이름은 건드리지 않는다.
const OLD_SHELL_CACHES = new Set(Array.from({ length: CACHE_VERSION }, (_, version) => `${CACHE_PREFIX}v${version}`));
const isOldShellCache = (name) => OLD_SHELL_CACHES.has(name);
const SHELL_FILES = [
  "./", "index.html", "manifest.webmanifest", "assets/app.css", "assets/app.js",
  "assets/home.mjs", "assets/router.mjs", "assets/config.mjs", "assets/api.mjs",
  "assets/chat-view.mjs", "assets/chat-client.mjs", "assets/chat-history.mjs",
  "assets/demo-login.mjs", "assets/graduation-view.mjs", "assets/calendar-view.mjs",
  "assets/calendar-grid.mjs", "assets/appearance.mjs",
  "assets/handwriting-pad.mjs", "assets/handwriting-geometry.mjs",
  "assets/quick-actions.mjs", "assets/selection-indicator.mjs", "assets/send-icon.mjs",
  "assets/release-update.mjs",
  "assets/icons/icon-192.png", "assets/icons/icon-512.png",
];
const shellUrls = SHELL_FILES.map((file) => new URL(file, self.registration.scope).href);

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(shellUrls)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(isOldShellCache)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== new URL(self.registration.scope).origin
      || url.pathname.includes("/api/") || !shellUrls.includes(url.href)) return;
  event.respondWith((async () => {
    let response;
    try {
      response = await fetch(request, { cache: "no-cache" });
    } catch (error) {
      const cache = await caches.open(CACHE_NAME);
      const fallback = await cache.match(request);
      if (fallback) return fallback;
      throw error;
    }
    if (response.ok) {
      try {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      } catch {
        // A cache write failure must not discard a successful network response.
      }
    }
    return response;
  })());
});
