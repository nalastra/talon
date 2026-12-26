/** Slope, wind yards, and PlaysLike stay hidden in Tournament Mode or when PlaysLike is off. */
export function playsTelemetryOn(tournamentMode: boolean, playsLike: boolean): boolean {
  return !tournamentMode && playsLike;
}

/** Live Caddie header pill copy for tournament, PlaysLike on, and GPS-only states. */
export function caddiePlaysPillLabel(tournamentMode: boolean, playsLike: boolean): string {
  if (tournamentMode) return "TOURNAMENT · GPS";
  return playsLike ? "• PLAYS LIKE ON" : "GPS ONLY";
}
