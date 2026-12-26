/** Show the rotate blocker only on a genuinely sideways phone viewport.
 * Ratios under 1.4 stay unlocked so upright 4:3 and 10:9 foldables, including
 * chrome-shortened unfolded screens, keep the portrait layout. */
export function needsPortraitLock(viewportWidth: number, viewportHeight: number): boolean {
  if (!(viewportWidth > 0 && viewportHeight > 0)) return false;
  if (viewportWidth / viewportHeight < 1.4) return false;
  return true;
}

/** Keep typing usable when the soft keyboard shortens an upright viewport. */
export function suppressPortraitLockForKeyboard(typing: boolean, deviceLandscape: boolean): boolean {
  return typing && !deviceLandscape;
}
