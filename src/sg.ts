import type { Lie, SgBenchmark, Shot, HoleScore, Round } from "./types";

/** PGA expected strokes by distance (yards) and lie. Interpolated. */
const FAIRWAY: Array<[number, number]> = [
  [10, 2.18],
  [20, 2.4],
  [40, 2.6],
  [60, 2.7],
  [80, 2.75],
  [100, 2.8],
  [120, 2.85],
  [140, 2.91],
  [160, 2.98],
  [180, 3.08],
  [200, 3.19],
  [220, 3.32],
  [240, 3.45],
  [260, 3.58],
  [280, 3.7],
  [320, 3.84],
  [360, 3.99],
  [400, 4.08],
  [450, 4.2],
  [500, 4.4],
  [550, 4.6],
];

const ROUGH: Array<[number, number]> = [
  [10, 2.34],
  [20, 2.59],
  [40, 2.78],
  [60, 2.91],
  [80, 2.96],
  [100, 3.02],
  [120, 3.08],
  [140, 3.15],
  [160, 3.23],
  [180, 3.31],
  [200, 3.42],
  [220, 3.53],
  [240, 3.64],
  [260, 3.74],
  [280, 3.83],
  [320, 4.0],
  [400, 4.2],
  [500, 4.5],
];

const SAND: Array<[number, number]> = [
  [10, 2.43],
  [20, 2.53],
  [40, 2.82],
  [60, 2.92],
  [80, 3.12],
  [100, 3.23],
  [120, 3.21],
  [140, 3.22],
  [160, 3.28],
  [180, 3.4],
  [200, 3.55],
  [240, 3.8],
  [300, 4.1],
];

const GREEN_FT: Array<[number, number]> = [
  [1, 1.0],
  [2, 1.01],
  [3, 1.04],
  [4, 1.13],
  [5, 1.23],
  [6, 1.34],
  [7, 1.42],
  [8, 1.5],
  [10, 1.61],
  [15, 1.78],
  [20, 1.87],
  [30, 1.98],
  [40, 2.06],
  [50, 2.14],
  [60, 2.21],
  [90, 2.4],
];

const TEE: Array<[number, number]> = [
  [100, 2.92],
  [140, 2.97],
  [160, 2.99],
  [180, 3.05],
  [200, 3.12],
  [240, 3.35],
  [280, 3.55],
  [320, 3.72],
  [360, 3.88],
  [400, 3.99],
  [440, 4.1],
  [480, 4.25],
  [520, 4.45],
  [560, 4.65],
];

function interp(table: Array<[number, number]>, x: number): number {
  if (x <= table[0][0]) return table[0][1];
  const last = table[table.length - 1];
  if (x >= last[0]) return last[1] + (x - last[0]) * 0.004;
  for (let i = 1; i < table.length; i++) {
    if (x <= table[i][0]) {
      const [x0, y0] = table[i - 1];
      const [x1, y1] = table[i];
      const t = (x - x0) / (x1 - x0);
      return y0 + (y1 - y0) * t;
    }
  }
  return last[1];
}

const HCP_BUMP: Record<SgBenchmark, number> = {
  pga: 0,
  "0": 0.08,
  "5": 0.22,
  "10": 0.38,
  "15": 0.55,
  "20": 0.74,
};

export function expectedStrokes(
  distanceYards: number,
  lie: Lie,
  benchmark: SgBenchmark,
  onGreenFeet?: number,
): number {
  let base: number;
  if (lie === "green" || onGreenFeet != null) {
    const feet = onGreenFeet ?? distanceYards * 3;
    base = interp(GREEN_FT, Math.max(1, feet));
  } else if (lie === "tee") {
    base = interp(TEE, distanceYards);
  } else if (lie === "sand") {
    base = interp(SAND, distanceYards);
  } else if (lie === "rough" || lie === "recovery" || lie === "water") {
    base = interp(ROUGH, distanceYards) + (lie === "water" ? 1 : lie === "recovery" ? 0.25 : 0);
  } else {
    base = interp(FAIRWAY, distanceYards);
  }
  const bump = HCP_BUMP[benchmark];
  const scale = lie === "green" ? 0.55 : 1;
  return base + bump * scale * (0.65 + Math.min(distanceYards, 400) / 500);
}

export type SgPillar = "ott" | "app" | "arg" | "putt";

export function shotPillar(shot: Shot, par: number): SgPillar {
  if (shot.putt || shot.lie === "green") return "putt";
  if (shot.lie === "tee" && par >= 4) return "ott";
  if (shot.distanceYards <= 30 && shot.lie !== "tee") return "arg";
  if (shot.lie === "tee" && par === 3) return "app";
  return "app";
}

export interface ShotSg {
  shot: Shot;
  sg: number;
  pillar: SgPillar;
}

export function strokesGainedForHole(
  hole: HoleScore,
  benchmark: SgBenchmark,
): ShotSg[] {
  const out: ShotSg[] = [];
  const sequence = hole.shots;
  for (let i = 0; i < sequence.length; i++) {
    const shot = sequence[i];
    const startDist = shot.putt
      ? (shot.proximityFt ?? shot.startToPin * 3)
      : shot.startToPin;
    const startLie = shot.lie;
    const eStart = expectedStrokes(
      shot.putt ? startDist / 3 : startDist,
      startLie,
      benchmark,
      shot.putt ? startDist : undefined,
    );
    let eEnd = 0;
    const next = sequence[i + 1];
    if (next) {
      if (next.putt || next.lie === "green") {
        const feet = next.proximityFt ?? next.distanceYards * 3;
        eEnd = expectedStrokes(feet / 3, "green", benchmark, feet);
      } else {
        eEnd = expectedStrokes(next.startToPin, next.lie, benchmark);
      }
    } else if (hole.holed) {
      eEnd = 0;
    } else {
      eEnd = expectedStrokes(
        shot.endLie === "green" ? 8 : 20,
        shot.endLie,
        benchmark,
        shot.endLie === "green" ? 20 : undefined,
      );
    }
    const sg = eStart - eEnd - 1;
    out.push({ shot, sg, pillar: shotPillar(shot, hole.par) });
  }
  return out;
}

export interface RoundSg {
  total: number;
  ott: number;
  app: number;
  arg: number;
  putt: number;
  shots: ShotSg[];
  best: ShotSg | null;
  leak: ShotSg | null;
}

export function strokesGainedRound(round: Round, benchmark: SgBenchmark): RoundSg {
  const shots: ShotSg[] = [];
  for (const hole of round.holes) {
    shots.push(...strokesGainedForHole(hole, benchmark));
  }
  const sum = (p: SgPillar) =>
    shots.filter((s) => s.pillar === p).reduce((a, s) => a + s.sg, 0);
  const ranked = shots.filter((s) => !s.shot.putt);
  const best = ranked.slice().sort((a, b) => b.sg - a.sg)[0] ?? null;
  const worst = ranked.slice().sort((a, b) => a.sg - b.sg)[0] ?? null;
  const leak = worst && worst.sg < 0 ? worst : null;
  const ott = sum("ott");
  const app = sum("app");
  const arg = sum("arg");
  const putt = sum("putt");
  return {
    total: ott + app + arg + putt,
    ott,
    app,
    arg,
    putt,
    shots,
    best,
    leak,
  };
}

export function benchmarkLabel(b: SgBenchmark): string {
  if (b === "pga") return "PGA";
  if (b === "0") return "0";
  return `${b} HCP`;
}
