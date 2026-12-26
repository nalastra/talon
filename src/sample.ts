import { getCourse, getTee, holeYardage, resolvePar, selectedTeePoint } from "./courses";
import { bearingDeg, classifyGreenMiss, destination, detectLie, yardsBetween } from "./geo";
import type { CourseData, HoleData, HoleScore, LatLng, Lie, Round, Shot } from "./types";

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function makeShot(
  hole: number,
  index: number,
  start: LatLng,
  end: LatLng,
  pin: LatLng,
  club: string,
  lie: Lie,
  endLie: Lie,
  putt = false,
  proximityFt?: number,
): Shot {
  return {
    id: uid("shot"),
    hole,
    index,
    start,
    end,
    club,
    lie,
    endLie,
    distanceYards: yardsBetween(start, end),
    startToPin: yardsBetween(start, pin),
    putt,
    proximityFt,
  };
}

type DriveSide = "fairway" | "left" | "right" | "sand";
type GreenMiss = "green" | "short" | "long" | "left" | "right";

interface HolePlan {
  drive: DriveSide;
  miss: GreenMiss;
  missYds: number;
  putts: 1 | 2 | 3;
  lagFt: number;
  leaveFt: number;
}

/** A mid-80s round: fairways missed both ways, greens missed all four ways, mixed putting. */
const PLANS: HolePlan[] = [
  { drive: "fairway", miss: "green", missYds: 0, putts: 2, lagFt: 28, leaveFt: 3 },
  { drive: "left", miss: "short", missYds: 18, putts: 2, lagFt: 22, leaveFt: 4 },
  { drive: "right", miss: "right", missYds: 16, putts: 2, lagFt: 35, leaveFt: 6 },
  { drive: "fairway", miss: "green", missYds: 0, putts: 1, lagFt: 6, leaveFt: 0 },
  { drive: "fairway", miss: "left", missYds: 15, putts: 2, lagFt: 18, leaveFt: 2 },
  { drive: "fairway", miss: "long", missYds: 20, putts: 3, lagFt: 40, leaveFt: 8 },
  { drive: "right", miss: "green", missYds: 0, putts: 2, lagFt: 16, leaveFt: 2.5 },
  { drive: "sand", miss: "short", missYds: 14, putts: 2, lagFt: 24, leaveFt: 5 },
  { drive: "fairway", miss: "green", missYds: 0, putts: 2, lagFt: 32, leaveFt: 4 },
  { drive: "left", miss: "green", missYds: 0, putts: 1, lagFt: 8, leaveFt: 0 },
  { drive: "fairway", miss: "right", missYds: 16, putts: 2, lagFt: 20, leaveFt: 3 },
  { drive: "right", miss: "long", missYds: 22, putts: 3, lagFt: 36, leaveFt: 7 },
  { drive: "sand", miss: "left", missYds: 18, putts: 2, lagFt: 30, leaveFt: 6 },
  { drive: "fairway", miss: "short", missYds: 14, putts: 2, lagFt: 26, leaveFt: 2 },
  { drive: "left", miss: "green", missYds: 0, putts: 1, lagFt: 5, leaveFt: 0 },
  { drive: "fairway", miss: "left", missYds: 17, putts: 2, lagFt: 42, leaveFt: 5 },
  { drive: "right", miss: "green", missYds: 0, putts: 2, lagFt: 19, leaveFt: 1.5 },
  { drive: "left", miss: "short", missYds: 34, putts: 3, lagFt: 38, leaveFt: 8 },
];

function clubFor(yards: number, teeShot: boolean): string {
  if (teeShot && yards >= 200) return "Dr";
  if (yards > 230) return "Dr";
  if (yards > 205) return "3w";
  if (yards > 185) return "5i";
  if (yards > 165) return "6i";
  if (yards > 150) return "7i";
  if (yards > 135) return "8i";
  if (yards > 120) return "9i";
  if (yards > 100) return "PW";
  if (yards > 70) return "SW";
  return "LW";
}

function offset(from: LatLng, bearing: number, yards: number, lateral: number): LatLng {
  const straight = destination(from, bearing, Math.max(1, yards));
  if (Math.abs(lateral) < 0.4) return straight;
  return destination(straight, bearing - 90, lateral);
}

function usableLie(lie: Lie): boolean {
  return lie === "fairway" || lie === "rough" || lie === "sand" || lie === "tee";
}

function findDrive(hole: HoleData, course: CourseData, tee: LatLng, pin: LatLng, yards: number, side: DriveSide): LatLng {
  const br = bearingDeg(tee, pin);
  if (side === "sand") {
    const bunkers = hole.bunkers
      .map((bunker) => ({ at: bunker.centroid, delta: Math.abs(yardsBetween(tee, bunker.centroid) - yards) }))
      .filter((bunker) => bunker.delta < 70)
      .sort((a, b) => a.delta - b.delta);
    for (const bunker of bunkers) {
      if (detectLie(bunker.at, hole, course) === "sand" && yardsBetween(bunker.at, pin) > 40) return bunker.at;
    }
  }
  if (side === "fairway") {
    const centroids = hole.fairways
      .map((fairway) => fairway.centroid)
      .filter((at) => detectLie(at, hole, course) === "fairway" && yardsBetween(at, pin) > 45 && yardsBetween(tee, at) > 90)
      .sort((a, b) => Math.abs(yardsBetween(tee, a) - yards) - Math.abs(yardsBetween(tee, b) - yards));
    if (centroids[0]) return centroids[0];
    for (const delta of [0, -25, -45, 20, -70, 40, -90]) {
      for (const lateral of [0, 4, -4, 8, -8, 12, -12, 16, -16]) {
        const at = offset(tee, br, Math.max(120, yards + delta), lateral);
        if (detectLie(at, hole, course) === "fairway" && yardsBetween(at, pin) > 40) return at;
      }
    }
    return offset(tee, br, Math.max(120, yards * 0.75), 0);
  }
  const sign = side === "right" ? -1 : 1;
  for (const lateral of [28, 36, 46, 58, 72, 88]) {
    const at = offset(tee, br, yards, sign * lateral);
    const lie = detectLie(at, hole, course);
    if ((lie === "rough" || lie === "sand") && yardsBetween(at, pin) > 30) return at;
  }
  return offset(tee, br, yards, sign * 48);
}

function findFairway(hole: HoleData, course: CourseData, from: LatLng, pin: LatLng, yards: number): LatLng {
  const br = bearingDeg(from, pin);
  for (const lateral of [0, 6, -6, 12, -12, 18, -18, 8, -8]) {
    const at = offset(from, br, yards, lateral);
    if (detectLie(at, hole, course) === "fairway") return at;
  }
  return offset(from, br, yards, 0);
}

function onGreen(hole: HoleData, course: CourseData, pin: LatLng, bearing: number, feet: number): LatLng {
  for (let ft = Math.max(2, feet); ft >= 1.5; ft -= 0.5) {
    const at = destination(pin, bearing, ft / 3);
    if (detectLie(at, hole, course) === "green") return at;
  }
  return destination(pin, bearing, 0.7);
}

function missSpot(hole: HoleData, course: CourseData, origin: LatLng, pin: LatLng, dir: Exclude<GreenMiss, "green">, yards: number): LatLng {
  const br = bearingDeg(origin, pin);
  const heading = dir === "short" ? br + 180 : dir === "long" ? br : dir === "left" ? br - 90 : br + 90;
  let best = destination(pin, heading, yards + 28);
  for (const extra of [0, 8, 16, 26, 38, 52]) {
    const at = destination(pin, heading, yards + extra);
    const lie = detectLie(at, hole, course);
    if (lie === "green" || lie === "water") continue;
    if (classifyGreenMiss(origin, pin, at) !== dir) continue;
    return at;
  }
  for (const extra of [8, 16, 28, 40, 60]) {
    const at = destination(pin, heading, yards + extra);
    if (detectLie(at, hole, course) !== "green") return at;
    best = at;
  }
  return best;
}

function addPutts(shots: Shot[], holeNo: number, pin: LatLng, start: LatLng, plan: HolePlan, bearing: number, hole: HoleData, course: CourseData): void {
  const index0 = shots.length + 1;
  if (plan.putts <= 1) {
    shots.push(makeShot(holeNo, index0, start, pin, pin, "Pt", "green", "green", true, Math.max(2, yardsBetween(start, pin) * 3)));
    return;
  }
  const leave = onGreen(hole, course, pin, bearing + 40 + holeNo * 47, plan.leaveFt);
  shots.push(makeShot(holeNo, index0, start, leave, pin, "Pt", "green", "green", true, Math.max(2, yardsBetween(start, pin) * 3)));
  if (plan.putts === 2) {
    shots.push(makeShot(holeNo, index0 + 1, leave, pin, pin, "Pt", "green", "green", true, Math.max(1, yardsBetween(leave, pin) * 3)));
    return;
  }
  const tap = onGreen(hole, course, pin, bearing + 40, 2.2);
  shots.push(makeShot(holeNo, index0 + 1, leave, tap, pin, "Pt", "green", "green", true, Math.max(1, yardsBetween(leave, pin) * 3)));
  shots.push(makeShot(holeNo, index0 + 2, tap, pin, pin, "Pt", "green", "green", true, Math.max(1, yardsBetween(tap, pin) * 3)));
}

function pushApproach(
  shots: Shot[],
  hole: HoleData,
  course: CourseData,
  from: LatLng,
  pin: LatLng,
  plan: HolePlan,
  lie: Lie,
  puttStart: LatLng,
): void {
  const holeNo = hole.number;
  const index = shots.length + 1;
  if (plan.miss === "green") {
    shots.push(makeShot(holeNo, index, from, puttStart, pin, clubFor(yardsBetween(from, pin), false), lie, "green"));
    return;
  }
  const land = missSpot(hole, course, from, pin, plan.miss, plan.missYds);
  let endLie = detectLie(land, hole, course);
  if (endLie === "green" || endLie === "tee") endLie = "rough";
  if (!usableLie(endLie) && endLie !== "recovery") endLie = "rough";
  shots.push(makeShot(holeNo, index, from, land, pin, clubFor(yardsBetween(from, pin), lie === "tee"), lie, endLie));
  const chipLie = endLie === "sand" ? "sand" : "rough";
  shots.push(makeShot(holeNo, index + 1, land, puttStart, pin, yardsBetween(land, pin) > 25 ? "SW" : "LW", chipLie, "green"));
}

export function buildSampleRound(courses: CourseData[]): Round {
  const course = getCourse(courses, "reserve-spanos-park");
  const tee = getTee(course, "blue");
  const holes: HoleScore[] = course.holes.map((hole, hi) => {
    const par = resolvePar(hole, tee);
    const plan = PLANS[hi] ?? PLANS[0];
    const pin = hole.pin;
    const teePoint = selectedTeePoint(hole, course.teeSets, tee.id);
    const length = holeYardage(hole, tee.id) || yardsBetween(teePoint, pin);
    const puttBearing = (hole.number * 47) % 360;
    const puttStart = onGreen(hole, course, pin, puttBearing, plan.lagFt);
    const shots: Shot[] = [];

    if (par <= 3) {
      pushApproach(shots, hole, course, teePoint, pin, plan, "tee", puttStart);
    } else {
      const driveYards = par >= 5 ? Math.max(190, Math.min(245, length - 270)) : Math.max(155, Math.min(235, length * 0.58));
      const driveEnd = findDrive(hole, course, teePoint, pin, driveYards, plan.drive);
      let driveLie = detectLie(driveEnd, hole, course);
      if (driveLie === "green" || driveLie === "tee" || driveLie === "water") driveLie = "rough";
      shots.push(makeShot(hole.number, 1, teePoint, driveEnd, pin, clubFor(driveYards, true), "tee", driveLie));
      if (par >= 5) {
        const remain = yardsBetween(driveEnd, pin);
        const layupEnd = findFairway(hole, course, driveEnd, pin, Math.max(60, remain - 110));
        const layupLie = detectLie(layupEnd, hole, course) === "fairway" ? "fairway" : "rough";
        shots.push(makeShot(hole.number, 2, driveEnd, layupEnd, pin, clubFor(yardsBetween(driveEnd, layupEnd), false), driveLie, layupLie));
        pushApproach(shots, hole, course, layupEnd, pin, plan, layupLie, puttStart);
      } else {
        pushApproach(shots, hole, course, driveEnd, pin, plan, driveLie, puttStart);
      }
    }
    addPutts(shots, hole.number, pin, puttStart, plan, puttBearing, hole, course);
    return { number: hole.number, par, shots, putts: plan.putts, pin, holed: true };
  });

  return {
    id: "sample-reserve-blue-v6",
    courseId: course.id,
    teeId: tee.id,
    mode: "demo",
    startedAt: Date.now() - 1000 * 60 * 60 * 26,
    finishedAt: Date.now() - 1000 * 60 * 60 * 22,
    currentHole: 18,
    holes,
    sample: true,
    label: "Sample Round · Reserve Blue",
  };
}
