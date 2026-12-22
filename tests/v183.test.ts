import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { parseCourseFile, selectedTeePoint, type RawFile } from "../src/courses";
import { lateralCrossMeters, toLocalMeters, yardsBetween } from "../src/geo";
import { formatYards } from "../src/geo";
import { keyboardVisibleHeight } from "../src/keyboard";
import { buildSampleReserveBook, SAMPLE_BOOK_NAME, SAMPLE_COURSE_ID } from "../src/sampleBook";
import { forgetBook, selectedBookId, suggestedCaddieHud, type YardageBook } from "../src/yardageBook";

function blank(id: string, courseId: string): YardageBook {
  return { id, courseId, name: id, shared: false, createdAt: 1, updatedAt: 1, pins: [], plans: {} };
}

describe("yardage book delete", () => {
  it("removes the book and points the course at the next one", () => {
    const books = [blank("a", "reserve"), blank("b", "reserve"), blank("other", "micke")];
    const first = forgetBook(books, "a");
    assert.deepEqual(first.books.map((book) => book.id), ["b", "other"]);
    assert.equal(first.courseId, "reserve");
    assert.equal(first.nextId, "b");
    assert.equal(books.length, 3);

    const gone = forgetBook(first.books, "b");
    assert.deepEqual(gone.books.map((book) => book.id), ["other"]);
    assert.equal(gone.courseId, "reserve");
    assert.equal(gone.nextId, null);

    const missing = forgetBook(gone.books, "missing");
    assert.equal(missing.books.length, 1);
    assert.equal(missing.nextId, null);
    assert.equal(missing.courseId, null);
  });

  it("wires the Books list delete through confirm, cleanup, and a fresh map", () => {
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /class="book-delete"/);
    assert.match(app, /title: "Delete Yardage Book\?"/);
    assert.match(
      app,
      /const forgotten = forgetBook\(books, id\);[\s\S]*scoutEditId = null;[\s\S]*scoutRenameId = null;[\s\S]*if \(scoutBookId === id\) scoutBookId = null;[\s\S]*if \(startBookId === id\) startBookId = null;[\s\S]*active\.bookId = null;[\s\S]*bookId: null[\s\S]*paintMapOverlays\(\)/,
    );
    assert.match(readFileSync("src/styles.css", "utf8"), /\.book-actions \.book-delete/);
  });
});

describe("V1.8.3 release-gate fixes", () => {
  const app = readFileSync("src/app.ts", "utf8");
  const css = readFileSync("src/styles.css", "utf8");
  const keyboard = readFileSync("src/keyboard.ts", "utf8");

  it("F1 opens Green View from Set Pin without moving the pin to GPS", () => {
    const handler = app.match(/\.round-menu \[data-act=set-pin\][\s\S]*?\n  \}\);/);
    assert.ok(handler);
    assert.match(handler[0], /openGreenView\(\)/);
    assert.doesNotMatch(handler[0], /lockPinAtGps/);
  });

  it("F2 expands the scout sheet for an edited pin and resets it when leaving", () => {
    assert.match(app, /scoutMenu != null \|\| scoutEditId != null/);
    const select = app.match(/function selectScoutPin\(id: string\): void \{[\s\S]*?\n\}/);
    assert.ok(select);
    assert.match(select[0], /scoutSheet = "up"/);
    assert.match(select[0], /applyScoutSheet\(\)/);
    const open = app.match(/function openScout\(\): void \{[\s\S]*?\n\}/);
    assert.ok(open);
    assert.match(open[0], /scoutSheet = "auto"/);
    const exit = app.match(/\[data-act=exit-scout\][\s\S]*?\n  \}\);/);
    assert.ok(exit);
    assert.match(exit[0], /scoutSheet = "auto"/);
  });

  it("F3 sizes the scout sheet from one visible height", () => {
    assert.equal(keyboardVisibleHeight(500, 800, 300), 500);
    assert.equal(keyboardVisibleHeight(800, 800, 340), 460);
    assert.equal(keyboardVisibleHeight(800, 800, 700), 120);
    assert.match(keyboard, /keyboardVisibleHeight\(vv\.height, window\.innerHeight, inset\)/);
    assert.match(keyboard, /--vvh", `\$\{Math\.round\(visibleHeight\)\}px`/);
    assert.match(css, /html\.kb-open \.scout-work \{\s*max-height: calc\(var\(--vvh\) - 8px\);/);
    assert.doesNotMatch(css, /html\.kb-open \.scout-work \{\s*max-height: calc\(var\(--vvh\) - var\(--kb-inset\)/);
  });

  it("F4 returns the scout sheet to auto when the keyboard dismisses", () => {
    const focusout = app.match(/addEventListener\("focusout", \(\) => \{[\s\S]*?\n  \}\);/);
    assert.ok(focusout);
    assert.match(focusout[0], /scoutSheet = "auto"/);
    assert.doesNotMatch(focusout[0], /scoutSheet = "down"/);
  });

  it("F5 drops scout drag listeners on pointercancel", () => {
    const drag = app.match(/function bindScoutDrag\(\): void \{[\s\S]*?\n\}/);
    assert.ok(drag);
    assert.match(drag[0], /addEventListener\("pointercancel", up\)/);
    assert.match(drag[0], /removeEventListener\("pointercancel", up\)/);
    assert.match(drag[0], /if \(event\.pointerId !== pointerId\) return;/);
  });

  it("B1 asks for a book when none is selected", () => {
    const save = app.match(/function saveScoutPinAtTarget\(\): void \{[\s\S]*?\n\}/);
    assert.ok(save);
    assert.match(save[0], /if \(!book\) \{\s*toast\("Create or load a yardage book first"\);/);
    assert.match(save[0], /if \(book\.shared\) \{\s*toast\("Duplicate this shared book to edit"\);/);
  });

  it("B3 releases sheet drag listeners when a scroll aborts the gesture", () => {
    const abort = app.match(/fromBody && body\.scrollTop > 0\) \{[\s\S]*?return;/);
    assert.ok(abort);
    assert.match(abort[0], /removeEventListener\("pointermove", onMove\)/);
    assert.match(abort[0], /removeEventListener\("pointerup", onUp\)/);
    assert.match(abort[0], /removeEventListener\("pointercancel", onUp\)/);
  });

  it("B5 formats the aim card with the round's distance units", () => {
    assert.equal(formatYards(150.4, "yards"), 150);
    assert.equal(formatYards(109.36133, "meters"), 100);
    assert.match(app, /paintAimCard\(host, aimPointLive, yardsBetween\(aimPointLive, aimPin\), yardsBetween\(aimFrom, aimPointLive\)\)/);
    const card = app.match(/function paintAimCard\([\s\S]*?\n\}/);
    assert.ok(card);
    assert.match(card[0], /formatYards\(toGreen, settings\.units\)/);
    assert.match(card[0], /formatYards\(toTarget, settings\.units\)/);
  });
});

describe("sample 18-hole yardage book", () => {
  it("places a plan and on-hole pins for every hole at The Reserve", () => {
    const courses = parseCourseFile(JSON.parse(readFileSync("public/courses_data.json", "utf8")) as RawFile);
    const course = courses.find((item) => item.id === SAMPLE_COURSE_ID);
    assert.ok(course);
    assert.equal(course.holes.length, 18);
    const teeId = course.teeSets[0]?.id ?? "";
    const book = buildSampleReserveBook(course, teeId);
    assert.equal(book.name, SAMPLE_BOOK_NAME);
    assert.equal(book.courseId, SAMPLE_COURSE_ID);
    assert.equal(Object.keys(book.plans).length, 18);

    for (const hole of course.holes) {
      const plan = book.plans[String(hole.number)];
      assert.ok(plan, `hole ${hole.number} plan`);
      assert.ok(plan.teeTarget.length > 0);
      assert.ok(plan.teeTargetNote.length > 0);
      assert.ok(["L", "R", "Short", "Long"].includes(plan.safeMiss));
      assert.ok(plan.safeMissNote.length > 0);
      assert.ok(plan.greenNote.length > 0);
      const pins = book.pins.filter((pin) => pin.hole === hole.number);
      assert.ok(pins.length >= 2 && pins.length <= 3, `hole ${hole.number} pins`);
      const tee = selectedTeePoint(hole, course.teeSets, teeId);
      const holeYards = yardsBetween(tee, hole.pin);
      for (const pin of pins) {
        assert.ok(Number.isFinite(pin.at.lat) && Number.isFinite(pin.at.lng));
        assert.ok(pin.note.length > 0);
        const along = yardsBetween(tee, pin.at);
        assert.ok(along > 20 && along < holeYards + 25, `hole ${hole.number} ${pin.kind} yardage ${along}`);
        const forward = toLocalMeters(tee, hole.pin);
        const span = Math.hypot(forward.e, forward.n) || 1;
        const lateral = Math.abs(lateralCrossMeters(tee, hole.pin, pin.at)) / span;
        assert.ok(lateral < 30, `hole ${hole.number} ${pin.kind} left the corridor by ${lateral.toFixed(1)} m`);
      }
    }
  });
});

describe("start round without a yardage book", () => {
  it("keeps an explicit No Yardage Book choice even when books exist", () => {
    const one = blank("only", "reserve");
    const two = blank("other", "reserve");
    assert.equal(selectedBookId([one], "reserve", null), null);
    assert.equal(selectedBookId([one, two], "reserve", null), null);
    assert.equal(selectedBookId([one], "reserve", undefined), "only");
    assert.equal(selectedBookId([one, two], "reserve", undefined), "only");
    assert.equal(selectedBookId([one, two], "reserve", "other"), "other");
    assert.equal(suggestedCaddieHud(0, undefined), false);
    assert.equal(suggestedCaddieHud(1, { caddieTouched: false }), true);
  });

  it("renders No Yardage Book and starts with a null book and standard HUD", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const sheet = app.match(/function renderStartSheet\(\): void \{[\s\S]*?\n\}/);
    assert.ok(sheet);
    assert.match(sheet[0], /courseBooks\.length \? `<button class="book-row \$\{startBookId == null \? "on" : ""\}" data-start-book="none">/);
    assert.match(sheet[0], /<strong>No Yardage Book<\/strong><small>Play without pins or hole notes<\/small>/);
    assert.match(sheet[0], /startBookId == null \? `<span class="book-selected">SELECTED<\/span>`/);
    assert.match(sheet[0], /book\$\{courseBooks\.length === 1 \? "" : "s"\} · Optional/);
    assert.match(sheet[0], /!hasSampleBook\(\)/);
    const pick = app.match(/\[data-start-book\][\s\S]*?startBookId = picked !== null && picked === startBookId \? null : picked;[\s\S]*?startCaddie = startBookId != null;[\s\S]*?bookId: startBookId/);
    assert.ok(pick);
    assert.match(app, /function openStartSheet\(\): void \{[\s\S]*?suggestedCaddieHud\(startBookId \? 1 : 0, pref\)/);
    assert.match(app, /function startRound\(\): void \{[\s\S]*?bookId: startBookId,[\s\S]*?caddieHud: startCaddie,/);
    assert.match(app, /const id = screen === "scout" \? scoutBookId : active\?\.bookId;[\s\S]*?books\.find\(\(book\) => book\.id === id\) \?\? null/);
  });
});
