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
