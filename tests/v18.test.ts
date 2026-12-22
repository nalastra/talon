import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fairwayMissLayout, fairwayMissX, fairwayPlotY, fairwayScale, spreadFairwayDots, spreadRadialMarks } from "../src/dispersionPlot";
import { bagForProfile, carryChart, createProfile, defaultBag, roundProfileId } from "../src/profiles";
import {
  chooseClub,
  chooseSource,
  chooseSpot,
  emptyDraft,
  shotDraftReady,
  tournamentHidesAdvice,
} from "../src/shotFlow";
import {
  autoPinLabel,
  createBook,
  decodeShareText,
  duplicateBook,
  encodeShareHash,
  importSharedBook,
  labelSides,
  pinChipLabel,
  selectedBookId,
  sharePayload,
  suggestedCaddieHud,
  uniqueBookName,
  type YardageBook,
} from "../src/yardageBook";

function sampleBook(name = "My Spanos Book"): YardageBook {
  const book = createBook("reserve-spanos-park", name, []);
  book.pins = [
    { id: "p1", hole: 4, kind: "carry", at: { lat: 38.01, lng: -121.3 }, note: "" },
    { id: "p2", hole: 4, kind: "layup", at: { lat: 38.011, lng: -121.301 }, note: "Right bunker lip" },
    { id: "p3", hole: 4, kind: "avoid", at: { lat: 38.012, lng: -121.299 }, note: "Water R" },
  ];
  book.plans = {
    "4": {
      teeTarget: "Left edge of right bunker",
      teeTargetNote: "Favor left center",
      safeMiss: "L",
      safeMissNote: "Short-left apron",
      greenNote: "Slopes hard back-to-front.",
    },
  };
  return book;
}

describe("yardage book labels and overlap", () => {
  it("keeps a space between the pin kind and the live yardage", () => {
    assert.equal(pinChipLabel("carry", 185), "Carry 185");
    assert.equal(pinChipLabel("layup", 95), "Layup 95");
    assert.equal(pinChipLabel("avoid", 210), "Avoid 210");
    assert.equal(autoPinLabel("avoid", null), "Avoid");
    assert.equal(pinChipLabel("layup", 95).includes("Layup95"), false);
  });

  it("flips nearby labels so two pins do not stack", () => {
    const sides = labelSides(
      [
        { id: "a", x: 220, y: 300 },
        { id: "b", x: 250, y: 308 },
      ],
      500,
    );
    assert.notEqual(sides.a, sides.b);
  });

  it("keeps labels off the left yardage card", () => {
    const sides = labelSides([{ id: "a", x: 90, y: 240 }], 500);
    assert.equal(sides.a, "right");
  });
});

describe("yardage book share and import", () => {
  it("round-trips a share hash and imports a separate book", () => {
    const original = sampleBook();
    const hash = encodeShareHash(original);
    const decoded = decodeShareText(hash);
    assert.ok(decoded);
    assert.equal(decoded.book.pins.length, 3);
    const imported = importSharedBook(hash, [original]);
    assert.ok(imported);
    assert.notEqual(imported.id, original.id);
    assert.equal(imported.shared, true);
    assert.match(imported.name, /Shared/);
    assert.equal(original.pins.length, 3);
    assert.equal(original.name, "My Spanos Book");
  });

  it("never overwrites an existing book and suffixes a name clash", () => {
    const mine = sampleBook("Coach Mike's JTNC Book · Shared");
    const incoming = sampleBook("Coach Mike's JTNC Book");
    const imported = importSharedBook(JSON.stringify(sharePayload(incoming)), [mine]);
    assert.ok(imported);
    assert.equal(mine.name, "Coach Mike's JTNC Book · Shared");
    assert.equal(imported.name, "Coach Mike's JTNC Book · Shared (2)");
    assert.equal(uniqueBookName("My Spanos Book", [sampleBook()], "reserve-spanos-park"), "My Spanos Book (2)");
  });

  it("duplicates a shared book into an editable copy", () => {
    const shared = sampleBook("Coach Mike's JTNC Book");
    shared.shared = true;
    const copy = duplicateBook(shared, [shared]);
    assert.equal(copy.shared, false);
    assert.equal(copy.pins.length, 3);
    assert.notEqual(copy.id, shared.id);
  });

  it("auto-selects the only book and remembers a later choice", () => {
    const only = sampleBook();
    assert.equal(selectedBookId([only], "reserve-spanos-park", undefined), only.id);
    assert.equal(selectedBookId([only], "reserve-spanos-park", null), null);
    const second = sampleBook("Coach Mike's JTNC Book");
    assert.equal(selectedBookId([only, second], "reserve-spanos-park", second.id), second.id);
    assert.equal(suggestedCaddieHud(1, undefined), true);
    assert.equal(suggestedCaddieHud(0, undefined), false);
    assert.equal(suggestedCaddieHud(2, { caddieTouched: true, caddieHud: false }), false);
  });
});

describe("player profiles", () => {
  it("creates profiles without blocking a default bag", () => {
    const naomi = createProfile("Naomi", []);
    assert.equal(naomi.name, "Naomi");
    assert.equal(bagForProfile([], null, defaultBag()).length > 0, true);
    assert.equal(bagForProfile([naomi], naomi.id, defaultBag())[0]?.name, "Dr");
    assert.equal(carryChart(naomi.clubs).every((club) => club.carry > 0), true);
    assert.equal(roundProfileId(null), "default");
    assert.equal(roundProfileId(naomi.id), naomi.id);
  });
});

describe("two-tap shot flow", () => {
  it("logs a GPS club tap immediately and a Tap Map shot after club and spot", () => {
    const gps = chooseClub(emptyDraft("gps"), "8i");
    assert.equal(shotDraftReady(gps, true), true);
    assert.equal(shotDraftReady(gps, false), false);
    const mapClubFirst = chooseClub(chooseSource(emptyDraft("gps"), "map"), "8i");
    assert.equal(shotDraftReady(mapClubFirst, true), false);
    const mapped = chooseSpot(mapClubFirst, { lat: 1, lng: 2 });
    assert.equal(shotDraftReady(mapped, false), true);
    const spotFirst = chooseClub(chooseSpot(emptyDraft("map"), { lat: 1, lng: 2 }), "Dr");
    assert.equal(shotDraftReady(spotFirst, false), true);
  });

  it("treats tournament legal as a full advice lock", () => {
    assert.equal(tournamentHidesAdvice(true), true);
    assert.equal(tournamentHidesAdvice(false), false);
  });
});

describe("radial chart de-crowding", () => {
  it("separates stacked GIR dots without changing pin distance", () => {
    const cx = 180;
    const cy = 180;
    const stacked = [
      { x: 180, y: 132 },
      { x: 181, y: 131 },
      { x: 179, y: 133 },
    ];
    const spread = spreadRadialMarks(stacked, cx, cy, { minSep: 22, ringsPx: [48], labelBand: 16 });
    for (let i = 0; i < stacked.length; i++) {
      const before = Math.hypot(stacked[i].x - cx, stacked[i].y - cy);
      const after = Math.hypot(spread[i].x - cx, spread[i].y - cy);
      assert.ok(Math.abs(before - after) < 0.05, `dot ${i} radius changed from ${before} to ${after}`);
    }
    for (let i = 0; i < spread.length; i++) {
      for (let j = i + 1; j < spread.length; j++) {
        const gap = Math.hypot(spread[i].x - spread[j].x, spread[i].y - spread[j].y);
        assert.ok(gap >= 18, `dots ${i} and ${j} stayed ${gap.toFixed(1)}px apart`);
      }
    }
  });

  it("keeps made lag leaves on the cup and clears the 6 o'clock ring label", () => {
    const spread = spreadRadialMarks(
      [
        { x: 180, y: 180 },
        { x: 180, y: 228 },
      ],
      180,
      180,
      { minSep: 20, ringsPx: [48], labelBand: 16 },
    );
    assert.equal(spread[0].x, 180);
    assert.equal(spread[0].y, 180);
    const radius = Math.hypot(spread[1].x - 180, spread[1].y - 180);
    assert.ok(Math.abs(radius - 48) < 0.05);
    assert.ok(Math.abs(spread[1].x - 180) > 8, "ring-label spoke stayed crowded");
  });

  it("separates crowded lag dots that share a radius", () => {
    const marks = Array.from({ length: 16 }, (_, i) => ({
      x: 180 + Math.cos(-1.2 + i * 0.012) * 51,
      y: 180 + Math.sin(-1.2 + i * 0.012) * 51,
    }));
    const spread = spreadRadialMarks(marks, 180, 180, { minSep: 16, ringsPx: [42.8, 85.6], labelBand: 18, labelGap: 16, labelSep: 18 });
    for (const mark of spread) {
      assert.ok(Math.abs(Math.hypot(mark.x - 180, mark.y - 180) - 51) < 0.05);
    }
    for (let i = 0; i < spread.length; i++) {
      for (let j = i + 1; j < spread.length; j++) {
        const gap = Math.hypot(spread[i].x - spread[j].x, spread[i].y - spread[j].y);
        assert.ok(gap >= 14, `lag dots ${i} and ${j} stayed ${gap.toFixed(1)}px apart`);
      }
    }
  });
});

describe("fairway yardage-preserving spread", () => {
  it("keeps colliding fairway shots on their true yardage and separates them sideways", () => {
    const dots = [
      { side: "fairway" as const, yards: 165, yardsOff: 0, hole: 1 },
      { side: "fairway" as const, yards: 168, yardsOff: 0, hole: 6 },
      { side: "fairway" as const, yards: 170, yardsOff: 0, hole: 7 },
      { side: "left" as const, yards: 210, yardsOff: 12, hole: 4 },
      { side: "left" as const, yards: 212, yardsOff: 12, hole: 9 },
    ];
    const scale = fairwayScale(dots.map((dot) => dot.yards));
    const layout = fairwayMissLayout(dots.filter((dot) => dot.side !== "fairway").map((dot) => dot.yardsOff));
    const yFor = (yards: number) => fairwayPlotY(yards, scale.maxYards);
    const spread = spreadFairwayDots(dots, layout, yFor, { minSep: 18 });
    for (let i = 0; i < dots.length; i++) {
      assert.ok(Math.abs(spread[i].y - yFor(dots[i].yards)) < 0.01, `hole ${dots[i].hole} left its yardage`);
    }
    assert.ok(Math.abs(spread[3].x - fairwayMissX("left", 12, layout)) < 0.01);
    assert.ok(Math.abs(spread[4].x - fairwayMissX("left", 12, layout)) < 0.01);
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        const gap = Math.hypot(spread[i].x - spread[j].x, spread[i].y - spread[j].y);
        assert.ok(gap >= 16, `fairway holes ${dots[i].hole} and ${dots[j].hole} stayed ${gap.toFixed(1)}px apart`);
      }
      assert.ok(Math.abs(spread[i].x - layout.cx) < layout.stripHalf, `fairway hole ${dots[i].hole} left the fairway lane`);
    }
    assert.ok(spread[3].x < layout.cx - layout.stripHalf);
    assert.ok(spread[4].x < layout.cx - layout.stripHalf);
    assert.ok(Math.abs(spread[3].x - spread[4].x) < 0.01, "left misses stayed on their true miss distance");
  });

  it("fans a same-yardage fairway cluster across the lane without moving yardage", () => {
    const dots = Array.from({ length: 12 }, (_, i) => ({
      side: "fairway" as const,
      yards: 248,
      yardsOff: 0,
      hole: i + 1,
    }));
    const scale = fairwayScale(dots.map((dot) => dot.yards));
    const layout = fairwayMissLayout([]);
    const yFor = (yards: number) => fairwayPlotY(yards, scale.maxYards);
    const spread = spreadFairwayDots(dots, layout, yFor, { minSep: 16 });
    const y = yFor(248);
    for (const mark of spread) assert.ok(Math.abs(mark.y - y) < 0.01);
    const xs = spread.map((mark) => mark.x).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) {
      assert.ok(xs[i] - xs[i - 1] >= 12, `cluster gap ${xs[i] - xs[i - 1]}`);
    }
    assert.ok(xs[0] >= layout.cx - layout.stripHalf);
    assert.ok(xs[xs.length - 1] <= layout.cx + layout.stripHalf);
  });
});

describe("V1.8 shell and lag backlog", () => {
  it("bumps the service worker shell cache to v13", () => {
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v27/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v27/);
  });

  it("keeps the expanded lag plot on the active bucket and resets lag state", () => {
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /function lagPlotHtml[\s\S]*visibleLagLeaves\(dots\)/);
    assert.match(app, /function closeSummarySheet\(\): void \{[\s\S]*resetLagState\(\)/);
    assert.match(app, /function resetLagState\(\): void \{[\s\S]*lagBucket = "all"[\s\S]*lagCallout = ""/);
  });

  it("keeps the Putting sheet scroll position when a lag filter is tapped", () => {
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /function refreshLagLeaveCard\(\): void \{[\s\S]*body\.scrollTop = top/);
    assert.match(app, /function setLagBucket\(next: LagBucket\): void \{[\s\S]*refreshLagLeaveCard\(\)/);
    assert.match(app, /keepScroll\("\.rounds-screen"\)/);
    assert.match(app, /keepScroll\("\.drill-body"\)/);
  });

  it("pins unfolded replay to the viewport and keeps the header on the top row", () => {
    const css = readFileSync("src/styles.css", "utf8");
    const app = readFileSync("src/app.ts", "utf8");
    const map = readFileSync("src/map/holeMap.ts", "utf8");
    assert.match(css, /\.tracer-screen \{[^}]*position:\s*fixed;[^}]*inset:\s*0;[^}]*height:\s*100dvh;/);
    assert.match(css, /\.tracer-screen canvas \{[^}]*position:\s*fixed;[^}]*inset:\s*0;[^}]*height:\s*100dvh;/);
    assert.match(css, /@media \(min-width: 700px\) \{[\s\S]*\.tracer-top \{[^}]*top:\s*calc\(env\(safe-area-inset-top, 0px\) \+ 12px\);[^}]*left:\s*12px;[^}]*right:\s*165px;/);
    assert.match(app, /function renderTracer[\s\S]*map\.invalidateSize\(\{ animate: false, pan: false \}\)/);
    assert.match(map, /Math\.max\(hostRect\?\.height \?\? 0, canvasRect\.height\)/);
  });

  it("scales the enlarged chart past the phone width cap", () => {
    const css = readFileSync("src/styles.css", "utf8");
    const rule = css.match(/\.plot-stage svg \{[^}]+\}/)?.[0] ?? "";
    assert.match(rule, /100cqw/);
    assert.match(rule, /100cqh/);
    assert.doesNotMatch(rule, /560px/);
    assert.doesNotMatch(rule, /92vw/);
  });

  it("carries the lag bucket into the enlarged modal with pills, summary, and lag copy", () => {
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /function plotOverlayHtml[\s\S]*plot-lag-tools[\s\S]*lagBucketPillsHtml\(\)[\s\S]*lagSummaryHtml/);
    assert.match(app, /Tap a dot for hole, start distance, leave, and putts/);
    assert.match(app, /function setLagBucket\(next: LagBucket\): void \{[\s\S]*plotExpand === "lag"[\s\S]*render\(\)/);
    assert.match(app, /lagPlotHtml\(analytics\.putts\.lagLeaves, true\)/);
  });
});

describe("V1.8 review fixes", () => {
  it("hides tournament club suggestions and uses the active bag", () => {
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /const suggested = tournamentOn\(\) \? "" : suggestedClubNow\(\)/);
    assert.match(app, /tournamentOn\(\)\s*\?\s*\(bagClubs\(\)\[0\]\?\.name \?\? "7i"\)/);
    assert.match(app, /suggestClub\(Math\.max\(1, yardsBetween\(at, hs\.pin\)\), bagClubs\(\), lie\)/);
    assert.doesNotMatch(app, /suggestClub\([^)]*settings\.clubs/);
    assert.match(app, /if \(!settings\.tournamentMode\) \{\s*void fetchWind/);
    assert.match(app, /function clubToLog\(\): string \{[\s\S]*tournamentOn\(\)\) return bagClubs\(\)\[0\]\?\.name \?\? "7i"/);
    assert.match(app, /placeHold: !caddieOn\(\) &&/);
  });

  it("rejects oversized or invalid yardage-book imports", () => {
    assert.equal(decodeShareText("x".repeat(100_001)), null);
    const bad = {
      v: 1,
      kind: "talon-yardage-book",
      book: {
        name: "Loose Book",
        courseId: "reserve-spanos-park",
        pins: [
          { id: "ok", hole: 4, kind: "carry", at: { lat: 38.01, lng: -121.3 }, note: "ok" },
          { id: "lat", hole: 4, kind: "carry", at: { lat: 91, lng: -121.3 }, note: "" },
          { id: "lng", hole: 4, kind: "carry", at: { lat: 38.01, lng: -190 }, note: "" },
          { id: "hole", hole: 19, kind: "carry", at: { lat: 38.01, lng: -121.3 }, note: "" },
          { id: "frac", hole: 4.5, kind: "carry", at: { lat: 38.01, lng: -121.3 }, note: "" },
        ],
        plans: {
          "4": { teeTarget: "T".repeat(120), teeTargetNote: "", safeMiss: "L", safeMissNote: "", greenNote: "ok" },
          "99": { teeTarget: "nope", teeTargetNote: "", safeMiss: "L", safeMissNote: "", greenNote: "" },
          "2": { teeTarget: "keep", teeTargetNote: "", safeMiss: "sideways", safeMissNote: "", greenNote: "" },
        },
      },
    };
    const decoded = decodeShareText(JSON.stringify(bad));
    assert.ok(decoded);
    assert.equal(decoded.book.pins.length, 1);
    assert.equal(decoded.book.pins[0].id, "ok");
    assert.equal(decoded.book.plans["4"].teeTarget.length, 80);
    assert.equal(decoded.book.plans["99"], undefined);
    assert.equal(decoded.book.plans["2"].safeMiss, "");
    const many = {
      ...bad,
      book: {
        ...bad.book,
        pins: Array.from({ length: 240 }, (_, i) => ({
          id: `p${i}`,
          hole: 1,
          kind: "carry",
          at: { lat: 38.01, lng: -121.3 },
          note: "",
        })),
      },
    };
    assert.equal(decodeShareText(JSON.stringify(many))?.book.pins.length, 200);
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /function importHashBook\(\): void \{[\s\S]*courses\.some\(\(courseItem\) => courseItem\.id === imported\.courseId\)/);
  });

  it("keeps zero-carry clubs editable and clears a deleted profile filter", () => {
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /editing\.clubs\.filter\(\(club\) => club\.id !== "pt"\)/);
    assert.match(app, /if \(roundsProfileFilter === profileEditId\) roundsProfileFilter = "all"/);
    assert.match(app, /data-plan="teeTarget"/);
    assert.match(app, /data-plan="notes"/);
    assert.doesNotMatch(app, /data-plan="greenNote"/);
    assert.doesNotMatch(app, /data-plan="safeMissNote"/);
    assert.match(app, /data-plan="notes"/);
  });
});
