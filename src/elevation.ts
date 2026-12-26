const KEY = "rangefinder.elevation";
const TTL_MS = 6 * 60 * 60 * 1000;

interface ElevationCache {
  key: string;
  meters: number;
  fetchedAt: number;
}

function cacheKey(lat: number, lng: number): string {
  return `${lat.toFixed(4)},${lng.toFixed(4)}`;
}

function readCache(): ElevationCache[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ElevationCache[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCache(rows: ElevationCache[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(rows.slice(-40)));
  } catch {
    // Elevation cache is optional.
  }
}

export function cachedElevation(lat: number, lng: number): number | null {
  const key = cacheKey(lat, lng);
  const hit = readCache().find((row) => row.key === key && Date.now() - row.fetchedAt < TTL_MS);
  return hit ? hit.meters : null;
}

export async function fetchElevation(lat: number, lng: number): Promise<number | null> {
  const cached = cachedElevation(lat, lng);
  if (cached != null) return cached;
  try {
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${lat.toFixed(5)}&longitude=${lng.toFixed(5)}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    let res: Response;
    try {
      res = await fetch(url, { signal: ctrl.signal });
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) return null;
    const data = (await res.json()) as { elevation?: number[] };
    const meters = data.elevation?.[0];
    if (meters == null || !Number.isFinite(meters)) return null;
    const rows = readCache().filter((row) => row.key !== cacheKey(lat, lng));
    rows.push({ key: cacheKey(lat, lng), meters, fetchedAt: Date.now() });
    writeCache(rows);
    return meters;
  } catch {
    return null;
  }
}

/** Slope yards: about 1 yard of plays-like per 3 feet of climb. Returns null when either elevation is missing. */
export function slopeYards(fromMeters: number | null, toMeters: number | null): number | null {
  if (fromMeters == null || toMeters == null) return null;
  const feet = (toMeters - fromMeters) * 3.28084;
  return feet / 3;
}
