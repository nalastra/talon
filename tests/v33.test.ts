import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { needsPortraitLock } from "../src/portraitLock";
import { insertClubByCarry, visibleBag } from "../src/profiles";
import type { Club } from "../src/types";

describe("Dec 24 portrait lock and bag order", () => {
  it("locks only a genuinely sideways phone viewport", () => {
    assert.equal(needsPortraitLock(752, 835), false);
    assert.equal(needsPortraitLock(752, 700), false);
    assert.equal(needsPortraitLock(669, 867), false);
    assert.equal(needsPortraitLock(500, 728), false);
    assert.equal(needsPortraitLock(844, 390), true);
    assert.equal(needsPortraitLock(728, 500), true);
  });

  it("inserts a new club by carry instead of at the bottom", () => {
    const bag: Club[] = [
      { id: "dr", name: "Dr", carry: 250 },
      { id: "7i", name: "7i", carry: 160 },
      { id: "lw", name: "LW", carry: 70 },
      { id: "pt", name: "Pt", carry: 10 },
    ];
    const next = insertClubByCarry(bag, { id: "club-new", name: "Club", carry: 150 });
    assert.deepEqual(visibleBag(next).map((club) => club.id), ["dr", "7i", "club-new", "lw"]);
    assert.equal(next.at(-1)?.id, "pt");
  });

  it("wires the Dec 24 scout, GPS, and home fixes", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const css = readFileSync("src/styles.css", "utf8");
    assert.match(app, /needsPortraitLock/);
    assert.doesNotMatch(app, /Tap a pin to select it, then drag to move/);
    assert.match(app, /data-scout-exit="leave"/);
    assert.match(app, /deleteYardageBook\(id, false\)/);
    assert.match(app, /Exit and Delete/);
    assert.match(app, /Are you sure you want to delete this book\?/);
    assert.match(app, /data-act="switch-profile"/);
    assert.match(app, /liveFixFresh\(\)/);
    assert.match(app, /brandWordmarkHtml/);
    assert.match(css, /\.course-card \{[\s\S]*flex: 0 0 auto;/);
    assert.match(css, /\.profile-carry-input \{ width: 84px; text-align: center;/);
    assert.match(css, /\.profile-carry-edit \.profile-carry-input \{[\s\S]*text-align: center;/);
    assert.match(css, /\.live-hole span, \.scout-hole span \{[^}]*font-size: 14px;/);
    assert.match(css, /\.profile-drag \{[\s\S]*touch-action: none;/);
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v42/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v42/);
  });
});
