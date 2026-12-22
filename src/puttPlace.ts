import { bearingDeg, destination, nearestPointOnPolygon, pointInPolygon, yardsBetween } from "./geo";
import type { LatLng } from "./types";

export const PUTT_DISTANCE_CHIPS = [2, 3, 4, 5, 6, 8, 10] as const;

/**
 * Place a putt at an exact distance from the cup, keeping its current bearing.
 * If the ball is already on the cup, use the fallback bearing (short of the hole).
 */
export function puttAtFeet(pin: LatLng, current: LatLng, feet: number, fallbackBearing: number): LatLng {
  const safeFeet = Math.max(1, Math.round(feet));
  const bearing = yardsBetween(pin, current) > 0.25 ? bearingDeg(pin, current) : fallbackBearing;
  return destination(pin, bearing, safeFeet / 3);
}

export function puttFeetFromPin(pin: LatLng, at: LatLng): number {
  return Math.max(1, Math.round(yardsBetween(at, pin) * 3));
}

export function clampPuttToPolygon(point: LatLng, polygon: LatLng[]): LatLng {
  if (polygon.length < 3 || pointInPolygon(point, polygon)) return { ...point };
  return nearestPointOnPolygon(point, polygon);
}

/** Manual PUTTS + distances: 20 ft, then strictly closer, clamped later to the green. */
export function nextManualPuttFeet(previousFeet: number | null): number {
  if (previousFeet == null || previousFeet <= 0) return 20;
  if (previousFeet >= 12) return Math.max(4, Math.min(6, Math.round(previousFeet * 0.3)));
  const half = Math.max(1, Math.round(previousFeet / 2));
  return Math.max(1, Math.min(previousFeet - 1, Math.max(2, half)));
}

export function manualPuttSpot(
  pin: LatLng,
  previous: LatLng | null,
  feet: number,
  approachBearing: number,
  polygon: LatLng[],
): LatLng {
  const from = previous ?? destination(pin, (approachBearing + 180) % 360, Math.max(feet, 1) / 3);
  return puttAtFeetOnGreen(pin, from, feet, (approachBearing + 180) % 360, polygon);
}

/** Quick-distance placement that never leaves the green polygon. */
export function puttAtFeetOnGreen(
  pin: LatLng,
  current: LatLng,
  feet: number,
  fallbackBearing: number,
  polygon: LatLng[],
): LatLng {
  return clampPuttToPolygon(puttAtFeet(pin, current, feet, fallbackBearing), polygon);
}
