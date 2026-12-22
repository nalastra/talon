import {
  classifyGreenMiss,
  detectLie,
  centerlineMissSide,
  lieLabel,
  toLocalYards,
  yardsBetween,
} from "./geo";
import { fairwayEdgeMiss, missOffLabel } from "./fairwayMiss";
import { strokesGainedRound, type RoundSg, type ShotSg } from "./sg";
import type { CourseData, HoleData, HoleScore, LatLng, Round, SgBenchmark, Shot } from "./types";

export function pluralize(n: number, singular: string, plural = `${singular}s`): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

export function signedSg(n: number): string {
  if (!Number.isFinite(n)) return "—";
  const v = n.toFixed(2);
  return n > 0 ? `+${v}` : v;
}

export function dash(value: string | number | null | undefined): string {
  if (value == null || value === "" || (typeof value === "number" && !Number.isFinite(value))) return "—";
  return String(value);
}

function swingsOf(h: HoleScore): Shot[] {
  return h.shots.filter((s) => !s.putt);
}

function holeStrokes(h: HoleScore): number {
  if (h.card?.saved) return Math.max(0, h.card.strokes);
  const penalties = h.shots.reduce((a, s) => a + (s.penalty ?? 0), 0);
  return swingsOf(h).length + h.putts + penalties;
}

function driveYards(h: HoleScore): number | null {
  if (h.par < 4) return null;
  const first = swingsOf(h)[0];
  if (!first) return null;
  if (first.distanceYards >= 4) return first.distanceYards;
  const second = swingsOf(h)[1];
  if (!second) return null;
  const yards = yardsBetween(first.start, second.start);
  return yards >= 4 ? yards : null;
}

function landingPoint(h: HoleScore): LatLng | null {
  const second = swingsOf(h)[1];
  if (second) return second.start;
  const first = swingsOf(h)[0];
  if (!first || first.distanceYards < 4) return null;
  return first.end;
}

function fwyHit(h: HoleScore, hole: HoleData, course: CourseData): boolean {
  if (h.par < 4) return false;
  const first = swingsOf(h)[0];
  if (first && (first.penalty ?? 0) > 0) return false;
  const second = swingsOf(h)[1];
  if (second) return second.lie === "fairway";
  if (!first || first.distanceYards < 4) return false;
  return first.endLie === "fairway" || detectLie(first.end, hole, course) === "fairway";
}

function girHit(h: HoleScore, hole: HoleData, course: CourseData): boolean {
  const limit = Math.max(1, h.par - 2);
  const strokes = swingsOf(h).reduce((sum, shot) => sum + 1 + (shot.penalty ?? 0), 0);
  if (holeStrokes(h) <= 0 || strokes > limit) return false;
  if (h.putts > 0) return true;
  const swings = swingsOf(h);
  if (swings.some((s) => s.index <= limit && s.lie === "green")) return true;
  const regulation = swings.filter((s) => s.index <= limit);
  const last = regulation[regulation.length - 1];
  if (!last || last.distanceYards < 1) return false;
  return last.endLie === "green" || detectLie(last.end, hole, course) === "green";
}

export type MissSide = "left" | "fairway" | "right";

export function teeMissSide(h: HoleScore, hole: HoleData, course: CourseData): MissSide {
  if (fwyHit(h, hole, course)) return "fairway";
  const at = landingPoint(h);
  if (!at) return "right";
  return centerlineMissSide(hole, at);
}

function landingLie(h: HoleScore, hole: HoleData, course: CourseData): Shot["lie"] {
  const second = swingsOf(h)[1];
  if (second) return second.lie;
  const first = swingsOf(h)[0];
  if (!first) return "rough";
  return first.endLie || detectLie(first.end, hole, course);
}

function clubName(club: string): string {
  if (club === "Dr") return "Driver";
  if (club === "Pt") return "Putter";
  return club;
}

function avg(nums: number[]): number | null {
  if (!nums.length) return null;
  return nums.reduce((a, n) => a + n, 0) / nums.length;
}

function pct(part: number, whole: number): number {
  return whole ? Math.round((part / whole) * 100) : 0;
}

function feetFromPin(at: LatLng, pin: LatLng): number {
  return Math.max(0, yardsBetween(at, pin) * 3);
}

function approachShot(h: HoleScore): Shot | null {
  const swings = swingsOf(h);
  if (!swings.length) return null;
  const limit = Math.max(1, h.par - 2);
  const regulation = swings.filter((s) => s.index <= limit);
  const reached = [...regulation].reverse().find((s) => s.endLie === "green" || s.lie === "green");
  return reached ?? regulation[regulation.length - 1] ?? swings[swings.length - 1];
}

function approachLanding(h: HoleScore): LatLng | null {
  const shot = approachShot(h);
  if (shot && shot.distanceYards >= 1) return shot.end;
  const putt = h.shots.find((s) => s.putt);
  if (putt) return putt.start;
  return null;
}

export type GreenMiss = "long" | "short" | "left" | "right";

export function greenMissDir(hole: HoleData, pin: LatLng, landing: LatLng, origin?: LatLng): GreenMiss {
  const from = origin ?? hole.teePoint;
  return classifyGreenMiss(from, pin, landing);
}

function approachOrigin(h: HoleScore, hole: HoleData): LatLng {
  return approachShot(h)?.start ?? hole.teePoint;
}

function sgForShot(sg: RoundSg, shotId: string): number {
  return sg.shots.find((s) => s.shot.id === shotId)?.sg ?? 0;
}

export interface TeeLogRow {
  hole: number;
  shotId: string;
  club: string;
  yards: number;
  side: MissSide;
  lie: Shot["lie"];
  result: string;
  tone: "hit" | "left" | "right";
  yardsOff: number;
}

export interface ClubTeeRow {
  club: string;
  label: string;
  shots: number;
  fairwayPct: number;
  avgYards: number;
  avgSg: number;
}

export interface FwyDot {
  yards: number;
  lateralYards: number;
  yardsOff: number;
  side: MissSide;
  hole: number;
  club: string;
  shotId: string;
}

export interface FwyAnalytics {
  holes: number;
  hits: number;
  pct: number;
  hitFrac: string;
  avgHit: string;
  avgMiss: string;
  left: number;
  right: number;
  leftPct: number;
  hitPct: number;
  rightPct: number;
  missSummary: string;
  clubs: ClubTeeRow[];
  log: TeeLogRow[];
  dots: FwyDot[];
  maxYards: number;
}

export interface GirDot {
  x: number;
  y: number;
  hit: boolean;
  proxFt: number;
  miss: GreenMiss | null;
  hole: number;
  club: string;
  yards: number;
}

export interface ApproachLogRow {
  hole: number;
  shotId: string;
  club: string;
  yards: number;
  lie: string;
  landing: string;
  result: string;
  tone: "gir" | "scramble" | "miss";
}

export interface ProxBucket {
  label: string;
  avgFt: string;
  shots: number;
  width: number;
}

export interface GirAnalytics {
  holes: number;
  hits: number;
  pct: number;
  hitFrac: string;
  avgProx: string;
  scrambleFrac: string;
  scramblePct: number;
  misses: Record<GreenMiss, number>;
  missPct: Record<GreenMiss, number>;
  dominant: GreenMiss | null;
  dots: GirDot[];
  buckets: ProxBucket[];
  log: ApproachLogRow[];
}

export interface PuttBucket {
  label: string;
  makePct: string;
  ratio: string;
  width: number;
  lag: string | null;
}

export interface PuttLogRow {
  hole: number;
  first: string;
  putts: number;
  made: string;
  sg: string;
  sgValue: number;
}

export interface LagLeaveDot {
  hole: number;
  club: string;
  feet: number;
  leaveFt: number;
  x: number;
  y: number;
  made: boolean;
  putts: number;
}

export interface PuttAnalytics {
  total: number;
  perHole: string;
  perGir: string;
  girPutts: number;
  girCount: number;
  feetMade: string;
  longest: string;
  avgFirst: string;
  sgPutt: number;
  one: number;
  two: number;
  three: number;
  buckets: PuttBucket[];
  log: PuttLogRow[];
  lagLeaves: LagLeaveDot[];
}

export interface DriveRow {
  hole: number;
  shotId: string;
  club: string;
  yards: number;
  lie: string;
  tone: "fairway" | "rough" | "hazard";
  sg: number;
  height: number;
}

export interface DriveAnalytics {
  avg: string;
  smart: string;
  longest: string;
  range: string;
  min: number;
  max: number;
  avgYards: number;
  rows: DriveRow[];
}

export interface SgShotRow {
  hole: number;
  shotId: string;
  club: string;
  yards: string;
  result: string;
  sg: number;
}

export interface SgAnalytics {
  total: number;
  ott: number;
  app: number;
  arg: number;
  putt: number;
  holes: number;
  strokes: number;
  counts: { ott: number; app: number; arg: number; putt: number };
  scale: number;
  gainers: SgShotRow[];
  costly: SgShotRow[];
  best: ShotSg | null;
}

export interface RoundAnalytics {
  fwy: FwyAnalytics;
  gir: GirAnalytics;
  putts: PuttAnalytics;
  drive: DriveAnalytics;
  sg: SgAnalytics;
}

function playedHoles(round: Round): HoleScore[] {
  return round.holes.filter((h) => holeStrokes(h) > 0);
}

function resultTone(side: MissSide): TeeLogRow["tone"] {
  if (side === "fairway") return "hit";
  return side === "left" ? "left" : "right";
}

function teeResult(side: MissSide, lie: Shot["lie"]): string {
  if (side === "fairway") return "Fairway";
  const where = lie === "sand" ? "Bunker" : lie === "water" ? "Water" : lie === "recovery" ? "Trees" : "Rough";
  if (lie === "water") return "Water";
  return `${side === "left" ? "Left" : "Right"} ${where}`;
}

export function buildRoundAnalytics(round: Round, course: CourseData, benchmark: SgBenchmark): RoundAnalytics {
  const played = playedHoles(round);
  const sg = strokesGainedRound(round, benchmark);
  const holeOf = (n: number) => course.holes[n - 1];

  const driveHoles = played.filter((h) => h.par >= 4 && swingsOf(h)[0]);
  const teeRows: TeeLogRow[] = driveHoles.map((h) => {
    const hole = holeOf(h.number);
    const shot = swingsOf(h)[0];
    const side = teeMissSide(h, hole, course);
    const lie = landingLie(h, hole, course);
    const yards = driveYards(h) ?? shot.distanceYards;
    const land = landingPoint(h);
    const edge = land ? fairwayEdgeMiss(hole, land, side === "fairway") : { yardsOff: 0, inside: side === "fairway", side };
    return {
      hole: h.number,
      shotId: shot.id,
      club: shot.club,
      yards,
      side,
      lie,
      result: missOffLabel(side, edge.yardsOff, teeResult(side, lie)),
      tone: resultTone(side),
      yardsOff: edge.yardsOff,
    };
  });
  const hits = teeRows.filter((r) => r.side === "fairway").length;
  const left = teeRows.filter((r) => r.side === "left").length;
  const right = teeRows.filter((r) => r.side === "right").length;
  const hitScores = driveHoles.filter((h) => fwyHit(h, holeOf(h.number), course)).map(holeStrokes);
  const missScores = driveHoles.filter((h) => !fwyHit(h, holeOf(h.number), course)).map(holeStrokes);
  const clubMap = new Map<string, TeeLogRow[]>();
  for (const row of teeRows) {
    const list = clubMap.get(row.club) ?? [];
    list.push(row);
    clubMap.set(row.club, list);
  }
  const clubs: ClubTeeRow[] = [...clubMap.entries()]
    .map(([club, rows]) => {
      const fairways = rows.filter((r) => r.side === "fairway").length;
      const sgs = rows.map((r) => sgForShot(sg, r.shotId));
      return {
        club,
        label: clubName(club),
        shots: rows.length,
        fairwayPct: pct(fairways, rows.length),
        avgYards: avg(rows.map((r) => r.yards)) ?? 0,
        avgSg: avg(sgs) ?? 0,
      };
    })
    .sort((a, b) => b.avgYards - a.avgYards);

  const fwy: FwyAnalytics = {
    holes: teeRows.length,
    hits,
    pct: pct(hits, teeRows.length),
    hitFrac: teeRows.length ? `${hits} / ${teeRows.length} hit` : "—",
    avgHit: avg(hitScores) == null ? "—" : avg(hitScores)!.toFixed(2),
    avgMiss: avg(missScores) == null ? "—" : avg(missScores)!.toFixed(2),
    left,
    right,
    leftPct: pct(left, teeRows.length),
    hitPct: pct(hits, teeRows.length),
    rightPct: pct(right, teeRows.length),
    missSummary: teeRows.length ? `${left}L · ${right}R` : "—",
    clubs,
    log: teeRows,
    dots: driveHoles.flatMap((h) => {
      const hole = holeOf(h.number);
      const land = landingPoint(h);
      const first = swingsOf(h)[0];
      if (!land || !first) return [];
      const origin = first.start;
      const axis = toLocalYards(origin, hole.greenCenter);
      const len = Math.hypot(axis.e, axis.n) || 1;
      const fx = axis.e / len;
      const fy = axis.n / len;
      const rel = toLocalYards(origin, land);
      const yards = driveYards(h) ?? Math.max(0, rel.e * fx + rel.n * fy);
      const side = teeMissSide(h, hole, course);
      const edge = fairwayEdgeMiss(hole, land, side === "fairway");
      const signed = side === "left" ? -edge.yardsOff : side === "right" ? edge.yardsOff : 0;
      return [{
        yards: Math.max(0, yards),
        lateralYards: signed,
        yardsOff: edge.yardsOff,
        side,
        hole: h.number,
        club: first.club,
        shotId: first.id,
      }];
    }),
    maxYards: Math.max(200, ...driveHoles.map((h) => driveYards(h) ?? 0)),
  };

  const girHits = played.filter((h) => girHit(h, holeOf(h.number), course));
  const girMisses = played.filter((h) => !girHit(h, holeOf(h.number), course));
  const proxValues: number[] = [];
  for (const h of girHits) {
    const land = approachLanding(h);
    if (land) proxValues.push(feetFromPin(land, h.pin));
  }
  const scrambled = girMisses.filter((h) => holeStrokes(h) <= h.par);
  const missCounts: Record<GreenMiss, number> = { long: 0, short: 0, left: 0, right: 0 };
  const dots: GirDot[] = [];
  for (const h of played) {
    const land = approachLanding(h);
    if (!land) continue;
    const hit = girHit(h, holeOf(h.number), course);
    const origin = approachOrigin(h, holeOf(h.number));
    const axis = toLocalYards(origin, h.pin);
    const len = Math.hypot(axis.e, axis.n) || 1;
    const fx = axis.e / len;
    const fy = axis.n / len;
    const rel = toLocalYards(h.pin, land);
    const fwd = rel.e * fx + rel.n * fy;
    const cross = fx * rel.n - fy * rel.e;
    const miss = hit ? null : greenMissDir(holeOf(h.number), h.pin, land, origin);
    const approach = approachShot(h);
    dots.push({
      x: -cross,
      y: fwd,
      hit,
      proxFt: feetFromPin(land, h.pin),
      miss,
      hole: h.number,
      club: approach?.club ?? "",
      yards: approach?.distanceYards ?? 0,
    });
    if (miss) missCounts[miss] += 1;
  }
  const missTotal = missCounts.long + missCounts.short + missCounts.left + missCounts.right;
  const missPct = {
    long: pct(missCounts.long, missTotal),
    short: pct(missCounts.short, missTotal),
    left: pct(missCounts.left, missTotal),
    right: pct(missCounts.right, missTotal),
  };
  const dominant = missTotal
    ? (Object.entries(missCounts).sort((a, b) => b[1] - a[1])[0][0] as GreenMiss)
    : null;

  const bucketDefs = [
    { label: "< 100 yd", test: (y: number) => y < 100 },
    { label: "100–150 yd", test: (y: number) => y >= 100 && y < 150 },
    { label: "150–200 yd", test: (y: number) => y >= 150 && y < 200 },
    { label: "200+ yd", test: (y: number) => y >= 200 },
  ];
  const approachRows = played
    .map((h) => {
      const shot = approachShot(h);
      const land = approachLanding(h);
      if (!shot || !land) return null;
      return { h, shot, land, prox: feetFromPin(land, h.pin), start: shot.startToPin || yardsBetween(shot.start, h.pin) };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row));
  const bucketAvgs = bucketDefs.map((b) => {
    const rows = approachRows.filter((r) => b.test(r.start));
    return { label: b.label, rows, avg: avg(rows.map((r) => r.prox)) };
  });
  const maxProx = Math.max(1, ...bucketAvgs.map((b) => b.avg ?? 0));
  const buckets: ProxBucket[] = bucketAvgs.map((b) => ({
    label: b.label,
    avgFt: b.rows.length && b.avg != null ? `${b.avg.toFixed(1)} ft` : "—",
    shots: b.rows.length,
    width: b.rows.length && b.avg != null ? Math.max(8, Math.round((b.avg / maxProx) * 100)) : 0,
  }));

  const approachLog: ApproachLogRow[] = approachRows.map(({ h, shot, land, prox }) => {
    const hit = girHit(h, holeOf(h.number), course);
    const dir = greenMissDir(holeOf(h.number), h.pin, land, approachOrigin(h, holeOf(h.number)));
    const scramble = !hit && holeStrokes(h) <= h.par;
    const lie = lieLabel(shot.lie);
    const landing = hit ? "Green" : lieLabel(shot.endLie || detectLie(land, holeOf(h.number), course));
    let result = "Missed";
    let tone: ApproachLogRow["tone"] = "miss";
    if (hit) {
      result = `GIR · ${Math.round(prox)} ft`;
      tone = "gir";
    } else if (scramble) {
      result = `${dir[0].toUpperCase()}${dir.slice(1)} · Up & Down`;
      tone = "scramble";
    } else {
      result = `${dir[0].toUpperCase()}${dir.slice(1)} · Missed`;
    }
    return {
      hole: h.number,
      shotId: shot.id,
      club: shot.club,
      yards: shot.distanceYards,
      lie,
      landing,
      result,
      tone,
    };
  });

  const gir: GirAnalytics = {
    holes: played.length,
    hits: girHits.length,
    pct: pct(girHits.length, played.length),
    hitFrac: played.length ? `${girHits.length} / ${played.length} GIR` : "—",
    avgProx: avg(proxValues) == null ? "—" : `${avg(proxValues)!.toFixed(1)} ft`,
    scrambleFrac: girMisses.length ? `${scrambled.length} / ${girMisses.length} Up & Down` : "—",
    scramblePct: pct(scrambled.length, girMisses.length),
    misses: missCounts,
    missPct,
    dominant: dominant && missCounts[dominant] > 0 ? dominant : null,
    dots,
    buckets,
    log: approachLog,
  };

  const puttCounts = played.map((h) => h.putts);
  const totalPutts = puttCounts.reduce((a, n) => a + n, 0);
  const girPuttHoles = girHits;
  const girPutts = girPuttHoles.reduce((a, h) => a + h.putts, 0);
  const madeFeet: number[] = [];
  let longestMade = 0;
  let longestHole = 0;
  const firstPutts: number[] = [];
  const attempts: { feet: number; made: boolean; nextFt: number | null }[] = [];
  const lagLeaves: LagLeaveDot[] = [];
  const puttLog: PuttLogRow[] = [];
  for (const h of played) {
    const puttShots = h.shots.filter((s) => s.putt);
    const firstFt = puttShots[0]
      ? (puttShots[0].proximityFt ?? feetFromPin(puttShots[0].start, h.pin))
      : null;
    if (firstFt != null) firstPutts.push(firstFt);
    puttShots.forEach((shot, i) => {
      const feet = shot.proximityFt ?? feetFromPin(shot.start, h.pin);
      const made = Boolean(h.holed) && i === puttShots.length - 1;
      const next = puttShots[i + 1];
      const nextFt = next ? (next.proximityFt ?? feetFromPin(next.start, h.pin)) : made ? 0 : null;
      attempts.push({ feet, made, nextFt });
      if (made) {
        lagLeaves.push({
          hole: h.number,
          club: shot.club || "Pt",
          feet,
          leaveFt: 0,
          x: 0,
          y: 0,
          made: true,
          putts: h.putts,
        });
      } else if (next) {
        const axis = toLocalYards(shot.start, h.pin);
        const len = Math.hypot(axis.e, axis.n) || 1;
        const fx = axis.e / len;
        const fy = axis.n / len;
        const rel = toLocalYards(h.pin, next.start);
        const fwd = rel.e * fx + rel.n * fy;
        const cross = fx * rel.n - fy * rel.e;
        lagLeaves.push({
          hole: h.number,
          club: shot.club || "Pt",
          feet,
          leaveFt: nextFt ?? feetFromPin(next.start, h.pin),
          x: -cross * 3,
          y: fwd * 3,
          made: false,
          putts: h.putts,
        });
      }
      if (made) {
        madeFeet.push(feet);
        if (feet > longestMade) {
          longestMade = feet;
          longestHole = h.number;
        }
      }
    });
    const holeSg = sg.shots.filter((s) => s.shot.hole === h.number && (s.shot.putt || s.pillar === "putt")).reduce((a, s) => a + s.sg, 0);
    puttLog.push({
      hole: h.number,
      first: firstFt == null ? "—" : `${Math.round(firstFt)} ft`,
      putts: h.putts,
      made: h.holed && h.putts > 0 ? "Yes" : "—",
      sg: signedSg(holeSg),
      sgValue: holeSg,
    });
  }
  const puttBucketDefs = [
    { label: "< 5 ft", test: (f: number) => f < 5 },
    { label: "5–10 ft", test: (f: number) => f >= 5 && f < 10 },
    { label: "10–20 ft", test: (f: number) => f >= 10 && f < 20 },
    { label: "20+ ft", test: (f: number) => f >= 20 },
  ];
  const puttBuckets: PuttBucket[] = puttBucketDefs.map((b) => {
    const rows = attempts.filter((a) => b.test(a.feet));
    const holed = rows.filter((a) => a.made).length;
    const lags = b.label === "20+ ft" ? rows.filter((a) => !a.made && a.nextFt != null).map((a) => a.nextFt!) : [];
    return {
      label: b.label,
      makePct: rows.length ? `${pct(holed, rows.length)}%` : "—",
      ratio: rows.length ? `${holed} / ${rows.length}` : "0 / 0",
      width: rows.length ? pct(holed, rows.length) : 0,
      lag: b.label === "20+ ft" ? (avg(lags) == null ? "—" : `${avg(lags)!.toFixed(1)} ft`) : null,
    };
  });

  const putts: PuttAnalytics = {
    total: totalPutts,
    perHole: played.length ? (totalPutts / played.length).toFixed(2) : "—",
    perGir: girPuttHoles.length ? (girPutts / girPuttHoles.length).toFixed(2) : "—",
    girPutts,
    girCount: girPuttHoles.length,
    feetMade: madeFeet.length ? `${Math.round(madeFeet.reduce((a, n) => a + n, 0))} ft` : "—",
    longest: longestMade ? `${Math.round(longestMade)} ft · Hole ${longestHole}` : "—",
    avgFirst: avg(firstPutts) == null ? "—" : `${avg(firstPutts)!.toFixed(1)} ft`,
    sgPutt: sg.putt,
    one: played.filter((h) => h.putts === 1).length,
    two: played.filter((h) => h.putts === 2).length,
    three: played.filter((h) => h.putts >= 3).length,
    buckets: puttBuckets,
    log: puttLog,
    lagLeaves,
  };

  const driveRowsRaw = teeRows.map((row) => {
    const lie = row.lie;
    const tone: DriveRow["tone"] = row.side === "fairway" ? "fairway" : lie === "sand" || lie === "water" || lie === "recovery" ? "hazard" : "rough";
    return {
      hole: row.hole,
      shotId: row.shotId,
      club: row.club,
      yards: row.yards,
      lie: lieLabel(lie),
      tone,
      sg: sgForShot(sg, row.shotId),
      height: 0,
    };
  });
  const yardsList = driveRowsRaw.map((r) => r.yards).filter((y) => y > 0);
  const maxDrive = yardsList.length ? Math.max(...yardsList) : 0;
  const minDrive = yardsList.length ? Math.min(...yardsList) : 0;
  const avgDrive = avg(yardsList);
  const sorted = yardsList.slice().sort((a, b) => a - b);
  const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
  const smartVals = driveRowsRaw
    .filter((r) => {
      const layup = !["Dr", "3W", "5W", "4W", "2H", "3H", "4H"].includes(r.club) && r.yards < 200;
      const mishit = median > 0 && r.yards < median * 0.65;
      return !layup && !mishit;
    })
    .map((r) => r.yards);
  const longestRow = driveRowsRaw.slice().sort((a, b) => b.yards - a.yards)[0] ?? null;
  const drive: DriveAnalytics = {
    avg: avgDrive == null ? "—" : `${Math.round(avgDrive)} yd`,
    smart: avg(smartVals) == null ? "—" : `${Math.round(avg(smartVals)!)} yd`,
    longest: longestRow ? `${Math.round(longestRow.yards)} yd · H${longestRow.hole} · ${clubName(longestRow.club)}` : "—",
    range: yardsList.length ? `${Math.round(minDrive)}–${Math.round(maxDrive)} yd` : "—",
    min: minDrive,
    max: maxDrive,
    avgYards: avgDrive ?? 0,
    rows: driveRowsRaw.map((r) => ({
      ...r,
      height: maxDrive ? Math.max(8, Math.round((r.yards / maxDrive) * 100)) : 0,
    })),
  };

  const ranked = sg.shots.filter((s) => Number.isFinite(s.sg));
  const toRow = (s: ShotSg): SgShotRow => ({
    hole: s.shot.hole,
    shotId: s.shot.id,
    club: clubName(s.shot.club),
    yards: s.shot.putt ? `${Math.max(1, Math.round((s.shot.proximityFt ?? s.shot.distanceYards * 3)))} ft` : `${Math.round(s.shot.distanceYards)} yd`,
    result: lieLabel(s.shot.endLie),
    sg: s.sg,
  });
  const gainers = ranked.filter((s) => s.sg > 0).sort((a, b) => b.sg - a.sg).slice(0, 3).map(toRow);
  const costly = ranked.filter((s) => s.sg < 0).sort((a, b) => a.sg - b.sg).slice(0, 3).map(toRow);
  const pillars = [sg.ott, sg.app, sg.arg, sg.putt];
  const maxAbs = Math.max(1, ...pillars.map((n) => Math.abs(n)));
  const sgAnalytics: SgAnalytics = {
    total: sg.total,
    ott: sg.ott,
    app: sg.app,
    arg: sg.arg,
    putt: sg.putt,
    holes: played.length,
    strokes: played.reduce((a, h) => a + holeStrokes(h), 0),
    counts: {
      ott: sg.shots.filter((s) => s.pillar === "ott").length,
      app: sg.shots.filter((s) => s.pillar === "app").length,
      arg: sg.shots.filter((s) => s.pillar === "arg").length,
      putt: sg.shots.filter((s) => s.pillar === "putt").length,
    },
    scale: Math.max(1, maxAbs * 1.15),
    gainers,
    costly,
    best: sg.best,
  };

  return { fwy, gir, putts, drive, sg: sgAnalytics };
}

export function findShot(round: Round, shotId: string): Shot | null {
  for (const hole of round.holes) {
    const shot = hole.shots.find((s) => s.id === shotId);
    if (shot) return shot;
  }
  return null;
}

export function shotProximityLabel(shot: Shot, pin: LatLng): string {
  if (shot.putt) {
    const left = feetFromPin(shot.end, pin);
    return left < 1.2 ? "Holed" : `${Math.max(1, Math.round(left))} ft`;
  }
  if (shot.endLie === "green") return `${Math.max(1, Math.round(feetFromPin(shot.end, pin)))} ft`;
  return lieLabel(shot.endLie);
}

export function shotDistanceLabel(shot: Shot): string {
  if (shot.putt) return `${Math.max(1, Math.round(shot.proximityFt ?? shot.distanceYards * 3))} ft`;
  return `${Math.round(shot.distanceYards)} yd`;
}
