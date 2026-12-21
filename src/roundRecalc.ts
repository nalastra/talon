import { yardsBetween } from "./geo";
import type { CourseData, HoleData, HoleScore, Round, Shot } from "./types";

function swingsOf(hole: HoleScore): Shot[] {
  return hole.shots.filter((shot) => !shot.putt);
}

function puttsOf(hole: HoleScore): Shot[] {
  return hole.shots.filter((shot) => shot.putt);
}

function courseHoleOf(hole: HoleScore, course: CourseData): HoleData | undefined {
  return course.holes[hole.number - 1];
}

/** Re-chain one hole from the current shot, putt, and pin positions. */
export function recalculateHole(hole: HoleScore, _courseHole: HoleData, _course: CourseData): void {
  const pin = hole.pin;
  const swings = swingsOf(hole);
  const putts = puttsOf(hole);

  swings.forEach((shot) => {
    shot.startToPin = yardsBetween(shot.start, pin);
  });

  putts.forEach((shot, index) => {
    const next = putts[index + 1]?.start ?? pin;
    shot.start = { ...shot.start };
    shot.end = { ...next };
    shot.distanceYards = yardsBetween(shot.start, next);
    shot.startToPin = yardsBetween(shot.start, pin);
    shot.proximityFt = Math.max(1, Math.round(yardsBetween(shot.start, pin) * 3));
    shot.lie = "green";
    shot.endLie = "green";
    shot.club = shot.club || "Pt";
  });

  swings.forEach((shot, index) => {
    const next = swings[index + 1];
    if (next) {
      shot.end = { ...next.start };
      shot.distanceYards = yardsBetween(shot.start, next.start);
      shot.endLie = next.lie;
      return;
    }
    if (putts[0]) {
      shot.end = { ...putts[0].start };
      shot.distanceYards = yardsBetween(shot.start, putts[0].start);
      shot.endLie = "green";
      return;
    }
    if (hole.putts > 0 || hole.holed) {
      shot.end = { ...pin };
      shot.distanceYards = yardsBetween(shot.start, pin);
      shot.endLie = "green";
      return;
    }
    shot.end = { ...shot.start };
    shot.distanceYards = 0;
    shot.endLie = shot.lie;
  });

  if (putts.length) hole.putts = putts.length;
}

/**
 * Recalculate one hole, then leave the round ready for summary, strokes gained,
 * and shot-of-the-day. `holeIndex` is the zero-based index in `round.holes`.
 */
export function recalculateHoleAndRound(round: Round, holeIndex: number, course: CourseData): void {
  const hole = round.holes[holeIndex];
  if (!hole) return;
  const courseHole = courseHoleOf(hole, course);
  if (!courseHole) return;
  recalculateHole(hole, courseHole, course);
}

export function recalculateRound(round: Round, course: CourseData): void {
  round.holes.forEach((_, index) => recalculateHoleAndRound(round, index, course));
}
