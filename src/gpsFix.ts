/** Freshness window for a live GPS fix. On-course players standing still keep a recent fix longer. */
export const ON_COURSE_FIX_AGE_MS = 120_000;
export const ON_COURSE_FIX_ACCURACY_M = 65;
export const OFF_COURSE_FIX_AGE_MS = 15_000;
export const OFF_COURSE_FIX_ACCURACY_M = 40;

export function gpsFixFresh(ageMs: number, accuracyM: number, onCourse: boolean): boolean {
  if (!(ageMs >= 0) || !(accuracyM >= 0)) return false;
  const maxAge = onCourse ? ON_COURSE_FIX_AGE_MS : OFF_COURSE_FIX_AGE_MS;
  const maxAcc = onCourse ? ON_COURSE_FIX_ACCURACY_M : OFF_COURSE_FIX_ACCURACY_M;
  return ageMs <= maxAge && accuracyM <= maxAcc;
}

/** Track Shot stays on GPS only when the live fix is fresh enough and the player is on the course. */
export function trackShotUsesGps(liveGps: boolean, fixFresh: boolean, onCourse: boolean): boolean {
  if (!liveGps) return true;
  return fixFresh && onCourse;
}

/** Live GPS yardages and the player line stay on only while the fix is within this range of the hole. */
export const LIVE_HOLE_RANGE_YD = 999;

export function gpsNearHole(distanceToGreenYd: number, yardages: number[]): boolean {
  if (!(distanceToGreenYd >= 0) || distanceToGreenYd > LIVE_HOLE_RANGE_YD) return false;
  return yardages.every((yards) => Number.isFinite(yards) && yards <= LIVE_HOLE_RANGE_YD);
}

/** Far GPS opens tee-box preview. A fix within 999 yards resumes live GPS. */
export function liveHoleUsesGps(liveGps: boolean, fixUsable: boolean, nearHole: boolean): boolean {
  return liveGps && fixUsable && nearHole;
}
