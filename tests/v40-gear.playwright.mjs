import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const playwrightPath = process.env.PLAYWRIGHT_CORE || "/tmp/rf-verify/node_modules/playwright-core";
const { chromium } = require(playwrightPath);

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/local/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const page = await browser.newPage({ viewport: { width: 669, height: 869 } });
const client = await page.context().newCDPSession(page);
await client.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 82, bottom: 34, left: 0, right: 0 } });
await page.addInitScript(() => {
  Object.defineProperty(navigator, "standalone", { configurable: true, get: () => true });
  Object.defineProperty(window.screen, "width", { configurable: true, get: () => 466 });
  Object.defineProperty(window.screen, "height", { configurable: true, get: () => 678 });
});

await page.goto(process.env.TALON_URL || "http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.locator("[data-act=start]").click();
await page.locator("[data-act=confirm-start]").waitFor();
if (await page.locator("[data-act=load-sample]").count()) {
  await page.locator("[data-act=load-sample]").click();
  await page.locator("[data-start-book]:not([data-start-book=none])").first().waitFor();
}
await page.locator("[data-act=confirm-start]").click();
await page.waitForSelector("#hole-canvas");
await page.waitForTimeout(700);
if (await page.locator("[data-offcourse=ok]").count()) await page.locator("[data-offcourse=ok]").click();
await page.waitForTimeout(250);

const probe = await page.evaluate(() => {
  const gear = document.querySelector(".live-bar [data-act=round-menu]");
  const bar = document.querySelector(".live-bar");
  if (!gear || !bar) return null;
  const gearBox = gear.getBoundingClientRect();
  const barBox = bar.getBoundingClientRect();
  const cx = gearBox.left + gearBox.width / 2;
  const cy = gearBox.top + gearBox.height / 2;
  const hit = document.elementFromPoint(cx, cy);
  const style = getComputedStyle(gear);
  return {
    standalone: Boolean(navigator.standalone),
    sat: getComputedStyle(document.documentElement).getPropertyValue("--sat-top").trim(),
    inner: { w: window.innerWidth, h: window.innerHeight },
    bar: { top: barBox.top, left: barBox.left, right: barBox.right, bottom: barBox.bottom },
    gear: { top: gearBox.top, left: gearBox.left, width: gearBox.width, height: gearBox.height },
    hitGear: Boolean(hit && (hit === gear || gear.contains(hit))),
    hit: hit ? `${hit.tagName}.${String(hit.className || "")}` : null,
    z: style.zIndex,
    pe: style.pointerEvents,
    touch: style.touchAction,
  };
});

assert.ok(probe, "settings gear is missing");
assert.equal(probe.standalone, true);
assert.equal(probe.sat, "82px");
assert.equal(probe.inner.w, 669);
assert.equal(probe.inner.h, 869);
assert.ok(Math.abs(probe.bar.top - 83) < 1, `bar top ${probe.bar.top}`);
assert.ok(Math.abs(probe.bar.left - 12) < 1, `bar left ${probe.bar.left}`);
assert.ok(Math.abs(probe.bar.right - (669 - 12)) < 1, `bar right ${probe.bar.right}`);
assert.ok(probe.gear.width >= 44 && probe.gear.height >= 44, JSON.stringify(probe.gear));
assert.ok(probe.gear.top >= 83, `gear top ${probe.gear.top}`);
assert.equal(probe.hitGear, true, `elementFromPoint hit ${probe.hit}`);
assert.equal(probe.z, "20");
assert.equal(probe.pe, "auto");
assert.equal(probe.touch, "manipulation");

const spacing = await page.evaluate(() => {
  const box = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom };
  };
  return {
    bar: box(".live-bar"),
    book: box(".book-line"),
    hero: box(".hero-yards"),
    warn: box("#gps-warn, .gps-warn"),
    plan: [...document.querySelectorAll("button")].find((btn) => (btn.textContent || "").includes("Hole Plan"))?.getBoundingClientRect().bottom ?? null,
    track: [...document.querySelectorAll("button")].find((btn) => (btn.textContent || "").includes("Track Shot"))?.getBoundingClientRect().bottom ?? null,
    score: [...document.querySelectorAll("button")].find((btn) => (btn.textContent || "").trim() === "Score")?.getBoundingClientRect().bottom ?? null,
    appH: document.getElementById("app")?.getBoundingClientRect().height ?? null,
  };
});
assert.ok(spacing.bar && Math.abs(spacing.bar.bottom - 139) < 1, JSON.stringify(spacing.bar));
assert.ok(spacing.book && spacing.book.top >= spacing.bar.bottom, JSON.stringify(spacing));
assert.ok(spacing.hero && spacing.hero.top >= spacing.bar.bottom, JSON.stringify(spacing));
assert.ok(spacing.plan <= 869 && spacing.track <= 869 && spacing.score <= 869, JSON.stringify(spacing));
assert.ok(Math.abs((spacing.appH || 0) - 869) < 2, `app height ${spacing.appH}`);

await page.locator(".live-bar [data-act=round-menu]").click();
await page.getByText("Round Settings").waitFor({ timeout: 3000 });
assert.equal(await page.locator(".round-sheet").count(), 1);
await page.keyboard.press("Escape");
await page.waitForTimeout(200);

async function scrimHit(open) {
  await open();
  await page.waitForTimeout(200);
  return page.evaluate(() => {
    const gear = document.querySelector(".live-bar [data-act=round-menu]");
    const r = gear.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return {
      cls: hit?.className?.toString?.() || hit?.tagName || "",
      onBar: Boolean(hit && (hit === gear || gear.contains(hit) || hit.closest?.(".live-bar"))),
    };
  });
}

const picker = await scrimHit(async () => {
  await page.locator(".live-bar [data-act=holes]").click();
  await page.locator(".picker-scrim").waitFor();
});
assert.equal(picker.onBar, false, `hole picker hit ${picker.cls}`);
assert.match(picker.cls, /picker-scrim/);
await page.locator(".picker-scrim").click({ position: { x: 8, y: 400 } });
await page.waitForTimeout(200);

const shot = await scrimHit(async () => {
  await page.locator("[data-act=shot]").click();
  await page.locator(".sheet-scrim-v18").waitFor();
});
assert.equal(shot.onBar, false, `track shot hit ${shot.cls}`);
assert.match(shot.cls, /sheet-scrim-v18/);

await browser.close();
console.log("PASS unfolded Duo settings gear hit-test", JSON.stringify({ probe, spacing, picker, shot }));
