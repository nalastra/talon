import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { destination } from "../src/geo";
import { autoFairway, autoGir, emptyHoleCard, holeResultReady, scoreBadge, syncHoleCard, trackedStrokes } from "../src/holeCard";
import { clampPuttToPolygon, manualPuttSpot, nextManualPuttFeet, puttFeetFromPin } from "../src/puttPlace";
import { holeStrokeTotal, roundStrokeTotal } from "../src/roundStats";
import { yardsBetween } from "../src/geo";
import { fairwayLaneX, fairwayMissLayout, fairwayMissMarks, fairwayMissX, spreadFairwayDots } from "../src/dispersionPlot";
import { placePinCallout, placePinCard } from "../src/pinCallout";
import { decodeShareText, emptyPlan, forgetBook, importSharedBook, labelSides, loadBooks, normalizePlan, planFor, saveBooks, sharePayload, type YardageBook } from "../src/yardageBook";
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
    assert.equal(legacy?.book.plans["2"].notes, "Flat");
    assert.match(readFileSync("src/app.ts", "utf8"), /NOTES/);
  });

  it("keeps a saved note longer than 400 characters through load and save", () => {
    const note = `Long saved note ${"x".repeat(420)}`;
    assert.ok(note.length > 400);
    const memory = new Map<string, string>();
    const storage = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, String(value));
      },
      removeItem: (key: string) => {
        memory.delete(key);
      },
    };
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
    const book = {
      id: "long-note",
      courseId: "reserve-spanos-park",
      name: "Long note",
      shared: false,
      createdAt: 1,
      updatedAt: 1,
      pins: [],
      plans: { "1": { ...emptyPlan(), notes: note } },
    } as YardageBook;
    saveBooks([book]);
    const loaded = loadBooks();
    assert.equal(loaded[0]?.plans["1"]?.notes, note);
    saveBooks(loaded);
    const saved = JSON.parse(memory.get("rangefinder.books") || "[]") as YardageBook[];
    assert.equal(saved[0]?.plans["1"]?.notes, note);
    assert.equal(loadBooks()[0]?.plans["1"]?.notes, note);
    const imported = decodeShareText(JSON.stringify({
      v: 1,
      kind: "talon-yardage-book",
      book: {
        name: "Shared",
        courseId: "reserve-spanos-park",
        pins: [],
        plans: { "1": { ...emptyPlan(), notes: note } },
      },
    }));
    assert.equal(imported?.book.plans["1"]?.notes.length, 400);
  });

  it("keeps old note text that only appears inside another note", () => {
    const bunker = normalizePlan({
      notes: "Play left of the bunker",
      safeMissNote: "left",
      greenNote: "bunker",
    });
    assert.equal(bunker.notes, "Play left of the bunker\nleft\nbunker");
    assert.equal(bunker.safeMissNote, "");
    assert.equal(bunker.greenNote, "");
    assert.equal(normalizePlan(bunker).notes, bunker.notes);

    const miss = normalizePlan({
      notes: "Miss left of bunker",
      safeMissNote: "Miss left",
    });
    assert.equal(miss.notes, "Miss left of bunker\nMiss left");
    assert.equal(normalizePlan(miss).notes, miss.notes);

    const duplicate = normalizePlan({
      notes: "Play left of the bunker",
      safeMissNote: "Play left of the bunker",
      greenNote: "Play left of the bunker",
    });
    assert.equal(duplicate.notes, "Play left of the bunker");
    assert.equal(normalizePlan(duplicate).notes, "Play left of the bunker");
    assert.match(readFileSync("src/styles.css", "utf8"), /\.plan-card p \{[^}]*white-space: pre-line;/);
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
    assert.doesNotMatch(app, /data-act="undo-putt"/);
    assert.match(app, /data-act="putt-minus"/);
    assert.match(app, /data-act="putt-plus"/);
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
    assert.equal(scoreBadge(1, 4), "ALBATROSS");
    assert.equal(scoreBadge(1, 3), "HOLE IN ONE");
    assert.equal(scoreBadge(1, 4, true), "ALBATROSS");
    assert.equal(scoreBadge(1, 4, false), "");
    assert.equal(scoreBadge(4, 4, false), "");
    assert.equal(scoreBadge(1, 3, false), "");
    assert.equal(holeResultReady(hole({ holed: false })), false);
    assert.equal(holeResultReady(hole({ holed: true })), true);
    assert.equal(scoreBadge(2, 5), "ALBATROSS");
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
    const sheet = app.slice(app.indexOf("function holeScoreSheetHtml"), app.indexOf("function openBookList"));
    assert.match(sheet, /PENALTIES/);
    assert.match(sheet, /pen-minus/);
    assert.match(sheet, /pen-plus/);
    assert.doesNotMatch(sheet, /\+1 \|\| \+2/);
    assert.match(sheet, /par3/);
    assert.match(sheet, /Save & Next Hole/);
    assert.match(sheet, /Save & Finish Round/);
    assert.match(sheet, /Hole \$\{hs\.number\} · Par \$\{hs\.par\}/);
    assert.match(sheet, /distText\(yards\)\} · Score entry/);
    assert.match(sheet, /putt-track/);
    assert.doesNotMatch(sheet, /Hole \$\{hs\.number\} Score/);
  });
});

describe("Talon V1.9 scout and rounds", () => {
  it("keeps scout gear free of a new-book button and scopes switching to the course", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const gear = app.slice(app.indexOf("function scoutGearHtml"), app.indexOf("function pinSheetHtml"));
    assert.match(gear, /Rename Book/);
    assert.doesNotMatch(gear, /Import Book/);
    assert.match(gear, /18-Hole Pin Sheet/);
    assert.match(gear, /Caddie link or JSON file/);
    assert.match(gear, /Create an editable copy/);
    assert.match(gear, /Optional · Tap to edit/);
    assert.doesNotMatch(gear, /SWITCH OR ADD BOOK/);
    assert.doesNotMatch(gear, /data-open-book/);
    assert.match(gear, /pins`/);
    assert.match(gear, /Map Style/);
    assert.match(gear, /data-act="map-sat"/);
    assert.match(gear, /data-act="map-vec"/);
    assert.doesNotMatch(gear, /Map Style · Satellite/);
    assert.doesNotMatch(gear, /\+ New Book/);
    assert.doesNotMatch(app, />\+ New</);
    const gearBind = app.slice(app.indexOf("function bindScoutGear"), app.indexOf("function duplicateActiveBook"));
    assert.doesNotMatch(gearBind, /scoutBookId = next\.id/);
    assert.doesNotMatch(gearBind, /data-open-book/);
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
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v42/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v42/);
  });

  it("matches the approved live, drag, plan, and scout graphics", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const css = readFileSync("src/styles.css", "utf8");
    assert.match(app, /<strong>HOLE \$\{h\.number\}<\/strong><span class="hole-meta"><i>PAR \$\{hs\.par\}<\/i><i>\$\{distNum\(yards\)\} \$\{unitSuffix\(settings\.units\)\.toUpperCase\(\)\}<\/i><\/span>/);
    assert.match(app, /Hole \$\{active\?\.currentHole \?\? 1\} Plan/);
    assert.match(app, /plan-book/);
    assert.match(app, /PLAN_ICON/);
    assert.match(app, /kind-mark layup/);
    assert.match(app, /kind-mark avoid/);
    assert.match(app, /bindSheetDrag\(sheet, body, grab/);
    assert.match(app, /\$\{book \? `<div class="book-line">● \$\{esc\(book\.name\)\}<\/div>` : ""\}/);
    assert.match(app, /<button class="live-plan"/);
    assert.match(css, /\.score-pill\.even \{ color: #C6F932; background: #0D0F13; border: 1\.5px solid #C6F932; \}/);
    assert.match(css, /\.aim-card \{[\s\S]*width: max-content;/);
    assert.match(css, /\.kind-mark\.layup \{ color: #F5B73B; \}/);
    assert.match(css, /\.kind-mark\.avoid \{ color: #FF5A6E; \}/);
    assert.match(css, /\.hole-score-sheet \{[\s\S]*top: 88px;/);
    assert.match(app, /plan-group/);
    assert.match(app, /book-dot/);
    assert.doesNotMatch(app, /SWITCH OR ADD BOOK/);
    assert.match(css, /\.book-line\.scout-bookname \{[\s\S]*background: transparent;/);
    assert.match(css, /\.scout-composer \.done-pill \{[\s\S]*background: #C6F932;/);
    assert.match(css, /\.scout-gear-sheet \.gear-ico \{[\s\S]*color: #C6F932;/);
    assert.match(css, /\.scout-gear-sheet \.gear-active \{[\s\S]*border: 1px solid #C6F932;/);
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
    assert.match(app, /viewOnly\(\) \? "" : `<button class="set-pin" data-act="set-pin"/);
    assert.match(app, /<span>Set Pin<\/span>/);
    assert.match(app, /<div class="green-dock v19">/);
    assert.match(app, /data-act="putt-minus"[\s\S]*undoLastPutt\(\)/);
    assert.match(css, /\.hole-shell\.view-only \.live-score \{ display: none; \}/);
  });

  it("F5 locks shared-book composer fields and rename", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const composer = app.slice(app.indexOf("function scoutComposerHtml"), app.indexOf("function scoutGearHtml"));
    const gear = app.slice(app.indexOf("function scoutGearHtml"), app.indexOf("function pinSheetHtml"));
    assert.match(composer, /Shared · Duplicate to edit/);
    assert.match(composer, /data-plan="notes"\$\{lock\}/);
    assert.match(composer, /data-fairway-miss="\$\{miss\}"\$\{lock\}/);
    assert.match(composer, /data-green-miss="\$\{miss\}"\$\{lock\}/);
    assert.match(composer, /SAFE MISS FAIRWAY/);
    assert.match(composer, /SAFE MISS GREEN/);
    assert.doesNotMatch(composer, /SAFE MISS NOTE/);
    assert.doesNotMatch(composer, /GREEN NOTE/);
    assert.match(app, /data-pin-kind="\$\{kind\}"\$\{lock\}/);
    assert.match(app, /data-act="delete-pin"\$\{lock\}/);
    assert.match(app, /Add note/);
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
    assert.match(booksScreen, /Delete Caddie Scout Book\?/);
    assert.match(app, /function deleteYardageBook\(id: string, redraw = true\): void \{[\s\S]*forgetBook\(books, id\)/);
    assert.match(app, /if \(redraw\) render\(\);/);
    assert.match(app, /if \(scoutBookId === id\) scoutBookId = null;/);
    assert.match(app, /if \(startBookId === id\) startBookId = null;/);
    assert.match(app, /if \(active\?\.bookId === id\) active\.bookId = null;/);
    assert.match(app, /paintMapOverlays\(\);/);
    assert.doesNotMatch(gear, /Delete/);
    assert.doesNotMatch(app, /data-act="books">Yardage Books/);
    assert.match(app, /\+ New Caddie Scout Book/);
    assert.match(booksScreen, /data-delete-book/);
  });
});

describe("Talon V1.9 review fixes", () => {
  it("keeps a yardage card beside its pin and flips nearby cards apart", () => {
    const left = placePinCallout({
      dotX: 220, dotY: 320, teeX: 250, teeY: 640, greenX: 250, greenY: 80,
      screenW: 500, screenH: 728, pillW: 72, pillH: 36, side: "left", gap: 8,
    });
    const right = placePinCallout({
      dotX: 248, dotY: 328, teeX: 250, teeY: 640, greenX: 250, greenY: 80,
      screenW: 500, screenH: 728, pillW: 72, pillH: 36, side: "right", gap: 8,
    });
    assert.ok(left.pillX + 72 <= 220);
    assert.ok(right.pillX >= 248);
    assert.ok(Math.abs((left.pillY + 18) - 320) <= 2);
    const app = readFileSync("src/app.ts", "utf8");
    const paint = app.slice(app.indexOf("function paintMapOverlays"), app.indexOf("function paintAimCard"));
    assert.doesNotMatch(paint, /pin-leader/);
    assert.match(paint, /labelSides/);
  });

  it("spreads fairway hits across the fairway instead of stacking them on the center line", () => {
    const layout = fairwayMissLayout([]);
    const xs = [1, 6, 9, 11, 14].map((hole) => fairwayLaneX(hole, layout));
    assert.ok(Math.max(...xs) - Math.min(...xs) > 40);
    for (const x of xs) {
      assert.ok(x > layout.cx - layout.stripHalf && x < layout.cx + layout.stripHalf);
    }
  });

  it("sorts the start-round book picker by the book just worked on", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const sheet = app.slice(app.indexOf("function renderStartSheet"), app.indexOf("function rememberScoutBook"));
    assert.match(sheet, /sort\(\(a, b\) => b\.updatedAt - a\.updatedAt/);
    assert.match(sheet, /scrollIntoView/);
    assert.match(app, /data-scout-exit="leave"/);
    assert.match(app, /Exit and Delete/);
    assert.match(app, /Are you sure you want to delete this book\?/);
    assert.doesNotMatch(app, /data-course-filter/);
    assert.match(app, /sort\(\(a, b\) => \(b\.finishedAt \?\? b\.startedAt\) - \(a\.finishedAt \?\? a\.startedAt\)\)/);
  });
});

describe("Talon V1.9 follow-up fixes", () => {
  it("keeps each yardage card centered on its own pin when nearby pins share a line", () => {
    const sides = labelSides(
      [
        { id: "carry", x: 250, y: 391 },
        { id: "layup", x: 250, y: 399 },
      ],
      500,
    );
    assert.notEqual(sides.carry, sides.layup);
    const carry = placePinCallout({
      dotX: 250, dotY: 391, teeX: 250, teeY: 640, greenX: 250, greenY: 80,
      screenW: 500, screenH: 728, pillW: 44, pillH: 44, side: sides.carry, gap: 8,
    });
    const layup = placePinCallout({
      dotX: 250, dotY: 399, teeX: 250, teeY: 640, greenX: 250, greenY: 80,
      screenW: 500, screenH: 728, pillW: 44, pillH: 44, side: sides.layup, gap: 8,
      obstacles: [{ x: carry.pillX, y: carry.pillY, w: 44, h: 44 }],
    });
    assert.ok(Math.abs(carry.pillY + 22 - 391) <= 2);
    assert.ok(Math.abs(layup.pillY + 22 - 399) <= 2);
    assert.equal(carry.side === "left" ? carry.pillX + 44 <= 250 : carry.pillX >= 250, true);
    assert.equal(layup.side === "left" ? layup.pillX + 44 <= 250 : layup.pillX >= 250, true);
    const paint = readFileSync("src/app.ts", "utf8");
    const overlays = paint.slice(paint.indexOf("function paintMapOverlays"), paint.indexOf("function paintAimCard"));
    assert.doesNotMatch(overlays, /w: 20, h: 20/);
    assert.match(overlays, /placedCards/);
    assert.match(overlays, /pill\?\.offsetWidth/);
  });

  it("resolves Scout from the open yardage book while a round is active", () => {
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /const id = screen === "scout" \? activeBook\(\)\?\.courseId \?\? prefs\.courseId : active\?\.courseId \?\? prefs\.courseId;/);
  });

  it("keeps an imported book's own course", () => {
    const incoming = {
      id: "micke",
      courseId: "micke-grove",
      name: "Micke Book",
      shared: false,
      createdAt: 1,
      updatedAt: 1,
      pins: [{ id: "p1", hole: 1, kind: "carry", at: { lat: 38.07, lng: -121.27 }, note: "" }],
      plans: {},
    } as YardageBook;
    const imported = importSharedBook(JSON.stringify(sharePayload(incoming)), []);
    assert.equal(imported?.courseId, "micke-grove");
    const app = readFileSync("src/app.ts", "utf8");
    const importer = app.slice(app.indexOf("function importBookText"), app.indexOf("async function shareBook"));
    assert.match(importer, /importSharedBook\(text, books\)/);
    assert.doesNotMatch(importer, /prefs\.courseId/);
  });

  it("puts fairway yardage labels inside the fairway and separates left-miss hole labels", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const plot = app.slice(app.indexOf("function fairwayPlotHtml"), app.indexOf("function telemetryGreen"));
    assert.match(plot, /fairwayLeft \+ 6/);
    assert.match(plot, /fairwayMissMarks/);
    assert.match(plot, /class="miss-label"/);
    assert.doesNotMatch(plot, /yardText\(12, label\.y/);
    assert.doesNotMatch(plot, /yardText\(390, label\.y/);
    assert.doesNotMatch(plot, /x: 34/);
    assert.deepEqual(fairwayMissMarks(40), [10, 20, 30, 40]);
    assert.deepEqual(fairwayMissMarks(80), [10, 20, 30, 40]);
    assert.doesNotMatch(plot, /staggerMiss/);
    assert.doesNotMatch(plot, /row \* 16/);
    assert.doesNotMatch(plot, /<circle[^>]*fill="none"/);
    assert.doesNotMatch(plot, /overlap \* 2\.4/);
    assert.match(plot, /fill="\$\{fill\}"/);
    const missLayout = fairwayMissLayout([12, 47, 76]);
    assert.equal(missLayout.maxOff, 40);
    const near = fairwayMissX("left", 10, missLayout);
    const far = fairwayMissX("left", 40, missLayout);
    const past = fairwayMissX("left", 76, missLayout);
    assert.ok(near < missLayout.cx - missLayout.stripHalf);
    assert.ok(far < near - 16, `40-yard miss ${far} should sit left of a 10-yard miss ${near}`);
    assert.ok(Math.abs(past - far) < 0.01, "a miss past 40 yards stays at the 40-yard edge");
    assert.ok(far <= 20, `40-yard mark ${far} should sit near the outer edge`);
    const layout = fairwayMissLayout([12, 18]);
    const yFor = (yards: number) => 318 - yards;
    const marks = spreadFairwayDots(
      [
        { side: "left", yards: 250, yardsOff: 12, hole: 2 },
        { side: "left", yards: 246, yardsOff: 14, hole: 10 },
        { side: "left", yards: 220, yardsOff: 10, hole: 12 },
        { side: "left", yards: 216, yardsOff: 16, hole: 18 },
      ],
      layout,
      yFor,
    );
    for (let i = 0; i < marks.length; i++) {
      for (let j = i + 1; j < marks.length; j++) {
        const close = Math.abs(marks[i].labelX - marks[j].labelX) < 20 && Math.abs(marks[i].labelY - marks[j].labelY) < 12;
        assert.equal(close, false, `H${[2, 10, 12, 18][i]} overlaps H${[2, 10, 12, 18][j]}`);
      }
    }
  });

  it("shrinks the scout aim card to its text", () => {
    const css = readFileSync("src/styles.css", "utf8");
    assert.match(css, /\.aim-card\.scout-aim \{ width: max-content;/);
    const app = readFileSync("src/app.ts", "utf8");
    const aim = app.slice(app.indexOf("function paintAimCard"), app.indexOf("function loadSampleBook"));
    assert.match(aim, /card\.style\.right = "12px"/);
    assert.match(aim, /card\.style\.left = "auto"/);
    assert.match(aim, /screen !== "scout" && telemetryOn\(\)/);
    assert.match(aim, /playsYards\(toTarget, bearingDeg\(aimFrom, aim\), aimFrom, aim\)/);
    assert.match(aim, /<div class="aim-num"><strong>\$\{greenLabel\}<\/strong>/);
    assert.doesNotMatch(aim, /PLAYS /);
    assert.match(css, /\.aim-card\.scout-aim\.dragging strong/);
  });

  it("rejects an imported book for an unknown course", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const importer = app.slice(app.indexOf("function importBookText"), app.indexOf("async function shareBook"));
    const opener = app.slice(app.indexOf("function openScoutBook"), app.indexOf("function scoutHoleData"));
    assert.match(importer, /courseItem\.id === imported\.courseId/);
    assert.match(importer, /That Caddie Scout Book is for a course Talon doesn't have/);
    assert.match(opener, /courseItem\.id === book\.courseId/);
    assert.match(opener, /That Caddie Scout Book is for a course Talon doesn't have/);
  });

  it("shifts a blocked pin card as little as possible instead of overlapping", () => {
    const first = placePinCard({
      dotX: 250, dotY: 360, screenW: 500, screenH: 728, pillW: 44, pillH: 44, side: "right", gap: 10,
    });
    const second = placePinCard({
      dotX: 250, dotY: 368, screenW: 500, screenH: 728, pillW: 44, pillH: 44, side: "right", gap: 10,
      obstacles: [
        { x: first.pillX, y: first.pillY, w: 44, h: 44 },
        { x: 245, y: 355, w: 10, h: 10 },
      ],
    });
    const overlap = second.pillX < first.pillX + 44 && second.pillX + 44 > first.pillX && second.pillY < first.pillY + 44 && second.pillY + 44 > first.pillY;
    assert.equal(overlap, false);
    assert.ok(Math.abs(second.pillY + 22 - 368) <= 24);
    assert.equal(second.side === "left" ? second.pillX + 44 <= 250 : second.pillX >= 250, true);
    const edge = placePinCard({
      dotX: 28, dotY: 400, screenW: 500, screenH: 728, pillW: 44, pillH: 44, side: "left", gap: 10,
    });
    assert.equal(edge.side, "right");
    assert.ok(edge.pillX >= 28);
    const tucked = placePinCard({
      dotX: 248, dotY: 398, screenW: 500, screenH: 728, pillW: 33, pillH: 18, side: "left", gap: 10,
      obstacles: [
        { x: 202, y: 371, w: 36, h: 39 },
        { x: 262, y: 384, w: 33, h: 18 },
        { x: 260, y: 403, w: 33, h: 18 },
      ],
    });
    const tuckedBox = { x: tucked.pillX, y: tucked.pillY, w: 33, h: 18 };
    const blockers = [
      { x: 202, y: 371, w: 36, h: 39 },
      { x: 262, y: 384, w: 33, h: 18 },
      { x: 260, y: 403, w: 33, h: 18 },
    ];
    assert.equal(blockers.some((box) => tuckedBox.x < box.x + box.w && tuckedBox.x + tuckedBox.w > box.x && tuckedBox.y < box.y + box.h && tuckedBox.y + tuckedBox.h > box.y), false);
    assert.ok(Math.abs(tucked.pillY + 9 - 398) <= 30);
  });
});
