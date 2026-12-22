import type { LatLng } from "../types";

/** Web-mercator zoom the hole map projects in. Tile math uses the same constant. */
export const MERC_Z = 19;

export interface MapCamera {
  center: LatLng;
  scale: number;
  rotation: number;
  viewShiftY: number;
  width: number;
  height: number;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

export function mercator(p: LatLng): { x: number; y: number } {
  const s = 256 * 2 ** MERC_Z;
  const x = ((p.lng + 180) / 360) * s;
  const lat = clamp(p.lat, -85.05, 85.05);
  const r = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * s;
  return { x, y };
}

export function unmercator(x: number, y: number): LatLng {
  const s = 256 * 2 ** MERC_Z;
  const lng = (x / s) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / s;
  const lat = (180 / Math.PI) * Math.atan(Math.sinh(n));
  return { lat, lng };
}

/** Screen point of a lat/lng. The flag cup, target center, and pin dots use this exact point. */
export function projectPoint(cam: MapCamera, at: LatLng): { x: number; y: number } {
  const c = mercator(cam.center);
  const m = mercator(at);
  const dx = m.x - c.x;
  const dy = m.y - c.y;
  const cos = Math.cos(cam.rotation);
  const sin = Math.sin(cam.rotation);
  const rx = dx * cos - dy * sin;
  const ry = dx * sin + dy * cos;
  return {
    x: cam.width / 2 + rx * cam.scale,
    y: cam.height / 2 + ry * cam.scale + cam.viewShiftY,
  };
}

export function unprojectPoint(cam: MapCamera, x: number, y: number): LatLng {
  const rx = (x - cam.width / 2) / cam.scale;
  const ry = (y - cam.height / 2 - cam.viewShiftY) / cam.scale;
  const cos = Math.cos(cam.rotation);
  const sin = Math.sin(cam.rotation);
  const dx = rx * cos + ry * sin;
  const dy = -rx * sin + ry * cos;
  const c = mercator(cam.center);
  return unmercator(c.x + dx, c.y + dy);
}

/**
 * Scale around a screen focal point so the world coordinate under that pixel
 * stays put during pinch and wheel frames.
 */
export function zoomAbout(
  cam: MapCamera,
  factor: number,
  focalX: number,
  focalY: number,
  clampScale: (scale: number) => number,
): MapCamera {
  const world = unprojectPoint(cam, focalX, focalY);
  const scale = clampScale(cam.scale * factor);
  const next: MapCamera = { ...cam, scale };
  const rx = (focalX - next.width / 2) / next.scale;
  const ry = (focalY - next.height / 2 - next.viewShiftY) / next.scale;
  const cos = Math.cos(next.rotation);
  const sin = Math.sin(next.rotation);
  const dx = rx * cos + ry * sin;
  const dy = -rx * sin + ry * cos;
  const m = mercator(world);
  return { ...next, center: unmercator(m.x - dx, m.y - dy) };
}
