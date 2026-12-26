export const ELEV_COOLDOWN_MS = 60_000;

/** True when this elevation pair may be fetched again. */
export function elevationFetchDue(
  lastAttemptAt: number | undefined,
  now: number,
  cooldownMs = ELEV_COOLDOWN_MS,
): boolean {
  if (lastAttemptAt == null) return true;
  return now - lastAttemptAt >= cooldownMs;
}

/** Skip a Strategy/Scout re-render when both elevation lookups came back empty. */
export function elevationRefreshShouldRender(fromMeters: number | null, toMeters: number | null): boolean {
  return fromMeters != null || toMeters != null;
}
