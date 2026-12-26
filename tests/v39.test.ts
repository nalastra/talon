import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { filledViewportHeight } from "../src/viewportFill";

const app = () => readFileSync("src/app.ts", "utf8");
const css = () => readFileSync("src/styles.css", "utf8");

const unfoldedDuo = {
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
};

describe("rangefinder shell v39", () => {
  it("fills the unfolded Duo bottom band from the top safe area when iOS still reports the folded screen", () => {
    assert.equal(filledViewportHeight(unfoldedDuo), 869);
    assert.equal(filledViewportHeight({
      ...unfoldedDuo,
      innerHeight: 669,
      clientHeight: 669,
      visualHeight: 669,
      layoutWidth: 869,
    }), 669);
    assert.equal(filledViewportHeight({
      innerHeight: 852,
      clientHeight: 852,
      visualHeight: 852,
      visualOffsetTop: 0,
      screenWidth: 393,
      screenHeight: 852,
      layoutWidth: 393,
      keyboard: false,
      standalone: true,
      iosStandalone: true,
      safeAreaTop: 59,
    }), 852);
    assert.equal(filledViewportHeight({
      innerHeight: 700,
      clientHeight: 835,
      visualHeight: 700,
      visualOffsetTop: 0,
      screenWidth: 752,
      screenHeight: 835,
      layoutWidth: 752,
      keyboard: false,
      standalone: true,
      iosStandalone: false,
      safeAreaTop: 32,
    }), 700);
    assert.equal(filledViewportHeight({
      ...unfoldedDuo,
      innerHeight: 520,
      clientHeight: 520,
      visualHeight: 520,
      keyboard: true,
    }), 520);
    const source = app();
    assert.doesNotMatch(source, /safeAreaTop:/);
    assert.match(source, /keyboard: keyboardOpen\(\)/);
    assert.match(readFileSync("src/viewportFill.ts", "utf8"), /return Math\.round\(Math\.max\(input\.innerHeight, 1\)\);/);
  });

  it("places the unfolded Duo top bar below the safe area and leaves Fold and cover layouts alone", () => {
    const styles = css();
    const duo = styles.slice(styles.indexOf("@media (orientation: portrait) and (min-width: 561px) and (max-aspect-ratio: 4/5)"));
    assert.match(duo, /\.live-bar, \.green-bar, \.scout-bar \{[\s\S]*top: calc\(var\(--sat-top\) \+ 1px\);[\s\S]*left: 12px;[\s\S]*right: 12px;/);
    assert.match(duo, /\.book-line \{ top: calc\(var\(--sat-top\) \+ 63px\); \}/);
    assert.match(duo, /\.shot-adjust-hint \{[\s\S]*top: calc\(var\(--sat-top\) \+ 63px\);[\s\S]*left: 12px;[\s\S]*right: 12px;/);
    assert.match(duo, /\.gps-warn \{ top: calc\(var\(--sat-top\) \+ 65px\); \}/);
    assert.match(duo, /\.hero-yards, \.green-screen \.hero-yards \{ top: calc\(var\(--sat-top\) \+ 93px\); \}/);
    assert.match(duo, /\.hud-right, \.green-icon, \.aim-card \{ top: 170px; right: 12px; \}/);
    assert.match(styles, /@media \(orientation: portrait\) and \(min-aspect-ratio: 3\/5\) and \(max-width: 560px\) \{[\s\S]*\.live-bar, \.green-bar, \.scout-bar \{ top: 10px; \}/);
    assert.match(styles, /@media \(orientation: portrait\) and \(min-aspect-ratio: 3\/5\) and \(max-width: 560px\) \{[\s\S]*right: 128px;/);
    assert.match(styles, /@media \(min-width: 700px\) and \(max-aspect-ratio: 6\/5\) \{[\s\S]*max-width: 560px;/);
    assert.match(styles, /@media \(min-width: 700px\) and \(max-aspect-ratio: 6\/5\) \{[\s\S]*top: calc\(var\(--sat-top\) \+ 10px\);/);
    assert.match(app(), /v1.0.0 · in:\$\{window\.innerWidth\}×\$\{window\.innerHeight\}/);
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v42/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v42/);
  });
});
