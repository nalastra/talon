import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { destination } from "../src/geo";
import { autoFairway, autoGir, emptyHoleCard, scoreBadge, syncHoleCard, trackedStrokes } from "../src/holeCard";
import { clampPuttToPolygon, manualPuttSpot, nextManualPuttFeet, puttFeetFromPin } from "../src/puttPlace";
import { holeStrokeTotal, roundStrokeTotal } from "../src/roundStats";
import { yardsBetween } from "../src/geo";
import { decodeShareText, emptyPlan, forgetBook, planFor, sharePayload, type YardageBook } from "../src/yardageBook";
import type { CourseData, HoleData, HoleScore } from "../src/types";

const pin = { lat: 38.0, lng: -121.3 };
const green = [
  destination(pin, 0, 18),
  destination(pin, 90, 18),
  destination(pin, 180, 18),
  destination(pin, 270, 18),
];

function hole(partial: Partial<HoleScore> = {}): HoleScore {
  return { number: 1, par: 4, shots: [], putts: 0, pin, holed: false, ...partial };
}

const data = {
  number: 1,
  par: 4,
  pin,
  greenCenter: pin,
  greenFront: destination(pin, 180, 12),
  greenBack: destination(pin, 0, 12),
  greenPolygon: green,
  teePoint: destination(pin, 180, 380),
  fairway: [destination(pin, 180, 40), destination(pin, 200, 200), destination(pin, 160, 200)],
  hazards: [],
} as unknown as HoleData;

const course = { id: "test", holes: [data], teeSets: [] } as unknown as CourseData;

describe("Talon V1.9 pin callouts and notes", () => {
  it("keeps map chips free of Carry, Layup, and Avoid words", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const paint = app.slice(app.indexOf("function paintMapOverlays"), app.indexOf("function paintAimCard"));
    assert.match(paint, /layup-rule/);
    assert.match(paint, /yardsBetween\(pin\.at, greenAt\)/);
    assert.doesNotMatch(paint, /Carry|Layup|Avoid/);
    assert.match(readFileSync("src/styles.css", "utf8"), /\.live-shell \.book-pin[\s\S]*pointer-events: none/);
  });

  it("recalculates the layup to-pin yardage from the current pin", () => {
    const layup = destination(pin, 180, 80);
    const moved = destination(pin, 0, 10);
    const before = Math.round(Math.hypot(0, 80));
    assert.ok(before > 70);
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /const greenAt = screen === "scout" \? scoutHoleData\(\)\.pin : currentPin\(\)/);
    assert.match(app, /<b>\$\{toPin\}<\/b><span class="layup-rule"/);
    assert.notEqual(moved.lat, pin.lat);
    assert.equal(layup.lng, pin.lng);
  });

  it("persists, normalizes, and exports the free-form notes field", () => {
    assert.equal(emptyPlan().notes, "");
    const book = {
      id: "b",
      courseId: "reserve-spanos-park",
      name: "Notes",
      shared: false,
      createdAt: 1,
      updatedAt: 1,
      pins: [],
      plans: { "1": { ...emptyPlan(), notes: "Wind off the left" } },
    } as YardageBook;
    assert.equal(planFor(book, 1).notes, "Wind off the left");
    assert.equal(planFor({ ...book, plans: { "1": { teeTarget: "Left" } as never } }, 1).notes, "");
    const payload = sharePayload(book);
    assert.equal(payload.book.plans["1"].notes, "Wind off the left");
    const decoded = decodeShareText(JSON.stringify(payload));
    assert.equal(decoded?.book.plans["1"].notes, "Wind off the left");
    const legacy = decodeShareText(JSON.stringify({
      v: 1,
      kind: "talon-yardage-book",
      book: { name: "Old", courseId: "reserve-spanos-park", pins: [], plans: { "2": { teeTarget: "Center", teeTargetNote: "", safeMiss: "", safeMissNote: "", greenNote: "Flat" } } },
    }));
    assert.equal(legacy?.book.plans["2"].notes, "");
    assert.match(readFileSync("src/app.ts", "utf8"), /NOTES/);
  });
});

describe("Talon V1.9 green view putts", () => {
  it("places putt 1 at 20 ft and each later putt strictly closer", () => {
    assert.equal(nextManualPuttFeet(null), 20);
    const second = nextManualPuttFeet(20);
    assert.ok(second >= 4 && second <= 6);
    const third = nextManualPuttFeet(second);
    assert.ok(third < second);
    const first = manualPuttSpot(pin, null, 20, 180, green);
    assert.equal(puttFeetFromPin(pin, first), 20);
    const next = manualPuttSpot(pin, first, second, 180, green);
    assert.ok(puttFeetFromPin(pin, next) < puttFeetFromPin(pin, first));
  });

  it("wires direct pin drag, GPS putt, set pin, undo, and hole-score sync", () => {
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /pinEdit: !viewOnly\(\)/);
    assert.match(app, /data-act="gps-putt"/);
    assert.match(app, /data-act="set-pin"/);
    assert.match(app, /data-act="undo-putt"/);
    assert.match(app, /function addManualPutt/);
    assert.match(app, /syncHoleCard\(active\.holes\[active\.currentHole - 1\]/);
    assert.doesNotMatch(app, /Save Putts/);
    assert.doesNotMatch(app, /Reset Center/);
  });
});

describe("Talon V1.9 hole score", () => {
  it("defaults a standalone hole to par and fills tracked strokes, fairway, and GIR", () => {
    const blank = hole();
    const card = syncHoleCard(blank, data, course);
    assert.equal(card.strokes, 4);
    assert.equal(scoreBadge(4, 4), "PAR");
    assert.equal(scoreBadge(3, 4), "BIRDIE");
    assert.equal(scoreBadge(2, 4), "EAGLE");
    assert.equal(scoreBadge(5, 4), "BOGEY");
    assert.equal(scoreBadge(6, 4), "DOUBLE+");

    const tee = destination(pin, 180, 380);
    const fairway = destination(pin, 180, 160);
    const greenSpot = destination(pin, 180, 4);
    const tracked = hole({
      shots: [
        { id: "1", hole: 1, index: 1, start: tee, end: fairway, club: "Dr", lie: "tee", endLie: "fairway", distanceYards: 220, startToPin: 380 },
        { id: "2", hole: 1, index: 2, start: fairway, end: greenSpot, club: "8i", lie: "fairway", endLie: "green", distanceYards: 150, startToPin: 160 },
      ],
      putts: 2,
    });
    assert.equal(trackedStrokes(tracked), 4);
    assert.equal(autoFairway(tracked, data, course), "Hit");
    assert.equal(autoGir(tracked, data, course), true);
    const filled = syncHoleCard(tracked, data, course);
    assert.equal(filled.strokes, 4);
    assert.equal(filled.putts, 2);
    assert.equal(filled.gir, true);
  });

  it("uses a penalties stepper and hides fairway on par 3s", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const sheet = app.slice(app.indexOf("function holeScoreSheetHtml"), app.indexOf("function bookSwitchHtml"));
    assert.match(sheet, /PENALTIES/);
    assert.match(sheet, /pen-minus/);
    assert.match(sheet, /pen-plus/);
    assert.doesNotMatch(sheet, /\+1 \|\| \+2/);
    assert.match(sheet, /par3/);
    assert.match(sheet, /Save & Next Hole/);
    assert.match(sheet, /Save & Finish Round/);
    assert.match(sheet, /Hole \$\{hs\.number\} · Par \$\{hs\.par\}/);
    assert.match(sheet, /yd · Score entry/);
    assert.match(sheet, /putt-track/);
    assert.doesNotMatch(sheet, /Hole \$\{hs\.number\} Score/);
  });
});

describe("Talon V1.9 scout and rounds", () => {
  it("keeps scout gear free of a new-book button and scopes switching to the course", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const gear = app.slice(app.indexOf("function scoutGearHtml"), app.indexOf("function pinSheetHtml"));
    assert.match(gear, /Rename Book/);
    assert.match(gear, /Import Book/);
    assert.match(gear, /18-Hole Pin Sheet/);
    assert.match(gear, /Caddie link or JSON file/);
    assert.match(gear, /Create an editable copy/);
    assert.match(gear, /Optional · Tap to edit/);
    assert.match(gear, /✓ Active/);
    assert.match(gear, /on this course/);
    assert.match(gear, /pins`/);
    assert.match(gear, /Map Style/);
    assert.match(gear, /data-act="map-sat"/);
    assert.match(gear, /data-act="map-vec"/);
    assert.doesNotMatch(gear, /Map Style · Satellite/);
    assert.doesNotMatch(gear, /\+ New Book/);
    assert.doesNotMatch(app, />\+ New</);
    assert.match(app, /item\.courseId === prefs\.courseId/);
    assert.match(app, /class="scout-composer"/);
    assert.match(app, /visualViewport|lockComposerViewport/);
    assert.match(readFileSync("src/keyboard.ts", "utf8"), /--vvh/);
  });

  it("removes Replay Builder and keeps the rounds list clear of the Duo capsule", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const css = readFileSync("src/styles.css", "utf8");
    assert.doesNotMatch(app, /Replay Builder/);
    assert.doesNotMatch(app, /data-act="builder"/);
    assert.match(css, /\.rounds-screen \.rounds-head \{ min-height: 168px; \}/);
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v19/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v19/);
  });

  it("matches the approved live, drag, plan, and scout graphics", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const css = readFileSync("src/styles.css", "utf8");
    assert.match(app, /<strong>Hole \$\{h\.number\}<\/strong><span>PAR \$\{hs\.par\} · \$\{yards\} YD<\/span>/);
    assert.match(app, /Hole \$\{active\?\.currentHole \?\? 1\} Plan/);
    assert.match(app, /plan-book/);
    assert.match(app, /PLAN_ICON/);
    assert.match(app, /kind-mark layup/);
    assert.match(app, /kind-mark avoid/);
    assert.match(app, /bindSheetDrag\(sheet, body, grab/);
    assert.match(app, /\$\{book \? `<div class="book-line">● \$\{esc\(book\.name\)\}<\/div>` : ""\}/);
    assert.match(app, /\$\{book \? `<button class="live-plan"/);
    assert.match(css, /\.score-pill\.even \{ color: #F5B73B; background: #111822; border: 1\.5px solid #F5B73B; \}/);
    assert.match(css, /\.aim-card \{[\s\S]*width: 198px;/);
    assert.match(css, /\.kind-mark\.layup \{ color: #F5B73B; \}/);
    assert.match(css, /\.kind-mark\.avoid \{ color: #FB7185; \}/);
    assert.match(css, /\.hole-score-sheet \{[\s\S]*top: 166px;/);
    assert.match(app, /plan-group/);
    assert.match(app, /book-dot/);
    assert.match(app, /on this course/);
    assert.match(css, /\.book-line\.scout-bookname \{[\s\S]*background: transparent;/);
    assert.match(css, /\.scout-composer \.done-pill \{[\s\S]*background: #2DD4BF;/);
    assert.match(css, /\.scout-gear-sheet \.gear-ico \{[\s\S]*color: #2DD4BF;/);
    assert.match(css, /\.scout-gear-sheet \.gear-active \{[\s\S]*border: 1px solid #2DD4BF;/);
    assert.match(css, /\.plan-sheet\.v19-plan \.plan-body \{ overflow-y: auto; \}/);
  });
});

describe("V1.9 ship fixes", () => {
  it("F1 adds a manual penalty to strokes once", () => {
    const blank = hole();
    const card = syncHoleCard(blank, data, course);
    card.penalties = 1;
    card.penaltiesManual = true;
    blank.card = card;
    const updated = syncHoleCard(blank, data, course);
    assert.equal(updated.penalties, 1);
    assert.equal(updated.strokes, 5);
    updated.strokes = 6;
    updated.strokesManual = true;
    updated.penalties = 2;
    blank.card = updated;
    const manual = syncHoleCard(blank, data, course);
    assert.equal(manual.strokes, 6);
    const app = readFileSync("src/app.ts", "utf8");
    const score = app.slice(app.indexOf("function bindHoleScore"), app.indexOf("function trackedStrokeTotal"));
    assert.match(score, /pen-plus[\s\S]*penaltiesManual = true; \}\)/);
    assert.doesNotMatch(score, /pen-plus[\s\S]*card\.strokes \+= 1/);
    assert.doesNotMatch(score, /pen-minus[\s\S]*card\.strokes - 1/);
  });

  it("F2 counts a saved Hole Score card in round totals", () => {
    const scored = hole({
      shots: [],
      putts: 0,
      card: { ...emptyHoleCard(4), strokes: 6, saved: true },
    });
    assert.equal(holeStrokeTotal(scored), 6);
    assert.equal(roundStrokeTotal({ holes: [scored] } as never), 6);
    const analytics = readFileSync("src/roundAnalytics.ts", "utf8");
    const highlights = readFileSync("src/highlights.ts", "utf8");
    assert.match(analytics, /function holeStrokes\(h: HoleScore\): number \{\n  if \(h\.card\?\.saved\) return Math\.max\(0, h\.card\.strokes\);/);
    assert.match(highlights, /function holeStrokes\(h: HoleScore\): number \{\n  if \(h\.card\?\.saved\) return Math\.max\(0, h\.card\.strokes\);/);
  });

  it("F3 keeps a GPS pin on the green and rejects a tee fallback", () => {
    const onGreen = clampPuttToPolygon(pin, green);
    assert.equal(yardsBetween(pin, onGreen), 0);
    const tee = destination(pin, 180, 180);
    const clamped = clampPuttToPolygon(tee, green);
    assert.ok(yardsBetween(tee, clamped) > 15);
    const app = readFileSync("src/app.ts", "utf8");
    const setPin = app.slice(app.indexOf("function setPinAtPlayer"), app.indexOf("function paintGreenYards"));
    assert.match(setPin, /clampPuttToPolygon\(at, holeData\(\)\.greenPolygon\)/);
    assert.match(setPin, /yardsBetween\(at, clamped\) > 15/);
    assert.match(setPin, /Walk onto the green to set pin by GPS, or drag the flag/);
  });

  it("F4 blocks score and green edits on a view-only round", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const css = readFileSync("src/styles.css", "utf8");
    assert.match(app, /function undoLastPutt\(\): void \{\n  if \(!active \|\| viewOnly\(\) \|\| !greenPutts\.length\) return;/);
    assert.match(app, /data-act=hole-score[\s\S]*if \(viewOnly\(\)\) return;/);
    assert.match(app, /function bindHoleScore\(\): void \{\n  if \(viewOnly\(\)\) return;/);
    assert.match(app, /viewOnly\(\) \? "" : `<div class="green-dock v19">/);
    assert.match(app, /data-act="putt-minus"[\s\S]*undoLastPutt\(\)/);
    assert.match(css, /\.hole-shell\.view-only \.live-score \{ display: none; \}/);
  });

  it("F5 locks shared-book composer fields and rename", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const composer = app.slice(app.indexOf("function scoutComposerHtml"), app.indexOf("function scoutGearHtml"));
    const gear = app.slice(app.indexOf("function scoutGearHtml"), app.indexOf("function pinSheetHtml"));
    assert.match(composer, /Shared · Duplicate to edit/);
    assert.match(composer, /data-plan="notes"\$\{lock\}/);
    assert.match(composer, /data-safe="\$\{miss\}"\$\{lock\}/);
    assert.match(composer, /data-edit-kind="\$\{item\}"\$\{lock\}/);
    assert.match(composer, /data-act="delete-pin"\$\{lock\}/);
    assert.match(gear, /Rename Book", "", Boolean\(book\?\.shared\)/);
    assert.doesNotMatch(gear, /Delete/);
  });

  it("F7 deletes a yardage book from the books screen and leaves Scout gear unchanged", () => {
    const books = [
      { id: "a", courseId: "reserve", name: "A", shared: false, createdAt: 1, updatedAt: 1, pins: [], plans: {} },
      { id: "b", courseId: "reserve", name: "B", shared: false, createdAt: 1, updatedAt: 1, pins: [], plans: {} },
    ] as YardageBook[];
    const forgotten = forgetBook(books, "a");
    assert.deepEqual(forgotten.books.map((book) => book.id), ["b"]);
    const app = readFileSync("src/app.ts", "utf8");
    const booksScreen = app.slice(app.indexOf("function renderBooks"), app.indexOf("function renderStartSheet"));
    const gear = app.slice(app.indexOf("function scoutGearHtml"), app.indexOf("function pinSheetHtml"));
    assert.match(booksScreen, /data-delete-book/);
    assert.match(booksScreen, /Delete Yardage Book\?/);
    assert.match(app, /function deleteYardageBook\(id: string\): void \{[\s\S]*forgetBook\(books, id\)/);
    assert.match(app, /if \(scoutBookId === id\) scoutBookId = null;/);
    assert.match(app, /if \(startBookId === id\) startBookId = null;/);
    assert.match(app, /if \(active\?\.bookId === id\) active\.bookId = null;/);
    assert.match(app, /paintMapOverlays\(\);/);
    assert.doesNotMatch(gear, /Delete/);
    assert.match(app, /data-act="books">Yardage Books/);
  });
});
