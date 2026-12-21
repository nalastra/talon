/** Live GPS club taps log immediately unless the golfer armed map placement. */
export function liveClubTapLogsAtGps(liveGps: boolean, mapPlaceToggle: boolean, fixUsable: boolean): boolean {
  return liveGps && fixUsable && !mapPlaceToggle;
}

/**
 * Map taps place a shot when the golfer armed placement, or when club picking
 * is open and Live GPS cannot log at the current fix.
 */
export function mapPlacementArmed(input: {
  placeShot: boolean;
  clubPicker: boolean;
  holeEdit: boolean;
  liveGps: boolean;
  fixUsable: boolean;
}): boolean {
  if (input.placeShot) return true;
  if (!input.clubPicker || input.holeEdit) return false;
  if (input.liveGps && input.fixUsable) return false;
  return true;
}
