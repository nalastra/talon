import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { yardsBetween } from "../src/geo";
import { dropPinAtTarget, keyboardInset, pinLabelShifts, scoutPinYards, seedScoutTarget } from "../src/scoutMode";
import { insertSwingBeforePutts } from "../src/shotOrder";
import type { Shot } from "../src/types";
import type { BookPin } from "../src/yardageBook";

const tee = { lat: 38.01, lng: -121.3 };
const pin = { lat: 38.014, lng: -121.3 };

function shot(id: string, putt = false): Shot {
  return {
    id,
    hole: 1,
    index: 1,
    start: tee,
    end: tee,
    club: putt ? "Putt" : "7i",
    lie: putt ? "green" : "fairway",
    endLie: putt ? "green" : "fairway",
    distanceYards: putt ? 8 : 140,
    startToPin: 140,
    putt,
  };
}

describe("Talon V1.8.1 scout and review backlog", () => {
  it("drops a scout pin at the current target and keeps tee-box yardage", () => {
    const target = seedScoutTarget(tee, pin);
    const pins: BookPin[] = [];
    const dropped = dropPinAtTarget(pins, 1, "carry", target, "  bunker  ", "p1");
    assert.equal(pins.length, 1);
    assert.equal(dropped.at.lat, target.lat);
    assert.equal(dropped.note, "bunker");
    assert.equal(scoutPinYards(tee, dropped.at), Math.round(yardsBetween(tee, target)));
    const movedCenter = { lat: tee.lat + 0.002, lng: tee.lng };
    assert.equal(scoutPinYards(tee, dropped.at), Math.round(yardsBetween(tee, target)));
    assert.notEqual(scoutPinYards(movedCenter, dropped.at), scoutPinYards(tee, dropped.at));
  });

  it("offsets nearby pin chips so Carry labels do not stack", () => {
    const shifts = pinLabelShifts([
      { id: "a", x: 180, y: 220, side: "right" },
      { id: "b", x: 188, y: 228, side: "right" },
    ]);
    assert.ok((shifts.b ?? 0) >= 40, `expected a vertical offset, got ${shifts.b}`);
  });

  it("splices a late swing before the first putt", () => {
    const shots = [shot("drive"), shot("putt-1", true)];
    insertSwingBeforePutts(shots, shot("approach"));
    assert.deepEqual(shots.map((item) => item.id), ["drive", "approach", "putt-1"]);
  });

  it("keeps the keyboard inset tied to the visual viewport", () => {
    assert.equal(keyboardInset(728, 420, 0), 308);
    assert.equal(keyboardInset(728, 728, 0), 0);
  });

  it("ships the scout redesign, overlay reuse, and round reset", () => {
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /\+ Drop Pin at Target/);
    assert.match(app, /data-scout-panel="edit"/);
    assert.match(app, /data-scout-panel="drop"/);
    assert.match(app, /data-act="delete-pin"/);
    assert.match(app, /Edit · \$\{esc\(pinChipLabel/);
    assert.match(app, /scoutTap: false/);
    assert.doesNotMatch(app, /crosshairAt/);
    assert.match(app, /querySelector<HTMLElement>\(`\.book-pin\[data-pin-id=/);
    assert.match(app, /insertSwingBeforePutts\(hs\.shots, shot\)/);
    assert.match(app, /caddieOn\(\) \? "\+ Shot" : "\+ SHOT"/);
    assert.match(app, /function finishRound\(\): void \{[\s\S]*roundMenu = false;[\s\S]*shotSheet = false;[\s\S]*shotWaitMap = false;[\s\S]*planOpen = false;[\s\S]*caddiePinSet = false;[\s\S]*undoShot = null;/);
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v16/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v16/);
    assert.match(readFileSync("src/keyboard.ts", "utf8"), /visualViewport/);
    assert.match(readFileSync("src/styles.css", "utf8"), /--kb-inset/);
  });
});
