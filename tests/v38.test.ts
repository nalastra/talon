import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { filledViewportHeight } from "../src/viewportFill";

const app = () => readFileSync("src/app.ts", "utf8");
const css = () => readFileSync("src/styles.css", "utf8");
const map = () => readFileSync("src/map/holeMap.ts", "utf8");

describe("rangefinder shell v38", () => {
  it("extends iOS standalone fill to the screen height and leaves Android Fold fill alone", () => {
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
    }), 700);
    assert.equal(filledViewportHeight({
      innerHeight: 870,
      clientHeight: 870,
      visualHeight: 870,
      visualOffsetTop: 0,
      screenWidth: 670,
      screenHeight: 1200,
      layoutWidth: 670,
      keyboard: false,
      standalone: true,
      iosStandalone: true,
    }), 870);
    assert.equal(filledViewportHeight({
      innerHeight: 640,
      clientHeight: 640,
      visualHeight: 640,
      visualOffsetTop: 0,
      screenWidth: 640,
      screenHeight: 860,
      layoutWidth: 860,
      keyboard: false,
      standalone: true,
      iosStandalone: true,
    }), 640);
    const source = app();
    assert.match(source, /standaloneDisplay\(\) && !keyboardOpen\(\)/);
    assert.doesNotMatch(source.slice(source.indexOf("function lockViewport"), source.indexOf("window.addEventListener(\"keydown\"")), /bottom = "auto"/);
    assert.match(source, /for \(const delay of \[120, 150, 350, 420, 900\]\)/);
  });

  it("anchors the unfolded Duo top bar at 10px from 561px without changing the Fold bar", () => {
    const styles = css();
    assert.match(styles, /@media \(orientation: portrait\) and \(min-width: 561px\) and \(max-aspect-ratio: 4\/5\) \{[\s\S]*top: calc\(var\(--sat-top\) \+ 1px\);[\s\S]*left: 12px;[\s\S]*right: 12px;/);
    assert.match(styles, /@media \(orientation: portrait\) and \(min-width: 561px\) and \(max-aspect-ratio: 4\/5\) \{[\s\S]*\.book-line \{ top: calc\(var\(--sat-top\) \+ 63px\); \}/);
    assert.match(styles, /@media \(orientation: portrait\) and \(min-width: 561px\) and \(max-aspect-ratio: 4\/5\) \{[\s\S]*\.hero-yards, \.green-screen \.hero-yards \{ top: calc\(var\(--sat-top\) \+ 93px\); \}/);
    assert.match(styles, /@media \(orientation: portrait\) and \(min-width: 561px\) and \(max-aspect-ratio: 4\/5\) \{[\s\S]*\.gps-warn \{ top: calc\(var\(--sat-top\) \+ 65px\); \}/);
    assert.match(styles, /@media \(orientation: portrait\) and \(min-width: 561px\) and \(max-aspect-ratio: 4\/5\) \{[\s\S]*\.shot-adjust-hint \{[\s\S]*top: calc\(var\(--sat-top\) \+ 63px\);[\s\S]*right: 12px;/);
    assert.match(styles, /@media \(orientation: portrait\) and \(min-aspect-ratio: 3\/5\) and \(max-width: 560px\) \{[\s\S]*\.live-bar, \.green-bar, \.scout-bar \{ top: 10px; \}/);
    assert.match(styles, /@media \(min-width: 700px\) and \(max-aspect-ratio: 6\/5\) \{[\s\S]*max-width: 560px;/);
    assert.match(styles, /\.hud-right, \.green-icon, \.aim-card \{ top: 170px; right: 12px; \}/);
    assert.doesNotMatch(styles, /min-width: 700px\) and \(max-aspect-ratio: 4\/5\)/);
  });

  it("shows a one-line viewport readout and draws a compact golf-ball placement mark", () => {
    const source = app();
    assert.match(source, /v1.0.0 · in:\$\{window\.innerWidth\}×\$\{window\.innerHeight\}/);
    assert.match(source, /data-viewport-readout/);
    assert.match(css(), /\.viewport-readout \{[^}]*font-size: 11px;[^}]*line-height: 1\.4;[^}]*opacity: 0\.65;[^}]*font-variant-numeric: tabular-nums;[^}]*white-space: normal;[^}]*overflow-wrap: anywhere;/);
    assert.doesNotMatch(css(), /\.viewport-readout \{[^}]*white-space: nowrap;/);
    assert.match(map(), /const radius = 7;/);
    assert.match(map(), /createRadialGradient/);
    assert.doesNotMatch(map(), /ctx\.arc\(x, y, 22, 0, Math\.PI \* 2\)/);
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v42/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v42/);
  });

  it("keeps Edit and Delete inside a full-width Rounds card", () => {
    const source = app();
    const rounds = source.slice(source.indexOf("function renderRounds"), source.indexOf("function deleteSavedRound"));
    assert.match(rounds, /<div class="round-row card">/);
    assert.match(rounds, /<button class="round-open" data-round=/);
    assert.match(rounds, /class="round-actions"/);
    assert.match(rounds, /data-edit-round=/);
    assert.match(rounds, /data-delete-round=/);
    assert.match(rounds, /event\.stopPropagation\(\)/);
    assert.match(rounds, /querySelectorAll<HTMLElement>\("\.round-row"\)/);
    assert.match(rounds, /hit\.closest\("\.round-actions"\)/);
    assert.doesNotMatch(rounds, /<button class="card" data-round=/);
    assert.doesNotMatch(rounds, /<button class="round-row/);
    const styles = css();
    assert.match(styles, /\.round-row \{[^}]*width: 100%;/);
    assert.match(styles, /\.round-actions \{[^}]*flex-direction: row;/);
    assert.match(styles, /\.round-edit \{[^}]*min-height: 44px;/);
    assert.match(styles, /\.round-delete \{[^}]*min-width: 44px;[^}]*min-height: 44px;/);
    assert.match(styles, /\.round-open strong \{[^}]*text-overflow: ellipsis;/);
  });
});
