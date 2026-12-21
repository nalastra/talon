import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { parseCourseFile, selectedTeePoint, type RawFile } from "../src/courses";
import { lateralCrossMeters, toLocalMeters, yardsBetween } from "../src/geo";
import { buildSampleReserveBook, SAMPLE_BOOK_NAME, SAMPLE_COURSE_ID } from "../src/sampleBook";
import { forgetBook, type YardageBook } from "../src/yardageBook";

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
      /const forgotten = forgetBook\(books, id\);[\s\S]*scoutEditId = null;[\s\S]*scoutRenameId = null;[\s\S]*scoutBookId = forgotten\.nextId;[\s\S]*startBookId = forgotten\.nextId;[\s\S]*active\.bookId = null;[\s\S]*paintMapOverlays\(\)/,
    );
    assert.match(readFileSync("src/styles.css", "utf8"), /\.book-actions \.book-delete/);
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
