import { satelliteProvider } from "./map/tileProvider";
import type { CourseData } from "./types";

export const TILE_CACHE = "ace-golf-sat-v1";
export const SHELL_CACHE = "rangefinder-shell-v18";

export interface CacheStatus {
  coursesCached: number;
  tilesCached: number;
  tilesTotal: number;
  bytes: number;
  ready: boolean;
  running: boolean;
  message: string;
}

type Listener = (s: CacheStatus) => void;

const listeners = new Set<Listener>();
let status: CacheStatus = {
  coursesCached: 0,
  tilesCached: 0,
  tilesTotal: 0,
  bytes: 0,
  ready: false,
  running: false,
  message: "Satellite not cached",
};

export function tileUrl(z: number, x: number, y: number): string {
  return satelliteProvider.tileUrl(z, x, y);
}

function lon2tile(lon: number, z: number): number {
  return Math.floor(((lon + 180) / 360) * 2 ** z);
}
function lat2tile(lat: number, z: number): number {
  const r = (lat * Math.PI) / 180;
  return Math.floor(
    ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z,
  );
}

export function tilesForCourse(course: CourseData, z: number): Array<{ z: number; x: number; y: number }> {
  const pad = 0.0022;
  const x0 = lon2tile(course.bounds.west - pad, z);
  const x1 = lon2tile(course.bounds.east + pad, z);
  const y0 = lat2tile(course.bounds.north + pad, z);
  const y1 = lat2tile(course.bounds.south - pad, z);
  const out: Array<{ z: number; x: number; y: number }> = [];
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) out.push({ z, x, y });
  }
  return out;
}

export function allPackTiles(courses: CourseData[]): Array<{ z: number; x: number; y: number }> {
  const seen = new Set<string>();
  const out: Array<{ z: number; x: number; y: number }> = [];
  for (const z of [16, 17, 18, 19]) {
    for (const c of courses) {
      for (const t of tilesForCourse(c, z)) {
        const k = `${t.z}/${t.x}/${t.y}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(t);
      }
    }
  }
  return out;
}

function emit(): void {
  for (const l of listeners) l(status);
}

export function onCacheStatus(fn: Listener): () => void {
  listeners.add(fn);
  fn(status);
  return () => listeners.delete(fn);
}

export function getCacheStatus(): CacheStatus {
  return status;
}

export async function refreshCacheStatus(courses: CourseData[]): Promise<CacheStatus> {
  const tiles = allPackTiles(courses);
  status.tilesTotal = tiles.length;
  if (!("caches" in window)) {
    status.message = "Cache Storage unavailable";
    emit();
    return status;
  }
  const cache = await caches.open(TILE_CACHE);
  let hit = 0;
  let bytes = 0;
  const courseHits = courses.map(() => 0);
  const courseTotals = courses.map((c) => {
    let n = 0;
    for (const z of [16, 17, 18, 19]) n += tilesForCourse(c, z).length;
    return n;
  });
  // Sample membership by checking keys; full scan of 2500 is fine.
  const keys = await cache.keys();
  const have = new Set(keys.map((r) => r.url));
  for (const t of tiles) {
    const url = tileUrl(t.z, t.x, t.y);
    if (have.has(url)) {
      hit++;
      bytes += 18000;
    }
  }
  for (let i = 0; i < courses.length; i++) {
    let cHit = 0;
    for (const z of [16, 17, 18, 19]) {
      for (const t of tilesForCourse(courses[i], z)) {
        if (have.has(tileUrl(t.z, t.x, t.y))) cHit++;
      }
    }
    courseHits[i] = cHit;
  }
  const coursesCached = courseHits.filter((h, i) => h >= courseTotals[i] * 0.92).length;
  status = {
    coursesCached,
    tilesCached: hit,
    tilesTotal: tiles.length,
    bytes,
    ready: coursesCached === courses.length && courses.length > 0,
    running: status.running,
    message:
      coursesCached === courses.length
        ? "Offline Satellite Ready"
        : hit > 0
          ? `Caching ${hit}/${tiles.length} tiles`
          : courses.length === 1
          ? "Download this course for offline satellite"
          : "Download courses for offline satellite",
  };
  emit();
  return status;
}

export async function precacheCourses(
  courses: CourseData[],
  onProgress?: (done: number, total: number) => void,
): Promise<void> {
  if (status.running) return;
  status.running = true;
  status.message = "Downloading satellite tiles…";
  emit();
  const tiles = allPackTiles(courses);
  const cache = await caches.open(TILE_CACHE);
  let done = 0;
  const concurrency = 8;
  let idx = 0;
  async function worker(): Promise<void> {
    while (idx < tiles.length) {
      const t = tiles[idx++];
      const url = tileUrl(t.z, t.x, t.y);
      const existing = await cache.match(url);
      if (!existing) {
        try {
          const res = await fetch(url, { mode: "cors", cache: "reload" });
          if (res.ok) await cache.put(url, res.clone());
        } catch {
          // leave missing; vector fallback covers dead zones
        }
      }
      done++;
      if (done % 12 === 0 || done === tiles.length) {
        status.tilesCached = done;
        status.tilesTotal = tiles.length;
        status.message = `Caching satellite ${done}/${tiles.length}`;
        onProgress?.(done, tiles.length);
        emit();
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  status.running = false;
  await refreshCacheStatus(courses);
}

export function formatMb(bytes: number): string {
  if (bytes <= 0) return "0 MB";
  return `${Math.max(1, Math.round(bytes / (1024 * 1024)))} MB`;
}

export async function registerServiceWorker(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("./sw.js", { scope: "./" });
  } catch {
    // PWA install is best-effort in dev
  }
}
