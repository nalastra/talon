import { satelliteProvider } from "./map/tileProvider";
import type { CourseData } from "./types";

export const TILE_CACHE = "ace-golf-sat-v1";
export const SHELL_CACHE = "rangefinder-shell-v42";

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
  message: "Offline course geometry",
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
  const online = typeof navigator === "undefined" ? true : navigator.onLine;
  let geometryReady = courses.length > 0;
  if ("caches" in window) {
    try {
      const cache = await caches.open(SHELL_CACHE);
      const hit = await cache.match("./courses_data.json");
      geometryReady = Boolean(hit) || courses.length > 0;
    } catch {
      geometryReady = courses.length > 0;
    }
  }
  status = {
    coursesCached: geometryReady ? courses.length : 0,
    tilesCached: 0,
    tilesTotal: 0,
    bytes: 0,
    ready: geometryReady,
    running: status.running,
    message: geometryReady
      ? online
        ? "Offline course geometry · live satellite"
        : "Offline course geometry · satellite needs signal"
      : "Tap to cache this course",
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
  status.message = "Caching course geometry…";
  emit();
  const urls = ["./courses_data.json", "./index.html", "./manifest.webmanifest"];
  if ("caches" in window) {
    const cache = await caches.open(SHELL_CACHE);
    let done = 0;
    for (const url of urls) {
      try {
        const res = await fetch(url, { cache: "reload" });
        if (res.ok) await cache.put(url, res.clone());
      } catch {
        // Bundled geometry still loads from the app shell when the network is down.
      }
      done += 1;
      onProgress?.(done, urls.length);
    }
  }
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
