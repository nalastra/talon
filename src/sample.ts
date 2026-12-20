import { getCourse, getTee, resolvePar } from "./courses";
import { bearingDeg, destination, detectLie, yardsBetween } from "./geo";
import type { CourseData, HoleScore, LatLng, Lie, Round, Shot } from "./types";

/** 78 (+6), even par through 17. */
const SAMPLE_SCORES = [4, 5, 5, 2, 4, 6, 4, 5, 4, 4, 5, 4, 4, 3, 3, 6, 4, 6];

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

function fairwayLie(p: LatLng, hole: CourseData["holes"][number], course: CourseData): Lie {
  const lie = detectLie(p, hole, course);
  if (lie === "water" || lie === "sand") return "fairway";
  return lie;
}

export function buildSampleRound(courses: CourseData[]): Round {
  const course = getCourse(courses, "reserve-spanos-park");
  const tee = getTee(course, "blue");
  const holes: HoleScore[] = course.holes.map((hole, hi) => {
    const par = resolvePar(hole, tee);
    const score = SAMPLE_SCORES[hi];
    const pin = hole.pin;
    const br = bearingDeg(hole.teePoint, pin);
    const shots: Shot[] = [];

    if (hole.number === 18) {
      const driveEnd = destination(hole.teePoint, br, 237);
      const approachEnd = destination(destination(driveEnd, bearingDeg(driveEnd, pin), 70), bearingDeg(driveEnd, pin) - 90, 14);
      const chipEnd = destination(pin, br + 180, 5);
      shots.push(
        makeShot(18, 1, hole.teePoint, driveEnd, pin, "Dr", "tee", "fairway"),
        makeShot(18, 2, driveEnd, approachEnd, pin, "7i", "fairway", "rough"),
        makeShot(18, 3, approachEnd, chipEnd, pin, "SW", "rough", "green"),
      );
      const puttPts = [chipEnd, destination(pin, 80, 1.1), destination(pin, 250, 0.35)];
      for (let p = 0; p < 3; p++) {
        const start = puttPts[p];
        const end = p === 2 ? pin : puttPts[p + 1];
        shots.push(makeShot(18, 4 + p, start, end, pin, "Pt", "green", "green", true, yardsBetween(start, pin) * 3));
      }
      return { number: 18, par, shots, putts: 3, pin, holed: true };
    }

    if (hole.number === 14) {
      const gpsLen = yardsBetween(hole.teePoint, pin);
      const driveEnd = destination(hole.teePoint, br, Math.max(180, gpsLen - 154));
      const approachEnd = destination(pin, br + 180, 2);
      shots.push(
        makeShot(14, 1, hole.teePoint, driveEnd, pin, "Dr", "tee", "fairway"),
        makeShot(14, 2, driveEnd, approachEnd, pin, "8i", "fairway", "green"),
        makeShot(14, 3, approachEnd, pin, pin, "Pt", "green", "green", true, 6),
      );
      return { number: 14, par, shots, putts: 1, pin, holed: true };
    }

    const fullSwings = Math.max(1, score - 2);
    const putts = Math.max(1, score - fullSwings);
    let cursor = hole.teePoint;
    for (let s = 0; s < fullSwings; s++) {
      const remaining = yardsBetween(cursor, pin);
      const isLast = s === fullSwings - 1;
      let end: LatLng;
      let club: string;
      if (s === 0 && par >= 4) {
        const drive = Math.min(Math.max(remaining - 90, 180), 248);
        end = destination(cursor, bearingDeg(cursor, pin), drive);
        club = "Dr";
      } else if (isLast) {
        end = destination(pin, bearingDeg(cursor, pin) + 180, 9 + (hi % 4));
        club = remaining > 168 ? "6i" : remaining > 152 ? "7i" : remaining > 132 ? "8i" : remaining > 112 ? "PW" : remaining > 88 ? "SW" : "LW";
      } else {
        const carry = Math.min(remaining - 30, 168);
        end = destination(cursor, bearingDeg(cursor, pin), carry);
        club = carry > 150 ? "6i" : "8i";
      }
      const lie: Lie = s === 0 ? "tee" : "fairway";
      const endLie: Lie = isLast ? "green" : fairwayLie(end, hole, course);
      shots.push(makeShot(hole.number, s + 1, cursor, end, pin, club, lie, endLie === "tee" ? "fairway" : endLie));
      cursor = end;
    }
    for (let p = 0; p < putts; p++) {
      const start = cursor;
      const end = p === putts - 1 ? pin : destination(pin, 20, 1.2);
      shots.push(makeShot(hole.number, fullSwings + p + 1, start, end, pin, "Pt", "green", "green", true, Math.max(2, yardsBetween(start, pin) * 3)));
      cursor = end;
    }
    return { number: hole.number, par, shots, putts, pin, holed: true };
  });

  return {
    id: "sample-reserve-blue-v4",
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
