import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { filledViewportHeight } from "../src/viewportFill";

const app = () => readFileSync("src/app.ts", "utf8");
const css = () => readFileSync("src/styles.css", "utf8");

describe("Talon v1.0.0", () => {
  it("keeps the innerHeight cap and places unfolded Duo bars on the first tappable pixel", () => {
    assert.equal(filledViewportHeight({
      innerHeight: 869,
      clientHeight: 869,
      visualHeight: 869,
      visualOffsetTop: 0,
      screenWidth: 466,
      screenHeight: 678,
      layoutWidth: 669,
      keyboard: false,
      standalone: true,
      iosStandalone: true,
      safeAreaTop: 82,
    }), 869);
    const styles = css();
    const duo = styles.slice(styles.indexOf("@media (orientation: portrait) and (min-width: 561px) and (max-aspect-ratio: 4/5)"));
    assert.match(duo, /\.live-bar, \.green-bar, \.scout-bar \{[\s\S]*top: calc\(var\(--sat-top\) \+ 1px\);[\s\S]*left: 12px;[\s\S]*right: 12px;/);
    assert.match(duo, /\.book-line \{ top: calc\(var\(--sat-top\) \+ 63px\); \}/);
    assert.match(duo, /\.gps-warn \{ top: calc\(var\(--sat-top\) \+ 65px\); \}/);
    assert.match(duo, /\.hero-yards, \.green-screen \.hero-yards \{ top: calc\(var\(--sat-top\) \+ 93px\); \}/);
    assert.match(duo, /\.scout-gear-sheet \{ padding-top: calc\(var\(--sat-top\) \+ 1px\); \}/);
    assert.match(duo, /\.drill-sheet \{ padding-top: calc\(var\(--sat-top\) \+ 8px\); \}/);
    assert.match(duo, /\.drill-head \{ padding-top: 4px; \}/);
    assert.match(duo, /\.career-screen \{[\s\S]*margin-top: var\(--sat-top\);[\s\S]*height: calc\(100% - var\(--sat-top\)\);/);
    assert.match(styles, /\.live-bar, \.green-bar, \.scout-bar \{[\s\S]*z-index: 6;/);
    assert.doesNotMatch(styles, /\.live-bar, \.green-bar, \.scout-bar \{[\s\S]*z-index: 12;/);
    assert.match(styles, /@media \(orientation: portrait\) and \(min-aspect-ratio: 3\/5\) and \(max-width: 560px\) \{[\s\S]*\.live-bar, \.green-bar, \.scout-bar \{ top: 10px; \}/);
    assert.match(styles, /@media \(min-width: 700px\) and \(max-aspect-ratio: 6\/5\) \{[\s\S]*top: calc\(var\(--sat-top\) \+ 10px\);/);
    assert.match(app(), /v1\.0\.0 · in:\$\{window\.innerWidth\}×\$\{window\.innerHeight\}/);
    assert.doesNotMatch(app(), /v40 · in:/);
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v42/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v42/);
  });
});
