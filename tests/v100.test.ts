import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { auditShots, bagGaps, clubPavg, type AuditedShot } from "../src/pavg";
import { lookupExpected, SG_LOOKUP } from "../src/sgTables";
import { careerOverview, finishedRounds, handicapIndex, windowRounds, type CareerFilter } from "../src/career";
import { elevationFetchDue, elevationRefreshShouldRender } from "../src/elevRefresh";
import { TILE_CACHE_LIMIT, evictLru, satelliteTileZoom, touchLru } from "../src/map/tileZoom";
import { caddiePlaysPillLabel, playsTelemetryOn } from "../src/playsTelemetry";
import { approachOptions, teeOptions } from "../src/strategy";
import type { HoleData, Round } from "../src/types";
import vm from "node:vm";

function shot(id: string, yards: number, lie: AuditedShot["lie"] = "fairway", penalty = 0): AuditedShot {
  return {
    id,
    roundId: "r1",
    hole: 1,
    club: "7i",
    yards,
    carry: null,
    lie,
    endLie: "green",
    penalty: 0,
    at: 1,
    courseId: "reserve-spanos-park",
    included: true,
    reason: "",
    manual: false,
    ...(penalty ? {} : {}),
  };
}

describe("Talon v1.0.0 stat engine", () => {
  it("uses a simple average under 5 swings and trims outliers once n is large enough", () => {
    const small = auditShots([shot("a", 150), shot("b", 154), shot("c", 148)]);
    assert.equal(small.every((item) => item.included), true);
    const many = [
      shot("1", 160), shot("2", 162), shot("3", 158), shot("4", 161),
      shot("5", 159), shot("6", 163), shot("7", 157), shot("8", 94),
    ];
    const audited = auditShots(many);
    const mishit = audited.find((item) => item.id === "8");
    assert.equal(mishit?.included, false);
    assert.match(mishit?.reason ?? "", /Mishit|Trim/);
  });

  it("lets a manual USED choice override an automatic exclusion", () => {
    const many = [
      shot("1", 160), shot("2", 162), shot("3", 158), shot("4", 161),
      shot("5", 159), shot("6", 163), shot("7", 157), shot("8", 94),
    ];
    const audited = auditShots(many, { "8": "used" });
    assert.equal(audited.find((item) => item.id === "8")?.included, true);
    assert.equal(audited.find((item) => item.id === "8")?.manual, true);
  });

  it("flags a bag gap over 18 yards and shows an empty club as no shots", () => {
    const gaps = bagGaps([
      { club: "5W", yards: 224 },
      { club: "4i", yards: 202 },
      { club: "7i", yards: 162 },
    ]);
    assert.ok(gaps.some((gap) => gap.gap === 22 && gap.from === "5W" && gap.to === "4i"));
    const empty: Round[] = [];
    const club = clubPavg(empty, "7i");
    assert.equal(club.label, "— · 0 shots");
    assert.equal(club.pavg, null);
  });

  it("bundles expected-stroke tables for every handicap tier", () => {
    assert.equal(SG_LOOKUP.length, 36);
    const scratch = lookupExpected("0", "fairway", 150);
    const twenty = lookupExpected("20", "fairway", 150);
    assert.ok(twenty > scratch);
  });

  it("keeps career trends in a building state under 3 rounds", () => {
    const filter: CareerFilter = { window: "L10", benchmark: "10", courseId: null };
    const overview = careerOverview([], filter, () => undefined);
    assert.equal(overview.building, true);
    assert.equal(handicapIndex([], () => undefined), null);
    assert.equal(windowRounds([], filter).length, 0);
  });

  it("ships v1.0.0, shell v42, local fonts, and no legacy teal accent", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const css = readFileSync("src/styles.css", "utf8");
    assert.match(app, /v1\.0\.0 · in:/);
    assert.doesNotMatch(app, /Golf GPS · v1\.5/);
    assert.match(readFileSync("public/sw.js", "utf8"), /rangefinder-shell-v42/);
    assert.match(readFileSync("src/offline.ts", "utf8"), /rangefinder-shell-v42/);
    assert.match(css, /Barlow Condensed/);
    assert.match(css, /Plus Jakarta Sans/);
    assert.match(css, /JetBrains Mono/);
    assert.match(css, /#C6F932/);
    assert.doesNotMatch(css, /#2DD4BF/i);
    assert.doesNotMatch(css, /#2dd4bf/);
    assert.match(readFileSync("src/map/tileProvider.ts", "utf8"), /maxNativeZoom: 22/);
    assert.match(readFileSync("src/map/holeMap.ts", "utf8"), /contrast\(1\.06\) saturate\(1\.15\)/);
    assert.match(readFileSync("index.html", "utf8"), /talon-mark-apex\.svg/);
    assert.match(readFileSync("index.html", "utf8"), /talon-mark-raptor\.svg/);
    assert.match(readFileSync("index.html", "utf8"), /talon-icon-180\.png/);
    assert.match(readFileSync("index.html", "utf8"), /boot-splash/);
    assert.match(readFileSync("public/manifest.webmanifest", "utf8"), /talon-icon-192\.png/);
    assert.match(readFileSync("public/manifest.webmanifest", "utf8"), /talon-icon-512\.png/);
    assert.match(app, /talon-mark-apex\.svg/);
    assert.doesNotMatch(app, /talon-mark-tight\.png/);
    assert.equal(readFileSync("public/talon-icon-1024.png").length > 1000, true);
  });
});

function finishedRound(partial: Partial<Round> & { id: string }): Round {
  return {
    courseId: "reserve-spanos-park",
    teeId: "blue",
    mode: "demo",
    startedAt: 1,
    finishedAt: 2,
    currentHole: 1,
    holes: [{
      number: 1,
      par: 4,
      shots: [],
      putts: 4,
      pin: { lat: 38, lng: -121 },
      holed: true,
    }],
    ...partial,
  };
}

describe("Talon v1.0.0 review fixes", () => {
  it("F1 cools down failed elevation lookups and skips a null re-render", () => {
    assert.equal(elevationFetchDue(undefined, 1_000), true);
    assert.equal(elevationFetchDue(1_000, 30_000), false);
    assert.equal(elevationFetchDue(1_000, 61_000), true);
    assert.equal(elevationRefreshShouldRender(null, null), false);
    assert.equal(elevationRefreshShouldRender(12, null), true);
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /elevationFetchDue/);
    assert.match(app, /elevationRefreshShouldRender/);
  });

  it("F2 lets satellite zoom follow the camera and caps the tile LRU", () => {
    assert.equal(satelliteTileZoom("hole", 16, 16, 22), 18);
    assert.equal(satelliteTileZoom("hole", 19, 16, 22), 20);
    assert.equal(satelliteTileZoom("green", 18, 16, 22), 19);
    assert.equal(satelliteTileZoom("green", 21, 16, 22), 22);
    assert.doesNotMatch(readFileSync("src/map/holeMap.ts", "utf8"), /Math\.max\(z \+ 2, 20\)/);
    assert.doesNotMatch(readFileSync("src/map/holeMap.ts", "utf8"), /Math\.max\(z \+ 1, 22\)/);
    const tiles = new Map<string, number>();
    for (let i = 0; i < TILE_CACHE_LIMIT + 3; i++) {
      tiles.set(`t${i}`, i);
      evictLru(tiles, TILE_CACHE_LIMIT);
    }
    assert.equal(tiles.size, TILE_CACHE_LIMIT);
    assert.equal(tiles.has("t0"), false);
    touchLru(tiles, "t3");
    tiles.set("fresh", 1);
    evictLru(tiles, TILE_CACHE_LIMIT);
    assert.equal(tiles.has("t3"), true);
    const pinned = new Map<string, number>([["keep", 1], ["drop", 2], ["later", 3]]);
    evictLru(pinned, 1, undefined, new Set(["keep", "later"]));
    assert.equal(pinned.has("keep"), true);
    assert.equal(pinned.has("later"), true);
    assert.equal(pinned.has("drop"), false);
    const mapSource = readFileSync("src/map/holeMap.ts", "utf8");
    const draw = mapSource.slice(mapSource.indexOf("private draw():"), mapSource.indexOf("private tileZoom"));
    const ensure = mapSource.slice(mapSource.indexOf("private ensureTile"), mapSource.indexOf("private async fetchTileBlob"));
    assert.match(draw, /evictLru\(this\.tiles, TILE_CACHE_LIMIT/);
    assert.doesNotMatch(ensure, /evictLru/);
  });

  it("F3 matches Google /vt/ tile URLs and caps the satellite cache", () => {
    const source = readFileSync("public/sw.js", "utf8");
    const ctx: { isTile?: (url: URL) => boolean; TILE_CACHE_LIMIT?: number } = {};
    vm.runInNewContext(`${source}\nthis.isTile = isTile; this.TILE_CACHE_LIMIT = TILE_CACHE_LIMIT;`, Object.assign(ctx, {
      URL,
      self: { addEventListener() {}, location: { origin: "https://talon.test" } },
      caches: {},
    }));
    assert.equal(ctx.isTile?.(new URL("https://mt1.google.com/vt/lyrs=s&x=1&y=2&z=20")), true);
    assert.equal(ctx.isTile?.(new URL("https://mt0.google.com/vt?lyrs=s&x=1&y=2&z=20")), true);
    assert.equal(ctx.TILE_CACHE_LIMIT, 500);
    assert.match(source, /trimTileCache/);
    assert.match(readFileSync("src/elevation.ts", "utf8"), /finally \{\s*clearTimeout\(timer\);/);
  });

  it("F4 maps career ALL to total SG and keeps legacy default-profile rounds", () => {
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /careerPillar === "all" \? "total"/);
    assert.match(app, /TOTAL SG \/ ROUND|key === "total" \? "TOTAL"/);
    const legacy = finishedRound({ id: "legacy" });
    const named = finishedRound({ id: "named", profileId: "default" });
    const other = finishedRound({ id: "other", profileId: "alex" });
    const kept = finishedRounds([legacy, named, other], "default");
    assert.deepEqual(kept.map((round) => round.id).sort(), ["legacy", "named"]);
  });

  it("F2 labels the live caddie pill for tournament mode and PlaysLike off", () => {
    assert.equal(caddiePlaysPillLabel(true, true), "TOURNAMENT · GPS");
    assert.equal(caddiePlaysPillLabel(true, false), "TOURNAMENT · GPS");
    assert.equal(caddiePlaysPillLabel(false, true), "• PLAYS LIKE ON");
    assert.equal(caddiePlaysPillLabel(false, false), "GPS ONLY");
    const app = readFileSync("src/app.ts", "utf8");
    const css = readFileSync("src/styles.css", "utf8");
    assert.match(app, /caddiePlaysPillLabel\(tournamentOn\(\), settings\.playsLike\)/);
    assert.match(app, /plays-on-pill\$\{pillOn \? "" : " muted"\}/);
    assert.match(css, /\.plays-on-pill\.muted \{/);
    assert.match(css, /\.career-screen \.pillar-row \{ min-height: 44px;/);
  });

  it("F5 hides PlaysLike telemetry unless the setting is on and tournament mode is off", () => {
    assert.equal(playsTelemetryOn(false, true), true);
    assert.equal(playsTelemetryOn(true, true), false);
    assert.equal(playsTelemetryOn(false, false), false);
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /telemetryOn\(\) \? slopeBetween/);
    assert.match(app, /telemetryOn\(\) && wind/);
    assert.doesNotMatch(app, /wind \? playsLikeYards\(toTarget/);
    assert.match(app, /const live = Boolean\(active && !active\.finishedAt\);/);
    assert.match(app, /const pin = live \? currentPin\(\) : hole\.pin;/);
    const hole = {
      pin: { lat: 38.01, lng: -121 },
      fairways: [],
      bunkers: [],
      water: [],
      greenPolygon: [],
    } as unknown as HoleData;
    const options = approachOptions({ lat: 38, lng: -121 }, hole, [{ id: "7i", name: "7i", carry: 160 }], "10", 150);
    assert.equal(options[0]?.leave, 10);
  });

  it("recommends an iron on a par 3 and never a driver", () => {
    const hole = {
      par: 3,
      pin: { lat: 38.0014, lng: -121 },
      fairways: [],
      bunkers: [],
      water: [],
      greenPolygon: [],
    } as unknown as HoleData;
    const options = teeOptions(hole, { lat: 38, lng: -121 }, [
      { id: "dr", name: "Dr", carry: 250 },
      { id: "7i", name: "7i", carry: 160 },
      { id: "8i", name: "8i", carry: 150 },
    ], "10");
    assert.ok(options.length > 0);
    assert.equal(options.some((option) => /^(dr|driver)$/i.test(option.club)), false);
  });

  it("keeps unfolded Duo drill controls and career scroll below the status dead zone", () => {
    const css = readFileSync("src/styles.css", "utf8");
    const later = css.slice(css.lastIndexOf(".drill-head {\n  grid-template-columns: auto 1fr auto;\n  padding-top: 4px;"));
    assert.match(later, /@media \(orientation: portrait\) and \(min-width: 561px\) and \(max-aspect-ratio: 4\/5\) \{[\s\S]*\.drill-sheet \{ padding-top: calc\(var\(--sat-top\) \+ 8px\); \}/);
    assert.match(later, /\.career-screen \{[\s\S]*margin-top: var\(--sat-top\);[\s\S]*height: calc\(100% - var\(--sat-top\)\);/);
    assert.match(css, /\.career-screen \[data-act="career-t2g"\]/);
    assert.match(css, /select\[data-career-bench\] \{[\s\S]*min-width: 72px;/);
    assert.match(css, /select\[data-career-bench\] \{[\s\S]*-webkit-appearance: none;[\s\S]*appearance: none;[\s\S]*height: 44px;[\s\S]*min-height: 44px;[\s\S]*line-height: 42px;[\s\S]*padding: 0 28px 0 12px;/);
    assert.match(css, /select\[data-career-bench\] \{[\s\S]*background-image: url\("data:image\/svg\+xml/);
    assert.match(css, /\.sheet-seg button,[\s\S]*min-height: 44px;/);
    assert.match(css, /button\.switch,[\s\S]*flex-shrink: 0;[\s\S]*min-width: 44px;/);
    assert.match(css, /\.lag-buckets button \{[\s\S]*min-width: 44px;/);
  });

  it("retries satellite tiles that stall in loading and paints on hole change", () => {
    const map = readFileSync("src/map/holeMap.ts", "utf8");
    assert.match(map, /if \(holeChanged\) this\.retryIncompleteTiles\(\);/);
    assert.match(map, /if \(holeChanged\) this\.paintNow\(\);/);
    assert.match(map, /img\.decode/);
    assert.match(map, /this\.requestDraw\(\);\s*this\.onImagery/);
    assert.match(map, /private maybeRetryTile/);
    assert.match(map, /rec\.status === "loading" && performance\.now\(\) - rec\.startedAt > 3500/);
    const app = readFileSync("src/app.ts", "utf8");
    assert.match(app, /syncMap\(!heldCamera\);\s*map\.paintNow\(\);/);
    assert.match(app, /const planned = option\?\.club \|\| "—";/);
    assert.match(app, /row\.plan\.teeTarget \|\| row\.plan\.notes/);
    assert.match(app, /class="gir-avg-label"/);
    assert.doesNotMatch(app, /layout\.cx \+ avgProx \* layout\.ftPx \+ 6/);
  });
});
