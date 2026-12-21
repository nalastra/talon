import type { Shot } from "./types";

/** Insert a non-putt swing before the first putt, matching placeEditedShot. */
export function insertSwingBeforePutts(shots: Shot[], shot: Shot): void {
  const puttAt = shots.findIndex((item) => item.putt);
  if (puttAt >= 0) shots.splice(puttAt, 0, shot);
  else shots.push(shot);
}
