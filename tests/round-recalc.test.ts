import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { destination, yardsBetween } from "../src/geo";
import { recalculateHoleAndRound } from "../src/roundRecalc";
import { strokesGainedForHole } from "../src/sg";
import type { CourseData, HoleData, HoleScore, LatLng, Round, Shot } from "../src/types";

const TEE: LatLng = { lat: 38.06, lng: -121.39 };
const PIN: LatLng = destination(TEE, 0, 400);

function holeData(): HoleData {
  const green = [
    destination(PIN, 0, 12),
    destination(PIN, 90, 12),
    destination(PIN, 180, 12),
    destination(PIN, 270, 12),
  ];
  return {
    number: 1,
    par: 4,
    handicap: 1,
    handicapWomen: 1,
    yardages: { white: 400 },
    routingLine: [TEE, PIN],
    tees: [{ center: TEE, polygon: green }],
    teePoint: TEE,
    pin: PIN,
    greenPolygon: green,
    greenCenter: PIN,
    greenFront: destination(PIN, 180, 12),
    greenBack: destination(PIN, 0, 12),
    greenDepthYards: 24,
    fairways: [],
    bunkers: [],
    water: [],
  };
}

function courseData(): CourseData {
  const hole = holeData();
  return {
    id: "test",
    name: "Test",
    displayName: "Test",
    city: "Stockton",
    state: "CA",
    par: 4,
    center: TEE,
    bounds: { south: 38, west: -122, north: 39, east: -121 },
    teeSets: [{ id: "white", name: "White", color: "#fff", gender: "men", totalYardage: 400, rating: 70, slope: 120 }],
    holes: [hole],
    waterways: [],
    waterPolygons: [],
    vectorFeatures: [],
  };
}

function shot(partial: Partial<Shot> & Pick<Shot, "id" | "start" | "club" | "lie">): Shot {
  return {
    hole: 1,
    index: 1,
    end: { ...partial.start },
    endLie: partial.lie,
    distanceYards: 0,
    startToPin: yardsBetween(partial.start, PIN),
    penalty: 0,
    ...partial,
  };
}

function bunkerRound(puttFt: number): { round: Round; course: CourseData } {
  const course = courseData();
  const bunker = destination(PIN, 180, puttFt / 3 + 8);
  const puttStart = destination(PIN, 180, puttFt / 3);
  const driveEnd = destination(TEE, 0, 240);
  const hole: HoleScore = {
    number: 1,
    par: 4,
    putts: 1,
    pin: { ...PIN },
    holed: true,
    shots: [
      shot({ id: "drive", index: 1, start: { ...TEE }, club: "Dr", lie: "tee" }),
      shot({ id: "approach", index: 2, start: driveEnd, club: "8i", lie: "fairway" }),
      shot({ id: "bunker", index: 3, start: bunker, club: "SW", lie: "sand" }),
      shot({
        id: "putt",
        index: 4,
        start: puttStart,
        club: "Pt",
        lie: "green",
        putt: true,
        proximityFt: puttFt,
      }),
    ],
  };
  const round: Round = {
    id: "r1",
    courseId: "test",
    teeId: "white",
    mode: "live",
    startedAt: 1,
    finishedAt: 2,
    status: "completed",
    currentHole: 1,
    holes: [hole],
  };
  recalculateHoleAndRound(round, 0, course);
  return { round, course };
}

describe("recalculateHoleAndRound", () => {
  it("updates putt proximity and the preceding bunker shot after a putt drag", () => {
    const { round, course } = bunkerRound(2);
    const hole = round.holes[0];
    const bunker = hole.shots.find((item) => item.id === "bunker")!;
    const putt = hole.shots.find((item) => item.id === "putt")!;
    const beforeSg = strokesGainedForHole(hole, "pga").find((row) => row.shot.id === "bunker")!.sg;
    assert.equal(putt.proximityFt, 2);
    assert.ok(Math.abs(bunker.distanceYards - yardsBetween(bunker.start, putt.start)) < 0.05);

    putt.start = destination(PIN, 180, 14 / 3);
    recalculateHoleAndRound(round, 0, course);

    const moved = hole.shots.find((item) => item.id === "putt")!;
    const chained = hole.shots.find((item) => item.id === "bunker")!;
    assert.equal(moved.proximityFt, 14);
    assert.ok(Math.abs(moved.startToPin * 3 - 14) < 0.2);
    assert.ok(yardsBetween(chained.end, moved.start) < 0.05);
    assert.ok(Math.abs(chained.distanceYards - yardsBetween(chained.start, moved.start)) < 0.05);
    assert.equal(chained.endLie, "green");

    const afterSg = strokesGainedForHole(hole, "pga").find((row) => row.shot.id === "bunker")!.sg;
    assert.notEqual(afterSg.toFixed(2), beforeSg.toFixed(2));
    assert.ok(afterSg < beforeSg, "leaving the putt farther from the pin should lower the bunker shot's strokes gained");
  });

  it("recomputes start-to-pin when a shot marker moves", () => {
    const { round, course } = bunkerRound(8);
    const approach = round.holes[0].shots.find((item) => item.id === "approach")!;
    const before = approach.startToPin;
    approach.start = destination(PIN, 180, 40);
    recalculateHoleAndRound(round, 0, course);
    assert.ok(Math.abs(approach.startToPin - 40) < 0.2);
    assert.notEqual(approach.startToPin, before);
    const drive = round.holes[0].shots.find((item) => item.id === "drive")!;
    assert.ok(yardsBetween(drive.end, approach.start) < 0.05);
  });

  it("keeps a manual recovery lie and Shot 1 tee lie", () => {
    const { round, course } = bunkerRound(8);
    const hole = round.holes[0];
    const drive = hole.shots.find((item) => item.id === "drive")!;
    const approach = hole.shots.find((item) => item.id === "approach")!;
    drive.lie = "tee";
    drive.start = destination(TEE, 90, 40);
    approach.lie = "recovery";
    recalculateHoleAndRound(round, 0, course);
    assert.equal(drive.lie, "tee");
    assert.equal(approach.lie, "recovery");
    assert.equal(drive.endLie, "recovery");
  });

  it("ends a holed 0-putt chip-in at the pin", () => {
    const course = courseData();
    const chipStart = destination(PIN, 180, 18);
    const hole: HoleScore = {
      number: 1,
      par: 4,
      putts: 0,
      pin: { ...PIN },
      holed: true,
      shots: [
        shot({ id: "drive", index: 1, start: { ...TEE }, club: "Dr", lie: "tee" }),
        shot({ id: "chip", index: 2, start: chipStart, club: "SW", lie: "rough" }),
      ],
    };
    const round: Round = {
      id: "chip",
      courseId: "test",
      teeId: "white",
      mode: "live",
      startedAt: 1,
      finishedAt: 2,
      status: "completed",
      currentHole: 1,
      holes: [hole],
    };
    recalculateHoleAndRound(round, 0, course);
    const chip = hole.shots.find((item) => item.id === "chip")!;
    assert.ok(yardsBetween(chip.end, PIN) < 0.05);
    assert.ok(Math.abs(chip.distanceYards - yardsBetween(chipStart, PIN)) < 0.05);
    assert.equal(chip.endLie, "green");
    assert.equal(hole.putts, 0);
  });

  it("rechains shots after a delete and a reorder", () => {
    const { round, course } = bunkerRound(8);
    const hole = round.holes[0];
    hole.shots = hole.shots.filter((item) => item.id !== "approach");
    recalculateHoleAndRound(round, 0, course);
    const drive = hole.shots.find((item) => item.id === "drive")!;
    const bunker = hole.shots.find((item) => item.id === "bunker")!;
    assert.ok(yardsBetween(drive.end, bunker.start) < 0.05);
    assert.equal(drive.endLie, "sand");

    const approachStart = destination(PIN, 180, 40);
    hole.shots.splice(1, 0, shot({ id: "approach", index: 2, start: approachStart, club: "8i", lie: "fairway" }));
    const swings = hole.shots.filter((item) => !item.putt);
    hole.shots = [swings[0], swings[2], swings[1], ...hole.shots.filter((item) => item.putt)];
    recalculateHoleAndRound(round, 0, course);
    const reordered = hole.shots.filter((item) => !item.putt);
    assert.equal(reordered[1].id, "bunker");
    assert.equal(reordered[2].id, "approach");
    assert.ok(yardsBetween(reordered[0].end, reordered[1].start) < 0.05);
    assert.ok(yardsBetween(reordered[1].end, reordered[2].start) < 0.05);
  });

  it("updates proximity and the last putt end when the pin moves", () => {
    const { round, course } = bunkerRound(8);
    const hole = round.holes[0];
    const movedPin = destination(PIN, 0, 6);
    hole.pin = movedPin;
    recalculateHoleAndRound(round, 0, course);
    const putt = hole.shots.find((item) => item.id === "putt")!;
    const drive = hole.shots.find((item) => item.id === "drive")!;
    assert.ok(yardsBetween(putt.end, movedPin) < 0.05);
    assert.equal(putt.proximityFt, Math.max(1, Math.round(yardsBetween(putt.start, movedPin) * 3)));
    assert.ok(Math.abs(drive.startToPin - yardsBetween(drive.start, movedPin)) < 0.05);
  });
});
