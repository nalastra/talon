import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { golferMenuStats } from "../src/roundStats";
import type { Round } from "../src/types";

function finishedRound(partial: Partial<Round> & { id: string; strokes: number; drive?: number; profileId?: string | null; sample?: boolean }): Round {
  return {
    courseId: "reserve-spanos-park",
    teeId: "blue",
    mode: "demo",
    startedAt: 1,
    finishedAt: 2,
    currentHole: 18,
    profileId: partial.profileId ?? null,
    sample: partial.sample,
    holes: Array.from({ length: 18 }, (_, i) => ({
      number: i + 1,
      par: 4,
      shots: partial.drive && i === 0
        ? [{
            id: `${partial.id}-1`,
            hole: 1,
            index: 1,
            start: { lat: 38, lng: -121 },
            end: { lat: 38.001, lng: -121 },
            club: "Dr",
            lie: "tee" as const,
            endLie: "fairway" as const,
            distanceYards: partial.drive,
            startToPin: 380,
          }]
        : [],
      putts: i === 0 ? partial.strokes - (partial.drive ? 1 : 0) : 0,
      pin: { lat: 38, lng: -121 },
      holed: true,
    })),
    id: partial.id,
  };
}

describe("front menu golfer stats", () => {
  it("uses saved rounds for the selected golfer and ignores sample rounds", () => {
    const stats = golferMenuStats(
      [
        finishedRound({ id: "sample", strokes: 90, drive: 250, sample: true }),
        finishedRound({ id: "a", strokes: 80, drive: 240 }),
        finishedRound({ id: "b", strokes: 84, drive: 220 }),
        finishedRound({ id: "other", strokes: 99, drive: 180, profileId: "profile-2" }),
      ],
      null,
      "10",
    );
    assert.equal(stats.scoringAvg, 82);
    assert.equal(stats.driveAvg, 230);
    assert.equal(stats.sgAvg != null, true);
  });

  it("averages only the last 10 saved rounds", () => {
    const rounds = Array.from({ length: 11 }, (_, i) =>
      finishedRound({ id: `r${i}`, strokes: i === 10 ? 120 : 80, drive: 200 }),
    ).map((round, i) => ({ ...round, finishedAt: 100 - i }));
    const stats = golferMenuStats(rounds, null, "10");
    assert.equal(stats.scoringAvg, 80);
  });

  it("returns empty stats when the golfer has no saved rounds", () => {
    const stats = golferMenuStats(
      [finishedRound({ id: "sample", strokes: 88, drive: 240, sample: true })],
      null,
      "10",
    );
    assert.deepEqual(stats, { scoringAvg: null, sgAvg: null, driveAvg: null });
  });

  it("keeps the setup menu collapsed until a course is tapped", () => {
    const app = readFileSync("src/app.ts", "utf8");
    const css = readFileSync("src/styles.css", "utf8");
    assert.match(app, /let expandedCourseId: string \| null = null;/);
    assert.match(app, /const expanded = c\.id === expandedCourseId;/);
    assert.match(app, /expandedCourseId = id;/);
    assert.match(app, /Caddie Scout Book/);
    assert.match(app, /setup-stats-window">Last 10 rounds/);
    assert.doesNotMatch(app, /· Last 10 rounds/);
    assert.match(app, /Scoring avg/);
    assert.match(app, /Strokes gained vs goal/);
    assert.match(app, /Avg drive/);
    assert.match(app, /setup-stats-badge/);
    assert.match(app, /✓ Offline Ready/);
    assert.match(app, /offline-course/);
    assert.match(app, /\$\{esc\(teeShortName\(t\)\)\} Tees<\/b>/);
    assert.match(app, /Selected · \$\{esc\(teeShortName\(t\)\)\} Tees/);
    assert.match(app, /value\.toFixed\(1\)/);
    assert.match(css, /\.setup-screen \.course-card\.selected::before/);
    assert.doesNotMatch(app, /Offline maps · tap to cache this course/);
    assert.doesNotMatch(app, /EXAMPLE DATA/);
    assert.doesNotMatch(app, /SG vs Goal/);
    assert.match(css, /\.setup-screen \.brand h1 \{ margin: 0; font-size: 32px;/);
    assert.match(app, /brandWordmarkHtml/);
    assert.match(css, /\.setup-screen \.brand-wordmark/);
    assert.match(css, /\.setup-screen \.brand-mark \{ width: 80px; height: 80px;/);
    assert.match(css, /\.green-icon \{[\s\S]*top: 176px;/);
  });
});
