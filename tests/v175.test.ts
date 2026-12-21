import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { parseCourseFile, type RawFile } from "../src/courses";
import { fairwayMissLayout, fairwayMissX } from "../src/dispersionPlot";
import { fairwayEdgeMiss, yardsOffFairwayEdge } from "../src/fairwayMiss";
import { bearingDeg, centerlineMissSide, destination, pointInPolygon, yardsBetween } from "../src/geo";
import { buildHighlightReel, highlightAdvanceStillArmed } from "../src/highlights";
import { liveClubTapLogsAtGps, mapPlacementArmed } from "../src/liveShot";
import { clampPuttToPolygon, puttAtFeet, puttAtFeetOnGreen, puttFeetFromPin } from "../src/puttPlace";
import type { HoleScore, LatLng, Round, Shot } from "../src/types";
import type { ShotSg } from "../src/sg";

const raw = JSON.parse(readFileSync("public/courses_data.json", "utf8")) as RawFile;
const courses = parseCourseFile(raw);

function shot(partial: Partial<Shot> & Pick<Shot, "id" | "hole" | "index" | "start" | "end" | "club" | "lie" | "endLie">): Shot {
  return {
    distanceYards: yardsBetween(partial.start, partial.end),
    startToPin: 0,
    ...partial,
  };
}

describe("fairway polygon edge miss", () => {
  it("measures Reserve Hole 9 misses from the fairway edge and keeps left misses left", () => {
    const course = courses.find((item) => item.id === "reserve-spanos-park");
    assert.ok(course);
    const hole = course.holes[8];
    assert.ok(hole.fairways.length > 0, "Hole 9 needs a fairway polygon");
    const inside = hole.fairways[0].centroid;
    assert.equal(pointInPolygon(inside, hole.fairways[0].polygon) || yardsOffFairwayEdge(hole, inside) < 0.5, true);
    assert.equal(yardsOffFairwayEdge(hole, inside), 0);

    const missAt = (side: "left" | "right"): LatLng => {
      for (let yards = 8; yards <= 60; yards += 4) {
        for (let bearing = 0; bearing < 360; bearing += 15) {
          const at = destination(inside, bearing, yards);
          if (yardsOffFairwayEdge(hole, at) > 4 && centerlineMissSide(hole, at) === side) return at;
        }
      }
      throw new Error(`no ${side} miss found`);
    };
    const left = missAt("left");
    const right = missAt("right");
    const leftMiss = fairwayEdgeMiss(hole, left, false);
    const rightMiss = fairwayEdgeMiss(hole, right, false);
    assert.ok(leftMiss.yardsOff > 4, `left miss ${leftMiss.yardsOff}`);
    assert.ok(rightMiss.yardsOff > 4, `right miss ${rightMiss.yardsOff}`);
    assert.equal(leftMiss.side, "left");
    assert.equal(rightMiss.side, "right");

    const layout = fairwayMissLayout([leftMiss.yardsOff, rightMiss.yardsOff]);
    const leftX = fairwayMissX("left", leftMiss.yardsOff, layout);
    const rightX = fairwayMissX("right", rightMiss.yardsOff, layout);
    const hitX = fairwayMissX("fairway", 0, layout);
    assert.ok(leftX < layout.cx - layout.stripHalf, `left x ${leftX}`);
    assert.ok(rightX > layout.cx + layout.stripHalf, `right x ${rightX}`);
    assert.ok(Math.abs(hitX - layout.cx) < layout.stripHalf);
  });

  it("falls back to the centerline when a hole has no fairway polygon", () => {
    const course = courses.find((item) => item.id === "reserve-spanos-park");
    assert.ok(course);
    const hole = { ...course.holes[0], fairways: [] };
    const off = destination(hole.teePoint, bearingDeg(hole.teePoint, hole.greenCenter) + 90, 22);
    assert.ok(yardsOffFairwayEdge(hole, off) > 10);
  });

  it("falls back to the centerline when every fairway polygon is unusable", () => {
    const course = courses.find((item) => item.id === "reserve-spanos-park");
    assert.ok(course);
    const hole = {
      ...course.holes[0],
      fairways: [{ kind: "fairway", polygon: [course.holes[0].teePoint, course.holes[0].greenCenter], centroid: course.holes[0].teePoint }],
    };
    const off = destination(hole.teePoint, bearingDeg(hole.teePoint, hole.greenCenter) + 90, 22);
    assert.ok(yardsOffFairwayEdge(hole, off) > 10);
  });
});

describe("putt quick-distance bearing", () => {
  it("slides a putt along its bearing from the flag to the exact foot distance", () => {
    const pin: LatLng = { lat: 38.06, lng: -121.39 };
    const current = destination(pin, 35, 18 / 3);
    const placed = puttAtFeet(pin, current, 4, 180);
    assert.equal(puttFeetFromPin(pin, placed), 4);
    const delta = Math.abs(bearingDeg(pin, placed) - bearingDeg(pin, current));
    assert.ok(Math.min(delta, 360 - delta) < 1.5, `bearing drifted ${delta}`);
  });

  it("clamps a quick-distance putt back onto the green polygon", () => {
    const course = courses.find((item) => item.id === "reserve-spanos-park");
    assert.ok(course);
    const hole = course.holes[0];
    const pin = hole.greenCenter;
    const edge = hole.greenPolygon[0];
    const outward = bearingDeg(pin, edge);
    const current = destination(pin, outward, 1);
    let feet = 12;
    let raw = puttAtFeet(pin, current, feet, outward);
    while (pointInPolygon(raw, hole.greenPolygon) && feet < 240) {
      feet += 6;
      raw = puttAtFeet(pin, current, feet, outward);
    }
    assert.equal(pointInPolygon(raw, hole.greenPolygon), false);
    const clamped = puttAtFeetOnGreen(pin, current, feet, outward, hole.greenPolygon);
    const onGreen = pointInPolygon(clamped, hole.greenPolygon) || yardsBetween(clamped, clampPuttToPolygon(clamped, hole.greenPolygon)) < 0.05;
    assert.equal(onGreen, true);
    assert.ok(yardsBetween(clamped, raw) > 1, "clamp should pull the putt back from outside the green");
  });

  it("uses the fallback bearing when the ball is already on the cup", () => {
    const pin: LatLng = { lat: 38.06, lng: -121.39 };
    const placed = puttAtFeet(pin, pin, 6, 200);
    assert.equal(puttFeetFromPin(pin, placed), 6);
    const delta = Math.abs(bearingDeg(pin, placed) - 200);
    assert.ok(Math.min(delta, 360 - delta) < 1.5);
  });
});

describe("highlight reel", () => {
  it("picks distinct standout shots across categories", () => {
    const pin: LatLng = { lat: 38.06, lng: -121.39 };
    const tee: LatLng = destination(pin, 180, 400);
    const driveEnd: LatLng = destination(tee, 0, 250);
    const approachEnd: LatLng = destination(pin, 180, 3 / 3);
    const holes: HoleScore[] = [
      {
        number: 1,
        par: 4,
        putts: 2,
        holed: true,
        pin,
        shots: [
          shot({ id: "d1", hole: 1, index: 1, start: tee, end: driveEnd, club: "Dr", lie: "tee", endLie: "fairway" }),
          shot({ id: "a1", hole: 1, index: 2, start: driveEnd, end: approachEnd, club: "8i", lie: "fairway", endLie: "green" }),
          shot({ id: "p1", hole: 1, index: 3, start: approachEnd, end: pin, club: "Pt", lie: "green", endLie: "green", putt: true, proximityFt: 8 }),
          shot({ id: "p2", hole: 1, index: 4, start: destination(pin, 90, 2 / 3), end: pin, club: "Pt", lie: "green", endLie: "green", putt: true, proximityFt: 2 }),
        ],
      },
      {
        number: 2,
        par: 4,
        putts: 1,
        holed: true,
        pin,
        shots: [
          shot({ id: "d2", hole: 2, index: 1, start: tee, end: destination(tee, 0, 280), club: "Dr", lie: "tee", endLie: "fairway" }),
          shot({ id: "a2", hole: 2, index: 2, start: destination(tee, 0, 280), end: destination(pin, 10, 10 / 3), club: "9i", lie: "fairway", endLie: "green" }),
          shot({ id: "p3", hole: 2, index: 3, start: destination(pin, 10, 12 / 3), end: pin, club: "Pt", lie: "green", endLie: "green", putt: true, proximityFt: 12 }),
        ],
      },
    ];
    const round: Round = {
      id: "reel",
      courseId: "reserve-spanos-park",
      teeId: "blue",
      mode: "demo",
      startedAt: 1,
      currentHole: 2,
      holes,
    };
    const scored: ShotSg[] = holes.flatMap((hole) =>
      hole.shots.map((item, index) => ({ shot: item, sg: item.id === "d1" ? 0.9 : 0.2 - index * 0.01, pillar: item.putt ? "putt" : "ott" })),
    );
    const reel = buildHighlightReel(round, scored);
    assert.ok(reel.length >= 4 && reel.length <= 5, `reel length ${reel.length}`);
    assert.equal(new Set(reel.map((item) => item.shotId)).size, reel.length);
    const categories = new Set(reel.map((item) => item.category));
    assert.ok(categories.has("Best SG"));
    assert.ok(categories.has("Longest Drive"));
    assert.ok(categories.has("Closest Approach"));
    assert.ok(categories.has("Clutch Putt"));
    assert.ok(categories.has("Birdie/Eagle Setup"));
  });

  it("drops a highlight advance after the timer is cancelled", () => {
    const scheduled = 4;
    assert.equal(highlightAdvanceStillArmed(scheduled, scheduled), true);
    const cancelled = scheduled + 1;
    assert.equal(highlightAdvanceStillArmed(scheduled, cancelled), false);
    assert.equal(highlightAdvanceStillArmed(0, 0), false);
  });
});

describe("live GPS club tap", () => {
  it("logs immediately at GPS unless map placement is armed", () => {
    assert.equal(liveClubTapLogsAtGps(true, false, true), true);
    assert.equal(liveClubTapLogsAtGps(true, true, true), false);
    assert.equal(liveClubTapLogsAtGps(true, false, false), false);
    assert.equal(liveClubTapLogsAtGps(false, false, true), false);
  });

  it("arms map placement only when the toggle is on or GPS cannot log", () => {
    assert.equal(mapPlacementArmed({ placeShot: false, clubPicker: true, holeEdit: false, liveGps: true, fixUsable: true }), false);
    assert.equal(mapPlacementArmed({ placeShot: true, clubPicker: true, holeEdit: false, liveGps: true, fixUsable: true }), true);
    assert.equal(mapPlacementArmed({ placeShot: false, clubPicker: true, holeEdit: false, liveGps: true, fixUsable: false }), true);
    assert.equal(mapPlacementArmed({ placeShot: false, clubPicker: true, holeEdit: false, liveGps: false, fixUsable: false }), true);
  });
});
