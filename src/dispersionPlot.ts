export interface FairwayScale {
  maxYards: number;
  arcs: number[];
}

export function fairwayScale(driveYards: number[]): FairwayScale {
  const longest = driveYards.length ? Math.max(...driveYards) : 200;
  const maxYards = Math.max(180, Math.ceil((longest + 24) / 10) * 10);
  const plotSpan = 312;
  const step = (plotSpan / maxYards) * 25 >= 18 ? 25 : 50;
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

/** Plot misses by yards off the fairway edge, with 40 yards at the outer edge of each miss area. */
export function fairwayMissLayout(yardsOff: number[], width = 400): FairwayMissLayout {
  void yardsOff;
  const maxOff = 40;
  const cx = width / 2;
  const stripHalf = 100;
  const roughSpan = cx - stripHalf - 16;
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

/** Lateral miss marks stay at 10, 20, 30, and 40 yards. */
export function fairwayMissMarks(maxOff: number): number[] {
  const last = Math.min(40, Math.max(10, maxOff));
  const marks: number[] = [];
  for (let yards = 10; yards <= last; yards += 10) marks.push(yards);
  return marks;
}

export function fairwayMissX(side: "left" | "fairway" | "right", yardsOff: number, layout: FairwayMissLayout, hitJitter = 0): number {
  if (side === "fairway") return layout.cx + Math.max(-layout.stripHalf + 8, Math.min(layout.stripHalf - 8, hitJitter));
  const off = Math.min(layout.maxOff, Math.max(0, yardsOff)) * layout.offPx;
  if (side === "left") return Math.max(14, layout.cx - layout.stripHalf - off);
  return Math.min(386, layout.cx + layout.stripHalf + off);
}

export interface FairwaySpreadDot {
  side: "left" | "fairway" | "right";
  yards: number;
  yardsOff: number;
  hole: number;
}

export interface FairwaySpreadMark {
  x: number;
  y: number;
  labelX: number;
  labelY: number;
  anchor: "start" | "middle" | "end";
}

/** Spread fairway hits across the strip. Yardage stays on the vertical axis. */
export function fairwayLaneX(hole: number, layout: FairwayMissLayout): number {
  const lane = Math.max(12, layout.stripHalf - 18);
  const slot = ((Math.max(1, hole) * 53) % 97) / 96;
  return layout.cx - lane + slot * lane * 2;
}

function fairwayLaneBounds(side: FairwaySpreadDot["side"], layout: FairwayMissLayout): { minX: number; maxX: number } {
  if (side === "fairway") return { minX: layout.cx - layout.stripHalf + 32, maxX: layout.cx + layout.stripHalf - 10 };
  if (side === "left") return { minX: 14, maxX: layout.cx - layout.stripHalf - 6 };
  return { minX: layout.cx + layout.stripHalf + 6, maxX: 386 };
}

function nearestFairwaySlot(
  preferred: number,
  y: number,
  placed: Array<{ x: number; y: number }>,
  minX: number,
  maxX: number,
  minSep: number,
): number | null {
  const blocked: Array<[number, number]> = [];
  for (const other of placed) {
    const dy = Math.abs(y - other.y);
    if (dy >= minSep) continue;
    const dx = Math.sqrt(minSep * minSep - dy * dy);
    blocked.push([other.x - dx, other.x + dx]);
  }
  blocked.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const span of blocked) {
    const last = merged[merged.length - 1];
    if (!last || span[0] > last[1]) merged.push([span[0], span[1]]);
    else last[1] = Math.max(last[1], span[1]);
  }
  const open: Array<[number, number]> = [];
  let cursor = minX;
  for (const [start, end] of merged) {
    if (start > cursor) open.push([cursor, Math.min(maxX, start)]);
    cursor = Math.max(cursor, end);
  }
  if (cursor < maxX) open.push([cursor, maxX]);
  let best: number | null = null;
  let bestDist = Infinity;
  for (const [start, end] of open) {
    if (end < start) continue;
    const x = Math.max(start, Math.min(end, preferred));
    const dist = Math.abs(x - preferred);
    if (dist < bestDist) {
      bestDist = dist;
      best = x;
    }
  }
  return best;
}

/** Keep each tee shot on its true yardage and slide colliding dots sideways inside their lane. */
export function spreadFairwayDots(
  dots: FairwaySpreadDot[],
  layout: FairwayMissLayout,
  yFor: (yards: number) => number,
  options?: { minSep?: number; labelGap?: number },
): FairwaySpreadMark[] {
  const minSep = options?.minSep ?? 16;
  const marks = dots.map((dot, index) => ({
    index,
    side: dot.side,
    hole: dot.hole,
    x: dot.side === "fairway" ? fairwayLaneX(dot.hole, layout) : fairwayMissX(dot.side, dot.yardsOff, layout, 0),
    y: yFor(dot.yards),
  }));

  for (const side of ["fairway", "left", "right"] as const) {
    const lane = marks.filter((mark) => mark.side === side);
    const bounds = fairwayLaneBounds(side, layout);
    const order = [...lane].sort((a, b) => a.y - b.y || a.hole - b.hole || a.index - b.index);
    const placed: Array<{ x: number; y: number }> = [];
    let packed = true;
    for (const mark of order) {
      const preferred = Math.max(bounds.minX, Math.min(bounds.maxX, mark.x));
      const slot = nearestFairwaySlot(preferred, mark.y, placed, bounds.minX, bounds.maxX, minSep);
      if (slot == null) {
        packed = false;
        break;
      }
      mark.x = slot;
      placed.push({ x: slot, y: mark.y });
    }
    if (!packed) {
      const byY = [...lane].sort((a, b) => a.y - b.y || a.hole - b.hole || a.index - b.index);
      const clusters: typeof byY[] = [];
      for (const mark of byY) {
        const cluster = clusters[clusters.length - 1];
        if (cluster && mark.y - cluster[cluster.length - 1].y < minSep) cluster.push(mark);
        else clusters.push([mark]);
      }
      for (const cluster of clusters) {
        cluster.sort((a, b) => a.hole - b.hole || a.index - b.index);
        const span = bounds.maxX - bounds.minX;
        const step = cluster.length === 1 ? 0 : span / (cluster.length - 1);
        cluster.forEach((mark, i) => {
          mark.x = cluster.length === 1
            ? Math.max(bounds.minX, Math.min(bounds.maxX, mark.x))
            : bounds.minX + i * step;
        });
      }
    }
  }

  const labels = marks.map((mark) => ({ x: mark.x, y: mark.y - 12 }));
  const order = marks
    .map((mark, index) => ({ mark, index }))
    .sort((a, b) => a.mark.x - b.mark.x || a.mark.y - b.mark.y || a.index - b.index);
  const placedLabels: Array<{ x: number; y: number }> = [];
  for (const item of order) {
    const candidates = [
      { x: item.mark.x, y: item.mark.y - 16 },
      { x: item.mark.x, y: item.mark.y + 22 },
      { x: item.mark.x, y: item.mark.y - 28 },
      { x: item.mark.x, y: item.mark.y + 34 },
      { x: item.mark.x + 20, y: item.mark.y - 16 },
      { x: item.mark.x - 20, y: item.mark.y - 16 },
      { x: item.mark.x + 20, y: item.mark.y + 22 },
      { x: item.mark.x - 20, y: item.mark.y + 22 },
    ];
    const clearOfDots = (point: { x: number; y: number }) => marks.every((mark) => Math.hypot(point.x - mark.x, point.y - mark.y) >= 18);
    const clearOfLabels = (point: { x: number; y: number }) => placedLabels.every((other) => Math.abs(point.x - other.x) >= 22 || Math.abs(point.y - other.y) >= 14);
    const clear = candidates.filter((candidate) => clearOfDots(candidate) && clearOfLabels(candidate));
    const chosen = clear[0] ?? candidates.slice().sort((a, b) => {
      const score = (point: { x: number; y: number }) => placedLabels.reduce((worst, other) => {
        const gap = Math.hypot(point.x - other.x, point.y - other.y);
        return Math.min(worst, gap);
      }, 99);
      return score(b) - score(a);
    })[0];
    labels[item.index] = chosen;
    placedLabels.push(chosen);
  }

  return marks.map((mark, index) => ({
    x: mark.x,
    y: mark.y,
    labelX: Math.max(16, Math.min(384, labels[index].x)),
    labelY: Math.max(24, Math.min(336, labels[index].y)),
    anchor: "middle",
  }));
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

export function lagLeaveCallout(dot: { hole?: number; feet: number; leaveFt: number; made: boolean; putts: number }): string {
  const start = Math.round(dot.feet);
  const puttWord = dot.putts === 1 ? "1-putt" : `${dot.putts}-putt`;
  if (dot.hole) {
    const leave = dot.made ? "holed" : `${Math.round(dot.leaveFt)} ft leave`;
    return `Hole ${dot.hole} · ${start} ft start · ${leave} · ${dot.putts} putt${dot.putts === 1 ? "" : "s"}`;
  }
  if (dot.made) return `${start} ft → holed (${puttWord})`;
  return `${start} ft → ${Math.round(dot.leaveFt)} ft left (${puttWord})`;
}

export const SHOT_LEAD_MS = 700;
export const SHOT_LAND_MS = 700;

export function lagDotPx(dot: { x: number; y: number }, layout: LagPlotLayout): { x: number; y: number } {
  return {
    x: layout.cx + dot.x * layout.ftPx,
    y: layout.cy - dot.y * layout.ftPx,
  };
}

function lagSeed(hole: number, feet: number, leaveFt: number, index: number): number {
  const raw = Math.sin(hole * 12.9898 + feet * 78.233 + leaveFt * 37.719 + index * 19.191) * 43758.5453;
  return raw - Math.floor(raw);
}

/** Keep a real leave bearing. A leave with no compass angle sits on its distance ring at a stable seeded angle. */
export function lagLeaveChartPoint(
  dot: { hole?: number; feet: number; leaveFt: number; x: number; y: number; made: boolean },
  index: number,
): { x: number; y: number } {
  if (dot.made || dot.leaveFt <= 0.05) return { x: 0, y: 0 };
  const compass = Math.hypot(dot.x, dot.y);
  if (compass >= 0.35) return { x: dot.x, y: dot.y };
  const angle = lagSeed(dot.hole ?? 0, dot.feet, dot.leaveFt, index) * Math.PI * 2;
  return {
    x: Math.cos(angle) * dot.leaveFt,
    y: Math.sin(angle) * dot.leaveFt,
  };
}

export interface RadialMark {
  x: number;
  y: number;
}

const LABEL_ANGLE = Math.PI / 2; // 6 o'clock, screen y grows downward

function normAngle(angle: number): number {
  const tau = Math.PI * 2;
  let next = angle % tau;
  if (next < 0) next += tau;
  return next;
}

function angleDelta(a: number, b: number): number {
  let delta = normAngle(a) - normAngle(b);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

/**
 * Keep every mark at its true radius from the cup, and only rotate colliding
 * marks around that ring until dots, hole labels, and the ring-label spoke clear.
 */
export function spreadRadialMarks(
  points: RadialMark[],
  cx: number,
  cy: number,
  options?: { minSep?: number; ringsPx?: number[]; labelBand?: number; labelGap?: number; labelSep?: number },
): RadialMark[] {
  const minSep = options?.minSep ?? 18;
  const ringsPx = options?.ringsPx ?? [];
  const labelBand = options?.labelBand ?? 16;
  const labelGap = options?.labelGap ?? 0;
  const labelSep = options?.labelSep ?? 0;
  const marks = points.map((point, index) => {
    const dx = point.x - cx;
    const dy = point.y - cy;
    const radius = Math.hypot(dx, dy);
    return {
      index,
      radius,
      angle: radius < 1.5 ? -Math.PI / 2 + index * 0.35 : Math.atan2(dy, dx),
    };
  });

  const place = (mark: { radius: number; angle: number }): RadialMark => ({
    x: cx + Math.cos(mark.angle) * mark.radius,
    y: cy + Math.sin(mark.angle) * mark.radius,
  });

  for (let pass = 0; pass < 160; pass++) {
    let moved = false;
    for (let i = 0; i < marks.length; i++) {
      for (let j = i + 1; j < marks.length; j++) {
        const a = marks[i];
        const b = marks[j];
        if (a.radius < 1.5 || b.radius < 1.5) continue;
        const pa = place(a);
        const pb = place(b);
        const dist = Math.hypot(pa.x - pb.x, pa.y - pb.y);
        const labelDist = labelGap
          ? Math.hypot(
            radialLabelPoint(pa, cx, cy, labelGap).x - radialLabelPoint(pb, cx, cy, labelGap).x,
            radialLabelPoint(pa, cx, cy, labelGap).y - radialLabelPoint(pb, cx, cy, labelGap).y,
          )
          : minSep;
        if (dist >= minSep && labelDist >= labelSep) continue;
        const ring = Math.max(6, (a.radius + b.radius) / 2);
        const need = 2 * Math.asin(Math.min(1, Math.max(minSep, labelSep) / (2 * ring)));
        let delta = angleDelta(b.angle, a.angle);
        if (Math.abs(delta) < 0.001) delta = j > i ? 0.001 : -0.001;
        const push = Math.abs(delta) < need ? (need - Math.abs(delta)) / 2 + 0.02 : 0.035;
        const dir = delta >= 0 ? 1 : -1;
        a.angle -= dir * push;
        b.angle += dir * push;
        moved = true;
      }
    }
    for (const mark of marks) {
      if (mark.radius < 1.5) continue;
      const nearRing = ringsPx.some((ring) => Math.abs(mark.radius - ring) < labelBand);
      if (!nearRing) continue;
      const off = angleDelta(mark.angle, LABEL_ANGLE);
      const clear = Math.max(0.5, (minSep + 10) / Math.max(mark.radius, 12));
      if (Math.abs(off) >= clear) continue;
      mark.angle += off >= 0 ? clear - off + 0.02 : -(clear + off) - 0.02;
      moved = true;
    }
    if (!moved) break;
  }

  return marks.map((mark) => (mark.radius < 1.5 ? { x: cx, y: cy } : place(mark)));
}

/** Push overlapping hole labels apart without moving the dots they belong to. */
export function separateRadialLabels(labels: RadialMark[], minSep = 18, max = 348): RadialMark[] {
  const out = labels.map((label) => ({ ...label }));
  for (let pass = 0; pass < 60; pass++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const dx = out[j].x - out[i].x;
        const dy = out[j].y - out[i].y;
        const dist = Math.hypot(dx, dy) || 0.01;
        if (dist >= minSep) continue;
        const push = (minSep - dist) / 2 + 0.2;
        const ux = dx / dist;
        const uy = dy / dist;
        out[i].x -= ux * push;
        out[i].y -= uy * push;
        out[j].x += ux * push;
        out[j].y += uy * push;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return out.map((label) => ({
    x: Math.max(12, Math.min(348, label.x)),
    y: Math.max(12, Math.min(max, label.y)),
  }));
}

/** Place a hole label just outside its dot, away from the cup. */
export function radialLabelPoint(point: RadialMark, cx: number, cy: number, gap = 11): RadialMark {
  const dx = point.x - cx;
  const dy = point.y - cy;
  const radius = Math.hypot(dx, dy);
  if (radius < 1.5) return { x: cx, y: cy - gap - 2 };
  return {
    x: point.x + (dx / radius) * gap,
    y: point.y + (dy / radius) * gap,
  };
}
