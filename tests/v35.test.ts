import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { carryDigitsValid, sanitizeCarryDigits } from "../src/carryInput";
import { lagLeaveChartPoint, spreadFairwayDots, fairwayMissLayout, fairwayPlotY, fairwayScale } from "../src/dispersionPlot";
import { gpsFixFresh, gpsNearHole, liveHoleUsesGps, trackShotUsesGps } from "../src/gpsFix";
import { filledViewportHeight } from "../src/viewportFill";

describe("rangefinder shell v35", () => {
  it("keeps an on-course fix usable while standing still and rejects a far or stale off-course fix", () => {
    assert.equal(gpsFixFresh(60_000, 50, true), true);
    assert.equal(gpsFixFresh(60_000, 50, false), false);
    assert.equal(gpsFixFresh(10_000, 30, false), true);
    assert.equal(gpsFixFresh(130_000, 20, true), false);
    assert.equal(trackShotUsesGps(true, true, true), true);
    assert.equal(trackShotUsesGps(true, true, false), false);
  });

  it("falls back to tee preview past 999 yards and resumes live GPS at 999 yards", () => {
    assert.equal(gpsNearHole(999, [980, 990, 999]), true);
    assert.equal(gpsNearHole(1000, [990, 995, 998]), false);
    assert.equal(gpsNearHole(980, [970, 990, 1000]), false);
    assert.equal(liveHoleUsesGps(true, true, true), true);
    assert.equal(liveHoleUsesGps(true, true, false), false);
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /Away from the course/);
    assert.match(app, /Live GPS will turn on automatically once you're at the course/);
    assert.match(app, /data-offcourse="ok">Got it/);
    assert.match(app, /function refreshOffCourseChrome/);
    assert.match(app, /offcourse-chip">Off-course/);
    assert.match(app, /function dismissOffCourseNotice\(\): void \{[\s\S]*offcourse-scrim/);
    assert.doesNotMatch(app.slice(app.indexOf("function dismissOffCourseNotice"), app.indexOf("function mountOffCourseNotice")), /render\(\)/);
  });

  it("caps carry yardage at three digits and fills a short unfolded viewport", () => {
    assert.equal(sanitizeCarryDigits("15088666 yd"), "150");
    assert.equal(sanitizeCarryDigits("23a0"), "230");
    assert.equal(carryDigitsValid("230"), true);
    assert.equal(carryDigitsValid("0"), false);
    assert.equal(filledViewportHeight({
      innerHeight: 820,
      clientHeight: 820,
      visualHeight: 820,
      visualOffsetTop: 0,
      screenWidth: 752,
      screenHeight: 900,
      layoutWidth: 752,
      keyboard: false,
      standalone: true,
    }), 820);
    assert.equal(filledViewportHeight({
      innerHeight: 820,
      clientHeight: 820,
      visualHeight: 500,
      visualOffsetTop: 0,
      screenWidth: 752,
      screenHeight: 900,
      layoutWidth: 752,
      keyboard: true,
      standalone: true,
    }), 820);
  });

  it("draws solid fairway dots and seeds lag leaves that have no compass angle", () => {
    const layout = fairwayMissLayout([12, 14]);
    const scale = fairwayScale([246, 250]);
    const yFor = (yards: number) => fairwayPlotY(yards, scale.maxYards);
    const spread = spreadFairwayDots(
      [
        { side: "left", yards: 250, yardsOff: 12, hole: 10 },
        { side: "left", yards: 250, yardsOff: 12, hole: 12 },
      ],
      layout,
      yFor,
      { minSep: 16 },
    );
    assert.ok(Math.hypot(spread[0].x - spread[1].x, spread[0].y - spread[1].y) >= 15);
    const missing = lagLeaveChartPoint({ hole: 4, feet: 28, leaveFt: 6, x: 0, y: 0, made: false }, 0);
    const again = lagLeaveChartPoint({ hole: 4, feet: 28, leaveFt: 6, x: 0, y: 0, made: false }, 0);
    assert.ok(Math.abs(Math.hypot(missing.x, missing.y) - 6) < 0.01);
    assert.deepEqual(missing, again);
    const other = lagLeaveChartPoint({ hole: 9, feet: 32, leaveFt: 6, x: 0, y: 0, made: false }, 1);
    assert.ok(Math.hypot(missing.x - other.x, missing.y - other.y) > 0.4);
    const app = readFileSync("src/app.ts", "utf8");
    const css = readFileSync("src/styles.css", "utf8");
    assert.match(app, /BAG · \$\{bag\.length\} clubs<\/p>/);
    assert.doesNotMatch(app, /tap a distance to edit/);
    assert.doesNotMatch(app, /data-edit-carry/);
    assert.doesNotMatch(app, /profile-carry-input[^>]*maxlength="3"/);
    assert.match(app, /reattachHost/);
    assert.match(css, /\.setup-screen \.brand-wordmark \{ width: auto; height: auto; font-size: 26px;/);
    assert.match(css, /\.live-dock \{[\s\S]*min-height: calc\(72px \+ var\(--sat-bottom\)\);/);
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v42/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v42/);
  });
});
