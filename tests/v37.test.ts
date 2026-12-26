import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { holeResultReady, scoreBadge } from "../src/holeCard";
import { profileBenchmark } from "../src/profiles";
import { filledViewportHeight } from "../src/viewportFill";

const app = () => readFileSync("src/app.ts", "utf8");
const css = () => readFileSync("src/styles.css", "utf8");
const map = () => readFileSync("src/map/holeMap.ts", "utf8");

describe("rangefinder shell v37", () => {
  it("fills a standalone window without locking #app shorter than inset 0", () => {
    assert.equal(filledViewportHeight({
      innerHeight: 2133,
      clientHeight: 1900,
      visualHeight: 2133,
      visualOffsetTop: 0,
      screenWidth: 1500,
      screenHeight: 2133,
      layoutWidth: 1500,
      keyboard: false,
      standalone: true,
    }), 2133);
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
    }), 700);
    const styles = css();
    assert.match(styles, /html, body \{[^}]*position: fixed;[^}]*inset: 0;[^}]*height: 100%;/);
    assert.match(styles, /#app \{[^}]*position: fixed;[^}]*inset: 0;[^}]*height: 100%;/);
    assert.doesNotMatch(styles, /html, body \{[^}]*height: 100dvh/);
    assert.doesNotMatch(styles, /#app \{[^}]*height: 100dvh/);
    const source = app();
    assert.match(source, /Math\.max\(window\.innerHeight, document\.documentElement\.clientHeight\)|clientHeight: document\.documentElement\.clientHeight/);
    assert.match(source, /standaloneDisplay\(\) && !keyboardOpen\(\)/);
    assert.match(source, /root\.style\.height = ""/);
    assert.match(map(), /ResizeObserver/);
    assert.match(map(), /visualViewport\?\.addEventListener\("resize"/);
    assert.match(source, /orientationchange/);
  });

  it("lets unfolded top bars span the screen and keeps Duo controls below the capsule", () => {
    const styles = css();
    assert.doesNotMatch(styles, /@media \(min-width: 700px\) and \(orientation: portrait\) \{\s*\.live-bar, \.green-bar, \.scout-bar \{\s*top: 12px;\s*width: min\(380px, calc\(100% - 180px\)\);\s*max-width: 380px;/);
    assert.match(styles, /\.live-bar, \.green-bar, \.scout-bar \{[\s\S]*top: calc\(var\(--sat-top\) \+ 10px\);/);
    assert.match(styles, /@media \(min-width: 700px\) and \(max-aspect-ratio: 6\/5\) \{[\s\S]*max-width: 560px;/);
    assert.equal((styles.match(/@media \(orientation: portrait\) and \(min-width: 561px\) and \(max-aspect-ratio: 4\/5\)/g) || []).length, 2);
    assert.match(styles, /max-aspect-ratio: 4\/5[\s\S]*right: 12px;/);
    assert.match(styles, /\.green-icon, \.aim-card \{ top: 170px; \}/);
    assert.match(styles, /\.hud-right, \.green-icon, \.aim-card \{ top: 170px; right: 12px; \}/);
    assert.match(styles, /\.shot-adjust-hint \{[^}]*top: calc\(var\(--sat-top\) \+ 74px\);/);
    assert.match(map(), /this\.view !== "hole" \|\| this\.fitBounds\?\.length/);
    assert.match(map(), /this\.frameMode === "approach"/);
    assert.match(app(), /livePreviewTee\(\) \? teeSpot\(hole\) : player/);
  });

  it("places a manual shot only after pan-under-pin confirm", () => {
    const source = app();
    assert.match(source, /function startManualPlace/);
    assert.match(source, /function defaultPlaceSpot/);
    assert.match(source, /Place Shot/);
    assert.match(source, /data-act="cancel-place"/);
    assert.match(source, /from last|from tee/);
    assert.match(source, /to pin/);
    assert.doesNotMatch(source, /Tap the map to log/);
    assert.match(source, /startManualPlace\(club\)/);
    assert.match(map(), /beginPlaceFocus/);
    assert.match(map(), /drawCrosshair/);
  });

  it("opens Edit Shot from a map tap in live GPS and preview, including move, club, lie, and delete", () => {
    const source = app();
    assert.match(source, /tapShots: !viewOnly\(\) && !placeFocus && !shotEditorOpen/);
    assert.doesNotMatch(source, /tapShots:[^\n]*liveGpsActive/);
    assert.doesNotMatch(source, /tapShots:[^\n]*livePreviewTee/);
    assert.doesNotMatch(source, /tapShots:[^\n]*mode === "demo"/);
    assert.match(source, /onShotTap: \(id\) => openShotEditor\(id\)/);
    assert.match(source, /function logShotAt/);
    assert.match(source, /function startManualPlace/);
    assert.match(source, /aria-label="Edit Shot"/);
    assert.match(source, /data-act="change-club"/);
    assert.match(source, /data-lie=/);
    assert.match(source, /data-act="delete-shot"/);
    assert.match(source, /undoDeleted/);
    assert.match(source, /\["tee", "fairway", "rough", "sand", "recovery", "green"\]/);
    assert.match(map(), /this\.editShots \|\| this\.tapShots/);
    assert.match(map(), /hitShotWithin\(pt, shot, 38\)/);
    assert.match(source, /beginShotAdjust/);
    assert.match(map(), /beginShotAdjust/);
  });

  it("keeps one Tournament Mode toggle and stores Strokes Gained Benchmark on the player profile", () => {
    const source = app();
    const sheet = source.slice(source.indexOf("function roundSettingsHtml"), source.indexOf("function switchHud"));
    assert.match(sheet, /Tournament Mode/);
    assert.match(sheet, /On hides Plays-Like yardages, wind adjustments, and club suggestions/);
    assert.doesNotMatch(sheet, /Plays-Like & Wind/);
    assert.doesNotMatch(sheet, /Strokes Gained Benchmark/);
    assert.match(source, /STROKES GAINED BENCHMARK/);
    assert.match(source, /data-profile-bench/);
    assert.equal(profileBenchmark({ id: "p", name: "Nathan", clubs: [], sgBenchmark: "5" }, "10"), "5");
    assert.equal(profileBenchmark({ id: "p", name: "Nathan", clubs: [] }, "10"), "10");
  });

  it("hides in-progress result names and uses no-gold scorecard notation", () => {
    assert.equal(scoreBadge(1, 5, false), "");
    assert.equal(scoreBadge(3, 4, false), "");
    assert.equal(holeResultReady({ holed: false, counted: false }), false);
    assert.equal(holeResultReady({ holed: false, counted: true }), true);
    const source = app();
    assert.match(source, /card\.strokes === 1 \? "stroke" : "strokes"/);
    assert.match(source, /from last|from tee/);
    assert.match(css(), /\.scorecard-screen \.score-legend \{[^}]*flex-wrap: wrap;/);
    assert.match(source, /legend-item/);
    assert.match(css(), /\.score-legend \.legend-item \{[^}]*white-space: nowrap;/);
    assert.match(source, /badge par/);
    assert.match(source, /Eagle\+/);
    const styles = css();
    assert.match(styles, /\.badge\.par \{ border: 0; color: #f5f8fb;/);
    assert.match(styles, /\.badge\.birdie \{ border: 1\.5px solid #C6F932;/);
    assert.match(styles, /\.badge\.eagle \{ border: 2px solid #C6F932;/);
    assert.match(styles, /\.badge\.bogey \{ border: 1\.5px solid #FF5A6E;/);
    assert.match(styles, /\.badge\.dbl \{ border: 2px solid #FF5A6E;/);
    assert.doesNotMatch(styles, /\.badge\.eagle \{[^}]*accent-gold/);
    assert.doesNotMatch(styles, /\.hole-tile\.eagle b \{[^}]*#f5b73b/);
    assert.doesNotMatch(styles, /\.hole-tile\.bogey b \{[^}]*#f5b73b/);
    assert.doesNotMatch(styles, /\.hole-legend i\.eagle \{ background: #f5b73b/);
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v42/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v42/);
  });

  it("restores a deleted shot at its original index and drops stale undo state", () => {
    const source = app();
    assert.match(source, /undoDeleted: \{ hole: number; at: number; shot: Shot \} \| null/);
    assert.match(source, /undoDeleted = \{ hole: active\.currentHole, at, shot:/);
    assert.match(source, /hs\.shots\.splice\(Math\.min\(undoDeleted\.at, hs\.shots\.length\), 0,/);
    const logShot = source.slice(source.indexOf("function logShotAt"), source.indexOf("function moveShotAt"));
    const placeShot = source.slice(source.indexOf("function placeEditedShot"), source.indexOf("function renderBuilder"));
    const toast = source.slice(source.indexOf("function toastUndo"), source.indexOf("function undoLastShot"));
    assert.match(logShot, /undoDeleted = null/);
    assert.match(placeShot, /undoDeleted = null/);
    assert.match(toast, /undoDeleted = null/);
  });

  it("clears a deleted-shot undo when a putt is logged so Undo removes the putt", () => {
    const source = app();
    const undo = source.slice(source.indexOf("function undoLastShot"), source.indexOf("function openShotSheet"));
    assert.match(undo, /if \(active && undoDeleted\)/);
    assert.match(undo, /if \(undoShot\.id === "putt"\)/);
    const sheet = source.slice(source.indexOf("function bindShotSheet"), source.indexOf("function fairwayMissLabel"));
    const putt = sheet.slice(sheet.indexOf('if (club === "Putt")'), sheet.indexOf("shotDraft = chooseClub"));
    assert.match(putt, /bumpPutts\(1\);\s*undoShot = \{ hole: active\?\.currentHole \?\? 1, id: "putt", club: "Putt" \};\s*undoDeleted = null;/);
    assert.match(putt, /toastUndo\("Putt logged"\)/);
    const finish = source.slice(source.indexOf("function finishRound"), source.indexOf("function openRoundEdit"));
    assert.match(finish, /undoShot = null;\s*undoDeleted = null;/);
  });

  it("persists a Round Summary Strokes Gained Benchmark change", () => {
    const source = app();
    const summary = source.slice(source.indexOf("function bindPlayback"), source.indexOf("function bindSummarySheet"));
    const handler = summary.slice(summary.indexOf("[data-bench]"), summary.indexOf("[data-act=replay]"));
    assert.match(handler, /writeBenchmark\(el\.dataset\.bench as SgBenchmark, round\);\s*persist\(\);/);
  });

  it("locks a manually chosen lie so nudging the shot does not overwrite it", () => {
    const source = app();
    const place = source.slice(source.indexOf("function placeEditedShot"), source.indexOf("function renderBuilder"));
    assert.match(place, /lieLocked: Boolean\(placeLie\)/);
    assert.match(source, /if \(!shot\.lieLocked && shot\.lie !== "tee"\) shot\.lie = detectLie/);
    assert.match(source, /placeFocusLive = false;\s*placeLie = null;\s*map\?\.cancelPlaceFocus\(\);/);
    assert.match(source, /const clubs = bagClubs\(\);/);
    assert.doesNotMatch(source, /bagClubs\(\)\.slice\(0, 8\)/);
    assert.match(source, /class="place-clubs"/);
  });
});
