import type { HoleScore, Round } from "./types";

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
