import { buildRoundAnalytics } from "./roundAnalytics";
import { holeStrokeTotal, roundStrokeTotal } from "./roundStats";
import { strokesGainedRound } from "./sg";
import type { CourseData, Round, SgBenchmark } from "./types";

export type CareerWindow = "L5" | "L10" | "L20" | "SZN" | "ALL";

export interface CareerFilter {
  window: CareerWindow;
  benchmark: SgBenchmark;
  courseId: string | null;
}

const FILTER_KEY = "rangefinder.careerFilter";

export function loadCareerFilter(fallback: SgBenchmark): CareerFilter {
  try {
    const raw = localStorage.getItem(FILTER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CareerFilter;
      if (parsed && ["L5", "L10", "L20", "SZN", "ALL"].includes(parsed.window)) {
        return {
          window: parsed.window,
          benchmark: parsed.benchmark ?? fallback,
          courseId: parsed.courseId ?? null,
        };
      }
    }
  } catch {
    // Fall through to the default window.
  }
  return { window: "L10", benchmark: fallback, courseId: null };
}

export function saveCareerFilter(filter: CareerFilter): void {
  try {
    localStorage.setItem(FILTER_KEY, JSON.stringify(filter));
  } catch {
    // Filter still applies for this session.
  }
}

export function finishedRounds(rounds: Round[], profileId: string | null): Round[] {
  return rounds
    .filter((round) => Boolean(round.finishedAt) && roundStrokeTotal(round) > 0)
    .filter((round) => {
      if (!profileId || profileId === "default") return !round.profileId || round.profileId === "default";
      return (round.profileId ?? null) === profileId;
    })
    .sort((a, b) => (b.finishedAt ?? b.startedAt) - (a.finishedAt ?? a.startedAt));
}

export function windowRounds(rounds: Round[], filter: CareerFilter, now = Date.now()): Round[] {
  const scoped = filter.courseId ? rounds.filter((round) => round.courseId === filter.courseId) : rounds;
  if (filter.window === "ALL") return scoped;
  if (filter.window === "SZN") {
    const year = new Date(now).getFullYear();
    return scoped.filter((round) => new Date(round.finishedAt ?? round.startedAt).getFullYear() === year);
  }
  const count = filter.window === "L5" ? 5 : filter.window === "L10" ? 10 : 20;
  return scoped.slice(0, count);
}

function scoreDiff(round: Round, course: CourseData | undefined): number | null {
  if (!course) return null;
  const tee = course.teeSets.find((item) => item.id === round.teeId) ?? course.teeSets[0];
  if (!tee) return null;
  const score = roundStrokeTotal(round);
  if (score <= 0) return null;
  return ((score - tee.rating) * 113) / tee.slope;
}

export function handicapIndex(rounds: Round[], courseOf: (id: string) => CourseData | undefined): number | null {
  if (rounds.length < 3) return null;
  const diffs = rounds
    .map((round) => scoreDiff(round, courseOf(round.courseId)))
    .filter((value): value is number => value != null)
    .sort((a, b) => a - b);
  if (diffs.length < 3) return null;
  const use = diffs.length >= 20 ? 8 : diffs.length >= 12 ? 6 : diffs.length >= 9 ? 4 : diffs.length >= 6 ? 2 : 1;
  const slice = diffs.slice(0, Math.min(use, diffs.length));
  const avg = slice.reduce((sum, n) => sum + n, 0) / slice.length;
  return Math.round(avg * 0.96 * 10) / 10;
}

export interface CareerOverview {
  rounds: Round[];
  count: number;
  scoringAvg: number | null;
  low: number | null;
  sgPerRound: number | null;
  pillars: { ott: number; app: number; arg: number; putt: number };
  handicap: number | null;
  building: boolean;
}

export function careerOverview(
  rounds: Round[],
  filter: CareerFilter,
  courseOf: (id: string) => CourseData | undefined,
): CareerOverview {
  const selected = windowRounds(rounds, filter);
  const scores = selected.map(roundStrokeTotal).filter((n) => n > 0);
  const sg = selected.map((round) => strokesGainedRound(round, filter.benchmark));
  const sum = (key: "ott" | "app" | "arg" | "putt" | "total") =>
    sg.length ? sg.reduce((acc, item) => acc + item[key], 0) / sg.length : null;
  return {
    rounds: selected,
    count: selected.length,
    scoringAvg: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
    low: scores.length ? Math.min(...scores) : null,
    sgPerRound: sum("total"),
    pillars: {
      ott: sum("ott") ?? 0,
      app: sum("app") ?? 0,
      arg: sum("arg") ?? 0,
      putt: sum("putt") ?? 0,
    },
    handicap: handicapIndex(rounds, courseOf),
    building: rounds.length < 3,
  };
}

export function roundSg(round: Round, benchmark: SgBenchmark): number {
  return strokesGainedRound(round, benchmark).total;
}

export function scoringMix(rounds: Round[]): { eagle: number; birdie: number; par: number; bogey: number; dbl: number; holes: number } {
  const mix = { eagle: 0, birdie: 0, par: 0, bogey: 0, dbl: 0, holes: 0 };
  for (const round of rounds) {
    for (const hole of round.holes) {
      const strokes = holeStrokeTotal(hole);
      if (strokes <= 0) continue;
      mix.holes += 1;
      const rel = strokes - hole.par;
      if (rel <= -2) mix.eagle += 1;
      else if (rel === -1) mix.birdie += 1;
      else if (rel === 0) mix.par += 1;
      else if (rel === 1) mix.bogey += 1;
      else mix.dbl += 1;
    }
  }
  return mix;
}

export function analyticsFor(round: Round, course: CourseData, benchmark: SgBenchmark) {
  return buildRoundAnalytics(round, course, benchmark);
}
