import { selectedTeePoint } from "./courses";
import { bearingDeg, destination, lateralCrossMeters, yardsBetween } from "./geo";
import type { CourseData, HoleData, LatLng } from "./types";
import type { BookPin, HolePlan, SafeMiss, YardageBook } from "./yardageBook";

export const SAMPLE_BOOK_NAME = "Sample 18-Hole Book (Example)";
export const SAMPLE_COURSE_ID = "reserve-spanos-park";

const GREEN_NOTES = [
  "Front of the green is the low side. Leave it below the hole.",
  "Back tier falls toward the front. Missing long is a downhill putt.",
  "Slopes to the front-left. Favor the high side of the pin.",
  "Two tiers. Stay below the hole for an uphill look.",
];

/** Build a full 18-hole example book from the course's real tee and green coordinates. */
export function buildSampleReserveBook(course: CourseData, teeId: string): YardageBook {
  const pins: BookPin[] = [];
  const plans: Record<string, HolePlan> = {};
  for (const hole of course.holes) {
    const tee = selectedTeePoint(hole, course.teeSets, teeId);
    const built = holeSample(hole, tee);
    plans[String(hole.number)] = built.plan;
    pins.push(...built.pins);
  }
  return {
    id: "sample-reserve-18",
    courseId: course.id,
    name: SAMPLE_BOOK_NAME,
    shared: false,
    createdAt: 1,
    updatedAt: 1,
    pins,
    plans,
  };
}

function holeSample(hole: HoleData, tee: LatLng): { plan: HolePlan; pins: BookPin[] } {
  const pin = hole.pin;
  const travel = bearingDeg(tee, pin);
  const dist = Math.max(80, yardsBetween(tee, pin));
  const carryYd = Math.round(clamp(dist * 0.62, 70, Math.max(80, dist - 28)));
  const layupYd = Math.round(clamp(dist * 0.4, 45, Math.max(50, carryYd - 18)));
  const avoidYd = Math.round(clamp((carryYd + dist) / 2, layupYd + 12, dist - 16));
  const danger = dangerSide(tee, pin, hole);
  const safe: SafeMiss = danger === "L" ? "R" : danger === "R" ? "L" : hole.number % 2 === 0 ? "Short" : "L";
  const safeIsLeft = safe === "L";
  const landing = shift(tee, travel, carryYd, safe === "Short" ? 0 : safeIsLeft ? -8 : 8);
  const layup = shift(tee, travel, layupYd, safe === "Short" ? -6 : safeIsLeft ? -4 : 4);
  const avoid = shift(tee, travel, avoidYd, danger === "L" ? -22 : danger === "R" ? 22 : 18);
  const hazard = hazardWord(hole, danger);
  const safeMissNote = safe === "Short" ? `Lay up short of ${hazard} and leave a full wedge` : `Miss ${safe === "L" ? "left" : "right"}, away from ${hazard}`;
  const greenNote = GREEN_NOTES[(hole.number - 1) % GREEN_NOTES.length];
  const plan: HolePlan = {
    teeTarget: `Land ${carryYd} yd, center of the fairway`,
    teeTargetNote: `Start on the ${safe === "R" ? "right" : safe === "Short" ? "short" : "left"} side of the aim line`,
    safeMiss: safe,
    safeMissFairway: safe === "L" || safe === "R" ? [safe] : [],
    safeMissGreen: safe === "Short" ? ["Front"] : [],
    safeMissNote: "",
    greenNote: "",
    notes: ["Play to the fat side and leave the next shot below the hole.", safeMissNote, greenNote].join("\n"),
  };
  const pins: BookPin[] = [
    { id: `sample-h${hole.number}-carry`, hole: hole.number, kind: "carry", at: landing, note: `Carry ${hazard}, ${carryYd} yd` },
    { id: `sample-h${hole.number}-layup`, hole: hole.number, kind: "layup", at: layup, note: `Ideal layup, ${layupYd} yd` },
    { id: `sample-h${hole.number}-avoid`, hole: hole.number, kind: "avoid", at: avoid, note: `Avoid ${hazard} at ${avoidYd} yd` },
  ];
  return { plan, pins };
}

function dangerSide(tee: LatLng, pin: LatLng, hole: HoleData): "L" | "R" | "" {
  let left = 0;
  let right = 0;
  for (const feature of [...hole.water, ...hole.bunkers]) {
    const cross = lateralCrossMeters(tee, pin, feature.centroid);
    if (Math.abs(cross) < 4) continue;
    if (cross > 0) left += hole.water.includes(feature) ? 2 : 1;
    else right += hole.water.includes(feature) ? 2 : 1;
  }
  if (left === 0 && right === 0) return "";
  return left >= right ? "L" : "R";
}

function hazardWord(hole: HoleData, side: "L" | "R" | ""): string {
  if (hole.water.length) return side === "L" ? "the left water" : side === "R" ? "the right water" : "the water";
  if (hole.bunkers.length) return side === "L" ? "the left bunker" : side === "R" ? "the right bunker" : "the bunker";
  return "the trouble";
}

function shift(tee: LatLng, travel: number, along: number, leftYards: number): LatLng {
  const point = destination(tee, travel, along);
  if (Math.abs(leftYards) < 0.5) return point;
  return destination(point, (travel + (leftYards < 0 ? -90 : 90) + 360) % 360, Math.abs(leftYards));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
