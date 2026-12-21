import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  classifyGreenMiss,
  bearingDeg,
  centerlineMissSide,
  destination,
  lateralCrossMeters,
  lateralMissSide,
  yardsBetween,
} from "../src/geo";
import { parseCourseFile, type RawFile } from "../src/courses";
import { teeMissSide } from "../src/roundAnalytics";
import type { HoleData, HoleScore, LatLng, Shot } from "../src/types";

const ORIGIN: LatLng = { lat: 38.06, lng: -121.39 };

function shot(bearing: number, alongYd: number, sideYd: number): { origin: LatLng; target: LatLng; at: LatLng } {
  const origin = ORIGIN;
  const target = destination(origin, bearing, 360);
  const along = destination(origin, bearing, alongYd);
  const at = destination(along, (bearing + (sideYd >= 0 ? 90 : -90) + 360) % 360, Math.abs(sideYd));
  return { origin, target, at };
}

describe("fairway miss side", () => {
  for (const bearing of [0, 90, 180, 270]) {
    it(`marks a left miss as Left on a ${bearing}° hole`, () => {
      const { origin, target, at } = shot(bearing, 210, -28);
      assert.equal(lateralMissSide(origin, target, at), "left");
      assert.ok(lateralCrossMeters(origin, target, at) > 0);
    });
    it(`marks a right miss as Right on a ${bearing}° hole`, () => {
      const { origin, target, at } = shot(bearing, 210, 28);
      assert.equal(lateralMissSide(origin, target, at), "right");
      assert.ok(lateralCrossMeters(origin, target, at) < 0);
    });
  }
});

describe("green miss direction", () => {
  for (const bearing of [0, 90, 180, 270]) {
    it(`classifies left, right, short, and long on a ${bearing}° approach`, () => {
      const origin = ORIGIN;
      const pin = destination(origin, bearing, 150);
      const left = destination(pin, (bearing - 90 + 360) % 360, 12);
      const right = destination(pin, (bearing + 90) % 360, 12);
      const long = destination(pin, bearing, 14);
      const short = destination(pin, (bearing + 180) % 360, 14);
      assert.equal(classifyGreenMiss(origin, pin, left), "left");
      assert.equal(classifyGreenMiss(origin, pin, right), "right");
      assert.equal(classifyGreenMiss(origin, pin, long), "long");
      assert.equal(classifyGreenMiss(origin, pin, short), "short");
    });
  }
});

describe("east-north cross product", () => {
  it("treats a point west of a northbound line as Left", () => {
    const origin = ORIGIN;
    const target = { lat: origin.lat + 0.003, lng: origin.lng };
    const left = { lat: origin.lat + 0.0015, lng: origin.lng - 0.0004 };
    const right = { lat: origin.lat + 0.0015, lng: origin.lng + 0.0004 };
    assert.ok(lateralCrossMeters(origin, target, left) > 0);
    assert.ok(lateralCrossMeters(origin, target, right) < 0);
    assert.equal(lateralMissSide(origin, target, left), "left");
    assert.equal(lateralMissSide(origin, target, right), "right");
  });
});

function pointAlong(line: LatLng[], yards: number): { at: LatLng; bearing: number } {
  let left = yards;
  for (let i = 0; i < line.length - 1; i++) {
    const seg = yardsBetween(line[i], line[i + 1]);
    if (left <= seg || i === line.length - 2) {
      const t = seg > 0 ? Math.min(1, left / seg) : 0;
      return {
        at: {
          lat: line[i].lat + (line[i + 1].lat - line[i].lat) * t,
          lng: line[i].lng + (line[i + 1].lng - line[i].lng) * t,
        },
        bearing: bearingDeg(line[i], line[i + 1]),
      };
    }
    left -= seg;
  }
  return { at: line[line.length - 1], bearing: 0 };
}

describe("Reserve Hole 9", () => {
  it("registers a 165 yd drive left of the dogleg centerline as Left Rough", () => {
    const raw = JSON.parse(readFileSync("public/courses_data.json", "utf8")) as RawFile;
    const course = parseCourseFile(raw).find((item) => item.id === "reserve-spanos-park");
    assert.ok(course);
    const hole = course.holes.find((item) => item.number === 9);
    assert.ok(hole);
    const along = pointAlong(hole.routingLine, 165);
    const leftRough = destination(along.at, (along.bearing - 90 + 360) % 360, 22);
    const rightRough = destination(along.at, (along.bearing + 90) % 360, 22);
    assert.equal(centerlineMissSide(hole, leftRough), "left");
    assert.equal(centerlineMissSide(hole, rightRough), "right");
    assert.equal(lateralMissSide(hole.teePoint, hole.greenCenter, leftRough), "right");

    const shot = (id: string, index: number, start: LatLng, end: LatLng, lie: Shot["lie"], endLie: Shot["lie"]): Shot => ({
      id,
      hole: 9,
      index,
      start,
      end,
      club: index === 1 ? "Dr" : "8i",
      lie,
      endLie,
      distanceYards: yardsBetween(start, end),
      startToPin: yardsBetween(start, hole.pin),
    });
    const score: HoleScore = {
      number: 9,
      par: 4,
      pin: hole.pin,
      putts: 2,
      holed: true,
      shots: [
        shot("h9-drive", 1, hole.teePoint, leftRough, "tee", "rough"),
        shot("h9-approach", 2, leftRough, hole.pin, "rough", "green"),
      ],
    };
    assert.equal(teeMissSide(score, hole, course), "left");
  });
});

function stubHole(routingLine: LatLng[]): HoleData {
  const tee = routingLine[0];
  const green = routingLine[routingLine.length - 1];
  return {
    number: 1,
    par: 4,
    handicap: 1,
    handicapWomen: 1,
    yardages: {},
    routingLine,
    tees: [],
    teePoint: tee,
    pin: green,
    greenPolygon: [],
    greenCenter: green,
    greenFront: green,
    greenBack: green,
    greenDepthYards: 24,
    fairways: [],
    bunkers: [],
    water: [],
  };
}

describe("centerline endpoint misses", () => {
  it("marks a left miss past the green as Left", () => {
    const tee = ORIGIN;
    const green = destination(tee, 0, 360);
    const hole = stubHole([tee, green]);
    const past = destination(green, 0, 22);
    const left = destination(past, 270, 18);
    const right = destination(past, 90, 18);
    assert.equal(centerlineMissSide(hole, left), "left");
    assert.equal(centerlineMissSide(hole, right), "right");
  });

  it("marks an outside-left miss of an east-then-south dogleg bend as Left", () => {
    const tee = ORIGIN;
    const bend = destination(tee, 90, 240);
    const green = destination(bend, 180, 180);
    const hole = stubHole([tee, bend, green]);
    const pastBend = destination(bend, 90, 8);
    const left = destination(pastBend, 0, 18);
    const right = destination(destination(bend, 270, 8), 180, 18);
    assert.equal(centerlineMissSide(hole, left), "left");
    assert.equal(centerlineMissSide(hole, right), "right");
  });
});
