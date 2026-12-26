import type { Lie, Round, Shot } from "./types";

export type InclusionChoice = "used" | "excluded";
export type ClubDistanceMode = "pavg" | "all" | "manual";

export interface AuditedShot {
  id: string;
  roundId: string;
  hole: number;
  club: string;
  yards: number;
  carry: number | null;
  lie: Lie;
  endLie: Lie;
  penalty: number;
  at: number;
  courseId: string;
  included: boolean;
  reason: string;
  manual: boolean;
}

export interface ClubPavg {
  club: string;
  n: number;
  used: number;
  excluded: number;
  pavg: number | null;
  carry: number | null;
  min: number | null;
  max: number | null;
  spread: number | null;
  lowSample: boolean;
  label: string;
  shots: AuditedShot[];
}

const OVERRIDE_KEY = "rangefinder.shotInclusion";
const MODE_KEY = "rangefinder.clubDistanceMode";
const MANUAL_KEY = "rangefinder.clubManual";

function mean(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((sum, n) => sum + n, 0) / values.length;
}

function median(values: number[]): number {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function stdev(values: number[]): number {
  if (values.length < 2) return 0;
  const avg = mean(values) ?? 0;
  const variance = values.reduce((sum, n) => sum + (n - avg) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

export function tagExclusion(shot: Pick<Shot, "lie" | "penalty" | "putt">): string | null {
  if (shot.putt) return "Putt";
  if ((shot.penalty ?? 0) > 0) return "Auto-Excluded · Penalty";
  if (shot.lie === "recovery") return "Auto-Excluded · Recovery Punch";
  return null;
}

export function loadInclusionOverrides(): Record<string, InclusionChoice> {
  try {
    const raw = localStorage.getItem(OVERRIDE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, InclusionChoice>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveInclusionOverride(shotId: string, choice: InclusionChoice): void {
  const next = loadInclusionOverrides();
  next[shotId] = choice;
  try {
    localStorage.setItem(OVERRIDE_KEY, JSON.stringify(next));
  } catch {
    // Inclusion choices stay in memory for this session if storage is full.
  }
}

export function loadClubDistanceMode(): ClubDistanceMode {
  try {
    const raw = localStorage.getItem(MODE_KEY);
    if (raw === "all" || raw === "manual" || raw === "pavg") return raw;
  } catch {
    // Default to smart P-Avg.
  }
  return "pavg";
}

export function saveClubDistanceMode(mode: ClubDistanceMode): void {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Mode still applies for this session.
  }
}

export function loadManualClubYards(): Record<string, number> {
  try {
    const raw = localStorage.getItem(MANUAL_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function clearManualClubYards(club: string): void {
  const next = loadManualClubYards();
  delete next[club];
  try {
    localStorage.setItem(MANUAL_KEY, JSON.stringify(next));
  } catch {
    // Clearing the override still applies for this session.
  }
}

export function saveManualClubYards(club: string, yards: number): void {
  const next = loadManualClubYards();
  next[club] = yards;
  try {
    localStorage.setItem(MANUAL_KEY, JSON.stringify(next));
  } catch {
    // Manual distance still applies for this session.
  }
}

export function collectClubShots(rounds: Round[], club: string, profileId?: string | null): AuditedShot[] {
  const out: AuditedShot[] = [];
  for (const round of rounds) {
    if (!round.finishedAt) continue;
    if (profileId && (round.profileId ?? null) !== profileId && !(profileId === "default" && !round.profileId)) continue;
    for (const hole of round.holes) {
      for (const shot of hole.shots) {
        if (shot.putt || shot.club !== club || shot.distanceYards < 4) continue;
        out.push({
          id: shot.id,
          roundId: round.id,
          hole: hole.number,
          club: shot.club,
          yards: shot.distanceYards,
          carry: null,
          lie: shot.lie,
          endLie: shot.endLie,
          penalty: shot.penalty ?? 0,
          at: round.finishedAt ?? round.startedAt,
          courseId: round.courseId,
          included: true,
          reason: "",
          manual: false,
        });
      }
    }
  }
  return out.sort((a, b) => b.at - a.at);
}

export function auditShots(
  shots: AuditedShot[],
  overrides: Record<string, InclusionChoice> = {},
): AuditedShot[] {
  const tagged = shots.map((shot) => {
    const tag = tagExclusion({ lie: shot.lie, penalty: shot.penalty, putt: false });
    return { ...shot, included: !tag, reason: tag ?? "", manual: false };
  });
  const full = tagged.filter((shot) => shot.included);
  const yards = full.map((shot) => shot.yards);
  const n = yards.length;
  if (n >= 5) {
    const mid = median(yards);
    const sd = stdev(yards);
    for (const shot of tagged) {
      if (!shot.included) continue;
      const mishit = mid > 0 && shot.yards < mid * 0.65;
      const twoSd = sd > 0 && shot.yards < mid - 2 * sd;
      if (mishit || twoSd) {
        shot.included = false;
        shot.reason = "Auto-Excluded · Mishit Outlier";
      }
    }
  }
  const remaining = tagged.filter((shot) => shot.included).sort((a, b) => a.yards - b.yards);
  if (remaining.length >= 7) {
    const trim = Math.max(1, Math.round(remaining.length * 0.15));
    const low = new Set(remaining.slice(0, trim).map((shot) => shot.id));
    const high = new Set(remaining.slice(remaining.length - trim).map((shot) => shot.id));
    for (const shot of tagged) {
      if (!shot.included) continue;
      if (low.has(shot.id)) {
        shot.included = false;
        shot.reason = "Auto-Excluded · Bottom Trim";
      } else if (high.has(shot.id)) {
        shot.included = false;
        shot.reason = "Auto-Excluded · Top Trim";
      }
    }
  }
  for (const shot of tagged) {
    const choice = overrides[shot.id];
    if (!choice) continue;
    shot.manual = true;
    shot.included = choice === "used";
    shot.reason = choice === "used" ? "Manual · Used" : "Manual · Excluded";
  }
  return tagged;
}

export function clubPavg(
  rounds: Round[],
  club: string,
  options: { profileId?: string | null; mode?: ClubDistanceMode; overrides?: Record<string, InclusionChoice> } = {},
): ClubPavg {
  const mode = options.mode ?? "pavg";
  const overrides = options.overrides ?? {};
  const raw = collectClubShots(rounds, club, options.profileId);
  const audited = mode === "all"
    ? raw.map((shot) => ({ ...shot, included: true, reason: "All shots", manual: false }))
    : auditShots(raw, overrides);
  const used = audited.filter((shot) => shot.included);
  const yards = used.map((shot) => shot.yards);
  const fullSwing = raw.filter((shot) => !tagExclusion({ lie: shot.lie, penalty: shot.penalty })).length;
  const lowSample = fullSwing < 5;
  const pavg = mean(yards);
  return {
    club,
    n: raw.length,
    used: used.length,
    excluded: audited.length - used.length,
    pavg,
    carry: null,
    min: yards.length ? Math.min(...yards) : null,
    max: yards.length ? Math.max(...yards) : null,
    spread: yards.length >= 2 ? stdev(yards) : null,
    lowSample,
    label: raw.length === 0 ? "— · 0 shots" : lowSample && mode !== "all" ? "AVG · P-Avg unlocks at 5 swings" : mode === "all" ? "ALL SHOTS" : "P-AVG",
    shots: audited,
  };
}

export function bagGaps(rows: Array<{ club: string; yards: number | null }>): Array<{ from: string; to: string; gap: number }> {
  const ranked = rows
    .filter((row) => row.club.toLowerCase() !== "pt" && row.yards != null && row.yards > 0)
    .sort((a, b) => (b.yards ?? 0) - (a.yards ?? 0));
  const gaps: Array<{ from: string; to: string; gap: number }> = [];
  const diffs: number[] = [];
  for (let i = 1; i < ranked.length; i++) {
    diffs.push((ranked[i - 1].yards ?? 0) - (ranked[i].yards ?? 0));
  }
  const mid = diffs.length ? median(diffs) : 0;
  for (let i = 1; i < ranked.length; i++) {
    const gap = (ranked[i - 1].yards ?? 0) - (ranked[i].yards ?? 0);
    if (gap > 18 || (mid > 0 && gap > mid * 1.5 && gap > 12)) {
      gaps.push({ from: ranked[i - 1].club, to: ranked[i].club, gap: Math.round(gap) });
    }
  }
  return gaps.sort((a, b) => b.gap - a.gap).slice(0, 2);
}
