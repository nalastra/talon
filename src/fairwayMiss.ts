import { centerlineMissSide, pointInPolygon, toLocalYards } from "./geo";
import type { HoleData, LatLng } from "./types";

export interface FairwayEdgeMiss {
  yardsOff: number;
  inside: boolean;
  side: "left" | "right" | "fairway";
}

function distToSegmentYards(p: LatLng, a: LatLng, b: LatLng): number {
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
  return Math.hypot(e, n);
}

/** Yards from a landing to the nearest fairway polygon edge. Zero when the ball is inside. */
export function yardsOffFairwayEdge(hole: HoleData, at: LatLng): number {
  const usable = hole.fairways.filter((fairway) => fairway.polygon.length >= 3);
  if (!usable.length) {
    const line = hole.routingLine.length >= 2 ? hole.routingLine : [hole.teePoint, hole.greenCenter];
    let best = Infinity;
    for (let i = 0; i < line.length - 1; i++) {
      best = Math.min(best, distToSegmentYards(at, line[i], line[i + 1]));
    }
    return Number.isFinite(best) ? best : 0;
  }
  let best = Infinity;
  for (const fairway of usable) {
    if (pointInPolygon(at, fairway.polygon)) return 0;
    for (let i = 0; i < fairway.polygon.length; i++) {
      const a = fairway.polygon[i];
      const b = fairway.polygon[(i + 1) % fairway.polygon.length];
      best = Math.min(best, distToSegmentYards(at, a, b));
    }
  }
  return Number.isFinite(best) ? best : 0;
}

export function fairwayEdgeMiss(hole: HoleData, at: LatLng, hit: boolean): FairwayEdgeMiss {
  const yardsOff = yardsOffFairwayEdge(hole, at);
  if (hit || yardsOff < 0.35) return { yardsOff: 0, inside: true, side: "fairway" };
  return {
    yardsOff,
    inside: false,
    side: centerlineMissSide(hole, at),
  };
}

export function missOffLabel(side: "left" | "right" | "fairway", yardsOff: number, result: string): string {
  if (side === "fairway") return result;
  return `${result} · ${Math.max(1, Math.round(yardsOff))} yd off`;
}
