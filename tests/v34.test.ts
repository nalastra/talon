import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { needsPortraitLock, suppressPortraitLockForKeyboard } from "../src/portraitLock";

describe("Dec 24 hold fixes", () => {
  it("leaves upright 4:3 and 10:9 foldables unlocked and still locks a sideways phone", () => {
    assert.equal(needsPortraitLock(800, 600), false);
    assert.equal(needsPortraitLock(835, 632), false);
    assert.equal(needsPortraitLock(752, 700), false);
    assert.equal(needsPortraitLock(728, 500), true);
    assert.equal(needsPortraitLock(844, 390), true);
  });

  it("suppresses the portrait lock while typing on an upright phone", () => {
    assert.equal(suppressPortraitLockForKeyboard(true, false), true);
    assert.equal(suppressPortraitLockForKeyboard(true, true), false);
    assert.equal(suppressPortraitLockForKeyboard(false, false), false);
  });

  it("wires the wordmark, profile carry, keyboard lock, viewport, and Scout frame fixes", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const css = readFileSync("src/styles.css", "utf8");
    assert.match(app, /class="brand-wordmark" aria-label="Talon">TALON/);
    assert.match(css, /\.setup-screen \.brand-wordmark \{[\s\S]*font-family: var\(--font-display\);[\s\S]*font-weight: 800;/);
    assert.doesNotMatch(app, /M104\.2 3\.5h19\.2/);
    assert.match(app, /startProfileId = menuGolferId\(\)/);
    assert.match(app, /clearClubOverride\(\)/);
    assert.match(app, /suppressPortraitLockForKeyboard/);
    assert.match(app, /keyboardOpen\(\) \|\| editableFocused\(\)/);
    assert.match(app, /querySelector<HTMLElement>\("\.book-line"\)/);
    assert.doesNotMatch(app, /#scout-yards/);
    assert.doesNotMatch(css, /min-height: 100lvh/);
    assert.match(css, /html, body \{[^}]*position: fixed;[^}]*inset: 0;[^}]*height: 100%;/);
    assert.doesNotMatch(css, /html, body \{[^}]*height: 100dvh;/);
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v42/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v42/);
  });
});
