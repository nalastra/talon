import { expectedStrokes } from "./sg";
import type { Lie, SgBenchmark } from "./types";

export const SG_TIERS: SgBenchmark[] = ["pga", "0", "5", "10", "15", "20"];
export const SG_LIES: Lie[] = ["tee", "fairway", "rough", "sand", "recovery", "green"];

export interface SgLookupTable {
  tier: SgBenchmark;
  lie: Lie;
  unit: "yards" | "feet";
  rows: Array<[number, number]>;
}

function distances(lie: Lie): number[] {
  if (lie === "green") return [1, 2, 3, 4, 5, 6, 7, 8, 10, 15, 20, 25, 30, 40, 50, 60, 90];
  if (lie === "tee") return [100, 140, 160, 180, 200, 240, 280, 320, 360, 400, 440, 480, 520, 560];
  return [10, 20, 30, 40, 50, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300];
}

/** Bundled static expected-strokes tables. Built once from the Broadie-style curves plus handicap tier. */
export const SG_LOOKUP: SgLookupTable[] = SG_TIERS.flatMap((tier) =>
  SG_LIES.map((lie) => ({
    tier,
    lie,
    unit: lie === "green" ? "feet" : "yards",
    rows: distances(lie).map((distance) => [
      distance,
      lie === "green"
        ? expectedStrokes(distance / 3, "green", tier, distance)
        : expectedStrokes(distance, lie, tier),
    ] as [number, number]),
  })),
);

export function lookupExpected(tier: SgBenchmark, lie: Lie, distance: number): number {
  const table = SG_LOOKUP.find((item) => item.tier === tier && item.lie === lie);
  if (!table) return expectedStrokes(distance, lie, tier);
  const rows = table.rows;
  if (distance <= rows[0][0]) return rows[0][1];
  const last = rows[rows.length - 1];
  if (distance >= last[0]) return last[1];
  for (let i = 1; i < rows.length; i++) {
    if (distance <= rows[i][0]) {
      const [x0, y0] = rows[i - 1];
      const [x1, y1] = rows[i];
      const t = (distance - x0) / (x1 - x0);
      return y0 + (y1 - y0) * t;
    }
  }
  return last[1];
}

export function tierLabel(tier: SgBenchmark): string {
  if (tier === "pga") return "PGA";
  if (tier === "0") return "Scratch";
  return `${tier} HCP`;
}
