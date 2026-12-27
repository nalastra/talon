const SHELL = "rangefinder-shell-v49";
const TILES = "ace-golf-sat-v1";
const SHELL_URLS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./courses_data.json",
  "./talon-icon-64.png",
  "./talon-icon-180.png",
  "./talon-icon-192.png",
  "./talon-icon-512.png",
  "./talon-icon-1024.png",
  "./talon-mark-apex.svg",
  "./talon-mark-apex.png",
  "./talon-mark-raptor.svg",
  "./talon-lockup-512.png",
  "./fonts/barlow-condensed-600.ttf",
  "./fonts/barlow-condensed-700.ttf",
  "./fonts/barlow-condensed-800.ttf",
  "./fonts/plus-jakarta-500.ttf",
  "./fonts/plus-jakarta-600.ttf",
  "./fonts/plus-jakarta-700.ttf",
  "./fonts/plus-jakarta-800.ttf",
  "./fonts/jetbrains-mono-600.ttf",
  "./fonts/jetbrains-mono-700.ttf",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL).then((cache) => cache.addAll(SHELL_URLS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== SHELL && k !== TILES)
          .map((k) => caches.delete(k)),
      ),
    ).then(() => self.clients.claim()),
  );
});

const TILE_CACHE_LIMIT = 500;

function isTile(url) {
  const google = /^mt[0-3]\.google\.com$/.test(url.hostname) && (url.pathname === "/vt" || url.pathname.startsWith("/vt/"));
  const esri = url.hostname === "server.arcgisonline.com" && url.pathname.includes("/World_Imagery/");
  return google || esri;
}

async function trimTileCache(cache) {
  const keys = await cache.keys();
  if (keys.length <= TILE_CACHE_LIMIT) return;
  const extra = keys.length - TILE_CACHE_LIMIT;
  for (let i = 0; i < extra; i++) await cache.delete(keys[i]);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (isTile(url)) {
    event.respondWith(cacheFirstTile(req));
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(shellFirst(req));
  }
});

async function fetchTileNetwork(req) {
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    try {
      const res = await fetch(req, { signal: ctrl.signal });
      if (res.ok || res.status === 404) return res;
      lastError = res;
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
  }
  if (lastError && typeof lastError.status === "number") return lastError;
  throw lastError || new Error("tile");
}

async function cacheFirstTile(req) {
  const cache = await caches.open(TILES);
  const hit = await cache.match(req);
  if (hit) return hit;
  try {
    const res = await fetchTileNetwork(req);
    if (res.ok) {
      await cache.put(req, res.clone());
      await trimTileCache(cache);
    }
    return res;
  } catch (err) {
    if (hit) return hit;
    return new Response("", { status: 504, statusText: "Tile unavailable" });
  }
}

async function shellFirst(req) {
  const cache = await caches.open(SHELL);
  const hit = await cache.match(req);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    if (hit) return hit;
    if (req.mode === "navigate") {
      const fallback = await cache.match("./index.html");
      if (fallback) return fallback;
    }
    throw err;
  }
}
