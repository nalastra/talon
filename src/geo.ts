import type { LatLng, Lie, HoleData, CourseData, HoleFeaturePoly } from "./types";

const EARTH_M = 6371000;
export const YD_PER_M = 1.0936133;

export function toRad(d: number): number {
  return (d * Math.PI) / 180;
}
export function toDeg(r: number): number {
  return (r * 180) / Math.PI;
}

export function haversineMeters(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function yardsBetween(a: LatLng, b: LatLng): number {
  return haversineMeters(a, b) * YD_PER_M;
}

export function bearingDeg(a: LatLng, b: LatLng): number {
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function destination(from: LatLng, bearing: number, yards: number): LatLng {
  const dist = yards / YD_PER_M;
  const br = toRad(bearing);
  const lat1 = toRad(from.lat);
  const lng1 = toRad(from.lng);
  const ang = dist / EARTH_M;
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(ang) + Math.cos(lat1) * Math.sin(ang) * Math.cos(br),
  );
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(br) * Math.sin(ang) * Math.cos(lat1),
      Math.cos(ang) - Math.sin(lat1) * Math.sin(lat2),
    );
  return { lat: toDeg(lat2), lng: toDeg(lng2) };
}

export function lerp(a: LatLng, b: LatLng, t: number): LatLng {
  return { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t };
}

export function offsetYards(origin: LatLng, eastYd: number, northYd: number): LatLng {
  const dLat = (northYd / YD_PER_M) / 111320;
  const dLng =
    (eastYd / YD_PER_M) / (111320 * Math.cos(toRad(origin.lat)));
  return { lat: origin.lat + dLat, lng: origin.lng + dLng };
}

/** Local east/north yards relative to origin. */
export function toLocalYards(origin: LatLng, p: LatLng): { e: number; n: number } {
  const n = ((p.lat - origin.lat) * 111320) * YD_PER_M;
  const e =
    (p.lng - origin.lng) * 111320 * Math.cos(toRad(origin.lat)) * YD_PER_M;
  return { e, n };
}

/** Local east/north meters relative to origin. */
export function toLocalMeters(origin: LatLng, p: LatLng): { e: number; n: number } {
  const n = (p.lat - origin.lat) * 111320;
  const e = (p.lng - origin.lng) * 111320 * Math.cos(toRad(origin.lat));
  return { e, n };
}

/**
 * Golfer's-left cross product in East-North meters.
 * F = (Fx, Fy) points from origin toward the target.
 * cross = Fx * Py - Fy * Px. Positive is LEFT, negative is RIGHT.
 */
export function lateralCrossMeters(origin: LatLng, target: LatLng, at: LatLng): number {
  const forward = toLocalMeters(origin, target);
  const point = toLocalMeters(origin, at);
  return forward.e * point.n - forward.n * point.e;
}

export function lateralMissSide(origin: LatLng, target: LatLng, at: LatLng): "left" | "right" {
  return lateralCrossMeters(origin, target, at) > 0 ? "left" : "right";
}

/** Left/right of the hole centerline nearest the landing, so a dogleg keeps the golfer's side. */
export function centerlineMissSide(hole: HoleData, at: LatLng): "left" | "right" {
  const line = hole.routingLine.length >= 2 ? hole.routingLine : [hole.teePoint, hole.greenCenter];
  let bestI = 0;
  let bestD = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i];
    const b = line[i + 1];
    const A = toLocalYards(a, at);
    const B = toLocalYards(a, b);
    const len2 = B.e * B.e + B.n * B.n;
    let t = 0;
    if (len2 > 1e-6) t = Math.max(0, Math.min(1, (A.e * B.e + A.n * B.n) / len2));
    const e = A.e - B.e * t;
    const n = A.n - B.n * t;
    const d = Math.hypot(e, n);
    if (d < bestD) {
      bestD = d;
      bestI = i;
    }
  }
  const segA = line[bestI];
  const segB = line[Math.min(line.length - 1, bestI + 1)];
  if (yardsBetween(segA, segB) <= 1) return lateralMissSide(hole.teePoint, hole.greenCenter, at);
  return lateralMissSide(segA, segB, at);
}

export function pinFitsHole(pin: LatLng, hole: HoleData): boolean {
  if (pointInPolygon(pin, hole.greenPolygon)) return true;
  return yardsBetween(pin, hole.greenCenter) <= 28;
}

export type GreenMissDir = "long" | "short" | "left" | "right";

/** Miss relative to the approach line from origin to the pin, golfer facing the pin. */
export function classifyGreenMiss(origin: LatLng, pin: LatLng, landing: LatLng): GreenMissDir {
  const axis = toLocalMeters(origin, pin);
  const len = Math.hypot(axis.e, axis.n) || 1;
  const fx = axis.e / len;
  const fy = axis.n / len;
  const rel = toLocalMeters(pin, landing);
  const fwd = rel.e * fx + rel.n * fy;
  const cross = fx * rel.n - fy * rel.e;
  if (Math.abs(fwd) >= Math.abs(cross)) return fwd >= 0 ? "long" : "short";
  return cross > 0 ? "left" : "right";
}

export function pointInPolygon(p: LatLng, poly: LatLng[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const yi = poly[i].lat;
    const yj = poly[j].lat;
    const xi = poly[i].lng;
    const xj = poly[j].lng;
    const intersect =
      yi > p.lat !== yj > p.lat &&
      p.lng < ((xj - xi) * (p.lat - yi)) / (yj - yi + 0.0) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegmentYards(p: LatLng, a: LatLng, b: LatLng): number {
  const P = toLocalYards(a, p);
  const B = toLocalYards(a, b);
  const len2 = B.e * B.e + B.n * B.n;
  if (len2 < 1e-6) return Math.hypot(P.e, P.n);
  let t = (P.e * B.e + P.n * B.n) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(P.e - B.e * t, P.n - B.n * t);
}

export function distToPolylineYards(p: LatLng, line: LatLng[]): number {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    best = Math.min(best, distToSegmentYards(p, line[i], line[i + 1]));
  }
  return best;
}

export function nearestPointOnPolygon(p: LatLng, poly: LatLng[]): LatLng {
  if (pointInPolygon(p, poly)) return p;
  let best = poly[0];
  let bestD = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const A = toLocalYards(p, a);
    const B = toLocalYards(p, b);
    const len2 = (B.e - A.e) ** 2 + (B.n - A.n) ** 2;
    let t = 0;
    if (len2 > 1e-6) {
      t = (-A.e * (B.e - A.e) + -A.n * (B.n - A.n)) / len2;
      t = Math.max(0, Math.min(1, t));
    }
    const e = A.e + (B.e - A.e) * t;
    const n = A.n + (B.n - A.n) * t;
    const d = Math.hypot(e, n);
    if (d < bestD) {
      bestD = d;
      best = offsetYards(p, e, n);
    }
  }
  return best;
}

export function farthestPointOnPolygon(p: LatLng, poly: LatLng[]): LatLng {
  let best = poly[0];
  let bestD = -1;
  for (const q of poly) {
    const d = yardsBetween(p, q);
    if (d > bestD) {
      bestD = d;
      best = q;
    }
  }
  return best;
}

/** Point ~125 yd short of the green on the fairway centerline, or the tee on a par 3. */
export function fairwayApproachPoint(hole: HoleData): LatLng {
  if (hole.par === 3 || hole.routingLine.length < 2) return hole.teePoint;
  const green = hole.greenCenter;
  const route = hole.routingLine;
  const target = 125;
  for (let i = route.length - 1; i > 0; i--) {
    const a = route[i - 1];
    const b = route[i];
    const da = yardsBetween(a, green);
    const db = yardsBetween(b, green);
    if (da >= target && db <= target) {
      const t = (da - target) / Math.max(0.001, da - db);
      return { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t };
    }
  }
  for (let i = route.length - 1; i >= 0; i--) {
    if (yardsBetween(route[i], green) >= 90) return route[i];
  }
  return hole.teePoint;
}

export function fairwayApproachBearing(hole: HoleData): number {
  return bearingDeg(fairwayApproachPoint(hole), hole.greenCenter);
}

/** Front = nearest green edge, Middle = pin, Back = far edge along approach. */
export function frontMiddleBack(
  player: LatLng,
  hole: HoleData,
  pin: LatLng,
): { front: number; middle: number; back: number } {
  const frontPt = nearestPointOnPolygon(player, hole.greenPolygon);
  const backPt = farthestAlongApproach(player, hole, pin);
  return {
    front: yardsBetween(player, frontPt),
    middle: yardsBetween(player, pin),
    back: yardsBetween(player, backPt),
  };
}

function farthestAlongApproach(player: LatLng, hole: HoleData, pin: LatLng): LatLng {
  const approach = bearingDeg(player, pin);
  let best = hole.greenBack;
  let bestProj = -Infinity;
  const origin = pin;
  const br = toRad(approach);
  const dirE = Math.sin(br);
  const dirN = Math.cos(br);
  for (const q of hole.greenPolygon) {
    const loc = toLocalYards(origin, q);
    const proj = loc.e * dirE + loc.n * dirN;
    if (proj > bestProj) {
      bestProj = proj;
      best = q;
    }
  }
  return best;
}

function nearAny(p: LatLng, polys: HoleFeaturePoly[], yards: number): boolean {
  for (const f of polys) {
    if (pointInPolygon(p, f.polygon)) return true;
    if (yardsBetween(p, f.centroid) < yards + 8 && distToPolygon(p, f.polygon) < yards) {
      return true;
    }
  }
  return false;
}

function distToPolygon(p: LatLng, poly: LatLng[]): number {
  if (pointInPolygon(p, poly)) return 0;
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    best = Math.min(best, distToSegmentYards(p, poly[i], poly[(i + 1) % poly.length]));
  }
  return best;
}

export function detectLie(
  p: LatLng,
  hole: HoleData,
  course: CourseData,
): Lie {
  if (pointInPolygon(p, hole.greenPolygon) || yardsBetween(p, hole.greenCenter) < 8) {
    if (pointInPolygon(p, hole.greenPolygon)) return "green";
  }
  if (nearAny(p, hole.bunkers, 2)) return "sand";
  if (nearAny(p, hole.water, 1)) return "water";
  for (const w of course.waterways) {
    if (distToPolylineYards(p, w.points) < 6) return "water";
  }
  for (const wp of course.waterPolygons) {
    if (pointInPolygon(p, wp.polygon)) return "water";
  }
  if (nearAny(p, hole.fairways, 1)) return "fairway";
  if (yardsBetween(p, hole.teePoint) < 18) return "tee";
  return "rough";
}

export function lieLabel(lie: Lie): string {
  switch (lie) {
    case "tee":
      return "Tee";
    case "fairway":
      return "Fairway";
    case "rough":
      return "Rough";
    case "sand":
      return "Bunker";
    case "green":
      return "Green";
    case "water":
      return "Water";
    case "recovery":
      return "Recovery";
  }
}

export function formatYards(yards: number, units: "yards" | "meters"): number {
  if (units === "meters") return Math.round(yards / YD_PER_M);
  return Math.round(yards);
}

export function unitSuffix(units: "yards" | "meters"): string {
  return units === "meters" ? "m" : "yd";
}

export function formatDistance(yards: number, units: "yards" | "meters"): string {
  return `${formatYards(yards, units)} ${unitSuffix(units)}`;
}

/** A phone fix at 0,0 or far from the course is not a player position. */
export function fixNearCourse(fix: { lat: number; lng: number }, center: { lat: number; lng: number }, maxYards = 20000): boolean {
  if (!Number.isFinite(fix.lat) || !Number.isFinite(fix.lng)) return false;
  if (Math.abs(fix.lat) < 0.01 && Math.abs(fix.lng) < 0.01) return false;
  return yardsBetween(fix, center) <= maxYards;
}

/** Along-track wind. Positive headwind hurts and plays longer; negative tailwind helps and plays shorter. */
export function windHeadMph(
  shotBearingDeg: number,
  windSpeedMph: number,
  windFromDeg: number,
): number {
  return windSpeedMph * Math.cos(toRad(windFromDeg - shotBearingDeg));
}

/** Wind-only plays-like. Headwind adds yards; tailwind subtracts. */
export function playsLikeYards(
  distanceYards: number,
  shotBearingDeg: number,
  windSpeedMph: number,
  windFromDeg: number,
): number {
  const head = windHeadMph(shotBearingDeg, windSpeedMph, windFromDeg);
  return Math.max(1, distanceYards + head * distanceYards * 0.0025);
}

export function windRelativeLabel(
  shotBearingDeg: number,
  windFromDeg: number,
): string {
  // Travel direction relative to the shot. 0° goes toward the green (helping).
  // Left/right names the way the wind is blowing across the hole.
  const travel = ((windFromDeg + 180 - shotBearingDeg + 540) % 360) - 180;
  const along = Math.cos(toRad(travel));
  const lateral = Math.sin(toRad(travel));
  const side = lateral > 0.35 ? "right" : lateral < -0.35 ? "left" : "";
  if (along >= 0.35) return side ? `helping-${side}` : "helping";
  if (along <= -0.35) return side ? `into-${side}` : "into";
  if (side) return `cross-${side}`;
  return "calm";
}

export function clipRayToRect(
  x: number,
  y: number,
  dx: number,
  dy: number,
  width: number,
  height: number,
  pad = 2,
): { x: number; y: number } | null {
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return null;
  const ux = dx / len;
  const uy = dy / len;
  let tMax = Infinity;
  const minX = -pad;
  const minY = -pad;
  const maxX = width + pad;
  const maxY = height + pad;

  if (Math.abs(ux) > 1e-9) {
    const t1 = (minX - x) / ux;
    const t2 = (maxX - x) / ux;
    const tFar = Math.max(t1, t2);
    tMax = Math.min(tMax, tFar);
  } else if (x < minX || x > maxX) {
    return null;
  }
  if (Math.abs(uy) > 1e-9) {
    const t1 = (minY - y) / uy;
    const t2 = (maxY - y) / uy;
    const tFar = Math.max(t1, t2);
    tMax = Math.min(tMax, tFar);
  } else if (y < minY || y > maxY) {
    return null;
  }
  if (!Number.isFinite(tMax) || tMax <= 0) return null;
  // Extend slightly past the edge so the dash never stops short of the viewport.
  const t = tMax + 8;
  return { x: x + ux * t, y: y + uy * t };
}

export function suggestClub(
  yards: number,
  clubs: { name: string; carry: number }[],
  lie: Lie,
): string {
  if (lie === "green" || yards < 12) return "Pt";
  const ranked = clubs
    .filter((c) => c.carry > 0)
    .slice()
    .sort((a, b) => a.carry - b.carry);
  let best = ranked[ranked.length - 1];
  let bestDiff = Infinity;
  for (const c of ranked) {
    const d = Math.abs(c.carry - yards);
    if (d < bestDiff) {
      bestDiff = d;
      best = c;
    }
  }
  return best?.name ?? "7i";
}
