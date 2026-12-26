import { detectLie, centerlineMissSide } from "./geo";
import type { CourseData, FairwayResult, HoleCard, HoleData, HoleScore } from "./types";

export function emptyHoleCard(par: number): HoleCard {
  return {
    strokes: par,
    putts: 0,
    penalties: 0,
    fairway: "",
    gir: null,
    strokesManual: false,
    puttsManual: false,
    penaltiesManual: false,
    fairwayManual: false,
    girManual: false,
    saved: false,
  };
}

export function trackedPenalties(hole: HoleScore): number {
  return hole.shots.reduce((sum, shot) => sum + (shot.penalty ?? 0), 0);
}

export function trackedStrokes(hole: HoleScore): number {
  return hole.shots.filter((shot) => !shot.putt).length + hole.putts + trackedPenalties(hole);
}

export function autoFairway(hole: HoleScore, data: HoleData, course: CourseData): FairwayResult {
  if (hole.par < 4) return "";
  const swings = hole.shots.filter((shot) => !shot.putt);
  const first = swings[0];
  if (!first || first.distanceYards < 4) return "";
  if ((first.penalty ?? 0) > 0) {
    const side = centerlineMissSide(data, first.end);
    return side === "left" ? "L" : "R";
  }
  const second = swings[1];
  const lie = second ? second.lie : first.endLie || detectLie(first.end, data, course);
  if (lie === "fairway" || detectLie(first.end, data, course) === "fairway") return "Hit";
  const side = centerlineMissSide(data, first.end);
  return side === "left" ? "L" : "R";
}

export function autoGir(hole: HoleScore, data: HoleData, course: CourseData): boolean | null {
  const swings = hole.shots.filter((shot) => !shot.putt);
  if (!swings.length && hole.putts <= 0) return null;
  const limit = Math.max(1, hole.par - 2);
  const strokes = swings.reduce((sum, shot) => sum + 1 + (shot.penalty ?? 0), 0);
  if (strokes > limit) return false;
  if (hole.putts > 0 && strokes <= limit) return true;
  const regulation = swings.filter((shot) => shot.index <= limit);
  const last = regulation[regulation.length - 1];
  if (!last) return false;
  return last.endLie === "green" || last.lie === "green" || detectLie(last.end, data, course) === "green";
}

export function holeResultReady(hole: Pick<HoleScore, "holed" | "card" | "counted">): boolean {
  return Boolean(hole.card?.saved) || Boolean(hole.holed) || Boolean(hole.counted);
}

export function scoreBadge(strokes: number, par: number, saved = true): string {
  if (!saved) return "";
  if (strokes === 1 && par === 3) return "HOLE IN ONE";
  const diff = strokes - par;
  if (diff <= -3) return "ALBATROSS";
  if (diff === -2) return "EAGLE";
  if (diff === -1) return "BIRDIE";
  if (diff === 0) return "PAR";
  if (diff === 1) return "BOGEY";
  return "DOUBLE+";
}

/** Fill any field the golfer has not overridden from the tracked shots. */
export function syncHoleCard(hole: HoleScore, data: HoleData, course: CourseData): HoleCard {
  const card = hole.card ? { ...hole.card } : emptyHoleCard(hole.par);
  const tracked = trackedStrokes(hole);
  const penaltyDelta = card.penaltiesManual ? card.penalties - trackedPenalties(hole) : 0;
  if (!card.strokesManual) card.strokes = Math.max(1, (tracked > 0 ? tracked : hole.par) + penaltyDelta);
  if (!card.puttsManual) card.putts = hole.putts;
  if (!card.penaltiesManual) card.penalties = trackedPenalties(hole);
  if (!card.fairwayManual) card.fairway = autoFairway(hole, data, course);
  if (!card.girManual) card.gir = autoGir(hole, data, course);
  hole.card = card;
  return card;
}

export function applySavedCard(hole: HoleScore): void {
  const card = hole.card;
  if (!card?.saved) return;
  hole.putts = Math.max(0, card.putts);
}
