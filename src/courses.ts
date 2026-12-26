import type {
  CourseData,
  HoleData,
  HoleFeaturePoly,
  LatLng,
  TeeSet,
  VectorFeature,
  Waterway,
} from "./types";

type Pair = [number, number];

interface RawPoly {
  kind: string;
  centroid: Pair;
  polygon: Pair[];
}

interface RawHole {
  number: number;
  par: number;
  handicap: number;
  handicapWomen: number;
  yardages: Record<string, number>;
  parByTee?: Record<string, number>;
  parWomen?: number;
  parWomenByTee?: Record<string, number>;
  routingLine: Pair[];
  tees?: Array<{ center: Pair; polygon: Pair[] }>;
  teePoint: Pair;
  pin: Pair;
  greenPolygon: Pair[];
  greenCenter: Pair;
  greenFront: Pair;
  greenBack: Pair;
  greenDepthYards: number;
  fairways: RawPoly[];
  bunkers: RawPoly[];
  water: RawPoly[];
}

interface RawCourse {
  id: string;
  name: string;
  city: string;
  state: string;
  par: number;
  parWomen?: number;
  center: Pair;
  bounds: [Pair, Pair];
  teeSets: TeeSet[];
  holes: RawHole[];
  features: {
    features: Array<{
      properties?: {
        kind?: string;
        layout?: string;
        name?: string;
      };
      geometry: {
        type: string;
        coordinates: unknown;
      };
    }>;
  };
}

export interface RawFile {
  courses: RawCourse[];
  attribution: string;
}

const DISPLAY: Record<string, string> = {
  "reserve-spanos-park": "The Reserve at Spanos Park",
  "micke-grove": "Micke Grove Golf Links",
  "swenson-park": "Swenson Park Championship 18",
  "pala-mesa": "Pala Mesa Resort",
};

function latLng(p: Pair): LatLng {
  return { lat: p[0], lng: p[1] };
}
function geo(p: Pair): LatLng {
  return { lat: p[1], lng: p[0] };
}

function polyFeature(raw: RawPoly): HoleFeaturePoly {
  return {
    kind: raw.kind,
    centroid: latLng(raw.centroid),
    polygon: raw.polygon.map(latLng),
  };
}

function asPairs(coords: unknown): Pair[] {
  if (!Array.isArray(coords)) return [];
  return coords.filter(
    (c): c is Pair =>
      Array.isArray(c) && typeof c[0] === "number" && typeof c[1] === "number",
  );
}

function normalizeHole(h: RawHole): HoleData {
  return {
    number: h.number,
    par: h.par,
    handicap: h.handicap,
    handicapWomen: h.handicapWomen,
    yardages: h.yardages,
    parByTee: h.parByTee,
    parWomen: h.parWomen,
    parWomenByTee: h.parWomenByTee,
    routingLine: h.routingLine.map(latLng),
    tees: (h.tees ?? []).map((t) => ({
      center: latLng(t.center),
      polygon: (t.polygon ?? []).map(latLng),
    })),
    teePoint: latLng(h.teePoint),
    pin: latLng(h.pin),
    greenPolygon: h.greenPolygon.map(latLng),
    greenCenter: latLng(h.greenCenter),
    greenFront: latLng(h.greenFront),
    greenBack: latLng(h.greenBack),
    greenDepthYards: h.greenDepthYards,
    fairways: (h.fairways ?? []).map(polyFeature),
    bunkers: (h.bunkers ?? []).map(polyFeature),
    water: (h.water ?? []).map(polyFeature),
  };
}

function allowedLayout(layout: string | undefined): boolean {
  return layout === "championship18" || layout === "course" || layout == null;
}

function normalizeCourse(raw: RawCourse): CourseData {
  const waterways: Waterway[] = [];
  const waterPolygons: HoleFeaturePoly[] = [];
  const vectorFeatures: VectorFeature[] = [];

  for (const ft of raw.features.features) {
    const props = ft.properties ?? {};
    const layout = props.layout;
    if (!allowedLayout(layout)) continue;
    const kind = props.kind ?? "";
    const g = ft.geometry;
    if (g.type === "LineString") {
      const pts = asPairs(g.coordinates).map(geo);
      if (kind === "waterway") waterways.push({ name: props.name, points: pts });
      vectorFeatures.push({
        kind,
        layout: layout ?? "course",
        name: props.name,
        geometry: "line",
        rings: [pts],
      });
    } else if (g.type === "Polygon") {
      const ringsRaw = g.coordinates as unknown[];
      const rings = ringsRaw.map((r) => asPairs(r).map(geo));
      if (
        (kind === "water" ||
          kind === "water_hazard" ||
          kind === "lateral_water_hazard") &&
        rings[0]
      ) {
        const ring = rings[0];
        const centroid = ring[Math.floor(ring.length / 2)] ?? ring[0];
        waterPolygons.push({ kind, polygon: ring, centroid });
      }
      vectorFeatures.push({
        kind,
        layout: layout ?? "course",
        name: props.name,
        geometry: "polygon",
        rings,
      });
    } else if (g.type === "MultiPolygon") {
      const polys = g.coordinates as unknown[];
      for (const poly of polys) {
        const ringsRaw = poly as unknown[];
        const rings = ringsRaw.map((r) => asPairs(r).map(geo));
        vectorFeatures.push({
          kind,
          layout: layout ?? "course",
          name: props.name,
          geometry: "polygon",
          rings,
        });
      }
    } else if (g.type === "MultiLineString") {
      const lines = g.coordinates as unknown[];
      for (const line of lines) {
        vectorFeatures.push({
          kind,
          layout: layout ?? "course",
          name: props.name,
          geometry: "line",
          rings: [asPairs(line).map(geo)],
        });
      }
    }
  }

  const [sw, ne] = raw.bounds;
  return {
    id: raw.id,
    name: raw.name,
    displayName: DISPLAY[raw.id] ?? raw.name,
    city: raw.city,
    state: raw.state,
    par: raw.par,
    parWomen: raw.parWomen,
    center: latLng(raw.center),
    bounds: { south: sw[0], west: sw[1], north: ne[0], east: ne[1] },
    teeSets: raw.teeSets,
    holes: raw.holes.map(normalizeHole),
    waterways,
    waterPolygons,
    vectorFeatures,
  };
}

let cache: CourseData[] | null = null;
let attribution = "";

export function parseCourseFile(raw: RawFile): CourseData[] {
  attribution = raw.attribution;
  return raw.courses.map(normalizeCourse);
}

export async function loadCourses(): Promise<CourseData[]> {
  if (cache) return cache;
  const res = await fetch("./courses_data.json");
  if (!res.ok) throw new Error("Could not load course data");
  const raw = (await res.json()) as RawFile;
  cache = parseCourseFile(raw);
  return cache;
}

export function courseAttribution(): string {
  return attribution;
}

export function getCourse(courses: CourseData[], id: string): CourseData {
  const c = courses.find((x) => x.id === id);
  if (!c) throw new Error(`Unknown course ${id}`);
  return c;
}

export function getTee(course: CourseData, teeId: string): TeeSet {
  return course.teeSets.find((t) => t.id === teeId) ?? course.teeSets[0];
}

export function resolvePar(hole: HoleData, tee: TeeSet): number {
  if (tee.gender === "women") {
    const byTee = hole.parWomenByTee?.[tee.id];
    if (byTee != null) return byTee;
    if (hole.parWomen != null) return hole.parWomen;
  }
  const byTee = hole.parByTee?.[tee.id];
  if (byTee != null) return byTee;
  return hole.par;
}

export function resolveHandicap(hole: HoleData, tee: TeeSet): number {
  return tee.gender === "women" ? hole.handicapWomen : hole.handicap;
}

export function holeYardage(hole: HoleData, teeId: string): number {
  return hole.yardages[teeId] ?? hole.yardages[Object.keys(hole.yardages)[0]];
}

/**
 * Demo ball sits on the selected tee box. Boxes are ordered back-to-front by
 * distance to the green so Gold → Blue → White → Green follow tee-set yardage.
 */
export function selectedTeePoint(hole: HoleData, teeSets: TeeSet[], teeId: string): LatLng {
  const boxes = hole.tees
    .filter((box) => yardsToGreen(box.center, hole) > 60)
    .slice()
    .sort((a, b) => yardsToGreen(b.center, hole) - yardsToGreen(a.center, hole));
  if (!boxes.length) return hole.teePoint;
  const target = hole.yardages[teeId];
  if (target && target > 0) {
    return boxes
      .slice()
      .sort((a, b) => Math.abs(yardsToGreen(a.center, hole) - target) - Math.abs(yardsToGreen(b.center, hole) - target))[0].center;
  }
  const ranked = teeSets
    .slice()
    .sort((a, b) => (hole.yardages[b.id] ?? b.totalYardage) - (hole.yardages[a.id] ?? a.totalYardage));
  const idx = Math.max(0, ranked.findIndex((t) => t.id === teeId));
  if (boxes.length === ranked.length) return boxes[Math.min(idx, boxes.length - 1)].center;
  if (ranked.length <= 1) return boxes[0].center;
  const mapped = Math.round((idx * (boxes.length - 1)) / (ranked.length - 1));
  return boxes[Math.max(0, Math.min(boxes.length - 1, mapped))].center;
}

function yardsToGreen(p: LatLng, hole: HoleData): number {
  const n = (hole.greenCenter.lat - p.lat) * 111320;
  const e = (hole.greenCenter.lng - p.lng) * 111320 * Math.cos((p.lat * Math.PI) / 180);
  return Math.hypot(n, e) * 1.0936133;
}

export function teeShortName(tee: TeeSet): string {
  if (tee.id === "burgundy") return "Burg.";
  if (tee.id === "gold") return "Gold";
  if (tee.id === "blue") return "Blue";
  if (tee.id === "white") return "White";
  if (tee.id === "green") return "Green";
  if (tee.id === "combo") return "Combo";
  if (tee.id === "red") return "Red";
  if (tee.id === "black") return "Black";
  if (tee.id === "bronze") return "Bronze";
  if (tee.id === "silver") return "Silver";
  if (tee.id === "tournament") return "Tourn";
  return tee.name;
}

export function teeDotColor(tee: TeeSet): string {
  const map: Record<string, string> = {
    gold: "#F5B73B",
    blue: "#3B82F6",
    white: "#E5E7EB",
    green: "#22C55E",
    combo: "#60A5FA",
    red: "#F87171",
    black: "#111827",
    burgundy: "#9F1239",
    bronze: "#B45309",
    silver: "#C5CED6",
    tournament: "#111827",
  };
  return map[tee.color] ?? map[tee.id] ?? "#8FA3B8";
}
