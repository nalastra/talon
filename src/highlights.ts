import { yardsBetween } from "./geo";
import type { ShotSg } from "./sg";
import type { HoleScore, Round, Shot } from "./types";

/** True only while the scheduled highlight timer is still the active one. */
export function highlightAdvanceStillArmed(scheduled: number, current: number): boolean {
  return scheduled !== 0 && scheduled === current;
}

export interface HighlightShot {
  shotId: string;
  hole: number;
  club: string;
  yards: number;
  category: string;
  badge: string;
  detail: string;
}

function holeStrokes(h: HoleScore): number {
  if (h.card?.saved) return Math.max(0, h.card.strokes);
  const swings = h.shots.filter((s) => !s.putt).length;
  const penalties = h.shots.reduce((sum, s) => sum + (s.penalty ?? 0), 0);
  return swings + h.putts + penalties;
}

function shotYards(shot: Shot): number {
  return shot.distanceYards > 0 ? shot.distanceYards : yardsBetween(shot.start, shot.end);
}

function pushUnique(out: HighlightShot[], used: Set<string>, item: HighlightShot | null): void {
  if (!item || used.has(item.shotId) || out.length >= 5) return;
  used.add(item.shotId);
  out.push(item);
}

/** Curate 4–5 distinct standout shots across highlight categories. */
export function buildHighlightReel(round: Round, scored: ShotSg[]): HighlightShot[] {
  const played = round.holes.filter((h) => holeStrokes(h) > 0);
  const used = new Set<string>();
  const out: HighlightShot[] = [];

  const best = scored
    .filter((row) => !row.shot.putt)
    .slice()
    .sort((a, b) => b.sg - a.sg)[0];
  if (best) {
    pushUnique(out, used, {
      shotId: best.shot.id,
      hole: best.shot.hole,
      club: best.shot.club,
      yards: shotYards(best.shot),
      category: "Best SG",
      badge: "★ BEST SG",
      detail: `${best.sg >= 0 ? "+" : ""}${best.sg.toFixed(2)} SG`,
    });
  }

  let longest: { hole: HoleScore; shot: Shot } | null = null;
  for (const hole of played) {
    if (hole.par < 4) continue;
    const drive = hole.shots.find((s) => !s.putt);
    if (!drive) continue;
    if (!longest || shotYards(drive) > shotYards(longest.shot)) longest = { hole, shot: drive };
  }
  if (longest) {
    pushUnique(out, used, {
      shotId: longest.shot.id,
      hole: longest.hole.number,
      club: longest.shot.club,
      yards: shotYards(longest.shot),
      category: "Longest Drive",
      badge: "LONGEST DRIVE",
      detail: `${Math.round(shotYards(longest.shot))} yd`,
    });
  }

  let closest: { hole: HoleScore; shot: Shot; feet: number } | null = null;
  for (const hole of played) {
    const swings = hole.shots.filter((s) => !s.putt);
    const approach = swings.length >= 2 ? swings[swings.length - 1] : swings[0];
    if (!approach || (hole.par >= 4 && swings.length < 2)) continue;
    const feet = yardsBetween(approach.end, hole.pin) * 3;
    if (!closest || feet < closest.feet) closest = { hole, shot: approach, feet };
  }
  if (closest) {
    pushUnique(out, used, {
      shotId: closest.shot.id,
      hole: closest.hole.number,
      club: closest.shot.club,
      yards: shotYards(closest.shot),
      category: "Closest Approach",
      badge: "CLOSEST APPROACH",
      detail: `${Math.max(1, Math.round(closest.feet))} ft`,
    });
  }

  let clutch: { hole: HoleScore; shot: Shot; feet: number } | null = null;
  for (const hole of played) {
    if (!hole.holed) continue;
    const putts = hole.shots.filter((s) => s.putt);
    const made = putts[putts.length - 1];
    if (!made) continue;
    const feet = made.proximityFt ?? yardsBetween(made.start, hole.pin) * 3;
    if (!clutch || feet > clutch.feet) clutch = { hole, shot: made, feet };
  }
  if (clutch) {
    pushUnique(out, used, {
      shotId: clutch.shot.id,
      hole: clutch.hole.number,
      club: clutch.shot.club || "Pt",
      yards: clutch.feet / 3,
      category: "Clutch Putt",
      badge: "CLUTCH PUTT",
      detail: `${Math.max(1, Math.round(clutch.feet))} ft`,
    });
  }

  let setup: { hole: HoleScore; shot: Shot } | null = null;
  for (const hole of played) {
    if (holeStrokes(hole) >= hole.par) continue;
    const swings = hole.shots.filter((s) => !s.putt);
    const last = swings[swings.length - 1];
    if (!last) continue;
    if (!setup || hole.par - holeStrokes(hole) > setup.hole.par - holeStrokes(setup.hole)) {
      setup = { hole, shot: last };
    }
  }
  if (setup) {
    pushUnique(out, used, {
      shotId: setup.shot.id,
      hole: setup.hole.number,
      club: setup.shot.club,
      yards: shotYards(setup.shot),
      category: "Birdie/Eagle Setup",
      badge: "BIRDIE SETUP",
      detail: `Hole ${setup.hole.number}`,
    });
  }

  const extras = scored
    .filter((row) => !used.has(row.shot.id))
    .slice()
    .sort((a, b) => b.sg - a.sg);
  for (const row of extras) {
    if (out.length >= 5) break;
    pushUnique(out, used, {
      shotId: row.shot.id,
      hole: row.shot.hole,
      club: row.shot.club,
      yards: shotYards(row.shot),
      category: "Standout Shot",
      badge: "STANDOUT",
      detail: `${row.sg >= 0 ? "+" : ""}${row.sg.toFixed(2)} SG`,
    });
  }

  return out.slice(0, 5);
}
