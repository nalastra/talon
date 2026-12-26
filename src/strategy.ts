import { bearingDeg, destination, pointInPolygon, yardsBetween } from "./geo";
import { expectedStrokes } from "./sg";
import type { Club, HoleData, LatLng, SgBenchmark } from "./types";

export interface StrategyOption {
  club: string;
  yards: number;
  leave: number;
  fairwayPct: number | null;
  hazardPct: number | null;
  greenPct: number | null;
  expected: number;
  line: string;
  note: string;
}

function mapped(hole: HoleData): boolean {
  return hole.fairways.length > 0 || hole.bunkers.length > 0 || hole.water.length > 0 || hole.greenPolygon.length > 2;
}

function sampleFootprint(origin: LatLng, bearing: number, yards: number, spread: number): LatLng[] {
  const points: LatLng[] = [];
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      const along = yards + j * spread * 0.35;
      const side = i * spread * 0.28;
      const forward = destination(origin, bearing, along / 1.0936133);
      points.push(destination(forward, bearing + 90, side / 1.0936133));
    }
  }
  return points;
}

function share(points: LatLng[], polys: Array<{ polygon: LatLng[] }>): number {
  if (!points.length || !polys.length) return 0;
  const hits = points.filter((point) => polys.some((poly) => pointInPolygon(point, poly.polygon))).length;
  return Math.round((hits / points.length) * 100);
}

export function holeMapped(hole: HoleData): boolean {
  return mapped(hole) && (hole.bunkers.length > 0 || hole.water.length > 0 || hole.fairways.length > 0);
}

export function teeOptions(hole: HoleData, tee: LatLng, clubs: Club[], benchmark: SgBenchmark): StrategyOption[] {
  const pin = hole.pin;
  const total = yardsBetween(tee, pin);
  const bearing = bearingDeg(tee, pin);
  const bag = clubs.filter((club) => club.carry > 0 && club.name.toLowerCase() !== "pt");
  const par3 = hole.par === 3;
  const candidates = par3
    ? bag
        .filter((club) => !/^(dr|driver)$/i.test(club.name))
        .slice()
        .sort((a, b) => Math.abs(a.carry - total) - Math.abs(b.carry - total))
        .slice(0, 4)
    : bag.slice(0, 4);
  const showPct = holeMapped(hole);
  return candidates.map((club) => {
    const yards = par3 ? Math.min(club.carry, total) : Math.min(club.carry, Math.max(80, total - 40));
    const landing = destination(tee, bearing, yards / 1.0936133);
    const leave = par3 ? Math.max(0, total - club.carry) : yardsBetween(landing, pin);
    const footprint = sampleFootprint(tee, bearing, yards, 18);
    const fairwayPct = showPct ? share(footprint, hole.fairways) : null;
    const hazardPct = showPct ? share(footprint, [...hole.bunkers, ...hole.water]) : null;
    const greenPct = par3 && showPct && hole.greenPolygon.length > 2 ? share(footprint, [{ polygon: hole.greenPolygon }]) : null;
    const expected = par3
      ? 1 + expectedStrokes(Math.max(8, leave || 12), leave < 12 ? "green" : "fairway", benchmark, leave < 12 ? 18 : undefined)
      : 1 + expectedStrokes(leave, "fairway", benchmark);
    return {
      club: club.name,
      yards: Math.round(yards),
      leave: Math.round(leave),
      fairwayPct,
      hazardPct,
      greenPct,
      expected: Math.round(expected * 100) / 100,
      line: par3
        ? hazardPct && hazardPct >= 18 ? "Favor the safe side" : "Center green"
        : hazardPct && hazardPct >= 18 ? "Favor the safe side" : "Center fairway",
      note: showPct
        ? par3
          ? `${club.name} plays to about ${Math.round(club.carry)} yd.`
          : `${club.name} leaves about ${Math.round(leave)} yd.`
        : "Hazard percentages stay hidden until this hole has mapped bunkers or water.",
    };
  }).sort((a, b) => a.expected - b.expected);
}

export function approachOptions(
  from: LatLng,
  hole: HoleData,
  clubs: Club[],
  benchmark: SgBenchmark,
  playsYards: number,
): StrategyOption[] {
  const showPct = holeMapped(hole);
  const ranked = clubs
    .filter((club) => club.carry > 0 && club.name.toLowerCase() !== "pt")
    .map((club) => ({ club, gap: Math.abs(club.carry - playsYards) }))
    .sort((a, b) => a.gap - b.gap)
    .slice(0, 3);
  const bearing = bearingDeg(from, hole.pin);
  return ranked.map((item, index) => {
    const leave = Math.abs(playsYards - item.club.carry);
    const aimYards = item.club.carry + 6 >= playsYards ? playsYards : item.club.carry;
    const footprint = sampleFootprint(from, bearing, aimYards, 12);
    const greenPct = showPct && hole.greenPolygon.length > 2
      ? share(footprint, [{ polygon: hole.greenPolygon }])
      : null;
    const hazardPct = showPct ? share(footprint, [...hole.bunkers, ...hole.water]) : null;
    const expected = 1 + expectedStrokes(Math.max(8, leave || 12), leave < 8 ? "green" : "fairway", benchmark, leave < 8 ? 18 : undefined);
    return {
      club: item.club.name,
      yards: Math.round(item.club.carry),
      leave: Math.round(leave),
      fairwayPct: null,
      hazardPct,
      greenPct,
      expected: Math.round((expected + index * 0.04) * 100) / 100,
      line: index === 0 ? "Center green" : index === 1 ? "Attack flag" : "Front edge safe",
      note: showPct ? `${item.club.name} from ${Math.round(playsYards)} yd.` : "Dispersion stays visible. Hazard percentages need mapped polygons.",
    };
  });
}
