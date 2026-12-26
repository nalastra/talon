import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { sanitizeCarryDigits } from "../src/carryInput";
import { filledViewportHeight } from "../src/viewportFill";

describe("rangefinder shell v36", () => {
  it("keeps the app inside a shortened visible viewport and leaves the keyboard height alone", () => {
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
    assert.equal(filledViewportHeight({
      innerHeight: 700,
      clientHeight: 700,
      visualHeight: 420,
      visualOffsetTop: 0,
      screenWidth: 752,
      screenHeight: 835,
      layoutWidth: 752,
      keyboard: true,
      standalone: true,
    }), 700);
  });

  it("strips pasted carry text before the three-digit cap", () => {
    assert.equal(sanitizeCarryDigits("abc123"), "123");
    assert.equal(sanitizeCarryDigits("12ab345"), "123");
    const app = readFileSync("src/app.ts", "utf8");
    assert.doesNotMatch(app, /profile-carry-input[^>]*maxlength=/);
    assert.match(app, /sanitizeCarryDigits\(input\.value\)/);
  });

  it("closes the off-course dialog on system Back without leaving the hole map", () => {
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /if \(offCourseNoticeOpen\) depth \+= 1;/);
    assert.match(app, /function goBack\(\): boolean \{\s*if \(offCourseNoticeOpen\) \{\s*dismissOffCourseNotice\(\);\s*return true;/);
    const show = app.slice(app.indexOf("function maybeShowOffCourseNotice"), app.indexOf("function dismissOffCourseNotice"));
    const dismiss = app.slice(app.indexOf("function dismissOffCourseNotice"), app.indexOf("function mountOffCourseNotice"));
    const mount = app.slice(app.indexOf("function mountOffCourseNotice"), app.indexOf("function stopGps"));
    assert.match(show, /syncAppHistory\(\)/);
    assert.match(dismiss, /syncAppHistory\(\)/);
    assert.doesNotMatch(dismiss, /render\(\)/);
    assert.match(mount, /if \(!offCourseNoticeOpen \|\| \(screen !== "hole" && screen !== "green"\)\) return;/);
  });

  it("cancels an Edit Bag drag on pointercancel and keeps narrow Home headers apart", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const drag = app.slice(app.indexOf("function bindBagDrag"), app.indexOf("function renderProfiles"));
    assert.match(drag, /window\.addEventListener\("pointercancel", cancel\)/);
    assert.match(drag, /window\.addEventListener\("pointercancel", disarm\)/);
    assert.doesNotMatch(drag, /window\.addEventListener\("pointercancel", finish\)/);
    const css = readFileSync("src/styles.css", "utf8");
    assert.match(css, /Narrow slab phones:[\s\S]*@media \(max-width: 420px\) \{[\s\S]*\.setup-screen \.brand-wordmark \{ width: auto; height: auto; font-size: 24px;/);
    assert.match(css, /\.setup-screen \.brand-wordmark \{ width: auto; height: auto; font-size: 26px;/);
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v42/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v42/);
  });
});
