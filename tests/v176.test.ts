import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { parseCourseFile, type RawFile } from "../src/courses";
import {
  fairwayMissLayout,
  girPlotLayout,
  girPlotPoint,
  lagInBucket,
  lagLeaveCallout,
  lagLeaveSummary,
  SHOT_LAND_MS,
  SHOT_LEAD_MS,
} from "../src/dispersionPlot";
import { buildRoundAnalytics } from "../src/roundAnalytics";
import { buildSampleRound } from "../src/sample";

describe("fairway dispersion width", () => {
  it("widens the fairway strip and keeps miss guides outside it", () => {
    const layout = fairwayMissLayout([12, 18]);
    assert.ok(layout.stripHalf >= 100, `strip half ${layout.stripHalf}`);
    assert.ok(layout.leftGuide < layout.cx - layout.stripHalf);
    assert.ok(layout.rightGuide > layout.cx + layout.stripHalf);
    assert.ok(layout.cx - layout.stripHalf > 40);
  });
});

describe("GIR hit and miss geometry", () => {
  it("keeps hits inside the green and misses outside the edge", () => {
    const dots = [
      { x: 0, y: -12, hit: true, proxFt: 36 },
      { x: 0, y: -5, hit: false, proxFt: 15 },
      { x: 0, y: -2, hit: true, proxFt: 6 },
    ];
    const layout = girPlotLayout(dots);
    const longHit = girPlotPoint(dots[0], layout);
    const shortMiss = girPlotPoint(dots[1], layout);
    const closeHit = girPlotPoint(dots[2], layout);
    const hitR = Math.hypot(longHit.x - layout.cx, longHit.y - layout.cy);
    const missR = Math.hypot(shortMiss.x - layout.cx, shortMiss.y - layout.cy);
    const closeR = Math.hypot(closeHit.x - layout.cx, closeHit.y - layout.cy);
    const greenR = layout.greenFt * layout.ftPx;
    assert.ok(Math.abs(hitR - 36 * layout.ftPx) < 0.05, `36 ft hit plotted at ${hitR / layout.ftPx} ft`);
    assert.ok(hitR <= greenR + 0.05, `hit radius ${hitR} green ${greenR}`);
    assert.ok(missR > greenR, `miss radius ${missR} green ${greenR}`);
    assert.ok(closeR < hitR, "closer hit stays nearer the pin");
    assert.ok(Math.abs(closeR - 6 * layout.ftPx) < 0.05, "close hit keeps its pin distance");
    assert.ok(shortMiss.y > layout.cy, "short miss stays on the short side");
  });

  it("plots sample regulation misses outside the green at the approach landing", () => {
    const raw = JSON.parse(readFileSync("public/courses_data.json", "utf8")) as RawFile;
    const courses = parseCourseFile(raw);
    const course = courses.find((item) => item.id === "reserve-spanos-park");
    assert.ok(course);
    const analytics = buildRoundAnalytics(buildSampleRound(courses), course, "pga");
    const hole18 = analytics.gir.dots.find((dot) => dot.hole === 18);
    assert.ok(hole18);
    assert.equal(hole18.hit, false);
    assert.ok(hole18.proxFt > 80, `hole 18 miss plotted from chip leave at ${hole18.proxFt} ft`);
    const layout = girPlotLayout(analytics.gir.dots);
    const greenR = layout.greenFt * layout.ftPx;
    for (const dot of analytics.gir.dots) {
      const pt = girPlotPoint(dot, layout);
      const radius = Math.hypot(pt.x - layout.cx, pt.y - layout.cy);
      if (dot.hit) {
        assert.ok(Math.abs(radius - dot.proxFt * layout.ftPx) < 0.2, `H${dot.hole} hit distance`);
        assert.ok(radius <= greenR + 0.05, `H${dot.hole} hit left the green`);
      } else {
        assert.ok(radius > greenR, `H${dot.hole} miss landed on the green`);
      }
    }
  });
});

describe("lag leave context", () => {
  it("filters by starting distance and reports leave as a percent of start", () => {
    assert.equal(lagInBucket(18, "15-25"), true);
    assert.equal(lagInBucket(30, "15-25"), false);
    assert.equal(lagInBucket(42, "40+"), true);
    const summary = lagLeaveSummary([
      { feet: 38, leaveFt: 3, made: false },
      { feet: 30, leaveFt: 4, made: false },
      { feet: 4, leaveFt: 0, made: true },
    ]);
    assert.ok(summary);
    assert.ok(Math.abs(summary.avgLeaveFt - 3.5) < 0.01);
    assert.equal(lagLeaveCallout({ feet: 38, leaveFt: 3, made: false, putts: 2 }), "38 ft -> 3 ft left (2-putt)");
  });
});

describe("single-shot replay timing", () => {
  it("uses a lead-in and landing pause between 600 and 800 ms", () => {
    assert.ok(SHOT_LEAD_MS >= 600 && SHOT_LEAD_MS <= 800);
    assert.ok(SHOT_LAND_MS >= 600 && SHOT_LAND_MS <= 800);
  });
});

describe("shell cache", () => {
  it("bumps the service worker shell cache to v11", () => {
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v11/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v11/);
  });
});
