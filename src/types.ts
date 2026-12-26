export type LatLng = { lat: number; lng: number };

export type Lie =
  | "tee"
  | "fairway"
  | "rough"
  | "sand"
  | "green"
  | "water"
  | "recovery";

export type Units = "yards" | "meters";
export type RoundMode = "live" | "demo";
export type MapMode = "sat" | "vec";
export type SgBenchmark = "pga" | "0" | "5" | "10" | "15" | "20";

export type Screen =
  | "setup"
  | "settings"
  | "hole"
  | "scorecard"
  | "rounds"
  | "playback"
  | "builder"
  | "edit"
  | "green"
  | "shots"
  | "start"
  | "scout"
  | "profiles"
  | "books"
  | "career"
  | "bag"
  | "club"
  | "gameplan"
  | "strategy";

export interface TeeSet {
  id: string;
  name: string;
  color: string;
  gender: "men" | "women";
  totalYardage: number;
  rating: number;
  slope: number;
}

export interface HoleFeaturePoly {
  kind: string;
  polygon: LatLng[];
  centroid: LatLng;
}

export interface Waterway {
  name?: string;
  points: LatLng[];
}

export interface TeeBox {
  center: LatLng;
  polygon: LatLng[];
}

export interface HoleData {
  number: number;
  par: number;
  handicap: number;
  handicapWomen: number;
  yardages: Record<string, number>;
  parByTee?: Record<string, number>;
  parWomen?: number;
  parWomenByTee?: Record<string, number>;
  routingLine: LatLng[];
  tees: TeeBox[];
  teePoint: LatLng;
  pin: LatLng;
  greenPolygon: LatLng[];
  greenCenter: LatLng;
  greenFront: LatLng;
  greenBack: LatLng;
  greenDepthYards: number;
  fairways: HoleFeaturePoly[];
  bunkers: HoleFeaturePoly[];
  water: HoleFeaturePoly[];
}

export interface CourseData {
  id: string;
  name: string;
  displayName: string;
  city: string;
  state: string;
  par: number;
  parWomen?: number;
  center: LatLng;
  bounds: { south: number; west: number; north: number; east: number };
  teeSets: TeeSet[];
  holes: HoleData[];
  waterways: Waterway[];
  waterPolygons: HoleFeaturePoly[];
  vectorFeatures: VectorFeature[];
}

export interface VectorFeature {
  kind: string;
  layout: string;
  name?: string;
  geometry: "polygon" | "line";
  rings: LatLng[][];
}

export interface Club {
  id: string;
  name: string;
  carry: number;
}

export interface Shot {
  id: string;
  hole: number;
  index: number;
  start: LatLng;
  end: LatLng;
  club: string;
  lie: Lie;
  endLie: Lie;
  distanceYards: number;
  startToPin: number;
  putt?: boolean;
  proximityFt?: number;
  penalty?: number;
  /** Original GPS lock, used by Reset to GPS on the edit screen. */
  origin?: LatLng;
  /** When true, shot editing keeps the golfer's chosen lie instead of re-detecting it. */
  lieLocked?: boolean;
}

export type FairwayResult = "" | "L" | "Hit" | "R";

export interface HoleCard {
  strokes: number;
  putts: number;
  penalties: number;
  fairway: FairwayResult;
  gir: boolean | null;
  strokesManual: boolean;
  puttsManual: boolean;
  penaltiesManual: boolean;
  fairwayManual: boolean;
  girManual: boolean;
  saved: boolean;
}

export interface HoleScore {
  number: number;
  par: number;
  shots: Shot[];
  putts: number;
  pin: LatLng;
  holed: boolean;
  /** Strokes on this hole count in the running score after leaving it. The hole stays open for more shots. */
  counted?: boolean;
  card?: HoleCard;
}

export interface Round {
  id: string;
  courseId: string;
  teeId: string;
  mode: RoundMode;
  startedAt: number;
  finishedAt?: number;
  status?: "active" | "completed";
  currentHole: number;
  holes: HoleScore[];
  sample?: boolean;
  label?: string;
  profileId?: string | null;
  bookId?: string | null;
  caddieHud?: boolean;
  tournamentLegal?: boolean;
}

export interface Settings {
  tournamentMode: boolean;
  sgBenchmark: SgBenchmark;
  units: Units;
  clubs: Club[];
  mapMode: MapMode;
  playsLike: boolean;
  testMode: boolean;
}

export interface WindReading {
  speedMph: number;
  directionFromDeg: number;
  fetchedAt: number;
}

export interface GpsFix {
  lat: number;
  lng: number;
  accuracy: number;
  at: number;
}

export const DEFAULT_CLUBS: Club[] = [
  { id: "dr", name: "Dr", carry: 254 },
  { id: "3w", name: "3W", carry: 230 },
  { id: "5w", name: "5W", carry: 210 },
  { id: "4i", name: "4i", carry: 190 },
  { id: "5i", name: "5i", carry: 180 },
  { id: "6i", name: "6i", carry: 170 },
  { id: "7i", name: "7i", carry: 161 },
  { id: "8i", name: "8i", carry: 150 },
  { id: "9i", name: "9i", carry: 138 },
  { id: "pw", name: "PW", carry: 126 },
  { id: "gw", name: "GW", carry: 110 },
  { id: "sw", name: "SW", carry: 92 },
  { id: "lw", name: "LW", carry: 70 },
  { id: "pt", name: "Pt", carry: 0 },
];
