export interface FairwayScale {
  maxYards: number;
  arcs: number[];
}

export function fairwayScale(driveYards: number[]): FairwayScale {
  const longest = driveYards.length ? Math.max(...driveYards) : 200;
  const maxYards = Math.max(180, Math.ceil((longest + 24) / 10) * 10);
  const step = maxYards <= 240 ? 25 : 50;
  const arcs: number[] = [];
  for (let yards = step; yards < maxYards - 4; yards += step) arcs.push(yards);
  if (!arcs.length) arcs.push(Math.round(maxYards * 0.75));
  return { maxYards, arcs };
}

export function fairwayPlotY(yards: number, maxYards: number, top = 28, bottom = 318): number {
  const clamped = Math.max(0, Math.min(maxYards, yards));
  return bottom - (clamped / Math.max(1, maxYards)) * (bottom - top);
}

export interface GirPlotLayout {
  cx: number;
  cy: number;
  ftPx: number;
  greenFt: number;
}

export function girGreenRadiusFt(dots: Array<{ hit: boolean; proxFt: number }>): number {
  const hits = dots.filter((dot) => dot.hit).map((dot) => dot.proxFt);
  const farthestHit = hits.length ? Math.max(...hits) : 28;
  return Math.max(42, Math.ceil(farthestHit + 4));
}

export function girPlotLayout(
  dots: Array<{ x: number; y: number; hit?: boolean; proxFt?: number }>,
  radiusPx = 156,
): GirPlotLayout {
  const greenFt = girGreenRadiusFt(dots.map((dot) => ({ hit: Boolean(dot.hit), proxFt: dot.proxFt ?? Math.hypot(dot.x, dot.y) * 3 })));
  return { cx: 180, cy: 180, ftPx: radiusPx / greenFt, greenFt };
}

export function girDotPx(dot: { x: number; y: number }, layout: GirPlotLayout): { x: number; y: number } {
  return {
    x: layout.cx + dot.x * 3 * layout.ftPx,
    y: layout.cy - dot.y * 3 * layout.ftPx,
  };
}

/** Hits plot at pin distance on the green. Misses keep their bearing and stay outside the green, clamped to the plot edge when they are farther than the view. */
export function girPlotPoint(
  dot: { x: number; y: number; hit: boolean; proxFt: number },
  layout: GirPlotLayout,
): { x: number; y: number } {
  const yards = Math.hypot(dot.x, dot.y);
  const ux = yards > 0.05 ? dot.x / yards : 0;
  const uy = yards > 0.05 ? dot.y / yards : -1;
  const maxFt = 170 / Math.max(0.01, layout.ftPx);
  const distFt = dot.hit
    ? Math.min(dot.proxFt, layout.greenFt - 2)
    : Math.min(Math.max(dot.proxFt, layout.greenFt + 5), maxFt);
  return {
    x: layout.cx + ux * distFt * layout.ftPx,
    y: layout.cy - uy * distFt * layout.ftPx,
  };
}

export interface FairwayMissLayout {
  cx: number;
  stripHalf: number;
  maxOff: number;
  offPx: number;
  leftGuide: number;
  rightGuide: number;
}

/** Plot misses by yards off the fairway edge, with the fairway strip kept in the center. */
export function fairwayMissLayout(yardsOff: number[], width = 400): FairwayMissLayout {
  const widest = yardsOff.length ? Math.max(8, ...yardsOff) : 20;
  const maxOff = Math.max(10, Math.ceil((widest + 4) / 5) * 5);
  const cx = width / 2;
  const stripHalf = 108;
  const roughSpan = 72;
  const offPx = roughSpan / maxOff;
  return {
    cx,
    stripHalf,
    maxOff,
    offPx,
    leftGuide: cx - stripHalf - Math.min(maxOff, 10) * offPx,
    rightGuide: cx + stripHalf + Math.min(maxOff, 10) * offPx,
  };
}

export function fairwayMissX(side: "left" | "fairway" | "right", yardsOff: number, layout: FairwayMissLayout, hitJitter = 0): number {
  if (side === "fairway") return layout.cx + Math.max(-layout.stripHalf + 8, Math.min(layout.stripHalf - 8, hitJitter));
  const off = Math.max(1, yardsOff) * layout.offPx;
  return side === "left" ? layout.cx - layout.stripHalf - off : layout.cx + layout.stripHalf + off;
}

export interface LagPlotLayout {
  cx: number;
  cy: number;
  ftPx: number;
}

export function lagPlotLayout(dots: Array<{ x: number; y: number }>, radiusPx = 164): LagPlotLayout {
  const farthest = Math.max(10, ...dots.filter((dot) => Math.hypot(dot.x, dot.y) > 0.2).map((dot) => Math.hypot(dot.x, dot.y)));
  return { cx: 180, cy: 180, ftPx: radiusPx / (farthest * 1.15) };
}

export type LagBucket = "all" | "15-25" | "25-40" | "40+";

export function lagInBucket(feet: number, bucket: LagBucket): boolean {
  if (bucket === "all") return true;
  if (bucket === "15-25") return feet >= 15 && feet < 25;
  if (bucket === "25-40") return feet >= 25 && feet < 40;
  return feet >= 40;
}

export function lagLeaveSummary(dots: Array<{ feet: number; leaveFt: number; made: boolean }>): { avgLeaveFt: number; pctOfStart: number } | null {
  const leaves = dots.filter((dot) => !dot.made && dot.feet > 0);
  if (!leaves.length) return null;
  const avgLeaveFt = leaves.reduce((sum, dot) => sum + dot.leaveFt, 0) / leaves.length;
  const pctOfStart = leaves.reduce((sum, dot) => sum + dot.leaveFt / dot.feet, 0) / leaves.length;
  return { avgLeaveFt, pctOfStart };
}

export function lagLeaveCallout(dot: { feet: number; leaveFt: number; made: boolean; putts: number }): string {
  const start = Math.round(dot.feet);
  const puttWord = dot.putts === 1 ? "1-putt" : `${dot.putts}-putt`;
  if (dot.made) return `${start} ft -> holed (${puttWord})`;
  return `${start} ft -> ${Math.round(dot.leaveFt)} ft left (${puttWord})`;
}

export const SHOT_LEAD_MS = 700;
export const SHOT_LAND_MS = 700;

export function lagDotPx(dot: { x: number; y: number }, layout: LagPlotLayout): { x: number; y: number } {
  return {
    x: layout.cx + dot.x * layout.ftPx,
    y: layout.cy - dot.y * layout.ftPx,
  };
}
