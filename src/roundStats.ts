import { yardsBetween } from "./geo";
import { roundProfileId } from "./profiles";
import { strokesGainedRound } from "./sg";
import type { HoleScore, Round, SgBenchmark } from "./types";

export function holeStrokeTotal(hole: HoleScore): number {
  if (hole.card?.saved) return Math.max(0, hole.card.strokes);
  const penalties = hole.shots.reduce((sum, shot) => sum + (shot.penalty ?? 0), 0);
  return hole.shots.filter((shot) => !shot.putt).length + hole.putts + penalties;
}

export function roundStrokeTotal(round: Round): number {
  return round.holes.reduce((sum, hole) => sum + holeStrokeTotal(hole), 0);
}

/** Finished rounds with at least one scored stroke. Empty 0-stroke rounds stay out of Avg and Best. */
export function scoredRoundTotals(rounds: Round[]): number[] {
  return rounds
    .filter((round) => Boolean(round.finishedAt))
    .map(roundStrokeTotal)
    .filter((total) => total > 0);
}

export interface GolferMenuStats {
  scoringAvg: number | null;
  sgAvg: number | null;
  driveAvg: number | null;
}

function driveYards(hole: HoleScore): number | null {
  if (hole.par < 4) return null;
  const swings = hole.shots.filter((shot) => !shot.putt);
  const first = swings[0];
  if (!first) return null;
  if (first.distanceYards >= 4) return first.distanceYards;
  const second = swings[1];
  if (!second) return null;
  const yards = yardsBetween(first.start, second.start);
  return yards >= 4 ? yards : null;
}

/** Saved, non-sample rounds for one golfer. Built-in sample rounds stay out of the front-menu stats. */
export function golferSavedRounds(rounds: Round[], profileId: string | null | undefined): Round[] {
  const id = roundProfileId(profileId);
  return rounds.filter((round) => !round.sample && Boolean(round.finishedAt) && roundProfileId(round.profileId) === id);
}

export function golferMenuStats(
  rounds: Round[],
  profileId: string | null | undefined,
  benchmark: SgBenchmark,
): GolferMenuStats {
  const saved = golferSavedRounds(rounds, profileId)
    .slice()
    .sort((a, b) => (b.finishedAt ?? b.startedAt) - (a.finishedAt ?? a.startedAt))
    .slice(0, 10);
  const totals = scoredRoundTotals(saved);
  const scoringAvg = totals.length ? totals.reduce((sum, n) => sum + n, 0) / totals.length : null;
  const sgRounds = saved.filter((round) => round.holes.some((hole) => hole.shots.length > 0));
  const sgAvg = sgRounds.length
    ? sgRounds.reduce((sum, round) => sum + strokesGainedRound(round, benchmark).total, 0) / sgRounds.length
    : null;
  const drives = saved.flatMap((round) => round.holes.map(driveYards).filter((yards): yards is number => yards != null));
  const driveAvg = drives.length ? drives.reduce((sum, n) => sum + n, 0) / drives.length : null;
  return { scoringAvg, sgAvg, driveAvg };
}
