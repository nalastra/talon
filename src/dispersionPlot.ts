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
}

export function girPlotLayout(dots: Array<{ x: number; y: number }>, radiusPx = 132): GirPlotLayout {
  const farthestFt = Math.max(30, ...dots.map((dot) => Math.hypot(dot.x, dot.y) * 3));
  return { cx: 160, cy: 168, ftPx: radiusPx / (farthestFt * 1.12) };
}

export function girDotPx(dot: { x: number; y: number }, layout: GirPlotLayout): { x: number; y: number } {
  return {
    x: layout.cx + dot.x * 3 * layout.ftPx,
    y: layout.cy - dot.y * 3 * layout.ftPx,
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
export function fairwayMissLayout(yardsOff: number[], width = 320): FairwayMissLayout {
  const widest = yardsOff.length ? Math.max(8, ...yardsOff) : 20;
  const maxOff = Math.max(10, Math.ceil((widest + 4) / 5) * 5);
  const cx = width / 2;
  const stripHalf = 36;
  const roughSpan = 92;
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

export function lagPlotLayout(dots: Array<{ x: number; y: number }>, radiusPx = 118): LagPlotLayout {
  const farthest = Math.max(10, ...dots.filter((dot) => Math.hypot(dot.x, dot.y) > 0.2).map((dot) => Math.hypot(dot.x, dot.y)));
  return { cx: 160, cy: 168, ftPx: radiusPx / (farthest * 1.15) };
}

export function lagDotPx(dot: { x: number; y: number }, layout: LagPlotLayout): { x: number; y: number } {
  return {
    x: layout.cx + dot.x * layout.ftPx,
    y: layout.cy - dot.y * layout.ftPx,
  };
}
