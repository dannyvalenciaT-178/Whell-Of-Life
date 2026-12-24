const CACHE = `wheel-of-life-${new URL(self.location.href).searchParams.get("v")}`;
const OFFLINE_PAGE = "/sin-conexion";
const PAGES = ["/rueda", OFFLINE_PAGE];
const ASSETS = "/_next/static/";

async function savePages() {
  const cache = await caches.open(CACHE);
  const assets = new Set();
  for (const page of PAGES) {
    const response = await fetch(page, { credentials: "omit", cache: "no-store" });
    if (!response.ok) throw new Error(`${page}: ${response.status}`);
    const html = await response.clone().text();
    await cache.put(page, response);
    for (const [asset] of html.matchAll(/\/_next\/static\/[^"'\\\s)]+/g)) assets.add(asset);
  }
  await cache.addAll([...assets]);
}

async function removeOldCaches() {
  const names = await caches.keys();
  const old = names.filter((name) => name.startsWith("wheel-of-life-") && name !== CACHE);
  await Promise.all(old.map((name) => caches.delete(name)));
  await self.clients.claim();
}

async function answerAsset(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request, { ignoreVary: true });
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function answerPage(request, url) {
  try {
    return await fetch(request);
  } catch {
    const cache = await caches.open(CACHE);
    if (PAGES.includes(url.pathname)) {
      const saved = await cache.match(url.pathname, { ignoreVary: true });
      if (saved) return saved;
    }
    const target = encodeURIComponent(url.pathname + url.search);
    return Response.redirect(`${OFFLINE_PAGE}?volver=${target}`);
  }
}

self.addEventListener("install", (event) => event.waitUntil(savePages()));
self.addEventListener("activate", (event) => event.waitUntil(removeOldCaches()));
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith(ASSETS)) event.respondWith(answerAsset(request));
  else if (request.mode === "navigate") event.respondWith(answerPage(request, url));
});
