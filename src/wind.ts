import type { WindReading } from "./types";

const KEY = "rangefinder.wind";

export function loadCachedWind(): WindReading | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw) as WindReading;
  } catch {
    return null;
  }
}

export async function fetchWind(lat: number, lng: number): Promise<WindReading | null> {
  const cached = loadCachedWind();
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}` +
      `&longitude=${lng.toFixed(4)}&current=wind_speed_10m,wind_direction_10m&wind_speed_unit=mph`;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) return cached;
    const data = (await res.json()) as {
      current?: { wind_speed_10m?: number; wind_direction_10m?: number };
    };
    const speed = data.current?.wind_speed_10m;
    const dir = data.current?.wind_direction_10m;
    if (speed == null || dir == null) return cached;
    const reading: WindReading = {
      speedMph: speed,
      directionFromDeg: dir,
      fetchedAt: Date.now(),
    };
    localStorage.setItem(KEY, JSON.stringify(reading));
    return reading;
  } catch {
    return cached;
  }
}

export function windArrow(directionFromDeg: number, mapUpBearingDeg = 0): string {
  // Arrow points where the wind is going, rotated so map-up is the shot line.
  const to = (directionFromDeg + 180 - mapUpBearingDeg + 720) % 360;
  const arrows = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"];
  return arrows[Math.round(to / 45) % 8];
}
