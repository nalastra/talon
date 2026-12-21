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
