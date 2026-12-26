import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { parseCourseFile, selectedTeePoint, type RawFile } from "../src/courses";
import { fairwayPlotY, fairwayScale, girDotPx, girPlotLayout } from "../src/dispersionPlot";
import { frontMiddleBack, pinFitsHole, pointInPolygon, yardsBetween } from "../src/geo";
import { scoredRoundTotals } from "../src/roundStats";
import type { Round } from "../src/types";

const raw = JSON.parse(readFileSync("public/courses_data.json", "utf8")) as RawFile;
const courses = parseCourseFile(raw);

describe("course green geometry", () => {
  it("keeps front <= mid <= back and the pin on the mapped green for every hole", () => {
    assert.equal(courses.length, 4);
    assert.ok(courses.some((course) => course.id === "pala-mesa"));
    for (const course of courses) {
      assert.equal(course.holes.length, 18);
      for (const hole of course.holes) {
        assert.equal(pointInPolygon(hole.pin, hole.greenPolygon) || pinFitsHole(hole.pin, hole), true, `${course.id} hole ${hole.number} pin`);
        assert.ok(yardsBetween(hole.pin, hole.greenCenter) <= 28, `${course.id} hole ${hole.number} pin distance`);
        for (const tee of course.teeSets) {
          const from = selectedTeePoint(hole, course.teeSets, tee.id);
          const fmb = frontMiddleBack(from, hole, hole.pin);
          assert.ok(
            fmb.front <= fmb.middle + 0.75 && fmb.middle <= fmb.back + 0.75,
            `${course.id} hole ${hole.number} ${tee.id} F/M/B ${fmb.front.toFixed(1)}/${fmb.middle.toFixed(1)}/${fmb.back.toFixed(1)}`,
          );
          assert.ok(yardsBetween(from, hole.greenCenter) > 60, `${course.id} hole ${hole.number} ${tee.id} tee sits on the green`);
        }
      }
    }
  });

  it("keeps Reserve Hole 2 middle on its own green from the green tees", () => {
    const course = courses.find((item) => item.id === "reserve-spanos-park");
    assert.ok(course);
    const hole = course.holes[1];
    const from = selectedTeePoint(hole, course.teeSets, "green");
    const fmb = frontMiddleBack(from, hole, hole.pin);
    assert.ok(fmb.middle < 460, `Hole 2 mid ${fmb.middle.toFixed(1)} left its green`);
    assert.ok(Math.abs(fmb.front - 406) < 8, `Hole 2 front ${fmb.front.toFixed(1)}`);
    assert.ok(Math.abs(fmb.middle - 422) < 8, `Hole 2 mid ${fmb.middle.toFixed(1)}`);
    assert.ok(Math.abs(fmb.back - 439) < 8, `Hole 2 back ${fmb.back.toFixed(1)}`);
    assert.ok(fmb.front <= fmb.middle && fmb.middle <= fmb.back);
  });

  it("places Reserve Hole 1 green tees on the forward box", () => {
    const course = courses.find((item) => item.id === "reserve-spanos-park");
    assert.ok(course);
    const hole = course.holes[0];
    const from = selectedTeePoint(hole, course.teeSets, "green");
    const yards = yardsBetween(from, hole.pin);
    assert.ok(yards > 200 && yards < 300, `Hole 1 green tee ${yards.toFixed(1)} yd`);
  });
});

describe("dispersion plot scale", () => {
  it("plots 165-193 yd drives on the same yard scale as the arcs", () => {
    const drives = [182, 193, 177, 186, 189, 185, 165];
    const scale = fairwayScale(drives);
    assert.ok(scale.maxYards < 250);
    assert.ok(scale.arcs.some((yards) => yards <= 175));
    assert.ok(scale.arcs.some((yards) => yards >= 190));
    for (const yards of drives) {
      const y = fairwayPlotY(yards, scale.maxYards);
      const lower = scale.arcs.filter((arc) => arc <= yards).at(-1) ?? 0;
      const upper = scale.arcs.find((arc) => arc >= yards) ?? scale.maxYards;
      const yLower = fairwayPlotY(lower, scale.maxYards);
      const yUpper = fairwayPlotY(upper, scale.maxYards);
      assert.ok(y <= yLower + 0.01 && y >= yUpper - 0.01, `${yards} yd plotted at ${y}`);
      assert.ok(y > fairwayPlotY(230, scale.maxYards), `${yards} yd plotted past 230`);
    }
  });

  it("plots GIR dots at their true distance and bearing from the pin", () => {
    const dots = [
      { x: 0, y: 10 / 3 },
      { x: -20 / 3, y: 0 },
      { x: 4, y: -5 },
    ];
    const layout = girPlotLayout(dots);
    for (const dot of dots) {
      const pt = girDotPx(dot, layout);
      const distFt = Math.hypot(pt.x - layout.cx, pt.y - layout.cy) / layout.ftPx;
      assert.ok(Math.abs(distFt - Math.hypot(dot.x, dot.y) * 3) < 0.05);
    }
    const long = girDotPx(dots[0], layout);
    const left = girDotPx(dots[1], layout);
    assert.ok(long.y < layout.cy);
    assert.ok(left.x < layout.cx);
    assert.ok(Math.abs(Math.hypot(long.x - layout.cx, long.y - layout.cy) - 10 * layout.ftPx) < 0.05);
  });
});

describe("rounds avg and best", () => {
  it("ignores empty 0-stroke rounds", () => {
    const empty = (id: string, strokes: number): Round => ({
      id,
      courseId: "reserve-spanos-park",
      teeId: "green",
      mode: "demo",
      startedAt: 1,
      finishedAt: 2,
      currentHole: 1,
      holes: Array.from({ length: 18 }, (_, i) => ({
        number: i + 1,
        par: 4,
        shots: [],
        putts: i === 0 ? strokes : 0,
        pin: { lat: 38, lng: -121 },
        holed: strokes > 0,
      })),
    });
    const totals = scoredRoundTotals([empty("a", 0), empty("b", 78), empty("c", 0), empty("d", 86)]);
    assert.deepEqual(totals, [78, 86]);
    assert.equal(Math.round(totals.reduce((sum, n) => sum + n, 0) / totals.length), 82);
    assert.equal(Math.min(...totals), 78);
    assert.deepEqual(scoredRoundTotals([empty("z", 0)]), []);
  });
});
