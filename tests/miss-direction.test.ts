import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  classifyGreenMiss,
  bearingDeg,
  destination,
  lateralCrossMeters,
  lateralMissSide,
} from "../src/geo";
import type { LatLng } from "../src/types";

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

describe("Reserve Hole 9", () => {
  it("registers a drive into the left rough as Left", () => {
    const raw = JSON.parse(readFileSync("public/courses_data.json", "utf8")) as {
      courses: Array<{ id: string; holes: Array<{ number: number; teePoint: [number, number]; greenCenter: [number, number] }> }>;
    };
    const hole = raw.courses.find((course) => course.id === "reserve-spanos-park")?.holes.find((item) => item.number === 9);
    assert.ok(hole);
    const tee = { lat: hole.teePoint[0], lng: hole.teePoint[1] };
    const green = { lat: hole.greenCenter[0], lng: hole.greenCenter[1] };
    const heading = bearingDeg(tee, green);
    const along = destination(tee, heading, 220);
    const leftRough = destination(along, (heading - 90 + 360) % 360, 32);
    const rightRough = destination(along, (heading + 90) % 360, 32);
    assert.equal(lateralMissSide(tee, green, leftRough), "left");
    assert.equal(lateralMissSide(tee, green, rightRough), "right");
  });
});
