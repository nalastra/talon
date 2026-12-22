import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { parseCourseFile, type RawFile } from "../src/courses";
import { projectPoint, unprojectPoint, zoomAbout, type MapCamera } from "../src/map/project";
import { centerlineSide, placePinCallout } from "../src/pinCallout";
import { buildRoundAnalytics } from "../src/roundAnalytics";
import { buildSampleRound } from "../src/sample";

function camera(scale = 1): MapCamera {
  return {
    center: { lat: 37.95, lng: -121.32 },
    scale,
    rotation: 0.35,
    viewShiftY: 24,
    width: 500,
    height: 728,
  };
}

describe("Talon V1.8.5 map anchors", () => {
  it("keeps the focal lat/lng fixed while zooming and projects the flag and target on that camera", () => {
    const cam = camera(1.4);
    const pin = { lat: 37.953, lng: -121.317 };
    const target = { lat: 37.9512, lng: -121.3194 };
    const pinScreen = projectPoint(cam, pin);
    const zoomed = zoomAbout(cam, 0.42, pinScreen.x, pinScreen.y, (scale) => Math.max(0.12, Math.min(8, scale)));
    const locked = projectPoint(zoomed, pin);
    assert.ok(Math.hypot(locked.x - pinScreen.x, locked.y - pinScreen.y) < 0.02, "flag cup left its pixel");
    const back = unprojectPoint(zoomed, pinScreen.x, pinScreen.y);
    assert.ok(Math.abs(back.lat - pin.lat) < 1e-8);
    assert.ok(Math.abs(back.lng - pin.lng) < 1e-8);
    const targetScreen = projectPoint(zoomed, target);
    const targetWorld = unprojectPoint(zoomed, targetScreen.x, targetScreen.y);
    assert.ok(Math.abs(targetWorld.lat - target.lat) < 1e-8);
    assert.ok(Math.abs(targetWorld.lng - target.lng) < 1e-8);
    const wheel = zoomAbout(zoomed, 1.08, 180, 240, (scale) => scale);
    const wheelWorld = unprojectPoint(wheel, 180, 240);
    const before = unprojectPoint(zoomed, 180, 240);
    assert.ok(Math.abs(wheelWorld.lat - before.lat) < 1e-8);
    assert.ok(Math.abs(wheelWorld.lng - before.lng) < 1e-8);
  });

  it("zooms the live map about the pinch and the wheel point", () => {
    const map = readFileSync("src/map/holeMap.ts", "utf8");
    assert.match(map, /const focal = this\.pinchFocal\(\);\s*this\.applyZoom\(factor, focal\.x, focal\.y\);/);
    assert.match(map, /const focal = this\.localClient\(e\.clientX, e\.clientY\);\s*this\.applyZoom\(factor, focal\.x, focal\.y\);/);
    assert.match(map, /zoomAbout\(this\.viewCamera\(\)/);
    assert.doesNotMatch(map, /s\.x -= 18/);
    assert.doesNotMatch(map, /drawImage\(img, -0\.6/);
    const shot = map.match(/private shotScreen\(shot: Shot\): \{ x: number; y: number \} \{[\s\S]*?\n  \}/);
    assert.ok(shot);
    assert.match(shot[0], /return this\.toScreen\(shot\.start\);/);
  });
});

describe("Talon V1.8.5 pin callouts", () => {
  it("parks the pill beside the pin on the fairway side", () => {
    const left = placePinCallout({
      dotX: 180,
      dotY: 300,
      teeX: 250,
      teeY: 620,
      greenX: 250,
      greenY: 80,
      screenW: 500,
      screenH: 728,
      pillW: 96,
      pillH: 44,
    });
    assert.equal(centerlineSide(250, 620, 250, 80, 180, 300), "left");
    assert.equal(left.side, "left");
    assert.ok(left.pillX + 96 <= 180 - 6, "left pill stayed beside the pin");
    assert.ok(180 - (left.pillX + 96) <= 16, "left pill stayed next to the pin");
    const right = placePinCallout({
      dotX: 330,
      dotY: 300,
      teeX: 250,
      teeY: 620,
      greenX: 250,
      greenY: 80,
      screenW: 500,
      screenH: 728,
      pillW: 96,
      pillH: 44,
    });
    assert.equal(right.side, "right");
    assert.ok(right.pillX >= 330 + 6, "right pill stayed beside the pin");
    assert.ok(right.pillX - 330 <= 16, "right pill stayed next to the pin");
  });

  it("flips a pill off the Duo capsule and the left yardage card", () => {
    const duo = placePinCallout({
      dotX: 430,
      dotY: 90,
      teeX: 250,
      teeY: 640,
      greenX: 250,
      greenY: 70,
      screenW: 500,
      screenH: 728,
      pillW: 110,
      pillH: 44,
      obstacles: [{ x: 405, y: 0, w: 95, h: 165 }],
    });
    const pill = { x: duo.pillX, y: duo.pillY, w: 110, h: 44 };
    const hitsDuo = pill.x < 500 && pill.x + pill.w > 405 && pill.y < 165 && pill.y + pill.h > 0;
    assert.equal(hitsDuo, false);
    assert.ok(duo.pillX >= 8 && duo.pillX + 110 <= 492);
    const card = placePinCallout({
      dotX: 70,
      dotY: 180,
      teeX: 200,
      teeY: 640,
      greenX: 200,
      greenY: 40,
      screenW: 500,
      screenH: 728,
      pillW: 100,
      pillH: 44,
      obstacles: [{ x: 0, y: 70, w: 140, h: 280 }],
    });
    const hitsCard = card.pillX < 140 && card.pillX + 100 > 0 && card.pillY < 350 && card.pillY + 44 > 70;
    assert.equal(hitsCard, false);
  });
});

describe("Talon V1.8.5 scout books and round menu", () => {
  const app = readFileSync("src/app.ts", "utf8");
  const css = readFileSync("src/styles.css", "utf8");

  it("shows the active book in the scout header without a new-book control", () => {
    assert.match(app, /class="scout-bar"/);
    assert.match(app, /data-act="scout-gear"/);
    assert.doesNotMatch(app, /data-act="new-scout-book">\+ New/);
    const open = app.match(/function openScout\(\): void \{[\s\S]*?\n\}/);
    assert.ok(open);
    assert.match(open[0], /openBookList\("setup"\)/);
    assert.doesNotMatch(app, /booksForCourse\(books, prefs\.courseId\)\[0\]/);
    assert.match(app, /\+ New Caddie Scout Book/);
  });

  it("keeps scout gear on the active book and imports without overwriting", () => {
    const books = app.match(/function scoutGearHtml\(\): string \{[\s\S]*?\n\}/);
    assert.ok(books);
    assert.match(books[0], /Share \/ Export Book/);
    assert.doesNotMatch(books[0], /Import Book/);
    assert.doesNotMatch(books[0], /SWITCH OR ADD BOOK/);
    assert.doesNotMatch(books[0], /\+ New Book/);
    assert.match(app, /function importBookText\(text: string\): void \{[\s\S]*books\.push\(imported\)/);
  });

  it("restores the gear and the styled round menu", () => {
    assert.match(app, /class="live-gear caddie-menu hole-menu" data-act="round-menu" aria-label="Round menu">\$\{GEAR\}/);
    assert.match(app, /<strong>Round Settings<\/strong>/);
    assert.match(app, /data-act="finish-round"/);
    assert.match(app, /Switch \/ Manage Caddie Scout Book/);
    assert.doesNotMatch(app, /Switch to Caddie HUD/);
    assert.doesNotMatch(app, />End Round</);
    assert.match(css, /\.round-menu \.menu-end/);
    assert.match(css, /#e11d48/);
    assert.doesNotMatch(app, /class="menu-row" data-act="finish-round"/);
  });

  it("shows one target drag card on the unified live map", () => {
    assert.match(app, /function aimCardVisible\(\): boolean/);
    assert.match(app, /return screen === "hole" && !holeScoreOpen && !planOpen/);
    assert.match(app, /aimCardVisible\(\) && aimPointLive && aimFrom && aimPin/);
    assert.match(app, /TO PIN/);
    assert.match(app, /TARGET/);
    assert.doesNotMatch(app, /<div class="lbl">TO GREEN<\/div>/);
  });

  it("drops hole labels from the expanded dispersion plots", () => {
    assert.match(app, /const tag = expanded \? "" :/);
    const gir = app.slice(app.indexOf("function girPlotHtml"), app.indexOf("function visibleLagLeaves"));
    assert.doesNotMatch(gir, /H\$\{dot\.hole\}/);
    assert.match(gir, /viewBox="0 0 360 408"/);
  });
});

describe("Talon V1.8.5 sample round", () => {
  const raw = JSON.parse(readFileSync("public/courses_data.json", "utf8")) as RawFile;
  const courses = parseCourseFile(raw);
  const round = buildSampleRound(courses);
  const course = courses.find((item) => item.id === "reserve-spanos-park");
  assert.ok(course);
  const analytics = buildRoundAnalytics(round, course, "pga");
  const score = round.holes.reduce((sum, hole) => sum + hole.shots.filter((shot) => !shot.putt).length + hole.putts, 0);
  const par = round.holes.reduce((sum, hole) => sum + hole.par, 0);

  it("replaces older sample rounds with a realistic blue-tee round", () => {
    assert.equal(round.id, "sample-reserve-blue-v5");
    assert.equal(round.sample, true);
    assert.equal(round.teeId, "blue");
    assert.match(readFileSync("src/app.ts", "utf8"), /sample-reserve-blue-v5/);
    assert.doesNotMatch(readFileSync("src/app.ts", "utf8"), /sample-reserve-blue-v4/);
    assert.ok(score >= 80 && score <= 86, `score ${score} par ${par} to-par ${score - par}`);
    assert.ok(analytics.fwy.pct < 75, `FIR ${analytics.fwy.pct}`);
    assert.ok(analytics.fwy.pct >= 45 && analytics.fwy.pct <= 55, `FIR ${analytics.fwy.pct} ${analytics.fwy.hits}/${analytics.fwy.holes}`);
    assert.ok(analytics.fwy.left > 0 && analytics.fwy.right > 0, `misses L${analytics.fwy.left} R${analytics.fwy.right}`);
    const girPct = Math.round((analytics.gir.dots.filter((dot) => dot.hit).length / 18) * 100);
    assert.ok(girPct < 70 && girPct >= 30 && girPct <= 50, `GIR ${girPct}`);
    const misses = new Set(analytics.gir.dots.filter((dot) => dot.miss).map((dot) => dot.miss));
    assert.ok(misses.has("left") && misses.has("right") && misses.has("short") && misses.has("long"), [...misses].join(","));
    assert.ok(analytics.putts.one >= 2, `one-putts ${analytics.putts.one}`);
    assert.ok(analytics.putts.two >= 8, `two-putts ${analytics.putts.two}`);
    assert.ok(analytics.putts.three >= 2 && analytics.putts.three <= 3, `three-putts ${analytics.putts.three}`);
    const lags = analytics.putts.lagLeaves.filter((dot) => !dot.made && dot.feet >= 15 && dot.feet <= 45);
    assert.ok(lags.length >= 8, `lag starts ${lags.length}`);
    assert.ok(lags.some((dot) => dot.leaveFt >= 1 && dot.leaveFt <= 8), "lag leave");
    const hole18 = analytics.gir.dots.find((dot) => dot.hole === 18);
    assert.ok(hole18);
    assert.equal(hole18.hit, false);
    assert.ok(hole18.proxFt > 80, `hole 18 prox ${hole18.proxFt}`);
  });
});

describe("Talon V1.8.5 scout review fixes", () => {
  const app = readFileSync("src/app.ts", "utf8");
  const map = readFileSync("src/map/holeMap.ts", "utf8");

  it("opens a yardage book on that book's own course", () => {
    const fn = app.slice(app.indexOf("function openScoutBook"), app.indexOf("function scoutHoleData"));
    assert.match(fn, /prefs\.courseId = book\.courseId/);
    assert.match(fn, /rememberScoutBook\(book, false\)/);
  });

  it("closes the paste box only after a successful import", () => {
    const fn = app.slice(app.indexOf("function importBookText"), app.indexOf("async function shareBook"));
    const failure = fn.slice(0, fn.indexOf("books.push"));
    assert.match(failure, /if \(!imported\)/);
    assert.doesNotMatch(failure, /scoutImportOpen = false/);
    assert.match(fn, /scoutImportOpen = false;[\s\S]*render\(\)/);
    assert.doesNotMatch(app, /importBookText\(pasted\);\s*scoutImportOpen = false/);
  });

  it("keeps the scout header book name in step with the open book", () => {
    const fn = app.slice(app.indexOf("function refreshScoutWork"), app.indexOf("function goScoutHole"));
    assert.match(fn, /querySelector\("\.scout-bookname"\)/);
    assert.match(fn, /book\?\.name \|\| "No Caddie Scout Book"/);
    assert.match(map, /if \(this\.pinchDist > 0 && d > 0\)/);
    assert.match(app, /\.hero-yards, \.live-bar/);
  });
});

describe("Talon V1.8.5 shell", () => {
  it("bumps the service worker shell cache to v18", () => {
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v27/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v27/);
  });
});
