const SHELL = "rangefinder-shell-v27";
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
  "./talon-mark-tight.png",
  "./talon-lockup-512.png",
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

function isTile(url) {
  const google = /^mt[0-3]\.google\.com$/.test(url.hostname) && url.pathname === "/vt";
  const esri = url.hostname === "server.arcgisonline.com" && url.pathname.includes("/World_Imagery/");
  return google || esri;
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

async function cacheFirstTile(req) {
  const cache = await caches.open(TILES);
  const hit = await cache.match(req);
  if (hit) return hit;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch(req, { signal: ctrl.signal });
    clearTimeout(timer);
    if (res.ok) cache.put(req, res.clone());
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
