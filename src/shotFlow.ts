import type { LatLng } from "./types";

export type ShotSource = "gps" | "map";

export interface ShotDraft {
  source: ShotSource;
  club: string | null;
  spot: LatLng | null;
}

export function emptyDraft(source: ShotSource): ShotDraft {
  return { source, club: null, spot: null };
}

/** GPS logs as soon as a club is chosen. Tap Map logs when both club and spot exist. */
export function shotDraftReady(draft: ShotDraft, gpsReady: boolean): boolean {
  if (!draft.club) return false;
  if (draft.source === "gps") return gpsReady;
  return Boolean(draft.spot);
}

export function chooseClub(draft: ShotDraft, club: string): ShotDraft {
  return { ...draft, club };
}

export function chooseSpot(draft: ShotDraft, spot: LatLng): ShotDraft {
  return { ...draft, source: "map", spot: { ...spot } };
}

export function chooseSource(draft: ShotDraft, source: ShotSource): ShotDraft {
  return { ...draft, source, spot: source === "gps" ? null : draft.spot };
}

export function tournamentHidesAdvice(tournamentLegal: boolean): boolean {
  return tournamentLegal;
}
