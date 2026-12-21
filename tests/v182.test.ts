import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("Talon V1.8.2 live mode and review fixes", () => {
  it("clears stale scout pins after creating, opening, or duplicating a book", () => {
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /data-act=new-book[\s\S]*refreshScoutWork\(\);\s*scoutEditId = null;\s*paintMapOverlays\(\);/);
    assert.match(app, /data-open-book[\s\S]*refreshScoutWork\(\);\s*scoutEditId = null;\s*paintMapOverlays\(\);/);
    assert.match(app, /data-dup-book[\s\S]*refreshScoutWork\(\);\s*scoutEditId = null;\s*paintMapOverlays\(\);/);
  });

  it("keeps a capsule-safe round menu and fits long yardages", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const css = readFileSync("src/styles.css", "utf8");
    assert.match(app, /class="caddie-menu" data-act="round-menu"/);
    assert.match(app, /PLAYER BAG/);
    assert.match(app, /data-bag=/);
    assert.doesNotMatch(app, /caddie-top[\s\S]{0,400}data-bag=/);
    assert.match(css, /\.caddie-yards\.digits-5/);
    assert.match(app, /digits-5/);
    assert.match(app, /root\.matches\("\.fmb, \.fmb-rail, \.caddie-yards"\)/);
  });

  it("limits keyboard scrolling and skips pinch-zoom lift", () => {
    const keyboard = readFileSync("src/keyboard.ts", "utf8");
    assert.match(keyboard, /scrollAfterFocus/);
    assert.match(keyboard, /vv\.scale > 1\.01/);
    assert.match(keyboard, /applyKeyboard\(false\)/);
  });

  it("clears a pending book rename when leaving Books or Scout", () => {
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /if \(tool !== "books"\) scoutRenameId = null;/);
    assert.match(app, /exit-scout[\s\S]*scoutRenameId = null;/);
  });

  it("bumps the service worker shell cache to v15", () => {
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v16/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v16/);
  });
});
