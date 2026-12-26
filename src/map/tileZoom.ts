export const TILE_CACHE_LIMIT = 256;

function clamp(n: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, n));
}

/** Satellite tile zoom follows camera z. Hole view stays at most z20; green view may use native max. */
export function satelliteTileZoom(
  view: "hole" | "green" | "edit",
  cameraZ: number,
  minZoom: number,
  maxZ: number,
): number {
  const z = Math.round(cameraZ);
  if (view === "green") return clamp(z + 1, minZoom, maxZ);
  return clamp(z + 2, minZoom, Math.min(20, maxZ));
}

export function touchLru<T>(map: Map<string, T>, key: string): T | undefined {
  const value = map.get(key);
  if (value === undefined) return undefined;
  map.delete(key);
  map.set(key, value);
  return value;
}

export function evictLru<T>(
  map: Map<string, T>,
  limit: number,
  onEvict?: (value: T, key: string) => void,
  pinned?: Set<string>,
): void {
  if (map.size <= limit) return;
  for (const key of [...map.keys()]) {
    if (map.size <= limit) break;
    if (pinned?.has(key)) continue;
    const value = map.get(key);
    map.delete(key);
    if (value !== undefined) onEvict?.(value, key);
  }
}
