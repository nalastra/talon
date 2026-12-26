import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { filledViewportHeight } from "../src/viewportFill";

const app = () => readFileSync("src/app.ts", "utf8");
const css = () => readFileSync("src/styles.css", "utf8");

describe("rangefinder shell v41", () => {
  it("never stretches the viewport past innerHeight on iOS, Android, or web", () => {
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
    assert.equal(filledViewportHeight({
      innerHeight: 870,
      clientHeight: 870,
      visualHeight: 870,
      visualOffsetTop: 0,
      screenWidth: 670,
      screenHeight: 956,
      layoutWidth: 670,
      keyboard: false,
      standalone: true,
      iosStandalone: true,
    }), 870);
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
      innerHeight: 520,
      clientHeight: 520,
      visualHeight: 520,
      visualOffsetTop: 0,
      screenWidth: 466,
      screenHeight: 678,
      layoutWidth: 669,
      keyboard: true,
      standalone: true,
      iosStandalone: true,
      safeAreaTop: 82,
    }), 520);
    const source = app();
    const lock = source.slice(source.indexOf("function lockViewport"), source.indexOf("window.addEventListener(\"keydown\""));
    assert.doesNotMatch(lock, /bottom = "auto"/);
    assert.doesNotMatch(source, /safeAreaTop:/);
    assert.match(source, /Math\.min\(viewportHeight\(\), window\.innerHeight\)/);
    assert.match(source, /v1.0.0 · in:\$\{window\.innerWidth\}×\$\{window\.innerHeight\}/);
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v42/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v42/);
  });

  it("puts the unfolded Duo top bar back at the top-left, clear of the top-right capsule", () => {
    const styles = css();
    const duo = styles.slice(styles.indexOf("@media (orientation: portrait) and (min-width: 561px) and (max-aspect-ratio: 4/5)"));
    assert.match(duo, /\.live-bar, \.green-bar, \.scout-bar \{[\s\S]*top: calc\(var\(--sat-top\) \+ 1px\);[\s\S]*left: 12px;[\s\S]*right: 12px;/);
    assert.doesNotMatch(duo, /top: 16px;/);
    assert.match(duo, /\.hero-yards, \.green-screen \.hero-yards \{ top: calc\(var\(--sat-top\) \+ 93px\); \}/);
    assert.match(styles, /\.live-bar, \.green-bar, \.scout-bar \{[\s\S]*z-index: 6;/);
    assert.match(styles, /\.picker-scrim \{[^}]*z-index: 11;/);
    assert.match(styles, /\.sheet-scrim-v18 \{[^}]*z-index: 7;/);
    assert.match(styles, /\.live-gear, \.scout-gear \{[^}]*position: relative;[^}]*z-index: 20;[^}]*pointer-events: auto;[^}]*touch-action: manipulation;[^}]*-webkit-tap-highlight-color: transparent;/);
    assert.match(styles, /\.live-gear svg, \.scout-gear svg \{ pointer-events: none; \}/);
    assert.match(app(), /\.live-bar \[data-act=round-menu\]/);
    assert.match(app(), /v1\.0\.0 · in:\$\{window\.innerWidth\}×\$\{window\.innerHeight\}/);
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v42/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v42/);
  });
});
