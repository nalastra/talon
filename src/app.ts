import {
  courseAttribution,
  getCourse,
  getTee,
  holeYardage,
  loadCourses,
  resolvePar,
  selectedTeePoint,
  teeDotColor,
  teeShortName,
} from "./courses";
import { clubMark } from "./clubMark";
import { recalculateHoleAndRound, recalculateRound } from "./roundRecalc";
import { fairwayMissLayout, fairwayMissMarks, fairwayPlotY, fairwayScale, girPlotLayout, girPlotPoint, lagDotPx, lagInBucket, lagLeaveCallout, lagLeaveSummary, lagPlotLayout, spreadFairwayDots, spreadRadialMarks, SHOT_LAND_MS, SHOT_LEAD_MS, type LagBucket } from "./dispersionPlot";
import { buildHighlightReel, highlightAdvanceStillArmed, type HighlightShot } from "./highlights";
import { liveClubTapLogsAtGps, mapPlacementArmed } from "./liveShot";
import { clampPuttToPolygon, manualPuttSpot, nextManualPuttFeet, puttFeetFromPin } from "./puttPlace";
import { applySavedCard, scoreBadge as holeScoreBadge, syncHoleCard } from "./holeCard";
import { golferMenuStats, scoredRoundTotals } from "./roundStats";
import talonMarkUrl from "../public/talon-mark-tight.png?inline";
import {
  bearingDeg,
  destination,
  detectLie,
  formatYards,
  frontMiddleBack,
  lieLabel,
  nearestPointOnPolygon,
  playsLikeYards,
  pointInPolygon,
  classifyGreenMiss,
  lateralMissSide,
  pinFitsHole,
  suggestClub,
  unitSuffix,
  windRelativeLabel,
  yardsBetween,
} from "./geo";
import { HoleMap, type TracerShot, type TracerState } from "./map/holeMap";
import { placePinCard, type ScreenBox } from "./pinCallout";
import { keyboardOpen, lockComposerViewport } from "./keyboard";
import { dropPinAtTarget, scoutPinYards, seedScoutTarget } from "./scoutMode";
import { buildSampleReserveBook, SAMPLE_BOOK_NAME, SAMPLE_COURSE_ID } from "./sampleBook";
import { insertSwingBeforePutts } from "./shotOrder";
import {
  formatMb,
  getCacheStatus,
  onCacheStatus,
  precacheCourses,
  refreshCacheStatus,
  registerServiceWorker,
  type CacheStatus,
} from "./offline";
import {
  buildRoundAnalytics,
  findShot,
  pluralize,
  shotDistanceLabel,
  shotProximityLabel,
  signedSg,
  type RoundAnalytics,
} from "./roundAnalytics";
import { buildSampleRound } from "./sample";
import { benchmarkLabel, strokesGainedRound } from "./sg";
import {
  loadActiveRound,
  loadPrefs,
  loadRounds,
  loadSettings,
  saveActiveRound,
  savePrefs,
  saveRounds,
  saveSettings,
  type Prefs,
} from "./state";
import {
  bagForProfile,
  createProfile,
  loadLastProfileId,
  loadProfiles,
  profileById,
  roundProfileId,
  saveLastProfileId,
  saveProfiles,
  type PlayerProfile,
} from "./profiles";
import {
  chooseClub,
  chooseSource,
  chooseSpot,
  emptyDraft,
  shotDraftReady,
  type ShotDraft,
  type ShotSource,
} from "./shotFlow";
import {
  booksForCourse,
  createBook,
  duplicateBook,
  encodeShareHash,
  forgetBook,
  holesCovered,
  importSharedBook,
  labelSides,
  loadBooks,
  loadStartPrefs,
  pinChipLabel,
  pinCount,
  planFor,
  saveBooks,
  saveStartPrefs,
  selectedBookId,
  sharePayload,
  suggestedCaddieHud,
  type BookPin,
  type FairwayMiss,
  type GreenMiss,
  type PinKind,
  type YardageBook,
} from "./yardageBook";
import type {
  CourseData,
  GpsFix,
  HoleData,
  HoleScore,
  LatLng,
  Round,
  Screen,
  Settings,
  SgBenchmark,
  Shot,
  WindReading,
} from "./types";
import { fetchWind, windArrow } from "./wind";

const GEAR = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>`;
const GREEN_ICON = `<svg viewBox="0 0 48 48" width="28" height="28" aria-hidden="true"><path d="M18 38V11" stroke="#FFE14A" stroke-width="3.2" stroke-linecap="round"/><path d="M18 11h17l-4.2 6.2L35 23.4H18z" fill="#FFE14A"/></svg>`;
const PLAN_ICON = `<svg class="plan-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h9a2 2 0 0 1 2 2v14l-3-1.6L13 20l-3-1.6L7 20V6a2 2 0 0 1 1-2z"/><path d="M10 9h6M10 13h6"/></svg>`;
const GEAR_ICO = {
  rename: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4l11-11-4-4L4 16v4z"/><path d="M13 7l4 4"/></svg>`,
  share: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V5"/><path d="M8 8l4-4 4 4"/><path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/></svg>`,
  dup: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 16V6a2 2 0 0 1 2-2h10"/></svg>`,
  book: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 0-3 3V5z"/><path d="M5 19a3 3 0 0 1 3-3h11"/></svg>`,
  import: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="M8 11l4 4 4-4"/><path d="M5 19h14"/></svg>`,
  sheet: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M9 10v9"/></svg>`,
  map: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5 4 7v12l5-2 6 2 5-2V5l-5 2-6-2z"/><path d="M9 5v12M15 7v12"/></svg>`,
};

let courses: CourseData[] = [];
let settings: Settings = loadSettings();
let prefs: Prefs = loadPrefs();
let rounds: Round[] = [];
let active: Round | null = null;
let screen: Screen = "setup";
let cacheStatus: CacheStatus = getCacheStatus();
let wind: WindReading | null = null;
let gps: GpsFix | null = null;
let gpsError = "";
let gpsWatch: number | null = null;
let lastFixAt = 0;
let map: HoleMap | null = null;
let player: LatLng | null = null;
let target: LatLng | null = null;
let pinOverride: LatLng | null = null;
let approachTarget: LatLng | null = null;
let roundSheet = false;
let confirmDialog: {
  title: string;
  body: string;
  action: string;
  tone: "go" | "danger";
  onConfirm: () => void;
} | null = null;
let greenNeedsFit = true;
let toastTimer = 0;
let clubPicker = false;
let userPickedClub: string | null = null;
let roundEdit = false;
let roundView = false;
let clubSheetOpen = false;
let viewEditReturn = false;
let selectedPutt = -1;
let gpsStale = false;
let gpsStaleTimer = 0;
let greenGpsNote = "";
let selectedShotId: string | null = null;
let moveShotId: string | null = null;
let shotAdjustSnap = false;
let shotEditorOpen = false;
let shotsHole = 1;
let scoreTab: "front" | "back" | "all" = "front";
let greenPutts: LatLng[] = [];
let holePicker = false;
let holeEdit = false;
let placeShot = false;
let placeFocus = false;
let editReturn: "scorecard" | "playback" | "shots" | null = null;
let playbackHole = 18;
let playbackRound: Round | null = null;
let replaySpeed = 1;
let replayRaf = 0;
let tracerOpen = false;
let tracerHole = 1;
let tracerShot = 0;
let tracerT = 0;
let tracerLanded = 0;
let tracerPulse = 0;
let tracerPhase: "overview" | "fly" | "pause" | "zoom" | "reveal" | "badge" | "done" = "fly";
let tracerZoom = 0;
let tracerPlaying = false;
let tracerPicker = false;
let tracerRaf = 0;
let tracerLast = 0;
let tracerHold = 0;
let tracerShots: TracerShot[] = [];
let tracerEpoch = 0;
let summarySheet: "fwy" | "gir" | "putts" | "drive" | "sg" | null = null;
let plotExpand: "fwy" | "gir" | "lag" | null = null;
let plotDetail = "";
let lagBucket: LagBucket = "all";
let lagCallout = "";
let singleShotReveal = 0;
let highlightQueue: HighlightShot[] = [];
let highlightCursor = 0;
let highlightAdvance = 0;
let highlightAdvanceGen = 0;
let singleShot: {
  shotId: string;
  hole: number;
  returnSheet: "fwy" | "gir" | "putts" | "drive" | "sg" | null;
  badge: string;
  phase: "pre_flight" | "animating" | "held";
  t: number;
  beatMs: number;
  resultVisible: boolean;
} | null = null;
let singleShotRaf = 0;
let singleShotBorn = 0;
let builderHole = 1;
let builderShots: LatLng[] = [];
let books: YardageBook[] = [];
let profiles: PlayerProfile[] = [];
let startPrefs = loadStartPrefs();
let roundsProfileFilter = "all";
let shotSheet = false;
let shotDraft: ShotDraft = emptyDraft("gps");
let shotWaitMap = false;
let undoShot: { hole: number; id: string; club: string } | null = null;
let planOpen = false;
let pinPopover: string | null = null;
let scoutHole = 1;
let scoutBookId: string | null = null;
let scoutTool: "pin" | "plan" | "books" | "menu" = "pin";
let scoutKind: PinKind = "carry";
let scoutNote = "";
let scoutTarget: LatLng | null = null;
let scoutTargetHole = 0;
let scoutEditId: string | null = null;
let scoutMenu: "root" | "holes" | "sheet" | null = null;
let scoutImportOpen = false;
let holeScoreOpen = false;
let scoutComposer: "plan" | "pin" | "rename" | null = null;
let scoutGear = false;
let booksFrom: "setup" | "round" = "setup";
let newBookDraft: { courseId: string; name: string } | null = null;
let scoutSheet: "auto" | "up" | "down" = "auto";
let restoreCamera: { center: LatLng; scale: number; rotation: number } | null = null;
let skipNextHoleFit = false;
let profileEditId: string | null = null;
let startProfileId: string | null = null;
let menuProfileId: string | null = null;
let expandedCourseId: string | null = null;
let startBookId: string | null = null;
let startCaddie = false;
let startTournament = false;
let holdTimer = 0;
let holdStart = 0;

const app = () => document.getElementById("app")!;

function course(): CourseData {
  const id = screen === "scout" ? activeBook()?.courseId ?? prefs.courseId : active?.courseId ?? prefs.courseId;
  return getCourse(courses, id);
}
function tee() {
  return getTee(course(), active?.teeId ?? prefs.teeId);
}
function holeData(n = active?.currentHole ?? 1) {
  return course().holes[n - 1];
}
function currentPin(): LatLng {
  const hole = holeData();
  const stored = pinOverride ?? active?.holes[(active.currentHole ?? 1) - 1]?.pin ?? hole.pin;
  if (pinFitsHole(stored, hole)) return stored;
  if (pinFitsHole(hole.pin, hole)) return hole.pin;
  return hole.greenCenter;
}

function repairRoundPins(round: Round): void {
  const c = getCourse(courses, round.courseId);
  for (const hs of round.holes) {
    const hole = c.holes[hs.number - 1];
    if (!hole || pinFitsHole(hs.pin, hole)) continue;
    hs.pin = pinFitsHole(hole.pin, hole) ? { ...hole.pin } : { ...hole.greenCenter };
  }
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

function persist(): void {
  saveSettings(settings);
  savePrefs({ ...prefs, screen, playbackHole, playbackRoundId: playbackRound?.id ?? null });
  saveActiveRound(active && !active.finishedAt ? active : null);
  if (active) {
    const idx = rounds.findIndex((round) => round.id === active!.id);
    if (idx >= 0) rounds[idx] = active;
  }
  saveRounds(rounds);
  saveBooks(books);
  saveProfiles(profiles);
  saveStartPrefs(startPrefs);
}

function tournamentOn(): boolean {
  if (active && active.tournamentLegal != null) return Boolean(active.tournamentLegal);
  return settings.tournamentMode;
}

function caddieOn(): boolean {
  return Boolean(active?.caddieHud) && !viewOnly() && !roundEdit && !holeEdit;
}

function seedCaddieTarget(): void {
  if (target || !player || viewOnly() || roundEdit || holeEdit) return;
  const pin = currentPin();
  const total = yardsBetween(player, pin);
  if (total < 40) return;
  const carry = Math.min(165, Math.max(40, total - 30));
  target = destination(player, bearingDeg(player, pin), carry);
}

function activeBook(): YardageBook | null {
  const id = screen === "scout" ? scoutBookId : active?.bookId;
  return books.find((book) => book.id === id) ?? null;
}

function resetLagState(): void {
  lagBucket = "all";
  lagCallout = "";
}

function toast(msg: string): void {
  document.querySelector(".toast")?.remove();
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  document.body.appendChild(el);
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.remove(), 2000);
}

function holeLocked(h: HoleScore, round: Round): boolean {
  return Boolean(round.finishedAt) || h.holed;
}

function scoreToPar(round: Round, through = 18): number {
  let diff = 0;
  for (const h of round.holes) {
    if (h.number > through) break;
    if (!holeLocked(h, round)) continue;
    const strokes = holeStrokes(h);
    if (strokes > 0) diff += strokes - h.par;
  }
  return diff;
}

function liveGpsActive(): boolean {
  return Boolean(active && active.mode === "live" && !active.finishedAt && !roundEdit);
}

function clearClubOverride(): void {
  userPickedClub = null;
}

function suggestedClubNow(): string {
  if (!active) return "7i";
  const lie = player ? detectLie(player, holeData(), course()) : "tee";
  const remain = player ? yardsBetween(player, currentPin()) : 150;
  const first = swingsOf(active.holes[active.currentHole - 1]).length === 0;
  const holeScore = active.holes[active.currentHole - 1];
  const bag = bagClubs();
  return (first || lie === "tee") && holeScore ? suggestedTeeClub(holeScore) : suggestClub(remain, bag, lie);
}

function clubToLog(): string {
  if (userPickedClub) return userPickedClub;
  if (tournamentOn()) return bagClubs()[0]?.name ?? "7i";
  return suggestedClubNow();
}

function formatRel(n: number): string {
  if (n === 0) return "E";
  return n > 0 ? `+${n}` : `${n}`;
}

function holeStrokes(h: HoleScore): number {
  if (h.card?.saved) return Math.max(0, h.card.strokes);
  const penalties = h.shots.reduce((a, s) => a + (s.penalty ?? 0), 0);
  return h.shots.filter((s) => !s.putt).length + h.putts + penalties;
}

function teeSpot(h = holeData()): LatLng {
  return selectedTeePoint(h, course().teeSets, active?.teeId ?? prefs.teeId);
}


function swingsOf(h: HoleScore): Shot[] {
  return h.shots.filter((s) => !s.putt);
}

function renumberHole(h: HoleScore): void {
  let n = 1;
  for (const shot of swingsOf(h)) {
    shot.index = n;
    n += 1 + (shot.penalty ?? 0);
  }
  if (active) recalculateHoleAndRound(active, h.number - 1, course());
  else relinkShots(h);
}

function brandMarkHtml(size: number, className = ""): string {
  const cls = className ? ` class="${className}"` : "";
  return `<img${cls} src="${talonMarkUrl}" width="${size}" height="${size}" alt="" decoding="sync" data-brand-mark />`;
}

function bindBrandMarks(root: ParentNode = document): void {
  root.querySelectorAll<HTMLImageElement>("[data-brand-mark]").forEach((img) => {
    img.addEventListener("error", () => {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 54 54");
      svg.setAttribute("width", img.getAttribute("width") || "54");
      svg.setAttribute("height", img.getAttribute("height") || "54");
      svg.setAttribute("aria-hidden", "true");
      if (img.className) svg.setAttribute("class", img.className);
      svg.innerHTML = `<rect width="54" height="54" rx="12" fill="#0d131a"/><path d="M14 34c8-16 18-22 28-24-6 8-8 16-8 24 6-2 12-2 16 2-10 2-18 8-22 16-2-8-8-14-14-18z" fill="#2dd4bf"/>`;
      img.replaceWith(svg);
    }, { once: true });
  });
}

function viewOnly(): boolean {
  return roundView && !roundEdit;
}

function puttLanding(h: HoleScore): LatLng | null {
  const firstPutt = h.shots.find((s) => s.putt);
  if (firstPutt) return firstPutt.start;
  if (h.putts > 0) return h.pin;
  return null;
}

function relinkShots(h: HoleScore): void {
  const swings = swingsOf(h);
  swings.forEach((shot, i) => {
    const next = swings[i + 1];
    if (!next) {
      const land = puttLanding(h);
      if (land) {
        shot.end = { ...land };
        shot.distanceYards = yardsBetween(shot.start, land);
        shot.endLie = "green";
        return;
      }
      shot.end = { ...shot.start };
      shot.distanceYards = 0;
      return;
    }
    shot.end = { ...next.start };
    shot.distanceYards = yardsBetween(shot.start, next.start);
    shot.endLie = next.lie;
  });
}

function holeShotTotal(h: HoleScore): number {
  return swingsOf(h).reduce((sum, shot) => sum + 1 + (shot.penalty ?? 0), 0);
}

function puttCountLabel(count: number): string {
  return `${count} ${count === 1 ? "PUTT" : "PUTTS"}`;
}

function samePuttSpot(a: LatLng, b: LatLng): boolean {
  return (a.lat === b.lat && a.lng === b.lng) || yardsBetween(a, b) < 0.05;
}

function yardsOffGreen(point: LatLng): number {
  const hole = holeData();
  if (pointInPolygon(point, hole.greenPolygon)) return 0;
  return yardsBetween(point, nearestPointOnPolygon(point, hole.greenPolygon));
}

function clampPuttToGreen(point: LatLng): LatLng {
  return clampPuttToPolygon(point, holeData().greenPolygon);
}

function defaultPuttSpot(existing: LatLng[]): LatLng {
  const pin = currentPin();
  const hole = holeData();
  const back = (bearingDeg(hole.teePoint, pin) + 180) % 360;
  for (let i = 0; i < 10; i++) {
    const spot = clampPuttToGreen(destination(pin, back + i * 28, 5 + (i % 4) * 1.4));
    if (!existing.some((p) => samePuttSpot(p, spot))) return spot;
  }
  return clampPuttToGreen(destination(pin, back + 90, 3));
}

function nextPuttSpot(existing: LatLng[]): LatLng {
  if (liveGpsActive() && gps && liveFixUsable()) {
    if (screen === "green") return { lat: gps.lat, lng: gps.lng };
    if (yardsOffGreen(gps) <= 15) return clampPuttToGreen(gps);
  }
  if (screen === "green" && !roundEdit) {
    const aimed = map?.getApproachTarget() ?? approachTarget;
    if (aimed && yardsOffGreen(aimed) <= 15) return { ...aimed };
  }
  const at = map?.getPlayer() ?? player;
  const realGps = active?.mode === "live" && gps != null;
  if (realGps && at && yardsOffGreen(at) <= 15) {
    const spot = clampPuttToGreen(at);
    if (!existing.some((p) => samePuttSpot(p, spot))) return spot;
  }
  if (active?.mode === "demo" && at && yardsOffGreen(at) <= 15) {
    const spot = clampPuttToGreen(at);
    if (!existing.some((p) => samePuttSpot(p, spot))) return spot;
  }
  return defaultPuttSpot(existing);
}

function loggedPutts(hs: HoleScore): Shot[] {
  return hs.shots.filter((s) => s.putt);
}

function relinkPuttShots(hs: HoleScore): void {
  const pin = hs.pin;
  const putts = loggedPutts(hs);
  putts.forEach((shot, i) => {
    const next = putts[i + 1]?.start ?? pin;
    shot.end = { ...next };
    shot.distanceYards = yardsBetween(shot.start, next);
    shot.startToPin = yardsBetween(shot.start, pin);
    shot.proximityFt = Math.max(1, Math.round(yardsBetween(shot.start, pin) * 3));
  });
  relinkShots(hs);
}

function writePuttShot(hs: HoleScore, start: LatLng): void {
  const pin = hs.pin;
  hs.shots.push({
    id: uid(),
    hole: hs.number,
    index: swingsOf(hs).length + loggedPutts(hs).length + 1,
    start: { ...start },
    end: { ...pin },
    club: "Pt",
    lie: "green",
    endLie: "green",
    distanceYards: yardsBetween(start, pin),
    startToPin: yardsBetween(start, pin),
    putt: true,
    proximityFt: Math.max(1, Math.round(yardsBetween(start, pin) * 3)),
  });
  relinkPuttShots(hs);
}

function materializeMissingPutts(hs: HoleScore): void {
  while (loggedPutts(hs).length < hs.putts) {
    writePuttShot(hs, nextPuttSpot(loggedPutts(hs).map((s) => s.start)));
  }
}

function clubLabel(name: string): string {
  return name;
}

function esc(value: string | number): string {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function bagClubs() {
  const profileId = active?.profileId ?? startProfileId;
  return bagForProfile(profiles, profileId, settings.clubs);
}

function viewportHeight(): number {
  if (keyboardOpen()) {
    return Math.max(window.innerHeight, document.documentElement.clientHeight, 1);
  }
  const visual = window.visualViewport;
  if (visual && visual.height > 1) return Math.max(1, visual.height + visual.offsetTop);
  return Math.max(window.innerHeight, document.documentElement.clientHeight, 1);
}

function lockViewport(): void {
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
  const viewH = viewportHeight();
  if (!(viewH > 1)) return;
  const px = `${Math.round(viewH)}px`;
  document.documentElement.style.height = px;
  document.body.style.height = px;
  const root = document.getElementById("app");
  if (root) root.style.height = px;
}

window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (confirmDialog) {
    e.preventDefault();
    dismissConfirm();
    return;
  }
  if (singleShot) {
    e.preventDefault();
    closeSingleShot();
    return;
  }
  if (summarySheet) {
    e.preventDefault();
    closeSummarySheet();
    return;
  }
  if (roundSheet) {
    e.preventDefault();
    closeRoundSheet();
  }
});

export async function boot(): Promise<void> {
  courses = await loadCourses();
  settings = loadSettings();
  prefs = loadPrefs();
  rounds = loadRounds();
  books = loadBooks();
  profiles = loadProfiles();
  menuProfileId = loadLastProfileId();
  startPrefs = loadStartPrefs();
  importHashBook();
  if (!rounds.some((r) => r.id === "sample-reserve-blue-v5")) {
    rounds = rounds.filter((r) => !r.sample);
    rounds.unshift(buildSampleRound(courses));
    saveRounds(rounds);
  }
  rounds.forEach((round) => repairRoundPins(round));
  saveRounds(rounds);
  active = loadActiveRound();
  if (active) {
    repairRoundPins(active);
    active.holes.forEach((hole) => relinkShots(hole));
    if (!active.finishedAt) rememberMenuProfile(active.profileId ?? null);
  }
  const inRoundScreens: Screen[] = ["hole", "green", "scorecard", "shots", "settings"];
  if (active && !active.finishedAt && inRoundScreens.includes(prefs.screen)) {
    screen = prefs.screen === "green" ? "green" : "hole";
    restoreRoundPlayer();
    if (screen === "green") prepareGreenView();
    if (liveGpsActive()) startGps();
  } else {
    screen = "setup";
  }
  playbackHole = prefs.playbackHole || 18;
  if (prefs.playbackRoundId) {
    playbackRound = rounds.find((r) => r.id === prefs.playbackRoundId) ?? rounds.find((r) => r.sample) ?? null;
  }
  await registerServiceWorker();
  onCacheStatus((s) => {
    cacheStatus = s;
    if (screen === "setup") updateSetupBanner();
  });
  void refreshCacheStatus([getCourse(courses, prefs.courseId)]);
  if (!settings.tournamentMode) {
    void fetchWind(courses[0].center.lat, courses[0].center.lng).then((w) => {
      wind = w;
      if (screen === "hole") updateHoleHud();
    });
  }
  let resumeTimers: number[] = [];
  const resumeMap = () => {
    for (const id of resumeTimers) window.clearTimeout(id);
    resumeTimers = [];
    lockViewport();
    map?.invalidateSize({ animate: false, pan: false });
    requestAnimationFrame(() => {
      lockViewport();
      map?.invalidateSize({ animate: false, pan: false });
    });
    for (const delay of [150, 420, 900]) {
      resumeTimers.push(window.setTimeout(() => {
        lockViewport();
        map?.invalidateSize({ animate: false, pan: false });
      }, delay));
    }
  };
  window.addEventListener("resize", resumeMap);
  window.addEventListener("orientationchange", resumeMap);
  window.visualViewport?.addEventListener("scroll", resumeMap);
  window.addEventListener("pageshow", () => {
    resumeMap();
      if (liveGpsActive() && (screen === "hole" || screen === "green")) startGps();
    });
    window.addEventListener("focus", resumeMap);
    window.visualViewport?.addEventListener("resize", resumeMap);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        resumeMap();
        if (liveGpsActive() && (screen === "hole" || screen === "green")) startGps();
    } else {
      map?.resetInteraction();
    }
  });
  lockViewport();
  document.addEventListener("focusin", (event) => {
    const node = event.target;
    if (!(node instanceof HTMLElement) || !node.closest(".scout-composer")) return;
    scoutSheet = "up";
    applyScoutSheet();
    window.setTimeout(() => {
      if (node.isConnected) node.scrollIntoView({ block: "center", inline: "nearest" });
    }, 60);
  });
  document.addEventListener("focusout", () => {
    window.setTimeout(() => {
      const activeNode = document.activeElement;
      if (activeNode instanceof HTMLElement && activeNode.closest(".scout-composer")) return;
      if (screen !== "scout") return;
      scoutSheet = "auto";
      applyScoutSheet();
    }, 80);
  });
  render();
}

function render(): void {
  persist();
  if (!document.querySelector(".toast.undo")) document.querySelector(".toast")?.remove();
  destroyMap();
  if (screen !== "setup") expandedCourseId = null;
  if (screen === "setup") renderSetup();
  else if (screen === "start") renderStartSheet();
  else if (screen === "books") renderBooks();
  else if (screen === "scout") renderScout();
  else if (screen === "profiles") renderProfiles();
  else if (screen === "settings") renderSettings();
  else if (screen === "rounds") renderRounds();
  else if (screen === "scorecard") renderScorecard();
  else if (screen === "playback") renderPlayback();
  else if (screen === "builder") renderBuilder();
  else if (screen === "edit") {
    screen = "hole";
    shotEditorOpen = Boolean(selectedShotId);
    renderHole();
  }
  else if (screen === "green") renderGreenView();
  else if (screen === "shots") renderShotList();
  else renderHole();
  lockComposerViewport();
  mountConfirm();
  bindBrandMarks(app());
  applyKeptScroll();
}

let keptScroll: Array<{ sel: string; top: number }> = [];

function keepScroll(...sels: string[]): void {
  keptScroll = sels.flatMap((sel) => {
    const el = document.querySelector<HTMLElement>(sel);
    return el ? [{ sel, top: el.scrollTop }] : [];
  });
}

function applyKeptScroll(): void {
  if (!keptScroll.length) return;
  const restore = () => {
    for (const item of keptScroll) {
      const el = document.querySelector<HTMLElement>(item.sel);
      if (el) el.scrollTop = item.top;
    }
  };
  restore();
  requestAnimationFrame(() => {
    restore();
    keptScroll = [];
  });
}

function destroyMap(): void {
  map?.destroy();
  map = null;
  cancelAnimationFrame(replayRaf);
  cancelAnimationFrame(tracerRaf);
  cancelAnimationFrame(singleShotRaf);
  tracerRaf = 0;
  singleShotRaf = 0;
}

function selectedCourse(): CourseData {
  return getCourse(courses, prefs.courseId);
}

function offlineSubtitleHtml(): string {
  const status = cacheStatus.ready
    ? "✓ Offline Ready"
    : cacheStatus.running && cacheStatus.tilesTotal
      ? `Caching ${Math.round((cacheStatus.tilesCached / cacheStatus.tilesTotal) * 100)}%`
      : "Tap to cache";
  return `<span class="offline-status">${status}</span><span class="offline-course">this course</span>`;
}

function cacheSelectedCourse(): void {
  void precacheCourses([selectedCourse()]);
}

function updateSetupBanner(): void {
  const sub = document.querySelector(".offline-sub");
  if (sub) sub.innerHTML = offlineSubtitleHtml();
}

function rememberMenuProfile(profileId: string | null): void {
  menuProfileId = profileId && profileId !== "default" ? profileId : null;
  if (menuProfileId && !profileById(profiles, menuProfileId)) menuProfileId = null;
  saveLastProfileId(menuProfileId);
}

function menuGolferId(): string | null {
  if (active && !active.finishedAt) return active.profileId ?? null;
  if (menuProfileId && !profileById(profiles, menuProfileId)) return null;
  return menuProfileId;
}

function menuStatText(value: number | null, kind: "score" | "sg" | "drive"): string {
  if (value == null || !Number.isFinite(value)) return "—";
  if (kind === "score") return value.toFixed(1);
  if (kind === "sg") {
    const text = `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
    if (value > 0) return `<span class="setup-stat-up">▲</span>${text}`;
    if (value < 0) return `<span class="setup-stat-down">▼</span>${text}`;
    return text;
  }
  return `${Math.round(value)}<small>yd</small>`;
}

function renderSetup(): void {
  const c = getCourse(courses, prefs.courseId);
  const t = getTee(c, prefs.teeId);
  const golferId = menuGolferId();
  const golferName = profileById(profiles, golferId)?.name ?? "Default";
  const golferInitial = (golferName.trim()[0] || "D").toUpperCase();
  const stats = golferMenuStats(rounds, golferId, settings.sgBenchmark);
  app().innerHTML = `
    <main class="screen setup-screen">
      <header class="topbar">
        <div class="brand">
          ${brandMarkHtml(80, "brand-mark")}
          <div>
            <h1>TALON</h1>
            <button class="offline-sub" data-act="cache">${offlineSubtitleHtml()}</button>
          </div>
        </div>
        <div class="top-actions">
          <button class="rounds-pill" data-act="rounds">Rounds</button>
          <button class="icon-btn" data-act="settings" aria-label="Settings">${GEAR}</button>
        </div>
      </header>
      ${settings.tournamentMode ? `<p class="note">Tournament Mode is on · USGA Rule 4.3</p>` : ""}
      <section class="setup-stats" aria-label="Golfer stats">
        <div class="setup-stats-head">
          <span class="setup-stats-badge" aria-hidden="true">${esc(golferInitial)}</span>
          <strong class="setup-stats-name">${esc(golferName)}</strong>
          <span class="setup-stats-window">Last 10 rounds</span>
        </div>
        <div class="setup-stats-row">
          <div><strong>${menuStatText(stats.scoringAvg, "score")}</strong><span>Scoring avg</span></div>
          <div class="${stats.sgAvg == null ? "" : stats.sgAvg > 0 ? "is-up" : stats.sgAvg < 0 ? "is-down" : ""}"><strong>${menuStatText(stats.sgAvg, "sg")}</strong><span>Strokes gained vs goal</span></div>
          <div><strong>${menuStatText(stats.driveAvg, "drive")}</strong><span>Avg drive</span></div>
        </div>
      </section>
      <div class="section-row">
        <div class="section-label">SELECT COURSE & TEES</div>
      </div>
      <div class="course-list">
        ${courses.map((courseItem) => courseCard(courseItem)).join("")}
      </div>
      <div class="setup-footer">
        ${
          active && !active.finishedAt
            ? `<button class="cta resume-cta" data-act="resume"><span>Resume Round · Hole ${active.currentHole}</span></button>`
            : ""
        }
        <button class="setup-book" data-act="yardage-book">Caddie Scout Book</button>
        <button class="cta ${active && !active.finishedAt ? "secondary-cta" : ""}" data-act="start">
          <span>Start Round · ${esc(teeShortName(t))} Tees · ${t.totalYardage.toLocaleString()} yd →</span>
        </button>
      </div>
    </main>`;
  bindSetup();
  bindBrandMarks(app());
}

function courseCard(c: CourseData): string {
  const selected = c.id === prefs.courseId;
  const expanded = c.id === expandedCourseId;
  const t = selected ? getTee(c, prefs.teeId) : null;
  const city = `${c.city}, ${c.state}`;
  return `
    <article class="course-card ${selected ? "selected" : ""} ${expanded ? "expanded" : ""}" data-course="${esc(c.id)}">
      <div class="course-head">
        <h2>${esc(c.displayName)}</h2>
      </div>
      <div class="course-sub">${
        selected && t
          ? expanded
            ? `${esc(city)} · Par ${c.par} · 18 · <b>Selected · ${esc(teeShortName(t))} Tees (${t.rating.toFixed(1)} / ${t.slope})</b>`
            : `${esc(city)} · Par ${c.par} · 18 · <b>${esc(teeShortName(t))} Tees</b>`
          : `${esc(city)} · Par ${c.par} · 18`
      }</div>
      ${
        expanded
          ? `<div class="tee-row">
        ${c.teeSets
          .map((teeSet) => {
            const on = teeSet.id === prefs.teeId;
            return `<button class="tee-pill ${on ? "active" : ""}" data-tee="${esc(teeSet.id)}" data-course="${esc(c.id)}">
                <div class="tee-name"><i class="dot" style="background:${teeDotColor(teeSet)}"></i>${esc(teeShortName(teeSet))}</div>
                <div class="tee-yd">${teeSet.totalYardage.toLocaleString()}</div>
                <div class="tee-rs">${teeSet.rating.toFixed(1)}/${teeSet.slope}</div>
              </button>`;
          })
          .join("")}
      </div>`
          : ""
      }
    </article>`;
}

function bindSetup(): void {
  app().querySelectorAll<HTMLElement>("[data-act]").forEach((el) => {
    el.addEventListener("click", () => {
      const act = el.dataset.act;
      if (act === "settings") {
        screen = "settings";
        render();
      } else if (act === "rounds") {
        screen = "rounds";
        render();
      } else if (act === "resume") resumeRound();
      else if (act === "start") openStartSheet();
      else if (act === "yardage-book") openScout();
      else if (act === "cache") cacheSelectedCourse();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-tee]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      prefs.courseId = el.dataset.course!;
      prefs.teeId = el.dataset.tee!;
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-course]").forEach((el) => {
    if (el.dataset.tee) return;
    el.addEventListener("click", () => {
      const id = el.dataset.course!;
      expandedCourseId = id;
      if (prefs.courseId !== id) {
        prefs.courseId = id;
        prefs.teeId = getCourse(courses, id).teeSets[1]?.id ?? getCourse(courses, id).teeSets[0].id;
        void refreshCacheStatus([getCourse(courses, id)]);
      }
      render();
    });
  });
}

function restoreRoundPlayer(): void {
  if (!active) return;
  const hs = active.holes[active.currentHole - 1];
  const last = hs?.shots.filter((s) => !s.putt).at(-1);
  if (active.mode === "demo") player = last ? { ...last.end } : { ...teeSpot() };
  else if (gps && liveFixUsable()) player = { lat: gps.lat, lng: gps.lng };
  else if (last) player = { ...last.end };
}

function resumeRound(): void {
  if (!active || active.finishedAt) return;
  screen = prefs.screen === "green" ? "green" : "hole";
  restoreRoundPlayer();
  if (screen === "green") prepareGreenView();
  if (liveGpsActive()) startGps();
  else stopGps();
  render();
}

function requestStartRound(): void {
  if (active && !active.finishedAt) {
    askConfirm({
      title: "Start New Round?",
      body: "This replaces the unfinished round on this device.",
      action: "Start Round",
      tone: "danger",
      onConfirm: () => startRound(),
    });
    return;
  }
  startRound();
}

function openStartSheet(): void {
  const pref = startPrefs[prefs.courseId] ?? {};
  if (pref.teeId) prefs.teeId = pref.teeId;
  startProfileId = pref.profileId ?? null;
  startBookId = selectedBookId(books, prefs.courseId, pref.bookId);
  startCaddie = suggestedCaddieHud(startBookId ? 1 : 0, pref);
  startTournament = pref.tournamentLegal ?? settings.tournamentMode;
  screen = "start";
  render();
}

function liveFixUsable(): boolean {
  return !!gps && !gpsError && Date.now() - lastFixAt <= 15000 && gps.accuracy <= 40;
}

function armGpsStaleTimer(): void {
  window.clearInterval(gpsStaleTimer);
  gpsStaleTimer = window.setInterval(() => {
    if (!liveGpsActive() || !lastFixAt) return;
    const stale = Date.now() - lastFixAt > 5000;
    if (stale === gpsStale) return;
    gpsStale = stale;
    if (screen === "hole") updateHoleHud();
    else if (screen === "green") refreshGreenGpsNote();
  }, 1000);
}

function resetEditState(): void {
  roundEdit = false;
  holeEdit = false;
  viewEditReturn = false;
  shotEditorOpen = false;
  clubSheetOpen = false;
  selectedShotId = null;
}

function startRound(): void {
  const c = getCourse(courses, prefs.courseId);
  const t = getTee(c, prefs.teeId);
  const mode = settings.testMode ? "demo" : "live";
  prefs.mode = mode;
  startPrefs[c.id] = {
    ...(startPrefs[c.id] ?? {}),
    teeId: t.id,
    profileId: startProfileId,
    bookId: startBookId,
    caddieHud: startCaddie,
    tournamentLegal: startTournament,
  };
  settings.tournamentMode = startTournament;
  rememberMenuProfile(startProfileId);
  active = {
    id: uid(),
    courseId: c.id,
    teeId: t.id,
    mode,
    startedAt: Date.now(),
    status: "active",
    currentHole: 1,
    profileId: startProfileId,
    bookId: startBookId,
    caddieHud: startCaddie,
    tournamentLegal: startTournament,
    holes: c.holes.map((h) => ({
      number: h.number,
      par: resolvePar(h, t),
      shots: [],
      putts: 0,
      pin: { ...h.pin },
      holed: false,
    })),
  };
  pinOverride = null;
  target = null;
  selectedShotId = null;
  moveShotId = null;
  shotEditorOpen = false;
  clubPicker = false;
  shotSheet = false;
  shotWaitMap = false;
  planOpen = false;
  pinPopover = null;
  clearClubOverride();
  resetEditState();
  resetLagState();
  placeShot = false;
  placeFocus = false;
  player = mode === "live" ? null : { ...selectedTeePoint(c.holes[0], c.teeSets, t.id) };
  screen = "hole";
  if (mode === "live") startGps();
  else stopGps();
  if (navigator.onLine) cacheSelectedCourse();
  render();
}

function startGps(): void {
  if (!navigator.geolocation) {
    gpsError = "GPS unavailable on this device";
    return;
  }
  stopGps();
  gpsError = "";
  gpsStale = false;
  armGpsStaleTimer();
  gpsWatch = navigator.geolocation.watchPosition(
    (pos) => {
      gps = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        at: Date.now(),
      };
      lastFixAt = gps.at;
      gpsError = "";
      gpsStale = false;
      if (liveFixUsable()) greenGpsNote = "";
      if (liveGpsActive() && (screen === "hole" || screen === "green")) {
        player = { lat: gps.lat, lng: gps.lng };
        if (screen === "green") {
          syncGreen();
          refreshGreenGpsNote();
        } else {
          seedCaddieTarget();
          syncMap();
          updateHoleHud();
          refreshDock();
        }
      } else if (screen === "hole") {
        updateHoleHud();
      } else if (screen === "green") {
        refreshGreenGpsNote();
      }
    },
    (err) => {
      gpsError =
        err.code === err.PERMISSION_DENIED
          ? "Location permission denied"
          : "Waiting for GPS fix";
      gpsStale = true;
      if (screen === "hole") updateHoleHud();
      else if (screen === "green") refreshGreenGpsNote();
    },
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 12000 },
  );
}

function stopGps(): void {
  if (gpsWatch != null) navigator.geolocation.clearWatch(gpsWatch);
  gpsWatch = null;
  window.clearInterval(gpsStaleTimer);
  gpsStaleTimer = 0;
}

function renderSettings(): void {
  app().innerHTML = `
    <main class="screen scroll">
      <header class="topbar">
        <button class="icon-btn" data-act="back" aria-label="Back">‹</button>
        <h1 style="margin:0;font-size:20px">Settings</h1>
        <span style="width:44px"></span>
      </header>
      <section class="card">
        <div class="row-between">
          <div>
            <strong>Tournament Mode · USGA Rule 4.3</strong>
            <p class="note">Disables Plays-Like, wind, and club cues.</p>
          </div>
          <button class="switch ${settings.tournamentMode ? "on" : ""}" data-act="trn" aria-pressed="${settings.tournamentMode}"><i></i></button>
        </div>
      </section>
      <section class="card">
        <div class="row-between">
          <strong>Units</strong>
          <div class="seg" style="width:180px">
            <button class="${settings.units === "yards" ? "active" : ""}" data-act="yd">Yards</button>
            <button class="${settings.units === "meters" ? "active" : ""}" data-act="m">Meters</button>
          </div>
        </div>
      </section>
      <section class="card">
        <h3>SG Benchmark</h3>
        <div class="bench">
          ${(["pga", "0", "5", "10", "15", "20"] as SgBenchmark[])
            .map(
              (b) =>
                `<button class="${settings.sgBenchmark === b ? "active" : ""}" data-bench="${b}">${b === "pga" ? "PGA" : b === "10" ? "10 HCP" : b}</button>`,
            )
            .join("")}
        </div>
      </section>
      <section class="card">
        <div class="row-between">
          <div>
            <strong>Player Profiles</strong>
            <p class="note">Optional bags, carry charts, and round filters.</p>
          </div>
          <button class="util" data-act="profiles" style="width:auto;padding:0 12px">Manage</button>
        </div>
      </section>
      <section class="card">
        <div class="row-between">
          <div>
            <strong>Test Mode</strong>
            <p class="note">Simulated shot dropping for indoor checks. Caddie Scout Book never starts a round.</p>
          </div>
          <button class="switch ${settings.testMode ? "on" : ""}" data-act="test-mode" aria-pressed="${settings.testMode}"><i></i></button>
        </div>
      </section>
      <section class="card">
        <h3>Club Bag</h3>
        ${settings.clubs
          .filter((c) => c.carry > 0)
          .map(
            (c) => `<div class="row-between"><span>${esc(c.name)}</span><span class="tabular">${c.carry} yd</span></div>`,
          )
          .join("")}
      </section>
      <section class="card">
        <div class="row-between">
          <div>
            <strong>Offline satellite</strong>
            <p class="note">${esc(selectedCourse().displayName)} · ${esc(cacheStatus.message)} · ${formatMb(cacheStatus.bytes)}</p>
          </div>
          <button class="util" data-act="cache" style="width:auto;padding:0 12px">Cache</button>
        </div>
      </section>
      <section class="card">
        <h3>About</h3>
        <div class="about-brand">
          ${brandMarkHtml(56, "about-mark")}
          <div>
            <strong>Talon</strong>
            <p class="note">Golf GPS &amp; Shot Tracker</p>
          </div>
        </div>
        <p class="note">Map geometry © OpenStreetMap contributors, ODbL 1.0. Scorecards from each course’s official card.</p>
        <p class="note">Satellite imagery © Google. Fallback imagery © Esri, Maxar, Earthstar Geographics, and the GIS User Community.</p>
        <div class="row-between">
          <strong>Map Style</strong>
          <div class="seg" style="width:220px">
            <button class="${settings.mapMode === "sat" ? "active" : ""}" data-act="map-sat">Satellite</button>
            <button class="${settings.mapMode === "vec" ? "active" : ""}" data-act="map-vec">Vector</button>
          </div>
        </div>
        <p class="note" id="course-attrib"></p>
        <p class="note">Plays-Like in this version uses wind only. No elevation adjustment is applied.</p>
      </section>
      <section class="card">
        <h3>Saved Rounds</h3>
        <p class="note">Removes finished rounds from this device. Settings and an unfinished round stay put.</p>
        <button class="ghost danger-text" data-act="clear-rounds">Clear Saved Rounds</button>
      </section>
    </main>`;
  const courseAttrib = document.getElementById("course-attrib");
  if (courseAttrib) courseAttrib.textContent = courseAttribution();
  app().querySelector("[data-act=back]")?.addEventListener("click", () => {
    screen = active && !active.finishedAt ? "hole" : "setup";
    render();
  });
  app().querySelector("[data-act=trn]")?.addEventListener("click", () => {
    settings.tournamentMode = !settings.tournamentMode;
    render();
  });
  app().querySelector("[data-act=map-sat]")?.addEventListener("click", () => {
    settings.mapMode = "sat";
    render();
  });
  app().querySelector("[data-act=map-vec]")?.addEventListener("click", () => {
    settings.mapMode = "vec";
    render();
  });
  app().querySelector("[data-act=yd]")?.addEventListener("click", () => {
    settings.units = "yards";
    render();
  });
  app().querySelector("[data-act=m]")?.addEventListener("click", () => {
    settings.units = "meters";
    render();
  });
  app().querySelector("[data-act=cache]")?.addEventListener("click", () => cacheSelectedCourse());
  app().querySelector("[data-act=clear-rounds]")?.addEventListener("click", () => askClearRounds());
  app().querySelector("[data-act=profiles]")?.addEventListener("click", () => {
    screen = "profiles";
    render();
  });
  app().querySelector("[data-act=test-mode]")?.addEventListener("click", () => {
    settings.testMode = !settings.testMode;
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-bench]").forEach((el) => {
    el.addEventListener("click", () => {
      settings.sgBenchmark = el.dataset.bench as SgBenchmark;
      keepScroll(".screen.scroll");
      render();
    });
  });
}

function renderRounds(): void {
  const visible = rounds
    .filter((round) => roundsProfileFilter === "all" || roundProfileId(round.profileId) === roundsProfileFilter)
    .sort((a, b) => (b.finishedAt ?? b.startedAt) - (a.finishedAt ?? a.startedAt));
  const finished = visible.filter((round) => round.finishedAt);
  const totals = scoredRoundTotals(visible);
  const avg = totals.length ? Math.round(totals.reduce((sum, n) => sum + n, 0) / totals.length) : null;
  const best = totals.length ? Math.min(...totals) : null;
  const profileChips = [["all", "All"], ["default", "Default"], ...profiles.map((profile) => [profile.id, profile.name] as const)];
  app().innerHTML = `
    <main class="screen scroll rounds-screen">
      <div class="rounds-head">
        <header class="topbar">
          <button class="icon-btn" data-act="back" aria-label="Back">‹</button>
          <h1 style="margin:0;font-size:20px">Rounds</h1>
          <span style="width:44px"></span>
        </header>
        <div class="rounds-tools">
          <div class="rounds-stats" aria-label="Round summary">
            <div><strong>${finished.length}</strong><span>Round${finished.length === 1 ? "" : "s"}</span></div>
            <i aria-hidden="true"></i>
            <div><strong>${avg ?? "—"}</strong><span>Avg</span></div>
            <i aria-hidden="true"></i>
            <div><strong>${best ?? "—"}</strong><span>Best</span></div>
          </div>
          <div class="rounds-chips rounds-profile" role="group" aria-label="Filter rounds by player">
            ${profileChips.map(([id, label]) => `<button class="${roundsProfileFilter === id ? "on" : ""}" data-profile-filter="${esc(id)}">${esc(label)}</button>`).join("")}
          </div>
        </div>
      </div>
      <div class="rounds-list">
      ${visible
        .map((r) => {
          const c = getCourse(courses, r.courseId);
          const total = r.holes.reduce((a, h) => a + holeStrokes(h), 0);
          return `<div class="round-row">
            <button class="card" data-round="${esc(r.id)}">
              <strong>${esc(r.label ?? c.displayName)}</strong>
              <p class="note">${esc(c.displayName)} · ${esc(profileById(profiles, r.profileId)?.name ?? "Default")} · ${esc(getTee(c, r.teeId).name)} · ${r.finishedAt ? `${total} (${formatRel(scoreToPar(r))})` : "In progress"}</p>
            </button>
            <div class="round-actions">
              ${r.finishedAt ? `<button class="round-edit" data-edit-round="${esc(r.id)}">Edit</button>` : ""}
              <button class="round-delete" data-delete-round="${esc(r.id)}" aria-label="Delete round">✕</button>
            </div>
          </div>`;
        })
        .join("")}
      </div>
    </main>`;
  app().querySelector("[data-act=back]")?.addEventListener("click", () => {
    screen = "setup";
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-profile-filter]").forEach((el) => {
    el.addEventListener("click", () => {
      roundsProfileFilter = el.dataset.profileFilter || "all";
      keepScroll(".rounds-screen");
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-round]").forEach((el) => {
    el.addEventListener("click", () => {
      const r = rounds.find((x) => x.id === el.dataset.round);
      if (!r) return;
      if (!r.finishedAt) {
        active = r;
        screen = "hole";
        player = r.mode === "demo" ? { ...selectedTeePoint(holeData(r.currentHole), course().teeSets, r.teeId) } : player;
        target = null;
        resetLagState();
        render();
        return;
      }
      playbackRound = r;
      playbackHole = 18;
      screen = "playback";
      resetLagState();
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-edit-round]").forEach((el) => {
    el.addEventListener("click", (event) => {
      event.stopPropagation();
      const r = rounds.find((x) => x.id === el.dataset.editRound);
      if (r?.finishedAt) openRoundEdit(r);
    });
  });
  app().querySelectorAll<HTMLElement>("[data-delete-round]").forEach((el) => {
    el.addEventListener("click", (event) => {
      event.stopPropagation();
      const id = el.dataset.deleteRound;
      if (!id) return;
      askConfirm({
        title: "Delete Round?",
        body: "Remove this saved round from the list.",
        action: "Delete",
        tone: "danger",
        onConfirm: () => deleteSavedRound(id),
      });
    });
  });
}

function deleteSavedRound(id: string): void {
  rounds = rounds.filter((round) => round.id !== id);
  if (active?.id === id) {
    active = null;
    stopGps();
  }
  resetLagState();
  if (playbackRound?.id === id) playbackRound = null;
  saveRounds(rounds);
  saveActiveRound(active && !active.finishedAt ? active : null);
  screen = "rounds";
  render();
}

function askClearRounds(): void {
  askConfirm({
    title: "Clear Saved Rounds?",
    body: "Finished rounds will be removed. Settings and any unfinished round stay on this device.",
    action: "Clear Rounds",
    tone: "danger",
    onConfirm: () => clearSavedRounds(),
  });
}

function clearSavedRounds(): void {
  const keepId = active && !active.finishedAt ? active.id : null;
  rounds = keepId ? rounds.filter((round) => round.id === keepId) : [];
  if (playbackRound && !rounds.some((round) => round.id === playbackRound?.id) && playbackRound.id !== keepId) {
    playbackRound = null;
  }
  saveRounds(rounds);
  screen = "settings";
  render();
}

function renderScorecard(): void {
  if (!active) {
    screen = "setup";
    render();
    return;
  }
  const c = course();
  const t = tee();
  const stats = roundStats(active);
  const rows = active.holes.filter((h) =>
    scoreTab === "all" ? true : scoreTab === "front" ? h.number <= 9 : h.number >= 10,
  );
  app().innerHTML = `
    <main class="scorecard-screen">
      <header class="score-head">
        <div class="score-title">
          <strong>${esc(c.displayName)}</strong>
          <span>${esc(teeShortName(t))} Tees · Par ${c.par} · ${t.totalYardage.toLocaleString()} yd</span>
        </div>
        <div class="score-head-right">
          <div class="score-chip">${formatRel(scoreToPar(active))}</div>
          <button class="map-pill" data-act="back">‹ Back</button>
        </div>
      </header>
      <div class="stat-strip">
        <div><span>AVG DR</span><strong>${stats.avgDrive}</strong></div>
        <div>
          <span>FWY</span><strong>${stats.fir}</strong>
          <i class="micro"><b style="width:${stats.firPct}%"></b></i>
          <small>${stats.firFrac}</small>
        </div>
        <div>
          <span>GIR</span><strong>${stats.gir}</strong>
          <i class="micro"><b style="width:${stats.girPct}%"></b></i>
          <small>${stats.girFrac}</small>
        </div>
        <div><span>PUTTS</span><strong>${stats.putts}</strong></div>
      </div>
      <div class="nine-tabs">
        <button class="${scoreTab === "front" ? "active" : ""}" data-tab="front">Front 9</button>
        <button class="${scoreTab === "back" ? "active" : ""}" data-tab="back">Back 9</button>
        <button class="${scoreTab === "all" ? "active" : ""}" data-tab="all">All 18</button>
      </div>
      <div class="score-table-wrap">
        <table class="pro-score">
          <thead><tr><th>HOLE</th><th>PAR</th><th>YDS</th><th>SCR</th><th>DRIVE</th><th>FWY</th><th>GIR</th><th>PUTT</th><th></th></tr></thead>
          <tbody>
            ${rows.map((h) => scoreRow(h, c)).join("")}
            ${summaryRow("OUT", active, 1, 9, c, false)}
            ${summaryRow("IN", active, 10, 18, c, false)}
            ${summaryRow("TOT", active, 1, 18, c, true)}
          </tbody>
        </table>
      </div>
      <p class="score-legend"><span class="badge eagle">◎</span> Eagle <span class="badge birdie">3</span> Birdie <span class="badge bogey">5</span> Bogey <span class="badge dbl">6</span> Double+ · ${viewOnly() ? "Tap a hole to view it" : roundEdit || holeEdit ? "Tap a hole to edit shots" : "Tap a hole to open it"}</p>
      ${viewOnly() ? `<button class="cta" data-act="view-back"><span>Back to Summary</span><span>→</span></button>` : active.finishedAt || roundEdit ? `<button class="cta" data-act="done-edit"><span>Done Editing</span><span>→</span></button>` : `<button class="cta finish-cta" data-act="finish"><span>Finish Round</span><span>→</span></button>`}
    </main>`;
  app().querySelector("[data-act=back]")?.addEventListener("click", () => {
    if (active?.finishedAt) {
      playbackRound = active;
      active = null;
      roundView = false;
      resetEditState();
      screen = "playback";
    } else {
      screen = "hole";
    }
    render();
  });
  app().querySelector("[data-act=finish]")?.addEventListener("click", () => askFinishRound());
  bindDoneEdit(app());
  app().querySelector("[data-act=view-back]")?.addEventListener("click", () => {
    if (!active) return;
    playbackRound = active;
    active = null;
    roundView = false;
    screen = "playback";
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-tab]").forEach((el) => {
    el.addEventListener("click", () => {
      scoreTab = el.dataset.tab as typeof scoreTab;
      keepScroll(".score-table-wrap");
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-hole-row]").forEach((el) => {
    el.addEventListener("click", () => {
      if (!active) return;
      shotsHole = Number(el.dataset.holeRow);
      if (viewOnly()) openHoleView(shotsHole);
      else if (roundEdit || holeEdit) openHoleEdit(shotsHole, "scorecard");
      else {
        screen = "hole";
        jumpHole(shotsHole);
      }
    });
  });
}

function scoreRow(h: HoleScore, c: CourseData): string {
  const hd = c.holes[h.number - 1];
  const sc = holeStrokes(h);
  const drive = driveYards(h);
  return `<tr data-hole-row="${h.number}">
    <td>${h.number}</td><td>${h.par}</td><td>${holeYardage(hd, active!.teeId)}</td>
    <td>${sc ? scoreBadge(sc, h.par) : "–"}</td>
    <td>${h.par === 3 ? "—" : drive ? `${Math.round(drive)}y` : "–"}</td>
    <td>${fwyCell(h, hd)}</td>
    <td>${girCell(h, hd)}</td>
    <td>${sc ? h.putts : "–"}</td>
    <td>›</td>
  </tr>`;
}

function summaryRow(label: string, round: Round, from: number, to: number, c: CourseData, pct: boolean): string {
  const holes = round.holes.filter((h) => h.number >= from && h.number <= to);
  const par = holes.reduce((a, h) => a + h.par, 0);
  const yds = holes.reduce((a, h) => a + holeYardage(c.holes[h.number - 1], round.teeId), 0);
  const played = holes.filter((h) => (round.finishedAt ? holeStrokes(h) > 0 : h.holed && holeStrokes(h) > 0));
  const scr = played.reduce((a, h) => a + holeStrokes(h), 0);
  const drives = holes.map(driveYards).filter((n): n is number => n != null);
  const avg = drives.length ? Math.round(drives.reduce((a, n) => a + n, 0) / drives.length) : 0;
  const firH = holes.filter((h) => h.par >= 4 && holeStrokes(h) > 0);
  const fir = firH.filter((h) => fwyHit(h, c.holes[h.number - 1])).length;
  const girH = holes.filter((h) => holeStrokes(h) > 0);
  const gir = girH.filter((h) => girHit(h, c.holes[h.number - 1])).length;
  const putts = holes.reduce((a, h) => a + h.putts, 0);
  const firText = !firH.length ? "–" : pct ? `${Math.round((fir / firH.length) * 100)}%` : `${fir}/${firH.length}`;
  const girText = !girH.length ? "–" : pct ? `${Math.round((gir / girH.length) * 100)}%` : `${gir}/${girH.length}`;
  return `<tr class="sum"><td>${label}</td><td>${par}</td><td>${yds.toLocaleString()}</td><td>${scr || "–"}</td><td>${avg ? `${avg}y` : "–"}</td><td>${firText}</td><td>${girText}</td><td>${putts}</td><td></td></tr>`;
}

function scoreBadge(score: number, par: number): string {
  const d = score - par;
  const cls = d <= -2 ? "eagle" : d === -1 ? "birdie" : d === 0 ? "par" : d === 1 ? "bogey" : "dbl";
  return `<span class="badge ${cls}">${score}</span>`;
}

function driveYards(h: HoleScore): number | null {
  if (h.par < 4) return null;
  const first = swingsOf(h)[0];
  if (!first) return null;
  if (first.distanceYards >= 4) return first.distanceYards;
  const second = swingsOf(h)[1];
  if (!second) return null;
  const yards = yardsBetween(first.start, second.start);
  return yards >= 4 ? yards : null;
}

function landingOf(h: HoleScore): Shot | null {
  const swings = swingsOf(h);
  return swings[1] ?? null;
}

function teeShotPenalized(h: HoleScore): boolean {
  const first = swingsOf(h)[0];
  return Boolean(first && (first.penalty ?? 0) > 0);
}

function fwyHit(h: HoleScore, hole: CourseData["holes"][number]): boolean {
  if (h.par === 3) return false;
  if (teeShotPenalized(h)) return false;
  const landing = landingOf(h);
  if (landing) return landing.lie === "fairway";
  const first = swingsOf(h)[0];
  if (!first || first.distanceYards < 4) return false;
  return first.endLie === "fairway" || detectLie(first.end, hole, course()) === "fairway";
}

function fwyCell(h: HoleScore, hole: CourseData["holes"][number]): string {
  if (h.par === 3) return `<span class="mark mute">—</span>`;
  const landing = landingOf(h);
  const first = swingsOf(h)[0];
  if (teeShotPenalized(h)) return `<span class="mark miss">✕</span>`;
  if (!landing && !(first && first.distanceYards >= 4)) return "–";
  if (fwyHit(h, hole)) return `<span class="mark hit">✓</span>`;
  const at = landing?.start ?? first!.end;
  const side = lateralMissSide(hole.teePoint, hole.greenCenter, at);
  return `<span class="mark miss">${side === "left" ? "←" : "→"}</span>`;
}

function girHit(h: HoleScore, hole: CourseData["holes"][number]): boolean {
  const limit = Math.max(1, h.par - 2);
  const strokes = holeShotTotal(h);
  if (strokes <= 0 || strokes > limit) return false;
  if (h.putts > 0) return true;
  const swings = swingsOf(h);
  if (swings.some((s) => s.index <= limit && s.lie === "green")) return true;
  const regulation = swings.filter((s) => s.index <= limit);
  const last = regulation[regulation.length - 1];
  if (!last || last.distanceYards < 1) return false;
  return last.endLie === "green" || detectLie(last.end, hole, course()) === "green";
}

function girCell(h: HoleScore, hole: CourseData["holes"][number]): string {
  const swings = swingsOf(h);
  if (!swings.length && h.putts === 0) return "–";
  if (girHit(h, hole)) return `<span class="mark hit">✓</span>`;
  const limit = Math.max(1, h.par - 2);
  const strokes = holeShotTotal(h);
  const approach = swings.find((s) => s.index === limit) ?? swings[Math.min(swings.length, limit) - 1];
  const landingKnown = Boolean(approach && approach.distanceYards >= 1);
  if (strokes <= limit && !landingKnown) return "–";
  if (!approach) return "–";
  const from = approach.start;
  const at = approach.distanceYards >= 1 ? approach.end : approach.start;
  const dir = classifyGreenMiss(from, h.pin, at);
  if (dir === "long") return `<span class="mark miss">Long</span>`;
  if (dir === "short") return `<span class="mark miss">Short</span>`;
  return `<span class="mark miss">${dir === "left" ? "←" : "→"}</span>`;
}

function roundStats(round: Round): {
  score: number;
  toPar: number;
  fir: string;
  gir: string;
  firPct: number;
  girPct: number;
  firFrac: string;
  girFrac: string;
  putts: number;
  avgDrive: string;
} {
  const played = round.holes.filter((h) => (round.finishedAt ? holeStrokes(h) > 0 : h.holed && holeStrokes(h) > 0));
  const score = played.reduce((a, h) => a + holeStrokes(h), 0);
  const toPar = played.reduce((a, h) => a + holeStrokes(h) - h.par, 0);
  const firH = played.filter((h) => h.par >= 4);
  const firHits = firH.filter((h) => fwyHit(h, course().holes[h.number - 1])).length;
  const girHits = played.filter((h) => girHit(h, course().holes[h.number - 1])).length;
  const firPct = firH.length ? Math.round((firHits / firH.length) * 100) : 0;
  const girPct = played.length ? Math.round((girHits / played.length) * 100) : 0;
  const fir = firH.length ? `${firPct}%` : "–";
  const gir = played.length ? `${girPct}%` : "–";
  const drives = played.map(driveYards).filter((n): n is number => n != null);
  const avgDrive = drives.length ? `${Math.round(drives.reduce((a, n) => a + n, 0) / drives.length)}y` : "–";
  return {
    score,
    toPar,
    fir,
    gir,
    firPct,
    girPct,
    firFrac: firH.length ? `${firHits}/${firH.length}` : "–",
    girFrac: played.length ? `${girHits}/${played.length}` : "–",
    putts: round.holes.reduce((a, h) => a + h.putts, 0),
    avgDrive,
  };
}

function askConfirm(next: NonNullable<typeof confirmDialog>): void {
  confirmDialog = next;
  render();
}

function dismissConfirm(): void {
  if (!confirmDialog) return;
  confirmDialog = null;
  render();
}

function askFinishRound(): void {
  if (!active) return;
  askConfirm({
    title: "Finish Round?",
    body: "Wrap up your round and open the post-round summary.",
    action: "Finish Round",
    tone: "go",
    onConfirm: () => {
      roundSheet = false;
      finishRound();
    },
  });
}

function mountConfirm(): void {
  document.querySelector(".confirm-scrim")?.remove();
  if (!confirmDialog) return;
  const tone = confirmDialog.tone === "danger" ? "danger" : "go";
  document.body.insertAdjacentHTML(
    "beforeend",
    `<div class="confirm-scrim">
      <div class="confirm-card" role="dialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-body">
        <strong id="confirm-title">${esc(confirmDialog.title)}</strong>
        <p id="confirm-body">${esc(confirmDialog.body)}</p>
        <div class="confirm-actions">
          <button type="button" class="confirm-cancel" data-confirm="cancel">Cancel</button>
          <button type="button" class="confirm-go ${tone}" data-confirm="ok">${esc(confirmDialog.action)}</button>
        </div>
      </div>
    </div>`,
  );
  const scrim = document.querySelector<HTMLElement>(".confirm-scrim");
  scrim?.addEventListener("click", (e) => {
    if (e.target === scrim) dismissConfirm();
  });
  scrim?.querySelector("[data-confirm=cancel]")?.addEventListener("click", () => dismissConfirm());
  scrim?.querySelector("[data-confirm=ok]")?.addEventListener("click", () => {
    const run = confirmDialog?.onConfirm;
    confirmDialog = null;
    run?.();
  });
  scrim?.querySelector<HTMLElement>(".confirm-cancel")?.focus();
}

function finishRound(): void {
  if (viewOnly() || !active) return;
  active.finishedAt = Date.now();
  active.status = "completed";
  active.holes.forEach((h) => {
    if (holeStrokes(h) > 0) h.holed = true;
  });
  const idx = rounds.findIndex((r) => r.id === active!.id);
  if (idx >= 0) rounds[idx] = active;
  else rounds.unshift(active);
  playbackRound = active;
  playbackHole = 18;
  active = null;
  roundEdit = false;
  roundView = false;
  holeEdit = false;
  shotSheet = false;
  shotWaitMap = false;
  planOpen = false;
  undoShot = null;
  stopGps();
  saveActiveRound(null);
  prefs.screen = "playback";
  screen = "playback";
  render();
}

function openRoundEdit(round: Round): void {
  stopGps();
  active = round;
  roundView = false;
  roundEdit = true;
  holeEdit = true;
  viewEditReturn = false;
  playbackRound = round;
  active.currentHole = active.holes.find((h) => holeStrokes(h) > 0)?.number ?? 1;
  shotsHole = active.currentHole;
  editReturn = "playback";
  selectedShotId = null;
  shotEditorOpen = false;
  moveShotId = null;
  clubPicker = false;
  clearClubOverride();
  placeShot = false;
  placeFocus = false;
  target = null;
  pinOverride = null;
  const last = swingsOf(active.holes[active.currentHole - 1]).at(-1);
  player = last ? { ...last.start } : { ...teeSpot() };
  screen = "hole";
  render();
}

function exitRoundEdit(): void {
  if (!active) return;
  persistGreenIfNeeded();
  playbackRound = active;
  playbackHole = active.currentHole;
  active = null;
  roundEdit = false;
  roundView = false;
  holeEdit = false;
  clubSheetOpen = false;
  stopGps();
  screen = "playback";
  render();
}

function persistGreenIfNeeded(): void {
  if (screen === "green") {
    const marks = map?.getPuttMarks();
    if (marks) greenPutts = marks.map((p) => ({ ...p }));
    persistGreenPutts();
  }
}

function renderHole(): void {
  if (!active) {
    screen = "setup";
    render();
    return;
  }
  const h = holeData();
  const hs = active.holes[h.number - 1];
  const book = activeBook();
  const rel = scoreToPar(active);
  const tone = rel < 0 ? "under" : rel === 0 ? "even" : "over";
  const yards = holeYardage(h, active.teeId);
  app().innerHTML = `
    <div class="hole-shell live-shell ${viewOnly() ? "view-only" : ""}">
      <header class="live-bar hole-header">
          ${viewOnly() ? `<button class="live-gear" data-act="view-hole-back" aria-label="Back">‹</button>` : roundEdit ? `<button class="live-gear" data-act="done-edit" aria-label="Done editing">‹</button>` : holeEdit ? `<button class="live-gear" data-act="edit-back" aria-label="Back">‹</button>` : `<button class="live-gear caddie-menu hole-menu" data-act="round-menu" aria-label="Round menu">${GEAR}</button>`}
          <div class="live-stepper hole-nav">
            <button class="live-step hole-step" data-act="prev" aria-label="Previous hole">‹</button>
            <button class="live-hole hole-num" data-act="holes" aria-label="Choose hole"><strong>Hole ${h.number}</strong><span>PAR ${hs.par} · ${yards} YD</span></button>
            <button class="live-step hole-step" data-act="next" aria-label="Next hole">›</button>
          </div>
          <button class="score-pill ${tone}" data-act="scorecard" aria-label="Open scorecard">${formatRel(rel)}</button>
      </header>
      ${book ? `<div class="book-line">● ${esc(book.name)}</div>` : ""}
      <div class="hero-yards" id="hero-yards"></div>
      <button class="green-icon" data-act="green" aria-label="Green View">${GREEN_ICON}</button>
      <div class="map-pane ${shotEditorOpen ? "editing-shot" : ""} ${placeFocus ? "placing-focus" : ""}">
        <canvas id="hole-canvas" aria-label="Hole map"></canvas>
        <div id="target-card" hidden></div>
        <div class="hud-right" id="hud-right" hidden></div>
        <div class="bottom-left-stack">
          <div id="last-shot" class="last-shot" hidden></div>
          ${active.mode === "demo" && !roundEdit && !viewOnly() ? `<button class="demo-chip" data-act="reset-demo">PREVIEW</button>` : ""}
          ${roundEdit ? `<button class="done-edit-pill" data-act="done-edit">Done Editing</button>` : ""}
          ${viewOnly() ? `<button class="done-edit-pill" data-act="edit-from-view">Edit</button>` : ""}
        </div>
        <button class="gps-recenter" data-act="recenter" aria-label="Recenter map">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2 19.2 19 12 15.4 4.8 19z" fill="currentColor"/></svg>
        </button>
        <div class="attrib">${settings.mapMode === "sat" ? "Google · OSM" : "© OpenStreetMap · ODbL"}</div>
        <div id="gps-warn"></div>
        ${placeShot && !placeFocus ? placePromptHtml() : ""}
        ${placeFocus ? placeConfirmHtml() : ""}
        ${shotEditorOpen ? `<div class="shot-adjust-hint" id="shot-adjust-readout">Slide the map to place the shot</div>` : ""}
        <div id="club-strip" class="club-strip"></div>
        ${shotWaitMap ? `<div class="map-wait">${shotDraft.club ? `Tap the map to log ${esc(shotDraft.club)}` : "Tap the spot, then pick a club"}</div>` : ""}
        ${shotSheet ? shotSheetHtml() : ""}
        <div class="dock live-dock" id="dock">
          ${book ? `<button class="live-plan" data-act="plan">${PLAN_ICON}<span>Hole Plan</span>${holeHasNotes(book, h.number) ? `<i class="note-dot-flag" aria-hidden="true"></i>` : ""}</button>` : ""}
          ${
            holeEdit
              ? `<button class="live-track shot-cta add-shot ${placeShot ? "placing" : ""}" data-act="add-shot">+ Add Shot</button>`
              : `<button class="live-track shot-cta" data-act="shot">+ Track Shot</button>`
          }
          <button class="live-score" data-act="hole-score">Score</button>
        </div>
        ${holeScoreOpen ? holeScoreSheetHtml() : ""}
        ${planOpen ? planDrawerHtml() : ""}
        ${holePicker ? holePickerHtml(h.number) : ""}
        ${shotEditorOpen ? liePillsHtml() : ""}
        ${shotEditorOpen ? shotAdjustBarHtml() : ""}
        ${clubSheetOpen ? shotClubSheetHtml() : ""}
      </div>
      <aside class="companion" id="companion"></aside>
      ${roundSheet ? roundSettingsHtml() : ""}
    </div>`;

  const canvas = document.getElementById("hole-canvas") as HTMLCanvasElement;
  map = new HoleMap({
    canvas,
    onChange: () => {
      player = map?.getPlayer() ?? player;
      target = map?.getTarget() ?? null;
      const movedPin = map?.getPin();
      if (movedPin && active && yardsBetween(movedPin, currentPin()) > 0.4) {
        pinOverride = movedPin;
        const hs = active.holes[active.currentHole - 1];
        hs.pin = movedPin;
        recalculateHoleAndRound(active, active.currentHole - 1, course());
      }
      updateHoleHud();
      refreshDock();
      refreshPlaceConfirm();
      if (shotEditorOpen && selectedShotId && active) {
        const shot = active.holes[active.currentHole - 1].shots.find((item) => item.id === selectedShotId);
        const at = map?.getCenter();
        if (shot && at) {
          shot.start = { ...at };
          shot.origin = { ...at };
          if (!shot.lieLocked && shot.lie !== "tee") shot.lie = detectLie(at, holeData(), course());
        }
        renumberHole(active.holes[active.currentHole - 1]);
        refreshShotAdjustReadout();
        refreshLiePills();
        map?.requestDraw();
      }
    },
    onTileMissOffline: () => {
      if (settings.mapMode === "sat") {
        settings.mapMode = "vec";
        toast("Offline — using vector map");
        syncMap();
        updateHoleHud();
      }
    },
    onShotTap: (id) => openShotEditor(id),
    onShotMoved: (id, at) => moveShotAt(id, at),
    onPlaceShot: (at) => onMapPlaceTap(at),
    onImagery: () => refreshAttrib(),
    onView: () => paintMapOverlays(),
  });
  map.resize();
  if (!player) player = { ...teeSpot(h) };
  seedCaddieTarget();
  keepEditPlayerOnHole();
  syncMap(true);
  requestAnimationFrame(() => {
    if (skipNextHoleFit) {
      skipNextHoleFit = false;
      return;
    }
    if (screen === "hole" && map && !shotEditorOpen) syncMap(true);
  });
  updateHoleHud();
  bindHole();
  if (shotEditorOpen && selectedShotId) {
    focusSelectedShot(!shotAdjustSnap);
    refreshShotAdjustReadout();
  }
  shotAdjustSnap = false;
  if (liveGpsActive()) startGps();
  else stopGps();
}

function holePickerHtml(current: number): string {
  const cell = (n: number): string => {
    const hole = course().holes[n - 1];
    const hs = active!.holes[n - 1];
    const strokes = holeStrokes(hs);
    const diff = strokes - hs.par;
    const badge =
      strokes > 0 && diff === -1
        ? `<span class="pick-badge birdie">${strokes}</span>`
        : strokes > 0 && diff === 1
          ? `<span class="pick-badge bogey">${strokes}</span>`
          : strokes > 0 && diff <= -2
            ? `<span class="pick-badge eagle">${strokes}</span>`
            : strokes > 0 && diff >= 2
              ? `<span class="pick-badge dbl">${strokes}</span>`
              : "";
    return `<button class="pick-cell ${n === current ? "sel" : ""}" data-jump="${n}">
      <strong>${n}</strong>
      <span>P${hs.par} · ${holeYardage(hole, active!.teeId)}y</span>
      ${badge}
    </button>`;
  };
  const grid = (from: number): string =>
    Array.from({ length: 9 }, (_, i) => cell(from + i)).join("");
  return `<div class="picker-scrim" data-act="close-picker"></div>
    <div class="hole-picker" role="dialog" aria-label="Choose hole">
      <div class="pick-label">Front 9</div>
      <div class="pick-grid">${grid(1)}</div>
      <div class="pick-label">Back 9</div>
      <div class="pick-grid">${grid(10)}</div>
    </div>`;
}

function holeFitBounds(h: HoleData): LatLng[] {
  const hs = active?.holes[h.number - 1];
  const shots = hs?.shots.flatMap((shot) => [shot.start, shot.end]) ?? [];
  return [teeSpot(h), h.teePoint, currentPin(), h.greenCenter, h.greenFront, h.greenBack, ...h.greenPolygon, ...shots];
}

function syncMap(fit = false): void {
  if (!map || !active) return;
  const camera = restoreCamera;
  restoreCamera = null;
  const h = holeData();
  const headerEl = document.querySelector<HTMLElement>(".hole-header") ?? document.querySelector<HTMLElement>(".caddie-pill");
  const dockEl = document.querySelector<HTMLElement>(".dock") ?? document.querySelector<HTMLElement>(".caddie-dock");
  const header = Math.ceil(headerEl?.getBoundingClientRect().height ?? 56) + 8;
  const sheet = document.querySelector<HTMLElement>(".shot-adjust-bar");
  const dock = sheet
    ? Math.ceil(sheet.getBoundingClientRect().height) + 28
    : Math.ceil(dockEl?.getBoundingClientRect().height ?? 78) + 8;
  const framed = viewOnly() || roundEdit || holeEdit;
  map.setScene({
    course: course(),
    hole: h,
    pin: currentPin(),
    player: player ?? teeSpot(h),
    target,
    mode: settings.mapMode,
    demoDrag: active.mode === "demo" && !roundEdit,
    liveGps: liveGpsActive() && Boolean(gps),
    gpsAccuracyM: gps?.accuracy ?? 0,
    frameMode: viewOnly() || roundEdit || holeEdit || swingsOf(active.holes[h.number - 1]).length === 0 ? "overview" : "approach",
    editShots: !viewOnly() && (roundEdit || holeEdit),
    pinEdit: !viewOnly(),
    shots: active.holes[h.number - 1].shots,
    fit: camera ? false : fit,
    camera: camera ?? undefined,
    fitAnchor: teeSpot(h),
    fitBounds: framed ? holeFitBounds(h) : undefined,
    frameTop: header,
    frameBottom: dock,
    view: "hole",
    selectedShotId,
    moveShotId,
    placeMode: mapPlaceArmed(),
    placeFocus,
    placeHold: !caddieOn() && !viewOnly() && !shotEditorOpen && !holeEdit && !placeShot && !placeFocus && !moveShotId && !roundSheet && !holePicker && !shotSheet && !shotWaitMap,
    greenTapPin: caddieOn(),
  });
  paintMapOverlays();
}

function mapPlaceArmed(): boolean {
  if (shotWaitMap) return true;
  return mapPlacementArmed({
    placeShot,
    clubPicker: false,
    holeEdit,
    liveGps: liveGpsActive(),
    fixUsable: liveFixUsable(),
  });
}

function placePromptHtml(): string {
  const copy = holeEdit ? "Tap map to place shot" : "Tap anywhere on the hole to zoom in";
  return `<div class="place-prompt"><span>${copy} · </span><button data-act="cancel-place">Cancel</button></div>`;
}

function placeYardageText(): string {
  if (!map || !active) return "";
  const at = map.getCenter();
  const pin = currentPin();
  const hole = holeData();
  if (pointInPolygon(at, hole.greenPolygon)) {
    const feet = Math.max(1, Math.round(yardsBetween(at, pin) * 3));
    return `${feet} ft to pin`;
  }
  const toPin = yardsBetween(at, pin);
  const unit = unitSuffix(settings.units);
  return `${formatYards(toPin, settings.units)} ${unit} to pin`;
}

function placeConfirmHtml(): string {
  return `<div class="place-confirm">
    <span id="place-yards">${esc(placeYardageText())}</span>
    <div class="place-confirm-row">
      <button data-act="cancel-place">Cancel</button>
      <button class="place-here" data-act="place-here">Place Shot Here</button>
    </div>
  </div>`;
}

function refreshPlaceConfirm(): void {
  const label = document.getElementById("place-yards");
  if (label) label.textContent = placeYardageText();
}

function onMapPlaceTap(at: LatLng): void {
  if (holeEdit) {
    placeEditedShot(at);
    return;
  }
  if (shotWaitMap) {
    shotDraft = chooseSpot(shotDraft, at);
    if (shotDraft.club) logShotAt(shotDraft.club, at);
    else {
      shotWaitMap = false;
      shotSheet = true;
      render();
    }
    return;
  }
  beginShotPlaceFocus(at);
}

function beginShotPlaceFocus(at: LatLng): void {
  if (viewOnly() || !map) return;
  placeFocus = true;
  placeShot = true;
  clubPicker = false;
  document.querySelector(".toast")?.remove();
  document.querySelector(".map-pane")?.classList.add("placing-focus");
  syncMap();
  map.beginPlaceFocus(at);
  syncPlacePrompt();
  updateHoleHud();
}

function confirmPlaceShot(): void {
  if (!map || !placeFocus) return;
  const at = map.getCenter();
  placeEditedShot(at);
}

function placedShotLie(at: LatLng, hs: HoleScore): Shot["lie"] {
  const hole = holeData(hs.number);
  if (pointInPolygon(at, hole.greenPolygon)) return "green";
  if (swingsOf(hs).length === 0 && yardsBetween(at, teeSpot(hole)) < 18) return "tee";
  return "fairway";
}

function suggestedTeeClub(hs: HoleScore): string {
  if (hs.par !== 3) return "Dr";
  const hole = holeData(hs.number);
  return suggestClub(Math.max(1, yardsBetween(teeSpot(hole), hs.pin)), bagClubs(), "tee");
}

function suggestedPlacedClub(at: LatLng, lie: Shot["lie"], hs: HoleScore): string {
  if (swingsOf(hs).length === 0 || lie === "tee") return suggestedTeeClub(hs);
  return suggestClub(Math.max(1, yardsBetween(at, hs.pin)), bagClubs(), lie);
}

function syncPlacePrompt(): void {
  const pane = document.querySelector(".map-pane");
  if (!pane) return;
  pane.querySelector(".place-prompt")?.remove();
  pane.querySelector(".place-confirm")?.remove();
  pane.classList.toggle("placing-focus", placeFocus);
  if (placeFocus) {
    pane.insertAdjacentHTML("beforeend", placeConfirmHtml());
    pane.querySelector("[data-act=cancel-place]")?.addEventListener("click", () => cancelPlaceShot());
    pane.querySelector("[data-act=place-here]")?.addEventListener("click", () => confirmPlaceShot());
    return;
  }
  if (!placeShot) return;
  pane.insertAdjacentHTML("beforeend", placePromptHtml());
  pane.querySelector("[data-act=cancel-place]")?.addEventListener("click", () => cancelPlaceShot());
}

function cancelPlaceShot(): void {
  placeShot = false;
  placeFocus = false;
  map?.cancelPlaceFocus();
  if (!holeEdit) clubPicker = false;
  render();
}

function refreshDock(): void {
  if (!active || screen !== "hole") return;
  const hs = active.holes[active.currentHole - 1];
  const shotCount = holeShotTotal(hs);
  const shotsBtn = document.querySelector("[data-act=shots]");
  if (shotsBtn) shotsBtn.textContent = shotChipLabel(shotCount);
  const putt = document.getElementById("putt-label");
  if (putt) putt.textContent = puttCountLabel(hs.putts);
  const pill = document.querySelector<HTMLElement>(".score-pill");
  if (pill) {
    const rel = scoreToPar(active);
    pill.textContent = formatRel(rel);
    pill.className = `score-pill ${rel < 0 ? "under" : rel === 0 ? "even" : "over"}`;
  }
  const holePill = document.getElementById("hole-score-pill");
  if (holePill) {
    holePill.textContent = holeScorePillText(hs);
    holePill.hidden = holeStrokes(hs) <= 0;
  }
  refreshAttrib();
  refreshLastShot();
  const cta = document.querySelector(".shot-cta");
  if (cta) cta.textContent = holeEdit ? "+ Add Shot" : "+ Track Shot";
}

function shotChipLabel(count: number): string {
  return `${count} SHOT${count === 1 ? "" : "S"}`;
}

function refreshLastShot(): void {
  const el = document.getElementById("last-shot");
  if (!el || !active || !player) return;
  const swings = swingsOf(active.holes[active.currentHole - 1]);
  const last = swings[swings.length - 1];
  if (!last) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  const editing = roundEdit || viewOnly() || Boolean(active.finishedAt);
  const raw = editing ? last.distanceYards : yardsBetween(last.start, player);
  if (editing && raw < 1) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  const yards = formatYards(raw, settings.units);
  const unit = unitSuffix(settings.units);
  el.hidden = false;
  el.innerHTML = `<span class="last-shot-top"><span class="last-dot"></span><span class="last-shot-label">Last shot</span></span><strong>${yards} ${unit}</strong>`;
}

function fitYardageCard(root: ParentNode | null): void {
  if (!root) return;
  const cards: HTMLElement[] = [];
  if (root instanceof HTMLElement && root.matches(".fmb, .fmb-rail, .caddie-yards")) cards.push(root);
  root.querySelectorAll<HTMLElement>(".fmb, .fmb-rail, .caddie-yards").forEach((card) => cards.push(card));
  for (const card of cards) {
    const digits = Math.max(0, ...[...card.querySelectorAll(".bf, .mid")].map((node) => (node.textContent ?? "").replace(/\D/g, "").length));
    card.classList.toggle("wide-yards", digits >= 4);
    card.classList.toggle("digits-5", digits >= 5);
    card.classList.toggle("digits-6", digits >= 6);
  }
}

function keepEditPlayerOnHole(): void {
  if (!active || liveGpsActive()) return;
  if (!(roundEdit || active.finishedAt || active.mode === "demo")) return;
  const hole = holeData();
  const last = swingsOf(active.holes[active.currentHole - 1]).at(-1);
  const anchors = [hole.teePoint, hole.greenCenter, last?.start, last?.end].filter((point): point is LatLng => Boolean(point));
  const limit = roundEdit || active.finishedAt ? 120 : 700;
  const at = player;
  if (at && anchors.some((point) => yardsBetween(at, point) < limit)) return;
  player = last ? { ...last.start } : { ...teeSpot(hole) };
}

function updateHoleHud(): void {
  if (!map || !active || screen !== "hole") return;
  const hud = map.hud();
  if (!hud) return;
  const units = settings.units;
  const hero = document.getElementById("hero-yards");
  if (hero) {
    const custom = Boolean(pinOverride) || yardsBetween(currentPin(), holeData().pin) > 2;
    hero.innerHTML = `
      <div class="lbl">BACK</div><div class="bf">${formatYards(hud.back, units)}</div>
      <div class="lbl">${custom ? "PIN" : "MID"}</div><div class="mid ${custom ? "pin" : ""}">${formatYards(custom ? Math.round(yardsBetween(player ?? teeSpot(), currentPin())) : hud.middle, units)}</div>
      <div class="lbl">FRONT</div><div class="bf">${formatYards(hud.front, units)}</div>`;
  }
  paintMapOverlays();
  const strip = document.getElementById("club-strip");
  if (strip) {
    strip.classList.toggle("open", clubPicker);
    if (!clubPicker) {
      strip.innerHTML = "";
      strip.dataset.ready = "";
    } else {
      const suggested = tournamentOn() ? "" : suggestedClubNow();
      const chosen = userPickedClub ?? suggested;
      const signature = bagClubs().map((c) => c.name).join("|");
      if (strip.dataset.ready !== signature) {
        strip.innerHTML = `<div class="club-strip-bar"><button class="tap-map${placeShot ? " on" : ""}" data-act="tap-map" aria-pressed="${placeShot ? "true" : "false"}" aria-label="Tap map to place shot"><span>Tap map</span> <span>to place</span> <span>shot</span></button></div><i class="club-strip-rule" aria-hidden="true"></i><div class="club-chips">${bagClubs()
          .map((c) => `<button class="${c.name === chosen ? "suggested" : ""}" data-club="${esc(c.name)}">${esc(clubLabel(c.name))}</button>`)
          .join("")}</div>`;
        strip.dataset.ready = signature;
        strip.querySelector("[data-act=tap-map]")?.addEventListener("click", () => {
          placeShot = !placeShot;
          placeFocus = false;
          clubPicker = true;
          const tap = strip.querySelector<HTMLElement>("[data-act=tap-map]");
          tap?.classList.toggle("on", placeShot);
          tap?.setAttribute("aria-pressed", placeShot ? "true" : "false");
          syncPlacePrompt();
          syncMap();
          updateHoleHud();
        });
        strip.querySelectorAll<HTMLElement>("[data-club]").forEach((el) => {
          el.addEventListener("click", () => {
            const club = el.dataset.club || "7i";
            userPickedClub = club;
            if (liveClubTapLogsAtGps(liveGpsActive(), placeShot, liveFixUsable())) {
              logShot(club);
              return;
            }
            strip.querySelectorAll<HTMLElement>("[data-club]").forEach((chip) => {
              chip.classList.toggle("suggested", chip.dataset.club === userPickedClub);
            });
          });
        });
        const chips = strip.querySelector<HTMLElement>(".club-chips");
        centerClubChip(chips, chips?.querySelector<HTMLElement>(`[data-club="${CSS.escape(chosen)}"]`) ?? null);
      } else {
        strip.querySelectorAll<HTMLElement>("[data-club]").forEach((chip) => {
          chip.classList.toggle("suggested", chip.dataset.club === chosen);
        });
        const tap = strip.querySelector<HTMLElement>("[data-act=tap-map]");
        tap?.classList.toggle("on", placeShot);
        tap?.setAttribute("aria-pressed", placeShot ? "true" : "false");
      }
    }
  }
  syncPlacePrompt();
  refreshLastShot();
  const stale = liveGpsActive() && (gpsStale || (lastFixAt > 0 && Date.now() - lastFixAt > 5000));
  renderCompanion(hud, stale ? "yard-dim" : "");
  const warn = document.getElementById("gps-warn");
  if (warn) {
    if (!liveGpsActive()) warn.innerHTML = "";
    else if (gpsError) warn.innerHTML = `<div class="gps-warn">${esc(gpsError)}</div>`;
    else if (stale) warn.innerHTML = `<div class="gps-warn">Last fix ${Math.round((Date.now() - lastFixAt) / 1000)} s ago</div>`;
    else if (gps && gps.accuracy > 15)
      warn.innerHTML = `<div class="gps-warn">GPS ±${Math.round(gps.accuracy)} m</div>`;
    else warn.innerHTML = "";
  }
}

function renderCompanion(hud: NonNullable<ReturnType<HoleMap["hud"]>>, dim: string): void {
  const comp = document.getElementById("companion");
  if (!comp || !active || !map) return;
  const hs = active.holes[active.currentHole - 1];
  const shotCount = hs.shots.filter((s) => !s.putt).length;
  const units = settings.units;
  const u = unitSuffix(units);
  const trn = tournamentOn();
  const showPlays = !trn && settings.playsLike;
  const playsMid =
    showPlays && wind && player
      ? playsLikeYards(hud.middle, bearingDeg(player, currentPin()), wind.speedMph, wind.directionFromDeg)
      : null;
  const windLine =
    showPlays && wind && player
      ? `<div class="row-between"><span>${windArrow(wind.directionFromDeg, bearingDeg(player, currentPin()))} ${Math.round(wind.speedMph)} mph ${windRelativeLabel(bearingDeg(player, currentPin()), wind.directionFromDeg)}</span><strong class="plays" style="color:var(--accent-teal)">Plays ${formatYards(playsMid ?? hud.middle, units)}</strong></div>`
      : "";
  const carryBlock =
    hud.carry != null && hud.toGreen != null && player && target
      ? `<div class="split">
          <div><div class="lbl">PLAYER → TARGET</div><div class="big">${formatYards(hud.carry, units)}<small> ${u}</small></div>${!showPlays || !wind ? "" : `<div class="plays">Plays ${formatYards(playsLikeYards(hud.carry, bearingDeg(player, target), wind.speedMph, wind.directionFromDeg), units)}</div>`}</div>
          <div><div class="lbl">TARGET → GREEN</div><div class="big">${formatYards(hud.toGreen, units)}<small> ${u}</small></div>${!showPlays || !wind ? "" : `<div class="plays">Plays ${formatYards(playsLikeYards(hud.toGreen, bearingDeg(target, currentPin()), wind.speedMph, wind.directionFromDeg), units)}</div>`}</div>
        </div>`
      : `<p class="note">Tap the fairway to measure a target.</p>`;
  comp.innerHTML = `
    <div class="row-between">
      <div>
        <p class="rail-title">${esc(course().displayName)}</p>
        <p class="rail-sub">${esc(teeShortName(tee()))} Tees · ${tee().totalYardage.toLocaleString()} yd · Par ${course().par}</p>
      </div>
      <span class="gps-pill">${viewOnly() ? "VIEW" : roundEdit || active.finishedAt ? "EDIT" : active.mode === "demo" ? "PREVIEW" : gps ? "GPS" : "GPS …"}</span>
    </div>
    <section class="card">
      <div class="fmb-rail ${dim}">
        <div><div class="note">FRONT</div><div class="bf">${formatYards(hud.front, units)}</div></div>
        <div><div class="note">MIDDLE</div><div class="mid">${formatYards(hud.middle, units)}</div></div>
        <div><div class="note">BACK</div><div class="bf">${formatYards(hud.back, units)}</div></div>
      </div>
      ${windLine}
    </section>
    <section class="card">${carryBlock}</section>
    <div class="actions">
      <button data-act="green">Green View</button>
      ${viewOnly() ? "" : `<button data-act="shots">${shotCount} Shots</button>`}
      <button data-act="scorecard">Scorecard</button>
      ${viewOnly() ? "" : `<button data-act="finish">Finish</button>`}
    </div>`;
  fitYardageCard(comp);
  comp.querySelector("[data-act=green]")?.addEventListener("click", () => openGreenView());
  comp.querySelector("[data-act=shots]")?.addEventListener("click", () => {
    shotsHole = active!.currentHole;
    screen = "shots";
    render();
  });
  comp.querySelector("[data-act=scorecard]")?.addEventListener("click", () => {
    screen = "scorecard";
    render();
  });
  comp.querySelector("[data-act=finish]")?.addEventListener("click", () => askFinishRound());
}

function refreshAttrib(): void {
  const attrib = document.querySelector(".attrib");
  if (!attrib) return;
  attrib.textContent = settings.mapMode === "sat" ? (map?.imageryAttribution() ?? "Google · OSM") : "© OpenStreetMap · ODbL";
}


function refreshGreenGpsNote(): void {
  const note = document.getElementById("green-gps-note");
  if (!note) return;
  if (!liveGpsActive()) {
    note.textContent = "";
    note.hidden = true;
    return;
  }
  const text = greenGpsNote || gpsError || (gpsStale ? "GPS fix is stale" : "");
  note.textContent = text;
  note.hidden = !text;
}

function lockPinAtGps(): void {
  if (!active || !liveGpsActive()) return;
  if (!gps || !liveFixUsable()) {
    greenGpsNote = "No usable GPS fix yet — pin was not moved";
    refreshGreenGpsNote();
    toast(greenGpsNote);
    return;
  }
  const at = { lat: gps.lat, lng: gps.lng };
  pinOverride = { ...at };
  const pinned = active.holes[active.currentHole - 1];
  pinned.pin = { ...at };
  if (pinned.putts > 0) relinkShots(pinned);
  persist();
  greenGpsNote = "";
  if (screen === "green") syncGreen();
  else {
    syncMap();
    updateHoleHud();
  }
  refreshGreenGpsNote();
  const weak = gps.accuracy > 15;
  toast(weak ? "Pin set · weak GPS" : "Pin locked to your GPS");
}

function sheetTeeDot(teeSet: { id: string; color: string }): string {
  const spec: Record<string, string> = {
    gold: "#D9A93A",
    blue: "#3B82F6",
    white: "#F5F8FB",
    green: "#22C55E",
  };
  return spec[teeSet.id] ?? teeDotColor(teeSet as Parameters<typeof teeDotColor>[0]);
}

function sgReadout(bench: SgBenchmark): string {
  return bench === "pga" ? "PGA" : `${bench} HCP`;
}

function roundSettingsHtml(): string {
  if (!active) return "";
  const tees = course().teeSets;
  const activeTee = tee();
  const playsDisabled = tournamentOn();
  return `
    <div class="sheet-scrim" data-act="close-sheet"></div>
    <section class="round-sheet" role="dialog" aria-modal="true" aria-label="Round and Settings">
      <div class="sheet-drag" data-sheet-drag>
        <div class="sheet-grab" aria-hidden="true"><i></i></div>
        <div class="sheet-head">
          <button class="sheet-done done-pill" data-act="close-sheet" aria-label="Close Round & Settings">Done</button>
          <div class="sheet-title">
            <strong>Round Settings</strong>
            <span>${esc(course().displayName)}</span>
          </div>
          <div class="sheet-capsule-safe" aria-hidden="true"></div>
        </div>
      </div>
      <div class="sheet-body">
        <div class="sheet-section">
          <div class="sheet-kicker"><span>CURRENT ROUND</span><span>Hole ${active.currentHole} of 18</span></div>
          <div class="sheet-card">
            <div class="sheet-actions">
              <button class="sheet-end" data-act="end-hole">End Hole ${active.currentHole} →</button>
              <button class="sheet-finish" data-act="finish-round">
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6.5 20.5V4.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M8 5h10.2l-2.6 3.6L18.2 12.2H8z" fill="currentColor"/></svg>
                <span>Finish Round</span>
              </button>
            </div>
            <button class="menu-action" data-act="switch-book">Switch / Manage Caddie Scout Book<span aria-hidden="true">›</span></button>
          </div>
        </div>
        <div class="sheet-section">
          <div class="sheet-kicker"><span>ROUND SETUP</span></div>
          <div class="sheet-card">
            <div class="sheet-block">
              <div class="sheet-line">
                <strong>Active Tee Box</strong>
                <span class="sheet-readout" id="tee-readout">${esc(teeShortName(activeTee))} · ${activeTee.totalYardage.toLocaleString()} yd</span>
              </div>
              <div class="sheet-tees" role="group" aria-label="Active tee box">
                ${tees
                  .map(
                    (t) =>
                      `<button class="${t.id === active!.teeId ? "active" : ""}" data-tee="${esc(t.id)}"><i style="background:${sheetTeeDot(t)}"></i>${esc(teeShortName(t))}</button>`,
                  )
                  .join("")}
              </div>
            </div>
            <div class="sheet-line sheet-toggle">
              <div>
                <strong>Preview Mode</strong>
                <span>Explore holes without live GPS</span>
              </div>
              <button class="switch ${active.mode === "demo" ? "on" : ""}" data-act="demo" aria-pressed="${active.mode === "demo"}" aria-label="Preview Mode"><i></i></button>
            </div>
          </div>
        </div>
        <div class="sheet-section">
          <div class="sheet-kicker"><span>MAP & ANALYTICS</span></div>
          <div class="sheet-card">
            <div class="sheet-line sheet-map">
              <strong>Map Style</strong>
              <div class="sheet-seg" role="group" aria-label="Map style">
                <button class="${settings.mapMode === "sat" ? "active" : ""}" data-act="map-sat">Satellite</button>
                <button class="${settings.mapMode === "vec" ? "active" : ""}" data-act="map-vec">Vector (Offline)</button>
              </div>
            </div>
            <div class="sheet-line sheet-toggle ${playsDisabled ? "is-disabled" : ""}">
              <div>
                <strong>Plays-Like & Wind</strong>
                <span>Wind-adjusted yardages</span>
              </div>
              <button class="switch ${settings.playsLike && !playsDisabled ? "on" : ""}" data-act="plays" aria-pressed="${settings.playsLike}" aria-label="Plays-Like and Wind" ${playsDisabled ? "disabled" : ""}><i></i></button>
            </div>
            <div class="sheet-line sheet-toggle">
              <div>
                <strong>Tournament Mode <em>USGA 4.3</em></strong>
                <span>Hides Plays-Like & wind</span>
              </div>
              <button class="switch ${tournamentOn() ? "on" : ""}" data-act="trn" aria-pressed="${tournamentOn()}" aria-label="Tournament Mode"><i></i></button>
            </div>
            <div class="sheet-block sheet-bench">
              <div class="sheet-line">
                <strong>Strokes Gained Benchmark</strong>
                <span class="sheet-readout teal">${esc(sgReadout(settings.sgBenchmark))}</span>
              </div>
              <div class="sheet-bench-seg" role="group" aria-label="Strokes Gained benchmark">
                ${(["pga", "0", "5", "10", "15", "20"] as SgBenchmark[])
                  .map((b) => `<button class="${settings.sgBenchmark === b ? "active" : ""}" data-bench="${b}">${b === "pga" ? "PGA" : b}</button>`)
                  .join("")}
              </div>
            </div>
          </div>
        </div>
        <footer class="sheet-about">
          <div class="sheet-about-mark">${brandMarkHtml(48)}</div>
          <strong>Talon</strong>
          <span>Golf GPS · v1.5</span>
          <p>Stockton & Lodi 3-Course Pack</p>
          <p>Spanos · Micke Grove · Swenson</p>
        </footer>
      </div>
    </section>`;
}

function switchHud(): void {
  if (!active) return;
  restoreCamera = map?.getCamera() ?? null;
  skipNextHoleFit = true;
  active.caddieHud = !active.caddieHud;
  persist();
  render();
}

function bindHole(): void {
  app().querySelector(".hole-header [data-act=round-menu]")?.addEventListener("click", () => {
    roundSheet = true;
    render();
  });
  app().querySelector(".hole-header [data-act=scorecard]")?.addEventListener("click", () => {
    roundSheet = false;
    screen = "scorecard";
    render();
  });
  app().querySelector("[data-act=pin]")?.addEventListener("click", () => lockPinAtGps());
  bindRoundSheet();
  app().querySelector("[data-act=prev]")?.addEventListener("click", () => changeHole(-1));
  app().querySelector("[data-act=next]")?.addEventListener("click", () => changeHole(1));
  app().querySelector("[data-act=holes]")?.addEventListener("click", () => {
    holePicker = !holePicker;
    render();
  });
  app().querySelector("[data-act=close-picker]")?.addEventListener("click", () => {
    holePicker = false;
    render();
  });
  app().querySelector("[data-act=recenter]")?.addEventListener("click", () => {
    map?.recenter();
  });
  app().querySelectorAll<HTMLElement>("[data-jump]").forEach((el) => {
    el.addEventListener("click", () => jumpHole(Number(el.dataset.jump)));
  });
  app().querySelector("[data-act=shot]")?.addEventListener("click", () => openShotSheet());
  app().querySelector("[data-act=green]")?.addEventListener("click", () => openGreenView());
  app().querySelector("[data-act=plan]")?.addEventListener("click", () => {
    planOpen = true;
    holeScoreOpen = false;
    render();
  });
  app().querySelector("[data-act=hole-score]")?.addEventListener("click", () => {
    if (viewOnly()) return;
    holeScoreOpen = true;
    planOpen = false;
    render();
  });
  bindHoleScore();
  bindPlanDrawer();
  app().querySelector("[data-act=add-shot]")?.addEventListener("click", () => {
    if (clubPicker) logShot(clubToLog());
    else openClubPicker();
  });
  bindShotSheet();
  bindDoneEdit(app());
  bindEditFromView(app());
  app().querySelector("[data-act=view-hole-back]")?.addEventListener("click", () => {
    screen = "scorecard";
    render();
  });
  bindShotAdjustBar();
  app().querySelector("[data-act=cancel-place]")?.addEventListener("click", () => cancelPlaceShot());
  app().querySelector("[data-act=place-here]")?.addEventListener("click", () => confirmPlaceShot());
  app().querySelector("[data-act=edit-back]")?.addEventListener("click", () => exitHoleEdit());
  app().querySelector("[data-act=shots]")?.addEventListener("click", () => {
    if (!active) return;
    const swings = swingsOf(active.holes[active.currentHole - 1]);
    const last = swings[swings.length - 1];
    if (!last) {
      toast("Log a shot first");
      return;
    }
    openShotEditor(last.id);
  });
  syncSheetFocus();
  app().querySelector("[data-act=putt-minus]")?.addEventListener("click", () => bumpPutts(-1));
  app().querySelector("[data-act=putt-plus]")?.addEventListener("click", () => bumpPutts(1));
  app().querySelector("[data-act=reset-demo]")?.addEventListener("click", () => {
    player = { ...teeSpot() };
    target = null;
    clubPicker = false;
    syncMap();
    updateHoleHud();
    refreshDock();
  });
  const pill = app().querySelector<HTMLElement>("[data-act=trn-hold]");
  if (pill) {
    const start = () => {
      holdStart = performance.now();
      const bar = pill.querySelector<HTMLElement>(".hold");
      const tick = () => {
        const p = Math.min(1, (performance.now() - holdStart) / 1500);
        if (bar) bar.style.transform = `scaleX(${p})`;
        if (p >= 1) {
          settings.tournamentMode = false;
          if (active) active.tournamentLegal = false;
          toast("Tournament Mode off");
          render();
          return;
        }
        holdTimer = requestAnimationFrame(tick);
      };
      holdTimer = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(holdTimer);
      const bar = pill.querySelector<HTMLElement>(".hold");
      if (bar) bar.style.transform = "scaleX(0)";
    };
    pill.addEventListener("pointerdown", start);
    pill.addEventListener("pointerup", stop);
    pill.addEventListener("pointerleave", stop);
  }
}

let sheetWasOpen = false;
let sheetScrollTop = 0;

function closeRoundSheet(): void {
  const body = app().querySelector<HTMLElement>(".sheet-body");
  if (body) sheetScrollTop = body.scrollTop;
  roundSheet = false;
  render();
}

function syncSheetFocus(): void {
  if (roundSheet && !sheetWasOpen) {
    sheetScrollTop = 0;
    app().querySelector<HTMLElement>(".sheet-done")?.focus();
  } else if (roundSheet) {
    const body = app().querySelector<HTMLElement>(".sheet-body");
    if (body) body.scrollTop = sheetScrollTop;
  } else if (sheetWasOpen) {
    app().querySelector<HTMLElement>(".hole-menu")?.focus();
  }
  sheetWasOpen = roundSheet;
}

function bindSheetDrag(
  sheet: HTMLElement,
  body: HTMLElement,
  zone: HTMLElement,
  close: () => void = closeRoundSheet,
  threshold = 80,
): void {
  let pointerId: number | null = null;
  let startY = 0;
  let startT = 0;
  let lastY = 0;
  let lastT = 0;
  let dragging = false;
  let fromBody = false;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const setOffset = (y: number) => {
    sheet.style.setProperty("--sheet-y", `${Math.max(0, y)}px`);
  };

  const finish = (dismiss: boolean) => {
    sheet.classList.remove("dragging");
    if (dismiss) {
      sheet.classList.add("closing");
      const finishClose = () => close();
      if (reduced) finishClose();
      else window.setTimeout(finishClose, 180);
      return;
    }
    setOffset(0);
  };

  const onMove = (e: PointerEvent) => {
    if (pointerId !== e.pointerId) return;
    const dy = e.clientY - startY;
    if (!dragging) {
      if (fromBody && body.scrollTop > 0) {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        pointerId = null;
        return;
      }
      if (dy < 8) return;
      dragging = true;
      sheet.classList.add("dragging");
      zone.setPointerCapture?.(e.pointerId);
    }
    e.preventDefault();
    setOffset(dy);
    lastY = e.clientY;
    lastT = performance.now();
  };

  const onUp = (e: PointerEvent) => {
    if (pointerId !== e.pointerId) return;
    const dy = Math.max(0, e.clientY - startY);
    const dt = Math.max(1, performance.now() - lastT);
    const velocity = (e.clientY - lastY) / dt;
    const flick = dy / Math.max(1, performance.now() - startT);
    const wasDragging = dragging;
    pointerId = null;
    dragging = false;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    if (!wasDragging) return;
    finish(dy > threshold || velocity > 0.5 || flick > 0.5);
  };

  const arm = (e: PointerEvent, bodyPull: boolean) => {
    if (e.button != null && e.button !== 0) return;
    if (bodyPull && body.scrollTop > 0) return;
    if ((e.target as HTMLElement).closest("button, a, input")) return;
    pointerId = e.pointerId;
    startY = e.clientY;
    startT = performance.now();
    lastY = e.clientY;
    lastT = performance.now();
    dragging = false;
    fromBody = bodyPull;
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  zone.addEventListener("pointerdown", (e) => arm(e, false));
  body.addEventListener("pointerdown", (e) => arm(e, true));
}

function bindRoundSheet(): void {
  if (!roundSheet || !active) return;
  app().querySelectorAll("[data-act=close-sheet]").forEach((el) => {
    el.addEventListener("click", () => closeRoundSheet());
  });
  const sheet = app().querySelector<HTMLElement>(".round-sheet");
  const body = app().querySelector<HTMLElement>(".sheet-body");
  const zone = app().querySelector<HTMLElement>("[data-sheet-drag]");
  if (sheet && body && zone) bindSheetDrag(sheet, body, zone);
  app().querySelector("[data-act=end-hole]")?.addEventListener("click", () => endCurrentHole());
  app().querySelector(".round-sheet [data-act=switch-book]")?.addEventListener("click", () => {
    roundSheet = false;
    openBookList("round");
  });
  app().querySelector("[data-act=finish-round]")?.addEventListener("click", () => askFinishRound());
  app().querySelector("[data-act=map-sat]")?.addEventListener("click", () => {
    settings.mapMode = "sat";
    persist();
    syncMap();
    refreshAttrib();
    render();
  });
  app().querySelector("[data-act=map-vec]")?.addEventListener("click", () => {
    settings.mapMode = "vec";
    persist();
    syncMap();
    refreshAttrib();
    render();
  });
  app().querySelector("[data-act=plays]")?.addEventListener("click", () => {
    if (tournamentOn()) return;
    settings.playsLike = !settings.playsLike;
    persist();
    render();
  });
  app().querySelector(".round-sheet [data-act=trn]")?.addEventListener("click", () => {
    const next = !tournamentOn();
    settings.tournamentMode = next;
    if (active) active.tournamentLegal = next;
    persist();
    render();
  });
  app().querySelector("[data-act=caddie]")?.addEventListener("click", () => switchHud());
  app().querySelectorAll<HTMLElement>(".round-sheet [data-bench]").forEach((el) => {
    el.addEventListener("click", () => {
      settings.sgBenchmark = el.dataset.bench as SgBenchmark;
      persist();
      keepScroll(".sheet-body");
      render();
    });
  });
  app().querySelectorAll<HTMLElement>(".round-sheet [data-tee]").forEach((el) => {
    el.addEventListener("click", () => {
      if (!active) return;
      active.teeId = el.dataset.tee || active.teeId;
      prefs.teeId = active.teeId;
      const t = tee();
      active.holes.forEach((h, i) => {
        h.par = resolvePar(course().holes[i], t);
      });
      if (active.mode === "demo") player = { ...teeSpot() };
      target = null;
      persist();
      render();
    });
  });
  app().querySelector("[data-act=demo]")?.addEventListener("click", () => {
    if (!active) return;
    active.mode = active.mode === "demo" ? "live" : "demo";
    prefs.mode = active.mode;
    if (active.mode === "demo") {
      stopGps();
      player = { ...teeSpot() };
    } else {
      player = null;
      target = null;
      gps = null;
      lastFixAt = 0;
      startGps();
    }
    persist();
    render();
  });
}

function endCurrentHole(): void {
  if (!active) return;
  const hs = active.holes[active.currentHole - 1];
  if (holeStrokes(hs) > 0) hs.holed = true;
  roundSheet = false;
  if (active.currentHole >= 18) {
    persist();
    toast("Hole 18 closed");
    render();
    return;
  }
  jumpHole(active.currentHole + 1);
}

function changeHole(dir: number): void {
  if (!active) return;
  let n = active.currentHole + dir;
  if (n < 1) n = 18;
  if (n > 18) n = 1;
  jumpHole(n);
}

function jumpHole(n: number): void {
  if (!active) return;
  selectedShotId = null;
  moveShotId = null;
  shotEditorOpen = false;
  clubSheetOpen = false;
  map?.endShotAdjust();
  const hs = active.holes[active.currentHole - 1];
  if (!roundEdit && n !== active.currentHole && (hs.putts > 0 || hs.holed)) hs.holed = true;
  active.currentHole = n;
  pinOverride = null;
  target = null;
  approachTarget = null;
  roundSheet = false;
  clubPicker = false;
  shotSheet = false;
  shotWaitMap = false;
  planOpen = false;
  holeScoreOpen = false;
  pinPopover = null;
  clearClubOverride();
  placeShot = false;
  placeFocus = false;
  holePicker = false;
  player = active.mode === "demo" || roundEdit ? { ...teeSpot() } : player;
  seedCaddieTarget();
  render();
}

function openClubPicker(): void {
  shotEditorOpen = false;
  selectedShotId = null;
  placeShot = false;
  placeFocus = false;
  clubPicker = true;
  syncMap();
  updateHoleHud();
}

function logShot(club: string): void {
  if (viewOnly() || !active) return;
  if (liveGpsActive() && !liveFixUsable()) {
    toast("Waiting for GPS fix — tap map to place shot");
    return;
  }
  const liveAt = liveGpsActive() && gps && liveFixUsable() ? { lat: gps.lat, lng: gps.lng } : null;
  if (!liveAt && !player) return;
  logShotAt(club, liveAt ?? { ...player! });
}

function logShotAt(club: string, start: LatLng): void {
  if (viewOnly() || !active) return;
  const hs = active.holes[active.currentHole - 1];
  const lie = swingsOf(hs).length === 0 ? "tee" : detectLie(start, holeData(), course());
  const shot: Shot = {
    id: uid(),
    hole: active.currentHole,
    index: 1,
    start,
    end: { ...start },
    origin: { ...start },
    club,
    lie,
    endLie: lie,
    distanceYards: 0,
    startToPin: yardsBetween(start, currentPin()),
    penalty: 0,
  };
  insertSwingBeforePutts(hs.shots, shot);
  renumberHole(hs);
  clubPicker = false;
  shotSheet = false;
  shotWaitMap = false;
  shotDraft = emptyDraft("gps");
  clearClubOverride();
  moveShotId = null;
  undoShot = { hole: active.currentHole, id: shot.id, club };
  persist();
  render();
  toastUndo(`${clubLabel(club)} logged`);
}

function moveShotAt(id: string, at: LatLng): void {
  if (!active) return;
  const hs = active.holes[active.currentHole - 1];
  const shot = hs.shots.find((s) => s.id === id);
  if (!shot) return;
  shot.start = { ...at };
  shot.origin = { ...at };
  if (!shot.lieLocked && shot.lie !== "tee") shot.lie = detectLie(at, holeData(), course());
  renumberHole(hs);
  persist();
  syncMap();
  refreshDock();
  if (shotEditorOpen && selectedShotId === id) {
    refreshShotAdjustReadout();
    return;
  }
  if (moveShotId === id) moveShotId = null;
}

function bumpPutts(delta: number): void {
  if (viewOnly() || !active) return;
  const hs = active.holes[active.currentHole - 1];
  player = map?.getPlayer() ?? player;
  if (delta > 0) {
    materializeMissingPutts(hs);
    writePuttShot(hs, nextPuttSpot(loggedPutts(hs).map((s) => s.start)));
    hs.putts = loggedPutts(hs).length;
  } else if (delta < 0) {
    hs.putts = Math.max(0, hs.putts - 1);
    const putts = loggedPutts(hs);
    while (putts.length > hs.putts) {
      const last = putts.pop();
      if (last) hs.shots = hs.shots.filter((s) => s.id !== last.id);
    }
    relinkPuttShots(hs);
  }
  persist();
  syncMap();
  refreshDock();
}

function openEditShot(id: string, holeNo: number): void {
  if (!active) return;
  active.currentHole = holeNo;
  openShotEditor(id);
}

function bindDoneEdit(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>("[data-act=done-edit]").forEach((el) => {
    const stop = (event: Event) => {
      event.stopPropagation();
    };
    el.addEventListener("pointerdown", stop);
    el.addEventListener("pointerup", stop);
    el.addEventListener("touchstart", stop, { passive: true });
    el.addEventListener("touchend", stop, { passive: true });
    el.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (viewEditReturn) finishViewEdit();
      else if (roundEdit) exitRoundEdit();
      else exitHoleEdit();
    });
  });
}

function bindEditFromView(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>("[data-act=edit-from-view]").forEach((el) => {
    const stop = (event: Event) => {
      event.stopPropagation();
    };
    el.addEventListener("pointerdown", stop);
    el.addEventListener("pointerup", stop);
    el.addEventListener("touchstart", stop, { passive: true });
    el.addEventListener("touchend", stop, { passive: true });
    el.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      enterEditFromView();
    });
  });
}

function enterEditFromView(): void {
  if (!active || !viewOnly()) return;
  viewEditReturn = true;
  roundView = false;
  roundEdit = true;
  holeEdit = true;
  editReturn = "scorecard";
  shotEditorOpen = false;
  clubSheetOpen = false;
  selectedShotId = null;
  render();
}

function finishViewEdit(): void {
  if (!active) return;
  persistGreenIfNeeded();
  recalculateRound(active, course());
  persist();
  const holeNo = active.currentHole;
  viewEditReturn = false;
  roundEdit = false;
  holeEdit = false;
  shotEditorOpen = false;
  clubSheetOpen = false;
  selectedShotId = null;
  map?.endShotAdjust();
  openHoleView(holeNo);
}

function openHoleView(holeNo: number): void {
  if (!active) return;
  active.currentHole = holeNo;
  shotsHole = holeNo;
  roundView = true;
  roundEdit = false;
  holeEdit = false;
  viewEditReturn = false;
  shotEditorOpen = false;
  clubSheetOpen = false;
  selectedShotId = null;
  selectedPutt = -1;
  pinOverride = null;
  target = null;
  const last = swingsOf(active.holes[holeNo - 1]).at(-1);
  player = last ? { ...last.start } : { ...teeSpot(holeData(holeNo)) };
  screen = "hole";
  render();
}

function openShotEditor(id: string): void {
  if (!active || viewOnly()) return;
  const shot = active.holes[active.currentHole - 1].shots.find((s) => s.id === id);
  if (!shot || shot.putt) return;
  const switching = shotEditorOpen && Boolean(map) && screen === "hole" && Boolean(document.querySelector(".shot-adjust-bar"));
  selectedShotId = id;
  shotEditorOpen = true;
  clubSheetOpen = false;
  clubPicker = false;
  moveShotId = null;
  holePicker = false;
  screen = "hole";
  if (switching) {
    refreshShotAdjustBar();
    syncMap();
    focusSelectedShot(true);
    return;
  }
  render();
}

function focusSelectedShot(animate: boolean): void {
  if (!map || !active || !selectedShotId || !shotEditorOpen) return;
  const shot = active.holes[active.currentHole - 1].shots.find((s) => s.id === selectedShotId);
  if (!shot) return;
  const bar = document.querySelector<HTMLElement>(".shot-adjust-bar");
  const pills = document.querySelector<HTMLElement>(".lie-pills");
  const inset = (bar ? Math.round(bar.getBoundingClientRect().height) : 64) + (pills ? Math.round(pills.getBoundingClientRect().height) + 8 : 0);
  map.beginShotAdjust({ ...shot.start }, inset, animate);
}

function shotAdjustReadoutText(): string {
  if (!active || !selectedShotId) return "Slide the map to place the shot";
  const hs = active.holes[active.currentHole - 1];
  const shot = hs.shots.find((s) => s.id === selectedShotId);
  if (!shot) return "Slide the map to place the shot";
  const length = shot.distanceYards > 0 ? shot.distanceYards : yardsBetween(shot.start, shot.end);
  const toPin = yardsBetween(shot.start, currentPin());
  const lengthLabel = length < 15 ? `${Math.max(1, Math.round(length * 3))} ft` : `${Math.round(length)} yd`;
  const pinLabel = toPin < 15 ? `${Math.max(1, Math.round(toPin * 3))} ft` : `${Math.round(toPin)} yd`;
  return `${clubLabel(shot.club)} · ${lengthLabel} · ${pinLabel} to pin`;
}

function refreshShotAdjustReadout(): void {
  const label = document.getElementById("shot-adjust-readout");
  if (label) label.textContent = shotAdjustReadoutText();
}

function holeScorePillText(hs: HoleScore): string {
  const strokes = holeStrokes(hs);
  if (strokes <= 0) return `– · Par ${hs.par}`;
  const diff = strokes - hs.par;
  if (diff === 0) return `${strokes} · Par`;
  return `${strokes} · ${diff > 0 ? "+" : ""}${diff}`;
}

function liePillChoices(shot: Shot): Shot["lie"][] {
  const first = active ? swingsOf(active.holes[active.currentHole - 1])[0]?.id === shot.id : false;
  return first ? ["tee", "fairway", "rough", "sand", "recovery", "green"] : ["fairway", "rough", "sand", "recovery", "green"];
}

function liePillLabel(lie: Shot["lie"]): string {
  if (lie === "recovery") return "Recovery";
  if (lie === "sand") return "Sand";
  return lieLabel(lie);
}

function liePillsHtml(): string {
  if (!active || !selectedShotId) return "";
  const shot = active.holes[active.currentHole - 1].shots.find((s) => s.id === selectedShotId);
  if (!shot) return "";
  const shown = shot.lie === "water" ? "recovery" : shot.lie;
  return `<div class="lie-pills" id="lie-pills" role="group" aria-label="Shot lie">
    ${liePillChoices(shot).map((lie) => `<button type="button" class="lie-pill ${shown === lie ? "on" : ""}" data-lie="${lie}">${esc(liePillLabel(lie))}</button>`).join("")}
  </div>`;
}

function refreshLiePills(): void {
  const row = document.getElementById("lie-pills");
  if (!row || !active || !selectedShotId) return;
  const shot = active.holes[active.currentHole - 1].shots.find((s) => s.id === selectedShotId);
  if (!shot) return;
  const shown = shot.lie === "water" ? "recovery" : shot.lie;
  row.querySelectorAll<HTMLElement>("[data-lie]").forEach((el) => {
    el.classList.toggle("on", el.dataset.lie === shown);
  });
}

function shotAdjustBarHtml(): string {
  if (!active || !selectedShotId) return "";
  const shot = active.holes[active.currentHole - 1].shots.find((s) => s.id === selectedShotId);
  if (!shot) return "";
  return `<div class="shot-adjust-bar" role="toolbar" aria-label="Shot adjust">
    <button data-act="change-club">Change Club</button>
    <button class="danger-text" data-act="delete-shot">Delete</button>
    <button class="shot-adjust-done done-pill" data-act="shot-adjust-done">Done</button>
  </div>`;
}

function shotClubSheetHtml(): string {
  if (!active || !selectedShotId || !clubSheetOpen) return "";
  const shot = active.holes[active.currentHole - 1].shots.find((s) => s.id === selectedShotId);
  if (!shot) return "";
  return `<section class="shot-club-sheet" role="dialog" aria-label="Change club">
    <div class="shot-quick-head">
      <strong>Change Club · ${esc(clubLabel(shot.club))}</strong>
      <button class="shot-x" data-act="close-club-sheet" aria-label="Close">×</button>
    </div>
    <div class="shot-quick-clubs">
      ${bagClubs().map((club) => `<button class="${club.name === shot.club ? "on" : ""}" data-adjust-club="${esc(club.name)}">${esc(clubLabel(club.name))}</button>`).join("")}
    </div>
  </section>`;
}

function refreshShotAdjustBar(): void {
  const pane = document.querySelector(".map-pane");
  const existing = pane?.querySelector(".shot-adjust-bar");
  if (!pane) return;
  if (existing) existing.outerHTML = shotAdjustBarHtml();
  else pane.insertAdjacentHTML("beforeend", shotAdjustBarHtml());
  const pills = pane.querySelector(".lie-pills");
  if (pills) pills.outerHTML = liePillsHtml();
  else pane.insertAdjacentHTML("beforeend", liePillsHtml());
  pane.querySelector(".shot-club-sheet")?.remove();
  if (clubSheetOpen) pane.insertAdjacentHTML("beforeend", shotClubSheetHtml());
  bindShotAdjustBar();
  refreshShotAdjustReadout();
}

function closeShotAdjust(commit: boolean): void {
  if (commit && active) {
    renumberHole(active.holes[active.currentHole - 1]);
    persist();
  }
  shotEditorOpen = false;
  clubSheetOpen = false;
  selectedShotId = null;
  map?.endShotAdjust();
  render();
}

function bindShotAdjustBar(): void {
  if (!shotEditorOpen || !active) return;
  const stop = (event: Event) => {
    event.stopPropagation();
  };
  const bar = app().querySelector<HTMLElement>(".shot-adjust-bar");
  bar?.addEventListener("pointerdown", stop);
  bar?.addEventListener("touchstart", stop, { passive: true });
  app().querySelector("[data-act=change-club]")?.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    clubSheetOpen = true;
    refreshShotAdjustBar();
  });
  app().querySelector("[data-act=delete-shot]")?.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!active || !selectedShotId) return;
    const hs = active.holes[active.currentHole - 1];
    hs.shots = hs.shots.filter((s) => s.id !== selectedShotId);
    closeShotAdjust(true);
  });
  app().querySelector("[data-act=shot-adjust-done]")?.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    closeShotAdjust(true);
  });
  app().querySelector("[data-act=close-club-sheet]")?.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    clubSheetOpen = false;
    refreshShotAdjustBar();
  });
  app().querySelectorAll<HTMLElement>("[data-adjust-club]").forEach((el) => {
    el.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!active || !selectedShotId) return;
      const shot = active.holes[active.currentHole - 1].shots.find((s) => s.id === selectedShotId);
      if (!shot) return;
      shot.club = el.dataset.adjustClub || shot.club;
      clubSheetOpen = false;
      refreshShotAdjustBar();
      syncMap();
      map?.requestDraw();
    });
  });
  scrollSelectedClubChip();
  bindLiePills();
}

function bindLiePills(): void {
  const row = document.getElementById("lie-pills");
  if (!row || !active || !selectedShotId) return;
  row.addEventListener("pointerdown", (event) => event.stopPropagation());
  row.querySelectorAll<HTMLElement>("[data-lie]").forEach((el) => {
    el.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!active || !selectedShotId) return;
      const hs = active.holes[active.currentHole - 1];
      const shot = hs.shots.find((s) => s.id === selectedShotId);
      const lie = el.dataset.lie as Shot["lie"] | undefined;
      if (!shot || !lie) return;
      shot.lie = lie;
      shot.lieLocked = true;
      renumberHole(hs);
      persist();
      refreshLiePills();
      refreshDock();
      syncMap();
      map?.requestDraw();
    });
  });
}

function scrollSelectedClubChip(): void {
  if (!clubSheetOpen) return;
  const strip = app().querySelector<HTMLElement>(".shot-club-sheet .shot-quick-clubs");
  const chip = strip?.querySelector<HTMLElement>("button.on") ?? null;
  requestAnimationFrame(() => {
    chip?.scrollIntoView({ inline: "center", block: "nearest" });
  });
}

function centerClubChip(strip: HTMLElement | null, chip: HTMLElement | null): void {
  if (!strip || !chip) return;
  requestAnimationFrame(() => {
    if (chip === strip.querySelector("button")) {
      strip.scrollLeft = 0;
      return;
    }
    chip.scrollIntoView({ inline: "center", block: "nearest" });
    const stripBox = strip.getBoundingClientRect();
    const chipBox = chip.getBoundingClientRect();
    const delta = chipBox.left + chipBox.width / 2 - (stripBox.left + stripBox.width / 2);
    strip.scrollLeft += delta;
  });
}


function prepareGreenView(): void {
  if (!active) return;
  const hs = active.holes[active.currentHole - 1];
  player = map?.getPlayer() ?? player;
  materializeMissingPutts(hs);
  greenPutts = hs.shots.filter((s) => s.putt).map((s) => ({ ...s.start }));
  approachTarget = { ...holeData().greenCenter };
  greenNeedsFit = true;
  roundSheet = false;
}

function openGreenView(): void {
  if (!active) return;
  prepareGreenView();
  screen = "green";
  render();
}

function persistGreenPutts(): void {
  if (!active || viewOnly()) return;
  const hs = active.holes[active.currentHole - 1];
  hs.shots = hs.shots.filter((s) => !s.putt);
  const pin = currentPin();
  greenPutts.forEach((start, i) => {
    const next = greenPutts[i + 1] ?? pin;
    hs.shots.push({
      id: uid(),
      hole: hs.number,
      index: i + 1,
      start: { ...start },
      end: { ...next },
      club: "Pt",
      lie: "green",
      endLie: "green",
      distanceYards: yardsBetween(start, next),
      startToPin: yardsBetween(start, pin),
      putt: true,
      proximityFt: Math.max(1, Math.round(yardsBetween(start, pin) * 3)),
    });
  });
  hs.putts = greenPutts.length;
  recalculateHoleAndRound(active, hs.number - 1, course());
  persist();
}

function approachHeaderText(): string {
  if (!player || !approachTarget) return "APPROACH TARGET · —";
  const yards = yardsBetween(player, approachTarget);
  const shown = yards < 15 ? `${Math.max(1, Math.round(yards * 3))} ft` : `${Math.round(yards)} yd`;
  return `APPROACH TARGET · ${shown}`;
}

function refreshApproachHeader(): void {
  const pill = document.getElementById("approach-pill");
  if (pill) pill.textContent = approachHeaderText();
}

function placeLoggedPutt(at?: LatLng): void {
  if (!active) return;
  if (liveGpsActive() && !at) {
    if (!gps || !liveFixUsable()) {
      greenGpsNote = "No usable GPS fix yet — putt was not placed";
      refreshGreenGpsNote();
      toast(greenGpsNote);
      return;
    }
  }
  player = map?.getPlayer() ?? player;
  greenPutts.push(at ? { ...at } : nextPuttSpot(greenPutts));
  selectedPutt = greenPutts.length - 1;
  greenGpsNote = "";
  persistGreenPutts();
  refreshGreenPutts();
}

function playerSpot(): LatLng | null {
  if (liveGpsActive() && gps && liveFixUsable()) return { lat: gps.lat, lng: gps.lng };
  return player ?? map?.getPlayer() ?? null;
}

function addManualPutt(): void {
  if (!active || viewOnly()) return;
  const pin = currentPin();
  const previous = greenPutts[greenPutts.length - 1] ?? null;
  const previousFeet = previous ? puttFeetFromPin(pin, previous) : null;
  const feet = nextManualPuttFeet(previousFeet);
  const approach = bearingDeg(player ?? teeSpot(), pin);
  greenPutts.push(manualPuttSpot(pin, previous, feet, approach, holeData().greenPolygon));
  selectedPutt = -1;
  persistGreenPutts();
  syncHoleCard(active.holes[active.currentHole - 1], holeData(), course());
  refreshGreenPutts();
}

function logGpsPutt(): void {
  if (!active || viewOnly()) return;
  const at = playerSpot();
  if (!at) {
    toast("No usable GPS fix yet");
    return;
  }
  greenPutts.push(clampPuttToPolygon(at, holeData().greenPolygon));
  persistGreenPutts();
  syncHoleCard(active.holes[active.currentHole - 1], holeData(), course());
  refreshGreenPutts();
}

function undoLastPutt(): void {
  if (!active || viewOnly() || !greenPutts.length) return;
  greenPutts.pop();
  selectedPutt = -1;
  persistGreenPutts();
  if (active) syncHoleCard(active.holes[active.currentHole - 1], holeData(), course());
  refreshGreenPutts();
}

function syncGpsPuttWidth(): void {
  const stepper = app().querySelector<HTMLElement>(".putt-stepper");
  const button = app().querySelector<HTMLElement>("[data-act=gps-putt]");
  if (!stepper || !button) return;
  button.style.width = `${stepper.offsetWidth}px`;
}

function refreshGreenPutts(): void {
  if (!active || screen !== "green") return;
  const putts = Math.max(active.holes[active.currentHole - 1].putts, greenPutts.length);
  const label = app().querySelector(".putt-stepper strong");
  if (label) label.textContent = `PUTTS ${putts}`;
  syncGpsPuttWidth();
  syncGreen();
  paintGreenYards();
  paintGreenSg();
}

function setPinAtPlayer(): void {
  if (!active || viewOnly()) return;
  const at = playerSpot();
  if (!at) {
    toast("No usable GPS fix yet — pin was not moved");
    return;
  }
  const clamped = clampPuttToPolygon(at, holeData().greenPolygon);
  if (yardsBetween(at, clamped) > 15) {
    toast("Walk onto the green to set pin by GPS, or drag the flag");
    return;
  }
  pinOverride = { ...clamped };
  active.holes[active.currentHole - 1].pin = { ...clamped };
  persist();
  syncGreen();
  paintGreenYards();
  toast("Pin set to your position");
}

function paintGreenYards(): void {
  const hero = document.getElementById("hero-yards");
  if (!hero || !map || !active) return;
  const hud = map.hud();
  if (!hud) return;
  const units = settings.units;
  const pinYards = Math.round(yardsBetween(player ?? teeSpot(), currentPin()));
  hero.innerHTML = `
    <div class="lbl">BACK</div><div class="bf">${formatYards(hud.back, units)}</div>
    <div class="lbl">PIN</div><div class="mid pin">${formatYards(pinYards, units)}</div>
    <div class="lbl">FRONT</div><div class="bf">${formatYards(hud.front, units)}</div>`;
}

function renderGreenView(): void {
  if (!active) {
    screen = "setup";
    render();
    return;
  }
  const h = holeData();
  const rel = scoreToPar(active);
  const tone = rel < 0 ? "under" : rel === 0 ? "even" : "over";
  const putts = Math.max(active.holes[h.number - 1].putts, greenPutts.length);
  app().innerHTML = `
    <div class="green-screen">
      <canvas id="hole-canvas"></canvas>
      <header class="green-bar">
        <button class="green-back hole-back" data-act="back" aria-label="Back to hole">‹ Hole ${h.number}</button>
        <div class="live-hole"><strong>Green View</strong><span>PAR ${h.par}</span></div>
        <button class="score-pill ${tone}" data-act="scorecard" aria-label="Open scorecard">${formatRel(rel)}</button>
      </header>
      <div class="hero-yards" id="hero-yards"></div>
      <div id="green-gps-note" class="gps-warn" hidden></div>
      ${viewOnly() ? "" : `<button class="set-pin" data-act="set-pin" aria-label="Set Pin"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M7.2 21V3.6" stroke="#FFFFFF" stroke-width="2.1" stroke-linecap="round"/><path d="M8.4 4.2h10.2l-2.5 3.7 2.5 3.7H8.4z" fill="#F5C542"/></svg><span>Set Pin</span></button>
      <div class="green-dock v19">
        <div class="row gps-row">
          <button data-act="gps-putt">GPS Putt</button>
        </div>
        <div class="row putt-row">
          <div class="putt-stepper">
            <button data-act="putt-minus" aria-label="Fewer putts">−</button>
            <strong>PUTTS ${putts}</strong>
            <button data-act="putt-plus" aria-label="More putts">+</button>
          </div>
        </div>
      </div>`}
    </div>`;
  const canvas = document.getElementById("hole-canvas") as HTMLCanvasElement;
  map = new HoleMap({
    canvas,
    onChange: () => {
      const pin = map?.getPin();
      if (pin && active && yardsBetween(pin, currentPin()) > 0.4) {
        pinOverride = pin;
        active.holes[active.currentHole - 1].pin = pin;
        persist();
      }
      const marks = map?.getPuttMarks();
      if (marks) greenPutts = marks.map((p) => ({ ...p }));
      persistGreenPutts();
      paintGreenYards();
      paintGreenSg();
    },
    onApproachTarget: (p) => {
      approachTarget = { ...p };
      refreshApproachHeader();
    },
    onPlacePutt: (p) => placeLoggedPutt(p),
    onPuttTap: (index) => {
      if (viewOnly()) return;
      selectedPutt = index;
      render();
    },
    onImagery: () => refreshAttrib(),
  });
  map.resize();
  syncGreen();
  paintGreenYards();
  paintGreenSg();
  refreshGreenGpsNote();
  if (liveGpsActive()) startGps();
  else stopGps();
  app().querySelector("[data-act=back]")?.addEventListener("click", () => {
    const marks = map?.getPuttMarks();
    if (marks) greenPutts = marks.map((p) => ({ ...p }));
    persistGreenPutts();
    selectedPutt = -1;
    screen = "hole";
    render();
  });
  app().querySelector("[data-act=scorecard]")?.addEventListener("click", () => {
    screen = "scorecard";
    render();
  });
  syncGpsPuttWidth();
  app().querySelector("[data-act=gps-putt]")?.addEventListener("click", () => logGpsPutt());
  app().querySelector("[data-act=set-pin]")?.addEventListener("click", () => setPinAtPlayer());
  app().querySelector("[data-act=putt-minus]")?.addEventListener("click", () => undoLastPutt());
  app().querySelector("[data-act=putt-plus]")?.addEventListener("click", () => addManualPutt());
}

function greenFramePad(): { top: number; bottom: number } {
  const screenEl = document.querySelector<HTMLElement>(".green-screen");
  const head = document.querySelector<HTMLElement>(".green-bar, .green-head");
  const dock = document.querySelector<HTMLElement>(".green-dock");
  const quick = document.querySelector<HTMLElement>(".putt-quick");
  if (!screenEl || !head || !dock) return { top: 180, bottom: 150 };
  const box = screenEl.getBoundingClientRect();
  const top = Math.ceil(head.getBoundingClientRect().bottom - box.top) + 18;
  const bottomEdge = quick ? Math.min(dock.getBoundingClientRect().top, quick.getBoundingClientRect().top) : dock.getBoundingClientRect().top;
  const bottom = Math.ceil(box.bottom - bottomEdge) + 18;
  return { top, bottom };
}


function syncGreen(): void {
  if (!map || !active) return;
  const h = holeData();
  const frame = greenFramePad();
  map.setScene({
    course: course(),
    hole: h,
    pin: currentPin(),
    player: liveGpsActive() && gps ? { lat: gps.lat, lng: gps.lng } : (player ?? teeSpot(h)),
    target: null,
    mode: settings.mapMode,
    demoDrag: false,
    view: "green",
    puttMarks: greenPutts,
    selectedPutt,
    approachTarget: approachTarget ?? h.greenCenter,
    liveGps: liveGpsActive() && Boolean(gps),
    gpsAccuracyM: gps?.accuracy ?? 0,
    showApproach: !liveGpsActive() && !roundEdit,
    puttPlace: roundEdit && !viewOnly(),
    puttEdit: !viewOnly(),
    pinEdit: !viewOnly(),
    fit: greenNeedsFit,
    frameTop: frame.top,
    frameBottom: frame.bottom,
  });
  greenNeedsFit = false;
  const editing = !viewOnly() && selectedPutt >= 0 && Boolean(greenPutts[selectedPutt]);
  if (editing) {
    const quick = document.getElementById("putt-quick");
    const inset = quick ? Math.round(quick.getBoundingClientRect().height + 16) : 72;
    const mark = greenPutts[selectedPutt];
    if (!map.isPuttAdjusting()) map.beginPuttAdjust(mark, inset);
    else map.anchorPuttAdjust(mark);
  } else {
    map.endPuttAdjust();
  }
  refreshApproachHeader();
}

function paintGreenSg(): void {
  const chip = document.getElementById("sg-chip");
  if (!chip || !active || !greenPutts.length) {
    if (chip) chip.textContent = "";
    return;
  }
  const pin = currentPin();
  let sg = 0;
  greenPutts.forEach((p, i) => {
    const startFt = Math.max(1, yardsBetween(p, pin) * 3);
    const next = greenPutts[i + 1];
    const endFt = next ? Math.max(1, yardsBetween(next, pin) * 3) : 0;
    const eStart = expectedPutt(startFt);
    const eEnd = next ? expectedPutt(endFt) : 0;
    sg += eStart - eEnd - 1;
  });
  const signed = `${sg >= 0 ? "+" : ""}${sg.toFixed(2)} SG Putt`;
  chip.textContent = signed;
}

function expectedPutt(feet: number): number {
  // Local copy of the green table curve used by strokes gained.
  if (feet <= 3) return 1.04;
  if (feet <= 8) return 1.5;
  if (feet <= 20) return 1.87;
  return 2.1;
}


function renderShotList(): void {
  if (!active) {
    screen = "setup";
    render();
    return;
  }
  const hs = active.holes[shotsHole - 1];
  const shots = hs.shots.filter((s) => !s.putt);
  app().innerHTML = `
    <main class="screen scroll shot-list">
      <header class="topbar">
        <button class="icon-btn" data-act="back" aria-label="Back">‹</button>
        <h1 style="margin:0;font-size:18px">Hole ${shotsHole} shots</h1>
        <span style="width:44px"></span>
      </header>
      <div class="hole-strip">${active.holes.map((h) => `<button class="${h.number === shotsHole ? "sel" : ""}" data-hole="${h.number}">${h.number}</button>`).join("")}</div>
      ${
        shots.length
          ? shots
              .map(
                (s, i) => `<div class="shot-row">
                  <button class="shot-main" data-edit="${esc(s.id)}"><strong>${s.index} · ${esc(clubLabel(s.club))}</strong><span>${Math.round(s.distanceYards)} yd · ${esc(lieLabel(s.endLie))}${s.penalty ? ` · +${s.penalty}` : ""}</span></button>
                  <button data-up="${i}" ${i === 0 ? "disabled" : ""}>↑</button>
                  <button data-down="${i}" ${i === shots.length - 1 ? "disabled" : ""}>↓</button>
                </div>`,
              )
              .join("")
          : `<p class="note">No shots logged on this hole.</p>`
      }
      <button class="cta" data-act="missed">Add Missed Shot</button>
    </main>`;
  app().querySelector("[data-act=back]")?.addEventListener("click", () => {
    screen = "hole";
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-hole]").forEach((el) => {
    el.addEventListener("click", () => {
      shotsHole = Number(el.dataset.hole);
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-edit]").forEach((el) => {
    el.addEventListener("click", () => openEditShot(el.dataset.edit || "", shotsHole));
  });
  app().querySelectorAll<HTMLElement>("[data-up]").forEach((el) => {
    el.addEventListener("click", () => reorderShot(Number(el.dataset.up), -1));
  });
  app().querySelectorAll<HTMLElement>("[data-down]").forEach((el) => {
    el.addEventListener("click", () => reorderShot(Number(el.dataset.down), 1));
  });
  app().querySelector("[data-act=missed]")?.addEventListener("click", () => addMissedShot());
}

function reorderShot(index: number, dir: number): void {
  if (viewOnly() || !active) return;
  const hs = active.holes[shotsHole - 1];
  const shots = hs.shots.filter((s) => !s.putt);
  const j = index + dir;
  if (j < 0 || j >= shots.length) return;
  const a = shots[index];
  const b = shots[j];
  const ai = hs.shots.indexOf(a);
  const bi = hs.shots.indexOf(b);
  hs.shots[ai] = b;
  hs.shots[bi] = a;
  renumberHole(hs);
  render();
}

function addMissedShot(): void {
  if (viewOnly() || !active) return;
  openHoleEdit(shotsHole, "shots");
}

function openHoleEdit(holeNo: number, back: "scorecard" | "playback" | "shots"): void {
  if (!active) return;
  active.currentHole = holeNo;
  shotsHole = holeNo;
  holeEdit = true;
  if (active.finishedAt) {
    roundEdit = true;
    roundView = false;
  }
  placeShot = false;
  placeFocus = false;
  editReturn = back;
  selectedShotId = null;
  shotEditorOpen = false;
  moveShotId = null;
  clubPicker = false;
  holePicker = false;
  target = null;
  pinOverride = null;
  const last = swingsOf(active.holes[holeNo - 1]).at(-1);
  player = last ? { ...last.start } : { ...teeSpot(holeData(holeNo)) };
  screen = "hole";
  render();
}

function exitHoleEdit(): void {
  const back = editReturn;
  holeEdit = false;
  placeShot = false;
  placeFocus = false;
  clubPicker = false;
  editReturn = null;
  shotEditorOpen = false;
  selectedShotId = null;
  if (back === "playback" && active?.finishedAt) {
    playbackRound = active;
    playbackHole = active.currentHole;
    active = null;
    screen = "playback";
  } else if (back === "shots") {
    screen = "shots";
  } else {
    screen = "scorecard";
  }
  render();
}

function placeEditedShot(at: LatLng): void {
  if (viewOnly() || !active || !mapPlaceArmed()) return;
  const holeNo = active.currentHole;
  const hole = holeData(holeNo);
  const hs = active.holes[holeNo - 1];
  const fromShotBar = !holeEdit && (placeFocus || clubPicker);
  const lie = fromShotBar ? placedShotLie(at, hs) : detectLie(at, hole, course());
  const shot: Shot = {
    id: uid(),
    hole: holeNo,
    index: swingsOf(hs).length + 1,
    start: { ...at },
    end: { ...at },
    origin: { ...at },
    club: userPickedClub
      ?? (tournamentOn()
        ? (bagClubs()[0]?.name ?? "7i")
        : fromShotBar
          ? suggestedPlacedClub(at, lie, hs)
          : suggestClub(Math.max(1, yardsBetween(at, hs.pin)), bagClubs(), lie)),
    lie,
    endLie: lie,
    distanceYards: 0,
    startToPin: yardsBetween(at, hs.pin),
    penalty: 0,
  };
  const puttAt = hs.shots.findIndex((item) => item.putt);
  if (puttAt >= 0) hs.shots.splice(puttAt, 0, shot);
  else hs.shots.push(shot);
  renumberHole(hs);
  placeShot = false;
  placeFocus = false;
  clubPicker = false;
  clearClubOverride();
  map?.cancelPlaceFocus();
  persist();
  openShotEditor(shot.id);
}


function renderBuilder(): void {
  if (!active) {
    screen = "setup";
    render();
    return;
  }
  const h = course().holes[builderHole - 1];
  app().innerHTML = `
    <div class="hole-shell">
      <div class="map-pane">
        <canvas id="hole-canvas"></canvas>
        <header class="hole-header">
          <button class="icon-btn" data-act="back" aria-label="Back">‹</button>
          <div class="hole-spec">BUILDER · HOLE ${builderHole} · PAR ${resolvePar(h, tee())}</div>
        </header>
        <div class="builder-hint">
          <strong>Tap each landing spot in order</strong>
          <p class="note">${builderShots.length} marked · lie and club fill in automatically</p>
          <div class="actions" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:8px">
            <button class="util" data-act="undo">Undo</button>
            <button class="util" data-act="putt">Putts ${active.holes[builderHole - 1].putts}</button>
            <button class="util" data-act="next">${builderHole === 18 ? "Finish" : "Next hole"}</button>
          </div>
        </div>
      </div>
    </div>`;
  const canvas = document.getElementById("hole-canvas") as HTMLCanvasElement;
  map = new HoleMap({
    canvas,
    onChange: () => {
      const t = map?.getTarget();
      if (t) {
        builderShots.push(t);
        commitBuilderShot(t);
      }
    },
  });
  map.resize();
  player = builderShots.at(-1) ?? h.teePoint;
  map.setScene({
    course: course(),
    hole: h,
    pin: h.pin,
    player,
    target: null,
    mode: settings.mapMode,
    demoDrag: false,
    playbackShots: active.holes[builderHole - 1].shots,
    playbackProgress: 1,
    fit: true,
  });
  app().querySelector("[data-act=back]")?.addEventListener("click", () => {
    screen = "rounds";
    render();
  });
  app().querySelector("[data-act=undo]")?.addEventListener("click", () => {
    builderShots.pop();
    active!.holes[builderHole - 1].shots.pop();
    render();
  });
  app().querySelector("[data-act=putt]")?.addEventListener("click", () => {
    active!.holes[builderHole - 1].putts += 1;
    render();
  });
  app().querySelector("[data-act=next]")?.addEventListener("click", () => {
    active!.holes[builderHole - 1].holed = true;
    if (builderHole === 18) finishRound();
    else {
      builderHole++;
      builderShots = [];
      active!.currentHole = builderHole;
      render();
    }
  });
}

function commitBuilderShot(end: LatLng): void {
  if (!active) return;
  const h = course().holes[builderHole - 1];
  const hs = active.holes[builderHole - 1];
  const start = hs.shots.length ? hs.shots[hs.shots.length - 1].end : h.teePoint;
  const lie = hs.shots.length === 0 ? "tee" : detectLie(start, h, course());
  hs.shots.push({
    id: uid(),
    hole: builderHole,
    index: hs.shots.length + 1,
    start,
    end,
    club: suggestClub(yardsBetween(start, end), bagClubs(), lie),
    lie,
    endLie: detectLie(end, h, course()),
    distanceYards: yardsBetween(start, end),
    startToPin: yardsBetween(start, h.pin),
  });
  render();
}

function renderPlayback(): void {
  const round = playbackRound ?? rounds.find((r) => r.sample);
  if (!round) {
    screen = "setup";
    render();
    return;
  }
  playbackRound = round;
  if (singleShot) {
    renderSingleShot(round);
    return;
  }
  if (tracerOpen) {
    renderTracer(round);
    return;
  }
  const c = getCourse(courses, round.courseId);
  const t = getTee(c, round.teeId);
  const sg = strokesGainedRound(round, settings.sgBenchmark);
  const played = round.holes.filter((h) => holeStrokes(h) > 0);
  const total = played.reduce((a, h) => a + holeStrokes(h), 0);
  const toPar = played.reduce((a, h) => a + holeStrokes(h) - h.par, 0);
  const parPlayed = played.reduce((a, h) => a + h.par, 0);
  const out = played.filter((h) => h.number <= 9).reduce((a, h) => a + holeStrokes(h), 0);
  const inn = played.filter((h) => h.number >= 10).reduce((a, h) => a + holeStrokes(h), 0);
  const mix = scoreMix(played);
  const clubs = clubPerformance(round);
  const bench = benchmarkLabel(settings.sgBenchmark);
  const analytics = buildRoundAnalytics(round, c, settings.sgBenchmark);
  const when = summaryDate(round.finishedAt ?? round.startedAt);
  app().innerHTML = `
    <main class="summary-screen" data-summary="1">
      <header class="summary-nav">
        <button class="summary-back" data-act="rounds">‹ Rounds</button>
        <div class="summary-nav-right">
          <button class="summary-pill" data-act="summary-scorecard">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 9h8M8 12h8M8 15h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
            Scorecard
          </button>
          <button class="summary-share" data-act="share-summary" aria-label="Share round summary">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10M8.5 7.5 12 4l3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 12v6.2A1.8 1.8 0 0 0 7.8 20h8.4a1.8 1.8 0 0 0 1.8-1.8V12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
          </button>
        </div>
      </header>
      <section class="summary-hero">
        <div class="summary-hero-top">
          <span class="round-complete">ROUND COMPLETE</span>
          <span class="holes-badge">✓ ${played.length} ${played.length === 1 ? "hole" : "holes"}</span>
        </div>
        <h1>${esc(c.displayName)}</h1>
        <p class="summary-meta">${esc(teeShortName(t))} Tees · ${t.totalYardage.toLocaleString()} yd · ${esc(when)}</p>
        <div class="summary-score-row">
          <div>
            <div class="summary-scoreline">
              <strong class="summary-score">${total || "–"}</strong>
              <span class="topar-pill ${toPar > 0 ? "over" : toPar < 0 ? "under" : "even"}">${formatRel(toPar)}</span>
            </div>
            <p class="summary-nines">OUT ${out || "–"} · IN ${inn || "–"} · PAR ${parPlayed || c.par}</p>
          </div>
          <div class="sg-hero">
            <span>STROKES GAINED</span>
            <strong class="${sg.total >= 0 ? "pos" : "neg"}" data-sg-total>${signed(sg.total)}</strong>
            <small>vs ${esc(bench)}</small>
          </div>
        </div>
        <div class="score-mix" aria-hidden="true">
          ${mixBar(mix)}
        </div>
        <div class="score-mix-legend">
          <span><i class="eagle"></i>${pluralize(mix.eagle, "Eagle")}</span>
          <span><i class="birdie"></i>${pluralize(mix.birdie, "Birdie")}</span>
          <span><i class="par"></i>${pluralize(mix.par, "Par")}</span>
          <span><i class="bogey"></i>${pluralize(mix.bogey, "Bogey")}</span>
          <span><i class="dbl"></i>${mix.dbl} Dbl+</span>
        </div>
      </section>
      <button class="watch-replay" data-act="replay">▶ Watch Shot Tracer Replay</button>
      <button class="watch-replay edit-round" data-act="edit-round">Edit Round</button>
      <div class="analytics-head"><span>ROUND ANALYTICS</span><span>Tap any card to drill down</span></div>
      <section class="telemetry-grid">
        <button class="tele-card" data-drill="fwy" aria-label="Fairway drill-down">
          <i class="tele-chevron" aria-hidden="true">›</i>
          <div class="tele-head"><span>FWY</span></div>
          <strong>${analytics.fwy.holes ? `${analytics.fwy.pct}%` : "—"}</strong>
          <small>${esc(analytics.fwy.hitFrac)}</small>
          <small class="tele-miss">${esc(analytics.fwy.missSummary)}</small>
          <div class="hit-miss" aria-hidden="true"><i class="hit" style="width:${analytics.fwy.hitPct}%"></i><i class="miss" style="width:${Math.max(0, 100 - analytics.fwy.hitPct)}%"></i></div>
        </button>
        <button class="tele-card" data-drill="gir" aria-label="Greens in regulation drill-down">
          <i class="tele-chevron" aria-hidden="true">›</i>
          <div class="tele-head"><span>GIR</span></div>
          <strong>${analytics.gir.holes ? `${analytics.gir.pct}%` : "—"}</strong>
          <small>${analytics.gir.holes ? `${analytics.gir.hits} / ${analytics.gir.holes} greens` : "—"}</small>
          <small class="tele-miss">${esc(analytics.gir.avgProx)} avg proximity</small>
        </button>
        <button class="tele-card" data-drill="putts" aria-label="Putting drill-down">
          <i class="tele-chevron" aria-hidden="true">›</i>
          <div class="tele-head"><span>PUTTS</span></div>
          <strong>${analytics.putts.total}</strong>
          <small>${esc(analytics.putts.perHole)} / hole</small>
          <small class="tele-miss">${esc(analytics.putts.perGir)} / GIR</small>
        </button>
        <button class="tele-card" data-drill="drive" aria-label="Average drive drill-down">
          <i class="tele-chevron" aria-hidden="true">›</i>
          <div class="tele-head"><span>AVG DRIVE</span></div>
          <strong>${esc(analytics.drive.avg)}</strong>
          <small>Smart ${esc(analytics.drive.smart)}</small>
          <small class="tele-miss">Long ${esc(analytics.drive.longest)}</small>
        </button>
      </section>
      <button class="summary-card sg-card sg-card-btn" data-drill="sg" aria-label="Strokes gained drill-down">
        <i class="tele-chevron" aria-hidden="true">›</i>
        <div class="sg-card-head">
          <div>
            <span class="note">STROKES GAINED</span>
            <strong class="sg-total ${sg.total >= 0 ? "pos" : "neg"}" data-sg-total>${signed(sg.total)}</strong>
          </div>
          <span class="note">vs ${esc(bench)}</span>
        </div>
        <div class="sg-mini">
          <span><em>OTT</em><b class="${sg.ott >= 0 ? "pos" : "neg"}">${signed(sg.ott)}</b></span>
          <span><em>APP</em><b class="${sg.app >= 0 ? "pos" : "neg"}">${signed(sg.app)}</b></span>
          <span><em>ARG</em><b class="${sg.arg >= 0 ? "pos" : "neg"}">${signed(sg.arg)}</b></span>
          <span><em>PUTT</em><b class="${sg.putt >= 0 ? "pos" : "neg"}">${signed(sg.putt)}</b></span>
        </div>
      </button>
      ${highlightReelHtml(round)}
      <section class="summary-card hole-visual">
        <div class="hole-visual-head">
          <span class="note">HOLE-BY-HOLE</span>
          <span class="note">Tap any hole to replay ›</span>
        </div>
        ${holeStripRow("FRONT 9", round, 1, 9)}
        ${holeStripRow("BACK 9", round, 10, 18)}
        <div class="hole-legend">
          <span><i class="eagle"></i>Eagle</span>
          <span><i class="birdie"></i>Birdie</span>
          <span><i class="par"></i>Par</span>
          <span><i class="bogey"></i>Bogey</span>
          <span><i class="dbl"></i>Double+</span>
        </div>
      </section>
      <section class="summary-card club-perf">
        <div class="hole-visual-head">
          <span class="note">CLUB PERFORMANCE</span>
          <span class="note">Carry &amp; total range</span>
        </div>
        ${
          clubs.length
            ? clubs.map((club) => clubPerfRow(club)).join("")
            : `<p class="note">No full shots logged</p>`
        }
        <div class="club-scale" aria-hidden="true"><span>100</span><span>150</span><span>200</span><span>250</span><span>300</span></div>
      </section>
      <p class="summary-foot">${esc(c.displayName)} · ${esc(teeShortName(t))} Tees (${total || "–"} / ${formatRel(toPar)})</p>
    </main>
    ${summarySheet ? summarySheetHtml(analytics) : ""}`;
  bindPlayback(round, sg);
}

function signed(n: number): string {
  const v = n.toFixed(2);
  return n > 0 ? `+${v}` : v;
}

function summaryDate(ts: number): string {
  return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function scoreMix(holes: HoleScore[]): { eagle: number; birdie: number; par: number; bogey: number; dbl: number } {
  const mix = { eagle: 0, birdie: 0, par: 0, bogey: 0, dbl: 0 };
  for (const hole of holes) {
    const d = holeStrokes(hole) - hole.par;
    if (d <= -2) mix.eagle += 1;
    else if (d === -1) mix.birdie += 1;
    else if (d === 0) mix.par += 1;
    else if (d === 1) mix.bogey += 1;
    else mix.dbl += 1;
  }
  return mix;
}

function mixBar(mix: { eagle: number; birdie: number; par: number; bogey: number; dbl: number }): string {
  const total = mix.eagle + mix.birdie + mix.par + mix.bogey + mix.dbl;
  if (!total) return `<i class="par" style="flex:1"></i>`;
  return (["eagle", "birdie", "par", "bogey", "dbl"] as const)
    .filter((key) => mix[key] > 0)
    .map((key) => `<i class="${key}" style="flex:${mix[key]}"></i>`)
    .join("");
}

function holeShape(score: number, par: number): string {
  const d = score - par;
  if (d <= -2) return "eagle";
  if (d === -1) return "birdie";
  if (d === 0) return "par";
  if (d === 1) return "bogey";
  return "dbl";
}

function holeStripRow(label: string, round: Round, from: number, to: number): string {
  const holes = round.holes.filter((h) => h.number >= from && h.number <= to);
  const sum = holes.reduce((a, h) => a + (holeStrokes(h) > 0 ? holeStrokes(h) : 0), 0);
  return `<div class="hole-nine">
    <div class="hole-nine-label"><span>${label}</span><span>${sum || "–"}</span></div>
    <div class="hole-tiles">
      ${holes
        .map((h) => {
          const score = holeStrokes(h);
          if (score <= 0) return `<span class="hole-tile empty">${h.number}</span>`;
          return `<button class="hole-tile ${holeShape(score, h.par)}" data-hole="${h.number}" aria-label="Replay hole ${h.number}"><b>${score}</b><em>${h.number}</em></button>`;
        })
        .join("")}
    </div>
  </div>`;
}

interface ClubPerf {
  club: string;
  shots: number;
  min: number;
  avg: number;
  max: number;
}

function clubPerformance(round: Round): ClubPerf[] {
  const groups = new Map<string, number[]>();
  for (const hole of round.holes) {
    for (const shot of hole.shots) {
      if (shot.putt || shot.distanceYards < 20) continue;
      const vals = groups.get(shot.club) ?? [];
      vals.push(shot.distanceYards);
      groups.set(shot.club, vals);
    }
  }
  return [...groups.entries()]
    .map(([club, vals]) => {
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const avg = vals.reduce((a, n) => a + n, 0) / vals.length;
      return { club, shots: vals.length, min, avg, max };
    })
    .sort((a, b) => b.avg - a.avg);
}

function clubPerfRow(club: ClubPerf): string {
  const pos = (yards: number) => Math.max(0, Math.min(100, ((yards - 100) / 200) * 100));
  const left = pos(club.min);
  const width = Math.max(2, pos(club.max) - left);
  return `<div class="club-row" data-club="${esc(club.club)}" data-min="${club.min.toFixed(1)}" data-avg="${club.avg.toFixed(1)}" data-max="${club.max.toFixed(1)}">
    <span class="club-pill">${esc(club.club)}</span>
    <span class="club-count">${club.shots} shot${club.shots === 1 ? "" : "s"}</span>
    <div class="club-range"><i style="left:${left}%;width:${width}%"></i><b style="left:${pos(club.avg)}%"></b></div>
    <span class="club-span">${Math.round(club.min)}–${Math.round(club.max)} yd</span>
    <strong>${Math.round(club.avg)} yd</strong>
  </div>`;
}

async function shareSummary(text: string): Promise<void> {
  try {
    if (navigator.share) {
      await navigator.share({ title: "Round summary", text });
      return;
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") return;
  }
  try {
    await navigator.clipboard.writeText(text);
    toast("Summary copied");
  } catch {
    toast("Could not share summary");
  }
}

function bindPlayback(round: Round, sg: ReturnType<typeof strokesGainedRound>): void {
  app().querySelector("[data-act=rounds]")?.addEventListener("click", () => {
    summarySheet = null;
    singleShot = null;
    screen = "rounds";
    render();
  });
  app().querySelector("[data-act=summary-scorecard]")?.addEventListener("click", () => {
    active = round;
    roundView = true;
    roundEdit = false;
    holeEdit = false;
    screen = "scorecard";
    render();
  });
  app().querySelector("[data-act=share-summary]")?.addEventListener("click", () => {
    const c = getCourse(courses, round.courseId);
    const t = getTee(c, round.teeId);
    const played = round.holes.filter((h) => holeStrokes(h) > 0);
    const total = played.reduce((a, h) => a + holeStrokes(h), 0);
    const text = `${c.displayName}\n${teeShortName(t)} Tees · ${total} (${formatRel(scoreToPar(round))})\nStrokes gained ${signed(sg.total)} vs ${benchmarkLabel(settings.sgBenchmark)}`;
    void shareSummary(text);
  });
  app().querySelectorAll<HTMLElement>("[data-hole]").forEach((el) => {
    el.addEventListener("click", () => {
      const holeNo = Number(el.dataset.hole);
      if (!holeNo || holeStrokes(round.holes[holeNo - 1]) <= 0) return;
      playbackRound = round;
      tracerOpen = true;
      beginTracerHole(holeNo, true);
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-bench]").forEach((el) => {
    el.addEventListener("click", () => {
      settings.sgBenchmark = el.dataset.bench as SgBenchmark;
      keepScroll(".summary-screen", ".drill-body");
      render();
    });
  });
  app().querySelector("[data-act=replay]")?.addEventListener("click", () => openTracer(round));
  app().querySelector("[data-act=edit-round]")?.addEventListener("click", () => openRoundEdit(round));
  app().querySelectorAll<HTMLElement>("[data-drill]").forEach((el) => {
    el.addEventListener("click", () => {
      const drill = el.dataset.drill;
      if (drill === "fwy" || drill === "gir" || drill === "putts" || drill === "drive" || drill === "sg") {
        summarySheet = drill;
        render();
      }
    });
  });
  bindReplayButtons(round);
  app().querySelector("[data-act=play-highlights]")?.addEventListener("click", (event) => {
    event.stopPropagation();
    playHighlights(round);
  });
  bindSummarySheet();
}

function closeSummarySheet(): void {
  summarySheet = null;
  plotExpand = null;
  plotDetail = "";
  resetLagState();
  render();
}

function closeSingleShot(): void {
  const back = singleShot?.returnSheet ?? null;
  clearHighlightReel();
  window.clearTimeout(singleShotReveal);
  singleShotReveal = 0;
  singleShot = null;
  cancelAnimationFrame(singleShotRaf);
  singleShotRaf = 0;
  summarySheet = back;
  render();
}

function highlightReelHtml(round: Round): string {
  const reel = buildHighlightReel(round, strokesGainedRound(round, settings.sgBenchmark).shots);
  if (!reel.length) {
    return `<section class="sotd-card"><div class="sotd-top"><span class="sotd-kicker">★ SHOTS OF THE DAY</span></div><strong>No shots</strong><p>Log a round to see the highlight reel</p></section>`;
  }
  return `<section class="sotd-card highlight-reel">
    <div class="sotd-top">
      <span class="sotd-kicker">★ SHOTS OF THE DAY</span>
      <span class="sotd-sg">${reel.length} highlights</span>
    </div>
    ${reel.map((item) => `<button class="highlight-row" data-replay-shot="${esc(item.shotId)}" data-replay-badge="${esc(item.badge)}">
      <span class="highlight-badge">${esc(item.badge)}</span>
      <strong>Hole ${item.hole} · ${esc(item.club)} · ${item.category === "Clutch Putt" ? `${Math.max(1, Math.round(item.yards * 3))} ft` : `${Math.round(item.yards)} yd`}</strong>
      <span>${esc(item.detail)}</span>
    </button>`).join("")}
    <button class="sotd-replay" data-act="play-highlights">▶ Play Highlights</button>
  </section>`;
}

function playHighlights(round: Round): void {
  const reel = buildHighlightReel(round, strokesGainedRound(round, settings.sgBenchmark).shots);
  if (!reel.length) return;
  highlightQueue = reel;
  highlightCursor = 0;
  openSingleShot(round, reel[0].shotId, reel[0].badge);
}

function openSingleShot(round: Round, shotId: string, badge: string): void {
  const shot = findShot(round, shotId);
  if (!shot) return;
  if (!highlightQueue.some((item) => item.shotId === shotId && item.badge === badge)) {
    highlightQueue = [];
    highlightCursor = 0;
  }
  singleShot = {
    shotId,
    hole: shot.hole,
    returnSheet: summarySheet,
    badge,
    phase: "pre_flight",
    t: 0,
    beatMs: SHOT_LEAD_MS,
    resultVisible: false,
  };
  singleShotBorn = 0;
  summarySheet = null;
  tracerOpen = false;
  render();
}

function bindReplayButtons(round: Round): void {
  app().querySelectorAll<HTMLElement>("[data-replay-shot]").forEach((el) => {
    el.addEventListener("click", (event) => {
      event.stopPropagation();
      const shotId = el.dataset.replayShot;
      if (!shotId) return;
      openSingleShot(round, shotId, el.dataset.replayBadge || "SHOT REPLAY");
    });
  });
}

function bindSummarySheet(): void {
  if (!summarySheet) return;
  app().querySelectorAll<HTMLElement>("[data-act=drill-close]").forEach((el) => {
    let closing = false;
    const stop = (event: Event) => {
      event.stopPropagation();
    };
    el.addEventListener("pointerdown", stop);
    el.addEventListener("pointerup", stop);
    el.addEventListener("touchstart", stop, { passive: true });
    el.addEventListener("touchend", stop, { passive: true });
    el.addEventListener("click", (event) => {
      if (closing) return;
      closing = true;
      event.preventDefault();
      event.stopPropagation();
      closeSummarySheet();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-expand]").forEach((el) => {
    el.addEventListener("click", (event) => {
      event.stopPropagation();
      const kind = el.dataset.expand;
      if (kind === "fwy" || kind === "gir" || kind === "lag") {
        plotExpand = kind;
        plotDetail = "";
        keepScroll(".drill-body");
        render();
      }
    });
  });
  app().querySelector("[data-act=plot-close]")?.addEventListener("click", (event) => {
    event.stopPropagation();
    plotExpand = null;
    plotDetail = "";
    keepScroll(".drill-body");
    render();
  });
  bindPlotDots();
  bindLagLeave();
  const sheet = app().querySelector<HTMLElement>(".drill-sheet");
  const body = app().querySelector<HTMLElement>(".drill-body");
  const zone = app().querySelector<HTMLElement>("[data-drill-drag]");
  if (sheet && body && zone) bindSheetDrag(sheet, body, zone, closeSummarySheet, 90);
  app().querySelectorAll<HTMLElement>(".drill-sheet [data-bench]").forEach((el) => {
    el.addEventListener("click", () => {
      settings.sgBenchmark = el.dataset.bench as SgBenchmark;
      persist();
      keepScroll(".drill-body");
      render();
    });
  });
}

function bindPlotDots(): void {
  const round = playbackRound;
  if (!round || !plotExpand) return;
  const analytics = buildRoundAnalytics(round, getCourse(courses, round.courseId), settings.sgBenchmark);
  app().querySelectorAll<SVGElement>(".plot-overlay .plot-dot").forEach((el) => {
    el.addEventListener("click", (event) => {
      event.stopPropagation();
      const index = Number((el as SVGElement).getAttribute("data-dot"));
      let text = "";
      if (plotExpand === "fwy") {
        const dot = analytics.fwy.dots[index];
        if (dot) text = `Hole ${dot.hole} · ${dot.club} · ${Math.round(dot.yards)} yd · ${dot.side === "fairway" ? "Fairway" : `${Math.max(1, Math.round(dot.yardsOff))} yd off fairway`}`;
      } else if (plotExpand === "gir") {
        const dot = analytics.gir.dots[index];
        if (dot) text = `Hole ${dot.hole} · ${dot.club} · ${Math.round(dot.yards)} yd · ${Math.round(dot.proxFt)} ft from pin`;
      } else {
        const dot = analytics.putts.lagLeaves[index];
        if (dot) {
          text = lagLeaveCallout(dot);
          lagCallout = text;
        }
      }
      plotDetail = text;
      app().querySelectorAll(".plot-overlay .plot-dot").forEach((node) => node.classList.remove("on"));
      el.classList.add("on");
      const detail = document.getElementById("plot-detail");
      const hint = plotExpand === "lag" ? LAG_PLOT_HINT : "Tap a dot for hole, club, distance, and miss";
      if (detail) detail.textContent = text || hint;
    });
  });
}

const LAG_PLOT_HINT = "Tap a dot for hole, start distance, leave, and putts";

function lagBucketPillsHtml(): string {
  return `<div class="lag-buckets" role="group" aria-label="Starting distance">
        ${([["all", "All"], ["15-25", "15–25 ft"], ["25-40", "25–40 ft"], ["40+", "40+ ft"]] as const).map(([id, label]) => `<button type="button" class="${lagBucket === id ? "on" : ""}" data-lag-bucket="${id}">${label}</button>`).join("")}
      </div>`;
}

function lagSummaryHtml(p: RoundAnalytics["putts"]): string {
  const summary = lagLeaveSummary(visibleLagLeaves(p.lagLeaves));
  return summary
    ? `<p class="lag-summary">Avg leave: ${summary.avgLeaveFt.toFixed(1)} ft (${Math.round(summary.pctOfStart * 100)}% of start)</p>`
    : `<p class="lag-summary">Avg leave: —</p>`;
}

function setLagBucket(next: LagBucket): void {
  lagBucket = next;
  lagCallout = "";
  plotDetail = "";
  if (plotExpand === "lag") {
    keepScroll(".drill-body");
    render();
    return;
  }
  refreshLagLeaveCard();
}

function lagCardHtml(p: RoundAnalytics["putts"]): string {
  return `<section class="drill-card lag-card">
      <div class="drill-kicker">LAG LEAVE</div>
      ${lagBucketPillsHtml()}
      ${lagSummaryHtml(p)}
      <button class="plot-open" data-expand="lag" aria-label="Expand lag leave">${lagPlotHtml(p.lagLeaves)}</button>
      <p class="lag-callout" id="lag-callout">${esc(lagCallout || "Tap a dot for start, leave, and putts")}</p>
    </section>`;
}

function refreshLagLeaveCard(): void {
  if (!playbackRound) return;
  const body = app().querySelector<HTMLElement>(".drill-body");
  const top = body?.scrollTop ?? 0;
  const card = app().querySelector(".lag-card");
  if (!card) return;
  const analytics = buildRoundAnalytics(playbackRound, getCourse(courses, playbackRound.courseId), settings.sgBenchmark);
  card.outerHTML = lagCardHtml(analytics.putts);
  if (body) body.scrollTop = top;
  bindLagLeave();
  app().querySelector<HTMLElement>(".lag-card [data-expand]")?.addEventListener("click", (event) => {
    event.stopPropagation();
    plotExpand = "lag";
    plotDetail = "";
    keepScroll(".drill-body");
    render();
  });
  if (body) body.scrollTop = top;
  requestAnimationFrame(() => {
    if (body) body.scrollTop = top;
    requestAnimationFrame(() => {
      if (body) body.scrollTop = top;
    });
  });
}

function bindLagLeave(): void {
  if (summarySheet !== "putts" || !playbackRound) return;
  const round = playbackRound;
  const analytics = buildRoundAnalytics(round, getCourse(courses, round.courseId), settings.sgBenchmark);
  app().querySelectorAll<HTMLElement>("[data-lag-bucket]").forEach((el) => {
    el.addEventListener("click", (event) => {
      event.stopPropagation();
      const next = el.dataset.lagBucket;
      if (next === "all" || next === "15-25" || next === "25-40" || next === "40+") {
        setLagBucket(next);
      }
    });
  });
  app().querySelectorAll<SVGElement>(".lag-card .plot-dot").forEach((el) => {
    el.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const index = Number(el.getAttribute("data-dot"));
      const dot = analytics.putts.lagLeaves[index];
      if (!dot) return;
      lagCallout = lagLeaveCallout(dot);
      const callout = document.getElementById("lag-callout");
      if (callout) callout.textContent = lagCallout;
    });
  });
}

function replayBtn(shotId: string, badge: string): string {
  return `<button class="replay-one" data-replay-shot="${esc(shotId)}" data-replay-badge="${esc(badge)}" aria-label="Replay shot">▶</button>`;
}

function summarySheetHtml(analytics: RoundAnalytics): string {
  const titles = {
    fwy: ["Fairways", "Driving accuracy and miss pattern"],
    gir: ["Greens in Regulation", "Approach proximity and miss pattern"],
    putts: ["Putting", "Make percentage and lag"],
    drive: ["Driving Distance", "Dispersion and smart average"],
    sg: ["Strokes Gained", `vs ${benchmarkLabel(settings.sgBenchmark)}`],
  } as const;
  const [title, sub] = titles[summarySheet ?? "fwy"];
  return `<div class="drill-scrim" data-act="drill-close"></div>
    <section class="drill-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="drill-head">
        <button class="drill-done done-pill" data-act="drill-close" aria-label="Done">Done</button>
        <div class="drill-title"><strong>${esc(title)}</strong><span>${esc(sub)}</span></div>
        <div class="sheet-capsule-safe" aria-hidden="true"></div>
      </div>
      <div class="drill-drag" data-drill-drag>
        <div class="sheet-grab" aria-hidden="true"><i></i></div>
      </div>
      <div class="drill-body">${drillBodyHtml(analytics)}</div>
    </section>
    ${plotExpand ? plotOverlayHtml(analytics) : ""}`;
}

function drillBodyHtml(a: RoundAnalytics): string {
  if (summarySheet === "gir") return girSheetHtml(a);
  if (summarySheet === "putts") return puttSheetHtml(a);
  if (summarySheet === "drive") return driveSheetHtml(a);
  if (summarySheet === "sg") return sgSheetHtml(a);
  return fwySheetHtml(a);
}

function fairwayPlotHtml(f: RoundAnalytics["fwy"], expanded = false): string {
  const scale = fairwayScale(f.dots.map((dot) => dot.yards));
  const layout = fairwayMissLayout(f.dots.filter((dot) => dot.side !== "fairway").map((dot) => dot.yardsOff));
  const yFor = (yards: number) => fairwayPlotY(yards, scale.maxYards, 28, 332);
  const font = expanded ? 13 : 11;
  const fairwayLeft = layout.cx - layout.stripHalf;
  const fairwayRight = layout.cx + layout.stripHalf;
  const yardLabels = scale.arcs.map((yards) => {
    const y = yFor(yards);
    return { yards, y, x: fairwayLeft + 6 };
  }).filter((label) => label.y >= 40 && label.y <= 318);
  const yardText = (x: number, y: number, anchor: "start" | "end", yards: number) =>
    `<text class="yard-label" x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="${anchor}" fill="#E8FFF8" stroke="#0d131a" stroke-width="3" paint-order="stroke" font-size="${font}" font-weight="800">${yards}</text>`;
  const arcs = yardLabels.map((label) => {
    return `<path d="M${fairwayLeft.toFixed(1)} ${label.y.toFixed(1)} Q${layout.cx} ${(label.y - 16).toFixed(1)} ${fairwayRight.toFixed(1)} ${label.y.toFixed(1)}" fill="none" stroke="rgba(245,248,251,0.28)" stroke-width="1.2"/>
      ${yardText(label.x, label.y, "start", label.yards)}`;
  }).join("");
  const missFont = expanded ? 12 : 10;
  const guideMarks = fairwayMissMarks(layout.maxOff).map((yards) => ({
    yards,
    left: layout.cx - layout.stripHalf - yards * layout.offPx,
    right: layout.cx + layout.stripHalf + yards * layout.offPx,
  }));
  const guides = guideMarks.map((mark) => {
    const labelY = 352;
    return `<line x1="${mark.left.toFixed(1)}" y1="28" x2="${mark.left.toFixed(1)}" y2="332" stroke="rgba(245,248,251,0.16)" stroke-width="1"/>
      <line x1="${mark.right.toFixed(1)}" y1="28" x2="${mark.right.toFixed(1)}" y2="332" stroke="rgba(245,248,251,0.16)" stroke-width="1"/>
      <text class="miss-label" x="${mark.left.toFixed(1)}" y="${labelY}" text-anchor="middle" fill="#F5B73B" font-size="${missFont}" font-weight="800">${mark.yards}</text>
      <text class="miss-label" x="${mark.right.toFixed(1)}" y="${labelY}" text-anchor="middle" fill="#FB7185" font-size="${missFont}" font-weight="800">${mark.yards}</text>`;
  }).join("");
  const placed = spreadFairwayDots(f.dots, layout, yFor, { minSep: expanded ? 22 : 15, labelGap: expanded ? 0 : 7 });
  const holeLabels = placed.map((mark, index) => {
    const side = f.dots[index]?.side ?? "fairway";
    let x = mark.labelX;
    if (side === "left") x = Math.max(18, Math.min(fairwayLeft - 8, x));
    else if (side === "right") x = Math.min(382, Math.max(fairwayRight + 8, x));
    else x = Math.max(fairwayLeft + 48, Math.min(fairwayRight - 12, x));
    return { x, y: mark.labelY };
  });
  const yardMarks = [
    ...yardLabels.map((yard) => ({ x: yard.x + 12, y: yard.y + 4 })),
    ...guideMarks.flatMap((mark) => [{ x: mark.left, y: 352 }, { x: mark.right, y: 352 }]),
  ];
  const clampHoleLabel = (label: { x: number; y: number }, side: string) => {
    if (side === "left") label.x = Math.max(18, Math.min(fairwayLeft - 8, label.x));
    else if (side === "right") label.x = Math.min(382, Math.max(fairwayRight + 8, label.x));
    else label.x = Math.max(fairwayLeft + 48, Math.min(fairwayRight - 12, label.x));
    label.y = Math.max(36, Math.min(328, label.y));
  };
  const labelClear = (label: { x: number; y: number }, index: number) => {
    const text = `H${f.dots[index]?.hole ?? ""}`;
    const halfW = text.length > 2 ? 10 : 8;
    const box = { x: label.x - halfW, y: label.y - 11, w: halfW * 2, h: 13 };
    const hits = (other: { x: number; y: number; w: number; h: number }) =>
      box.x < other.x + other.w + 2 && box.x + box.w + 2 > other.x && box.y < other.y + other.h + 2 && box.y + box.h + 2 > other.y;
    if (yardMarks.some((yard) => hits({ x: yard.x - 10, y: yard.y - 10, w: 20, h: 12 }))) return false;
    if (holeLabels.some((other, otherIndex) => {
      if (otherIndex === index) return false;
      const otherText = `H${f.dots[otherIndex]?.hole ?? ""}`;
      const otherHalf = otherText.length > 2 ? 10 : 8;
      return hits({ x: other.x - otherHalf, y: other.y - 11, w: otherHalf * 2, h: 13 });
    })) return false;
    return placed.every((mark) => !hits({ x: mark.x - 6, y: mark.y - 6, w: 12, h: 12 }));
  };
  for (let pass = 0; pass < 24; pass++) {
    for (let i = 0; i < holeLabels.length; i++) {
      const label = holeLabels[i];
      const side = f.dots[i]?.side ?? "fairway";
      const origin = placed[i];
      if (!labelClear(label, i)) {
        const candidates = [
          { x: origin.x, y: origin.y - 18 },
          { x: origin.x, y: origin.y + 20 },
          { x: origin.x - 16, y: origin.y - 16 },
          { x: origin.x + 16, y: origin.y - 16 },
          { x: origin.x - 16, y: origin.y + 18 },
          { x: origin.x + 16, y: origin.y + 18 },
          { x: origin.x, y: origin.y - 30 },
          { x: origin.x, y: origin.y + 32 },
          { x: label.x, y: label.y - 16 },
          { x: label.x, y: label.y + 16 },
          { x: label.x - 14, y: label.y },
          { x: label.x + 14, y: label.y },
        ];
        const open = candidates.map((candidate) => {
          const next = { ...candidate };
          clampHoleLabel(next, side);
          return next;
        }).find((candidate) => labelClear(candidate, i));
        if (open) {
          label.x = open.x;
          label.y = open.y;
        } else {
          label.y += label.y >= origin.y ? 10 : -10;
        }
      }
      clampHoleLabel(label, side);
    }
  }
  const dots = f.dots.map((dot, index) => {
    const mark = placed[index];
    const fill = dot.side === "fairway" ? "#2DD4BF" : dot.side === "left" ? "#F5B73B" : "#FB7185";
    const labelX = holeLabels[index].x;
    const labelY = holeLabels[index].y;
    const tag = expanded ? "" : `<text class="plot-dot" data-plot="fwy" data-dot="${index}" x="${labelX.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="${mark.anchor}" fill="#F5F8FB" stroke="#0d131a" stroke-width="3" paint-order="stroke" font-size="9" font-weight="800">H${dot.hole}</text>`;
    const overlap = dot.side === "fairway" ? 0 : placed.reduce((count, other, otherIndex) => {
      if (otherIndex >= index || f.dots[otherIndex]?.side !== dot.side) return count;
      return Math.hypot(mark.x - other.x, mark.y - other.y) < 12 ? count + 1 : count;
    }, 0);
    const radius = (expanded ? 6.5 : 5.2) + overlap * 2.4;
    const circle = overlap
      ? `<circle class="plot-dot" data-plot="fwy" data-dot="${index}" cx="${mark.x.toFixed(1)}" cy="${mark.y.toFixed(1)}" r="${radius.toFixed(1)}" fill="none" stroke="${fill}" stroke-width="2.2"/>`
      : `<circle class="plot-dot" data-plot="fwy" data-dot="${index}" cx="${mark.x.toFixed(1)}" cy="${mark.y.toFixed(1)}" r="${expanded ? 6.5 : 5.2}" fill="${fill}" stroke="#0D131A" stroke-width="1.2"/>`;
    return `${circle}${tag}`;
  }).join("");
  return `<svg class="fwy-plot" viewBox="0 0 400 366" style="--plot-aspect: 1.0929" role="img" aria-label="Fairway dispersion">
    <rect x="4" y="16" width="392" height="328" rx="22" fill="#102016"/>
    <path d="M4 16 H${(layout.cx - layout.stripHalf).toFixed(1)} V344 H4 Z" fill="#1a3324"/>
    <path d="M${(layout.cx + layout.stripHalf).toFixed(1)} 16 H396 V344 H${(layout.cx + layout.stripHalf).toFixed(1)} Z" fill="#1a3324"/>
    <path d="M${(layout.cx - layout.stripHalf + 6).toFixed(1)} 28 C${(layout.cx - layout.stripHalf).toFixed(1)} 120 ${(layout.cx - layout.stripHalf).toFixed(1)} 230 ${(layout.cx - layout.stripHalf + 8).toFixed(1)} 332 H${(layout.cx + layout.stripHalf - 8).toFixed(1)} C${(layout.cx + layout.stripHalf).toFixed(1)} 230 ${(layout.cx + layout.stripHalf).toFixed(1)} 120 ${(layout.cx + layout.stripHalf - 6).toFixed(1)} 28 Z" fill="#1f7a45"/>
    <rect x="${(layout.cx - 22).toFixed(1)}" y="324" width="44" height="16" rx="3" fill="#d6c39a"/>
    ${guides}
    ${arcs}
    ${dots}
  </svg>`;
}

function telemetryGreen(layout: { cx: number; cy: number; ftPx: number }, greenFt: number, rings: number[], expanded: boolean): string {
  const greenR = greenFt * layout.ftPx;
  const fringeR = greenR + 10;
  const ringHtml = rings.filter((ft) => ft < greenFt - 1).map((ft) => {
    const r = ft * layout.ftPx;
    return `<circle cx="${layout.cx}" cy="${layout.cy}" r="${r.toFixed(1)}" fill="none" stroke="rgba(232,255,248,0.42)" stroke-width="1"/>
      <text x="${layout.cx.toFixed(1)}" y="${(layout.cy + r + (expanded ? 14 : 12)).toFixed(1)}" text-anchor="middle" fill="rgba(232,255,248,0.78)" font-size="${expanded ? 12 : 10}" font-weight="700">${ft} ft</text>`;
  }).join("");
  return `<circle cx="${layout.cx}" cy="${layout.cy}" r="${fringeR.toFixed(1)}" fill="#163528"/>
    <circle cx="${layout.cx}" cy="${layout.cy}" r="${greenR.toFixed(1)}" fill="#0f3d2c" stroke="rgba(167,243,208,0.35)" stroke-width="1.2"/>
    ${ringHtml}
    <circle cx="${layout.cx}" cy="${layout.cy}" r="5.5" fill="#07140f" stroke="#d7efe6" stroke-width="1.2"/>
    <circle cx="${layout.cx}" cy="${layout.cy}" r="2.1" fill="#e8fff8"/>`;
}

function girPlotHtml(dots: RoundAnalytics["gir"]["dots"], expanded = false): string {
  const layout = girPlotLayout(dots);
  const rings = [10, 20, 30].filter((ft) => ft < layout.greenFt - 1).map((ft) => ft * layout.ftPx);
  const placed = spreadRadialMarks(
    dots.map((dot) => girPlotPoint(dot, layout)),
    layout.cx,
    layout.cy,
    { minSep: expanded ? 22 : 18, ringsPx: rings, labelBand: 0, labelGap: 0, labelSep: 0 },
  );
  const marks = dots.map((dot, index) => {
    const pt = placed[index];
    return `<circle class="plot-dot" data-plot="gir" data-dot="${index}" data-hit="${dot.hit ? "1" : "0"}" cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="${expanded ? 6.5 : 5}" fill="${dot.hit ? "#2DD4BF" : "#FB7185"}" stroke="#0D131A" stroke-width="1.2"/>`;
  }).join("");
  return `<svg class="gir-plot" viewBox="0 0 360 408" style="--plot-aspect: 0.8824" role="img" aria-label="GIR proximity">
    ${telemetryGreen(layout, layout.greenFt, [10, 20, 30], expanded)}
    ${marks}
  </svg>`;
}

function visibleLagLeaves(dots: RoundAnalytics["putts"]["lagLeaves"]): Array<RoundAnalytics["putts"]["lagLeaves"][number] & { sourceIndex: number }> {
  return dots.map((dot, sourceIndex) => ({ ...dot, sourceIndex })).filter((dot) => lagInBucket(dot.feet, lagBucket));
}

function lagPlotHtml(dots: RoundAnalytics["putts"]["lagLeaves"], expanded = false): string {
  const shown = visibleLagLeaves(dots);
  const layout = lagPlotLayout(shown);
  const greenFt = 164 / Math.max(0.01, layout.ftPx);
  const rings = [3, 6, 10].filter((ft) => ft < greenFt - 1).map((ft) => ft * layout.ftPx);
  const placed = spreadRadialMarks(
    shown.map((dot) => lagDotPx(dot, layout)),
    layout.cx,
    layout.cy,
    { minSep: expanded ? 16 : 14, ringsPx: rings, labelBand: expanded ? 18 : 14, labelGap: expanded ? 16 : 0, labelSep: expanded ? 18 : 14 },
  );
  const marks = shown.map((dot, index) => {
    const pt = placed[index];
    const fill = dot.made ? "#2DD4BF" : dot.feet >= 40 ? "#FB7185" : dot.feet >= 25 ? "#F5B73B" : "#7DD3FC";
    return `<circle class="plot-dot" data-plot="lag" data-dot="${dot.sourceIndex}" cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="${expanded ? 6.5 : 5}" fill="${fill}" stroke="#0D131A" stroke-width="1.2"/>`;
  }).join("");
  return `<svg class="lag-plot" viewBox="0 0 360 392" style="--plot-aspect: 0.9184" role="img" aria-label="Putting lag leave">
    ${telemetryGreen(layout, greenFt, [3, 6, 10], expanded)}
    ${marks}
  </svg>`;
}

function plotOverlayHtml(analytics: RoundAnalytics): string {
  const title = plotExpand === "fwy" ? "Fairway Dispersion" : plotExpand === "gir" ? "GIR Proximity" : "Lag Leave";
  const plot = plotExpand === "fwy" ? fairwayPlotHtml(analytics.fwy, true) : plotExpand === "gir" ? girPlotHtml(analytics.gir.dots, true) : lagPlotHtml(analytics.putts.lagLeaves, true);
  const lag = plotExpand === "lag";
  const footer = lag
    ? (plotDetail || lagCallout || LAG_PLOT_HINT)
    : (plotDetail || "Tap a dot for hole, club, distance, and miss");
  return `<div class="plot-overlay${lag ? " lag-overlay" : ""}" role="dialog" aria-label="${title}">
    <button class="plot-close" data-act="plot-close" aria-label="Close">× Close</button>
    <h2>${title}</h2>
    ${lag ? `<div class="plot-lag-tools">${lagBucketPillsHtml()}${lagSummaryHtml(analytics.putts)}</div>` : ""}
    <div class="plot-stage">${plot}</div>
    <p class="plot-detail" id="plot-detail">${esc(footer)}</p>
  </div>`;
}

function fwySheetHtml(a: RoundAnalytics): string {
  const f = a.fwy;
  return `<section class="drill-card drill-hero">
      <div><span>FAIRWAY %</span><strong>${f.holes ? `${f.pct}%` : "—"}</strong><small>${esc(f.hitFrac)}</small></div>
      <div><span>AVG WHEN HIT</span><strong>${esc(f.avgHit)}</strong><small>score</small></div>
      <div><span>AVG WHEN MISSED</span><strong>${esc(f.avgMiss)}</strong><small>score</small></div>
    </section>
    <section class="drill-card">
      <div class="drill-kicker">FAIRWAY DISPERSION</div>
      <div class="fwy-split">
        <span class="left">Left ${f.leftPct}%</span>
        <span class="hit">Fairway ${f.hitPct}%</span>
        <span class="right">Right ${f.rightPct}%</span>
      </div>
      <button class="plot-open" data-expand="fwy" aria-label="Expand fairway dispersion">${fairwayPlotHtml(f)}</button>
    </section>
    <section class="drill-card">
      <div class="drill-kicker">CLUB OFF THE TEE</div>
      ${f.clubs.length ? f.clubs.map((c) => `<div class="club-tee"><strong>${esc(c.label)}</strong><span>${c.shots} · ${c.fairwayPct}% FWY · ${Math.round(c.avgYards)} yd</span><b class="${c.avgSg >= 0 ? "pos" : "neg"}">${signedSg(c.avgSg)} SG</b></div>`).join("") : `<p class="note">No tee shots</p>`}
    </section>
    <section class="drill-card">
      <div class="drill-kicker">TEE SHOT LOG</div>
      ${f.log.map((row) => `<div class="log-row"><span class="hole-badge">H${row.hole}</span><div><strong>${esc(row.club)} · ${Math.round(row.yards)} yd</strong></div><span class="result-pill ${row.tone}">${esc(row.result)}</span>${replayBtn(row.shotId, `HOLE ${row.hole} · TEE`)}</div>`).join("") || `<p class="note">No driving holes</p>`}
    </section>`;
}

function girSheetHtml(a: RoundAnalytics): string {
  const g = a.gir;
  const dir = (key: "long" | "short" | "left" | "right", label: string, pos: string) =>
    `<div class="dir-pill ${pos} ${g.dominant === key ? "hot" : ""}"><b>${g.misses[key]}</b><span>${label} ${g.missPct[key]}%</span></div>`;
  return `<section class="drill-card drill-hero">
      <div><span>GIR %</span><strong>${g.holes ? `${g.pct}%` : "—"}</strong><small>${esc(g.hitFrac)}</small></div>
      <div><span>AVG PROXIMITY</span><strong>${esc(g.avgProx)}</strong><small>on GIR</small></div>
      <div><span>SCRAMBLING</span><strong>${g.scrambleFrac === "—" ? "—" : `${g.scramblePct}%`}</strong><small>${esc(g.scrambleFrac)}</small></div>
    </section>
    <section class="drill-card green-compass">
      <div class="gir-compass-head">
        <span class="gir-hit-badge">Hit GIR: ${g.hits}</span>
        <div class="gir-miss-row">
          ${dir("long", "Long", "north")}
          ${dir("short", "Short", "south")}
          ${dir("left", "Left", "west")}
          ${dir("right", "Right", "east")}
        </div>
      </div>
      <button class="plot-open" data-expand="gir" aria-label="Expand greens in regulation">${girPlotHtml(g.dots)}</button>
    </section>
    <section class="drill-card">
      <div class="drill-kicker">PROXIMITY BY DISTANCE</div>
      ${g.buckets.map((b) => `<div class="prox-row"><span>${esc(b.label)}</span><div class="prox-track"><i style="width:${b.width}%"></i></div><strong>${b.shots ? esc(b.avgFt) : "—"}</strong></div><small class="note">${b.shots ? `${b.shots} shot${b.shots === 1 ? "" : "s"}` : "— · 0 shots"}</small>`).join("")}
    </section>
    <section class="drill-card">
      <div class="drill-kicker">APPROACH LOG</div>
      ${g.log.map((row) => `<div class="log-row"><span class="hole-badge">H${row.hole}</span><div><strong>${esc(row.club)} · ${Math.round(row.yards)} yd</strong><span>${esc(row.lie)} → ${esc(row.landing)}</span></div><span class="result-pill ${row.tone}">${esc(row.result)}</span>${replayBtn(row.shotId, `HOLE ${row.hole} · APPROACH`)}</div>`).join("") || `<p class="note">No approaches</p>`}
    </section>`;
}

function puttSheetHtml(a: RoundAnalytics): string {
  const p = a.putts;
  const stackTotal = Math.max(1, p.one + p.two + p.three);
  return `<section class="drill-card drill-hero four">
      <div><span>TOTAL PUTTS</span><strong>${p.total}</strong><small>${esc(p.perHole)} putts/hole</small></div>
      <div><span>PUTTS PER GIR</span><strong>${esc(p.perGir)}</strong><small>${p.girPutts} putts on ${p.girCount} GIRs</small></div>
      <div><span>TOTAL FEET MADE</span><strong>${esc(p.feetMade)}</strong><small>holed putts</small></div>
      <div><span>LONGEST MADE</span><strong>${esc(p.longest)}</strong><small>Championship make</small></div>
    </section>
    <section class="drill-card">
      <div class="putt-callout"><span>Avg 1st-Putt Distance <b>${esc(p.avgFirst)}</b></span><span class="sg-pill ${p.sgPutt >= 0 ? "pos" : "neg"}">${signedSg(p.sgPutt)} SG</span></div>
    </section>
    <section class="drill-card">
      <div class="drill-kicker">PUTT COUNT</div>
      <div class="stack-bar" aria-hidden="true">
        <i class="one" style="width:${(p.one / stackTotal) * 100}%"></i>
        <i class="two" style="width:${(p.two / stackTotal) * 100}%"></i>
        <i class="three" style="width:${(p.three / stackTotal) * 100}%"></i>
      </div>
      <div class="miss-readout">
        <div><b>${p.one}</b><span>1-Putts</span></div>
        <div><b>${p.two}</b><span>2-Putts</span></div>
        <div><b>${p.three}</b><span>3+ Putts</span></div>
      </div>
      ${p.three === 0 ? `<span class="zero-three">Zero 3-putts</span>` : ""}
    </section>
    ${lagCardHtml(p)}
    <section class="drill-card">
      <div class="drill-kicker">MAKE % BY DISTANCE</div>
      ${p.buckets.map((b) => `<div class="make-row"><span>${esc(b.label)}</span><div class="make-track"><i style="width:${b.width}%"></i></div><strong>${esc(b.makePct)}</strong></div><small class="note">${esc(b.ratio)} holed</small>${b.lag ? `<p class="lag-note">Avg lag proximity: ${esc(b.lag)}</p>` : ""}`).join("")}
    </section>
    <section class="drill-card">
      <div class="drill-kicker">PUTTING LOG</div>
      <table class="putt-log"><thead><tr><th>HOLE</th><th>1ST PUTT</th><th>PUTTS</th><th>MADE</th><th>SG</th></tr></thead><tbody>
        ${p.log.map((row) => `<tr><td>${row.hole}</td><td>${esc(row.first)}</td><td>${row.putts}</td><td>${esc(row.made)}</td><td class="${row.sgValue >= 0 ? "pos" : "neg"}">${esc(row.sg)}</td></tr>`).join("")}
      </tbody></table>
    </section>`;
}

function driveSheetHtml(a: RoundAnalytics): string {
  const d = a.drive;
  const avgFrac = d.max ? Math.max(0, Math.min(1, d.avgYards / d.max)) : 0;
  const yardLabel = (yards: number) => (d.rows.length <= 6 ? `${Math.round(yards)} yd` : `${Math.round(yards)}`);
  return `<section class="drill-card drill-hero">
      <div><span>AVG DRIVE</span><strong>${esc(d.avg)}</strong><small>Par 4 & 5</small></div>
      <div><span>SMART / P-AVG</span><strong>${esc(d.smart)}</strong><small>excludes mishits</small></div>
      <div><span>LONGEST DRIVE</span><strong class="drive-long">${esc(d.longest)}</strong><small class="range-pill">${esc(d.range)}</small></div>
    </section>
    <section class="drill-card">
      <div class="drill-kicker">DRIVE DISTANCE</div>
      <div class="drive-chart${d.rows.length > 6 ? " many" : ""}" data-drive-chart="${d.rows.length}">
        <div class="drive-yards">
          ${d.rows.map((r) => `<em>${yardLabel(r.yards)}</em>`).join("")}
        </div>
        <div class="drive-track" style="--avg:${avgFrac.toFixed(4)}">
          <div class="drive-avg"><span>Avg ${Math.round(d.avgYards)} yd</span></div>
          <div class="drive-bars">
            ${d.rows.map((r) => `<div class="drive-col" style="--h:${r.height}%"><b class="${r.tone}" title="H${r.hole} ${Math.round(r.yards)}"></b></div>`).join("")}
          </div>
        </div>
        <div class="drive-holes">
          ${d.rows.map((r) => `<i>H${r.hole}</i>`).join("")}
        </div>
      </div>
    </section>
    <section class="drill-card">
      <div class="drill-kicker">DRIVE LIST</div>
      ${d.rows.map((r) => `<div class="log-row"><span class="hole-badge">H${r.hole}</span><div><strong>${esc(r.club)} · ${Math.round(r.yards)} yd</strong><span>${signedSg(r.sg)} SG</span></div><span class="result-pill ${r.tone === "fairway" ? "hit" : r.tone === "hazard" ? "miss" : "left"}">${esc(r.lie)}</span>${replayBtn(r.shotId, `HOLE ${r.hole} · DRIVE`)}</div>`).join("") || `<p class="note">No drives</p>`}
    </section>`;
}

function sgSheetHtml(a: RoundAnalytics): string {
  const s = a.sg;
  const pillar = (label: string, short: string, value: number, count: number) => {
    const mag = Math.min(50, (Math.abs(value) / s.scale) * 50);
    return `<div class="sg-pillar"><div><strong>${label}</strong><span>${short} · ${count} shots</span></div><div class="sg-diverge"><b></b><i class="${value >= 0 ? "pos" : "neg"}" style="width:${mag}%"></i></div><strong class="${value >= 0 ? "pos" : "neg"}">${signedSg(value)}</strong></div>`;
  };
  const shotRow = (row: RoundAnalytics["sg"]["gainers"][number], badge: string) =>
    `<div class="sg-shot"><span class="hole-badge">H${row.hole}</span><div><strong>${esc(row.club)} · ${esc(row.yards)}</strong><span>${esc(row.result)}</span></div><span class="sg-pill ${row.sg >= 0 ? "pos" : "neg"}">${signedSg(row.sg)}</span>${replayBtn(row.shotId, badge)}</div>`;
  return `<section class="drill-card">
      <div class="drill-kicker">BENCHMARK</div>
      <div class="bench-switch" role="group" aria-label="Strokes gained benchmark">
        ${(["pga", "0", "5", "10", "15", "20"] as SgBenchmark[]).map((b) => `<button class="${settings.sgBenchmark === b ? "active" : ""}" data-bench="${b}">${b === "pga" ? "PGA" : b}</button>`).join("")}
      </div>
    </section>
    <section class="drill-card">
      <div class="drill-kicker">4-PILLAR BREAKDOWN</div>
      <strong class="sg-total ${s.total >= 0 ? "pos" : "neg"}" data-sg-sheet-total>${signedSg(s.total)}</strong>
      <p class="note">${s.holes} holes · ${s.strokes} strokes</p>
      ${pillar("Off the Tee", "OTT", s.ott, s.counts.ott)}
      ${pillar("Approach", "APP", s.app, s.counts.app)}
      ${pillar("Around Green", "ARG", s.arg, s.counts.arg)}
      ${pillar("Putting", "PUTT", s.putt, s.counts.putt)}
    </section>
    <section class="drill-card">
      <div class="drill-kicker">BIGGEST GAINERS</div>
      ${s.gainers.map((row) => shotRow(row, `HOLE ${row.hole} · GAIN`)).join("") || `<p class="note">No gaining shots</p>`}
      <div class="drill-kicker" style="margin-top:10px">COSTLIEST SHOTS</div>
      ${s.costly.map((row) => shotRow(row, `HOLE ${row.hole} · MISS`)).join("") || `<p class="note">No costly shots</p>`}
    </section>`;
}

function renderSingleShot(round: Round): void {
  const state = singleShot;
  if (!state) return;
  const shot = findShot(round, state.shotId);
  if (!shot) {
    closeSingleShot();
    return;
  }
  const c = getCourse(courses, round.courseId);
  const hole = c.holes[shot.hole - 1];
  const hs = round.holes[shot.hole - 1];
  const sg = strokesGainedRound(round, settings.sgBenchmark).shots.find((s) => s.shot.id === shot.id);
  const held = state.phase === "held";
  const dist = shotDistanceLabel(shot);
  const prox = shotProximityLabel(shot, hs.pin);
  const clubDist = `${shot.club} · ${dist}`;
  const sotd = Boolean(state.badge);
  app().innerHTML = `
    <div class="shot-replay${state.resultVisible ? " result-in" : ""}" data-single-shot="${esc(shot.id)}" data-shot-phase="${state.phase}">
      <canvas id="hole-canvas" aria-label="Single shot replay"></canvas>
      <header class="shot-replay-top">
        <div class="sheet-grab" aria-hidden="true"><i></i></div>
        <div class="shot-replay-head">
          <button class="drill-done" data-act="shot-back" aria-label="Back">✕ Back</button>
          <div class="drill-title"><strong>${esc(clubDist)}</strong><span>Hole ${shot.hole} · ${signedSg(sg?.sg ?? 0)} SG</span></div>
        </div>
        <div class="shot-progress"><i style="width:${held ? 100 : Math.round(state.t * 100)}%"></i></div>
      </header>
      <div class="shot-callout">${esc(dist)} → ${esc(prox)}</div>
      <div class="shot-dock">
        ${sotd ? `<div class="shot-dock-top"><span class="sotd-kicker">${esc(state.badge)}</span><span class="sg-pill ${(sg?.sg ?? 0) >= 0 ? "pos" : "neg"}">${signedSg(sg?.sg ?? 0)} SG</span></div>` : ""}
        <div class="shot-actions">
          <button class="replay-again" data-act="shot-again">↺ Replay Shot</button>
          <button class="watch-full" data-act="shot-full">Watch Full Round</button>
          <button class="to-summary" data-act="shot-back">Summary</button>
        </div>
      </div>
    </div>`;
  const canvas = document.getElementById("hole-canvas") as HTMLCanvasElement;
  map = new HoleMap({ canvas });
  map.resize();
  map.invalidateSize({ animate: false, pan: false });
  map.setScene({
    course: c,
    hole,
    pin: hs.pin,
    player: shot.start,
    target: null,
    mode: "sat",
    demoDrag: false,
    fit: true,
    fitBounds: [shot.start, shot.end, hs.pin],
    frameTop: 128,
    frameBottom: 152,
    frameLeft: 44,
    frameRight: 44,
    tracer: singleShotTracer(shot, state),
  });
  map.paintNow();
  const callout = app().querySelector<HTMLElement>(".shot-callout");
  const landing = canvas.dataset.landing?.split(",").map(Number);
  if (callout && landing && Number.isFinite(landing[1])) {
    const dockTop = app().querySelector<HTMLElement>(".shot-dock")?.getBoundingClientRect().top ?? window.innerHeight - 120;
    const top = Math.min(dockTop - 52, Math.max(landing[1] + 22, 108));
    callout.style.top = `${Math.round(top)}px`;
  }
  app().querySelectorAll("[data-act=shot-back]").forEach((el) => el.addEventListener("click", () => closeSingleShot()));
  app().querySelector("[data-act=shot-again]")?.addEventListener("click", () => {
    if (!singleShot || !map) return;
    clearHighlightAdvance();
    window.clearTimeout(singleShotReveal);
    singleShotReveal = 0;
    singleShot.phase = "pre_flight";
    singleShot.t = 0;
    singleShot.beatMs = SHOT_LEAD_MS;
    singleShot.resultVisible = false;
    singleShotBorn = 0;
    const root = document.querySelector<HTMLElement>("[data-single-shot]");
    root?.classList.remove("result-in");
    if (root) root.dataset.shotPhase = "pre_flight";
    const replayShot = findShot(round, singleShot.shotId);
    if (replayShot) map.setTracer(singleShotTracer(replayShot, singleShot));
    startSingleShotLoop(round);
  });
  app().querySelector("[data-act=shot-full]")?.addEventListener("click", () => {
    clearHighlightReel();
    singleShot = null;
    summarySheet = null;
    openTracer(round);
  });
  const header = app().querySelector<HTMLElement>(".shot-replay-top");
  if (header) bindReplaySwipe(header);
  startSingleShotLoop(round);
}

function singleShotTracer(shot: Shot, state: NonNullable<typeof singleShot>): TracerShotState {
  const held = state.phase === "held";
  const flying = state.phase === "animating";
  return {
    hole: shot.hole,
    shots: [{
      start: { ...shot.start },
      end: { ...shot.end },
      yards: shot.distanceYards,
      putt: Boolean(shot.putt),
      label: "1",
      yardsLabel: shotDistanceLabel(shot),
    }],
    activeIndex: 0,
    t: held ? 1 : flying ? state.t : 0,
    landed: held ? 1 : 0,
    pulse: held ? 1 : 0,
    phase: held ? "held" : flying ? "fly" : "ready",
    greenZoom: 0,
    tone: "gold",
  };
}

type TracerShotState = import("./map/holeMap").TracerState;

function startSingleShotLoop(round: Round): void {
  cancelAnimationFrame(singleShotRaf);
  const armLeadIn = () => {
    if (!singleShot || singleShot.phase !== "pre_flight" || singleShotBorn) return;
    singleShotBorn = performance.now();
  };
  requestAnimationFrame(() => requestAnimationFrame(armLeadIn));
  const tick = (now: number) => {
    if (!singleShot || screen !== "playback") return;
    if (singleShot.phase === "pre_flight" && singleShotBorn && now - singleShotBorn >= singleShot.beatMs) {
      singleShot.phase = "animating";
      singleShot.t = 0;
      singleShotBorn = now;
      const root = document.querySelector<HTMLElement>("[data-single-shot]");
      if (root) root.dataset.shotPhase = "animating";
    }
    if (singleShot.phase === "animating") {
      singleShot.t = Math.min(1, (now - singleShotBorn) / 1250);
      if (singleShot.t >= 1) {
        singleShot.phase = "held";
        const shot = findShot(round, singleShot.shotId);
        if (shot && map) map.setTracer(singleShotTracer(shot, singleShot));
        const root = document.querySelector<HTMLElement>("[data-single-shot]");
        if (root) root.dataset.shotPhase = "held";
        const bar = document.querySelector<HTMLElement>(".shot-progress i");
        if (bar) bar.style.width = "100%";
        window.clearTimeout(singleShotReveal);
        singleShotReveal = window.setTimeout(() => {
          if (!singleShot || singleShot.phase !== "held") return;
          singleShot.resultVisible = true;
          document.querySelector<HTMLElement>("[data-single-shot]")?.classList.add("result-in");
        }, SHOT_LAND_MS);
        const index = highlightQueue.findIndex((item) => item.shotId === singleShot?.shotId && item.badge === singleShot?.badge);
        const next = index >= 0 ? highlightQueue[index + 1] : undefined;
        if (next) {
          highlightCursor = index + 1;
          clearHighlightAdvance();
          const scheduled = highlightAdvanceGen;
          highlightAdvance = window.setTimeout(() => {
            if (!highlightAdvanceStillArmed(scheduled, highlightAdvanceGen)) return;
            if (screen !== "playback" || !playbackRound) return;
            if (highlightQueue[highlightCursor]?.shotId !== next.shotId) return;
            openSingleShot(playbackRound, next.shotId, next.badge);
          }, SHOT_LAND_MS + 1400);
        }
        return;
      }
      const shot = findShot(round, singleShot.shotId);
      try {
        if (shot && map) map.setTracer(singleShotTracer(shot, singleShot));
      } catch {
        /* Keep the single-shot clock running even if a tracer frame fails. */
      }
      const bar = document.querySelector<HTMLElement>(".shot-progress i");
      if (bar) bar.style.width = `${Math.round(singleShot.t * 100)}%`;
    }
    singleShotRaf = requestAnimationFrame(tick);
  };
  singleShotRaf = requestAnimationFrame(tick);
}

function bindReplaySwipe(zone: HTMLElement): void {
  let startY = 0;
  let startT = 0;
  let activePtr = false;
  zone.addEventListener("pointerdown", (e) => {
    if ((e.target as HTMLElement).closest("button")) return;
    activePtr = true;
    startY = e.clientY;
    startT = performance.now();
  });
  zone.addEventListener("pointerup", (e) => {
    if (!activePtr) return;
    activePtr = false;
    const dy = e.clientY - startY;
    const velocity = dy / Math.max(1, performance.now() - startT);
    if (dy > 90 || velocity > 0.5) closeSingleShot();
  });
}

function clubCaption(club: string): string {
  if (club === "Dr") return "Driver";
  if (club === "Pt") return "Putter";
  return club;
}

function yardsLabel(yards: number, putt: boolean): string {
  if (putt || yards < 15) return `${Math.max(1, Math.round(yards * 3))} ft`;
  return `${Math.round(yards)} yd`;
}

function lerpPoint(a: LatLng, b: LatLng, t: number): LatLng {
  return { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t };
}

function firstPlayedHole(round: Round): number {
  const played = round.holes.find((h) => holeStrokes(h) > 0);
  return played?.number ?? 1;
}

function nextPlayedHole(round: Round, from: number): number | null {
  const next = round.holes.find((h) => h.number > from && holeStrokes(h) > 0);
  return next?.number ?? null;
}

function holeResultName(score: number, par: number): string {
  if (score === 1) return "HOLE IN ONE";
  const d = score - par;
  if (d <= -3) return "ALBATROSS";
  if (d === -2) return "EAGLE";
  if (d === -1) return "BIRDIE";
  if (d === 0) return "PAR";
  if (d === 1) return "BOGEY";
  return "DOUBLE+";
}

function holeResultLabel(score: number, par: number): string {
  return `${holeResultName(score, par)} · ${score}`;
}

function holeResultTone(score: number, par: number): string {
  if (score === 1) return "ace";
  const d = score - par;
  if (d <= -3) return "albatross";
  if (d === -2) return "eagle";
  if (d === -1) return "birdie";
  if (d === 0) return "par";
  if (d === 1) return "bogey";
  return "dbl";
}

function syncTracerBadge(badge: HTMLElement, hs: HoleScore): void {
  const key = `${tracerHole}:${holeStrokes(hs)}:${hs.par}`;
  const reveal = tracerPhase === "badge" && badge.hidden;
  if (badge.dataset.badgeKey === key && !reveal) return;
  badge.dataset.badgeKey = key;
  badge.className = `tracer-badge ${holeResultTone(holeStrokes(hs), hs.par)}`;
  badge.innerHTML = holeResultBadge(holeStrokes(hs), hs.par);
}

function holeResultBadge(score: number, par: number): string {
  const tone = holeResultTone(score, par);
  const celebrate = tone === "birdie" || tone === "eagle" || tone === "albatross" || tone === "ace";
  const sparkle = celebrate
    ? `<i class="spark s1"></i><i class="spark s2"></i><i class="spark s3"></i><i class="spark s4"></i><i class="spark s5"></i><i class="spark s6"></i>`
    : "";
  return `${sparkle}<span class="score-name">${holeResultName(score, par)}</span><strong>${score}</strong>`;
}

function tracerScoreText(round: Round): string {
  let diff = 0;
  let any = false;
  for (const h of round.holes) {
    if (h.number > tracerHole) break;
    if (h.number === tracerHole && tracerPhase !== "badge" && tracerPhase !== "done") break;
    if (holeStrokes(h) <= 0) continue;
    diff += holeStrokes(h) - h.par;
    any = true;
  }
  return any ? formatRel(diff) : "E";
}

function buildTracerShots(round: Round, holeNo: number): TracerShot[] {
  const hs = round.holes[holeNo - 1];
  relinkShots(hs);
  const swings = swingsOf(hs);
  const shots: TracerShot[] = swings.map((shot) => ({
    start: { ...shot.start },
    end: { ...shot.end },
    yards: shot.distanceYards,
    putt: false,
    label: clubMark(shot.club),
    yardsLabel: yardsLabel(shot.distanceYards, false),
  }));
  const putts = hs.shots.filter((s) => s.putt);
  if (putts.length) {
    putts.forEach((shot, i) => {
      shots.push({
        start: { ...shot.start },
        end: { ...shot.end },
        yards: shot.distanceYards,
        putt: true,
        label: `P${i + 1}`,
        yardsLabel: yardsLabel(shot.distanceYards, true),
      });
    });
    return shots;
  }
  if (hs.putts > 0 && swings.length) {
    const pin = hs.pin;
    const last = swings[swings.length - 1];
    let from = { ...last.end };
    if (yardsBetween(from, pin) < 2.5) {
      from = lerpPoint(last.start, pin, 0.96);
      if (yardsBetween(from, pin) < 1.2) from = lerpPoint(last.start, pin, 0.92);
    }
    for (let i = 0; i < hs.putts; i++) {
      const start = i === 0 ? from : lerpPoint(from, pin, i / hs.putts);
      const end = i === hs.putts - 1 ? { ...pin } : lerpPoint(from, pin, (i + 1) / hs.putts);
      const yards = yardsBetween(start, end);
      shots.push({
        start,
        end,
        yards,
        putt: true,
        label: `P${i + 1}`,
        yardsLabel: yardsLabel(yards, true),
      });
    }
  }
  return shots;
}

function tracerState(): TracerState {
  return {
    hole: tracerHole,
    shots: tracerShots,
    activeIndex: tracerShot,
    t: tracerT,
    landed: tracerLanded,
    pulse: tracerPulse,
    phase: tracerPhase,
    greenZoom: tracerZoom,
  };
}

function tracerCaption(round: Round): string {
  const hs = round.holes[tracerHole - 1];
  if (!tracerShots.length) return "No shots on this hole";
  if (tracerPhase === "badge" || tracerPhase === "done") {
    return holeResultLabel(holeStrokes(hs), hs.par);
  }
  if (tracerPhase === "overview") return `Hole ${tracerHole} · overview`;
  if (tracerPhase === "zoom" || tracerPhase === "reveal") {
    const putt = tracerShots.find((item, index) => index >= tracerShot && item.putt);
    if (putt) return `Putt ${putt.label.slice(1)} · ${putt.yardsLabel}`;
  }
  const shot = tracerShots[Math.min(tracerShot, tracerShots.length - 1)];
  if (!shot) return holeResultLabel(holeStrokes(hs), hs.par);
  if (shot.putt) return `Putt ${shot.label.slice(1)} · ${shot.yardsLabel}`;
  const swing = swingsOf(hs)[tracerShot];
  const club = swing ? clubCaption(swing.club) : "Shot";
  return `${club} · ${shot.yardsLabel}`;
}

function flightMs(shot: TracerShot | undefined): number {
  if (!shot) return 700;
  const base = shot.putt ? 720 : Math.max(900, Math.min(1700, 780 + shot.yards * 2.4));
  return base / replaySpeed;
}

function clearHighlightAdvance(): void {
  window.clearTimeout(highlightAdvance);
  highlightAdvance = 0;
  highlightAdvanceGen += 1;
}

function clearHighlightReel(): void {
  clearHighlightAdvance();
  highlightQueue = [];
  highlightCursor = 0;
}

function openTracer(round: Round): void {
  clearHighlightReel();
  singleShot = null;
  summarySheet = null;
  tracerOpen = true;
  tracerPicker = false;
  playbackRound = round;
  beginTracerHole(firstPlayedHole(round), true);
  render();
}

function beginTracerHole(holeNo: number, play: boolean): void {
  const round = playbackRound;
  if (!round) return;
  tracerHole = holeNo;
  playbackHole = holeNo;
  tracerShots = buildTracerShots(round, holeNo);
  tracerShot = 0;
  tracerT = 0;
  tracerLanded = 0;
  tracerPulse = 0;
  tracerHold = 0;
  tracerZoom = 0;
  tracerPhase = !tracerShots.length ? "done" : tracerShots[0]?.putt ? "zoom" : "fly";
  tracerHold = 0;
  tracerPlaying = play && tracerShots.length > 0;
  tracerPicker = false;
}

function jumpTracerHole(holeNo: number): void {
  beginTracerHole(holeNo, true);
  refreshTracer();
}

function exitTracer(): void {
  tracerOpen = false;
  tracerPlaying = false;
  tracerPicker = false;
  cancelAnimationFrame(tracerRaf);
  tracerRaf = 0;
  render();
}

function renderTracer(round: Round): void {
  const c = getCourse(courses, round.courseId);
  const hole = c.holes[tracerHole - 1];
  const hs = round.holes[tracerHole - 1];
  if (!tracerShots.length && holeStrokes(hs) > 0) tracerShots = buildTracerShots(round, tracerHole);
  const badge = holeResultBadge(holeStrokes(hs), hs.par);
  app().innerHTML = `
    <div class="tracer-screen hole-enter" data-hole="${tracerHole}">
      <canvas id="hole-canvas" aria-label="Shot tracer replay"></canvas>
      <header class="tracer-top">
        <div class="tracer-hole-nav">
          <button class="hole-step" data-act="tracer-prev" aria-label="Previous hole">‹</button>
          <button class="tracer-hole" data-act="tracer-holes" aria-label="Choose hole">Hole ${tracerHole}</button>
          <button class="hole-step" data-act="tracer-next" aria-label="Next hole">›</button>
        </div>
        <div class="tracer-meta">PAR ${hs.par} · ${holeYardage(hole, round.teeId)}y</div>
        <div class="score-gold" id="tracer-score">${tracerScoreText(round)}</div>
        <button class="tracer-exit" data-act="tracer-exit" aria-label="Exit replay">✕</button>
      </header>
      <div class="tracer-badge ${holeResultTone(holeStrokes(hs), hs.par)}" id="tracer-badge" ${tracerPhase === "badge" ? "" : "hidden"}>${badge}</div>
      <div class="tracer-dock">
        <button data-act="tracer-prev" aria-label="Previous hole">⏮</button>
        <button data-act="tracer-play" aria-label="Play or pause">${tracerPlaying ? "❚❚" : "▶"}</button>
        <button data-act="tracer-next" aria-label="Next hole">⏭</button>
        <button data-act="tracer-speed">${replaySpeed}×</button>
        <span class="tracer-caption" id="tracer-caption">${esc(tracerCaption(round))}</span>
      </div>
      ${tracerPicker ? tracerPickerHtml(round) : ""}
      <div class="attrib tracer-attrib">Google · OSM</div>
    </div>`;

  const canvas = document.getElementById("hole-canvas") as HTMLCanvasElement;
  map = new HoleMap({ canvas });
  map.resize();
  map.invalidateSize({ animate: false, pan: false });
  const frame = tracerFramePad();
  map.setScene({
    course: c,
    hole,
    pin: hs.pin,
    player: hole.teePoint,
    target: null,
    mode: "sat",
    demoDrag: false,
    fit: true,
    frameTop: frame.top,
    frameBottom: frame.bottom,
    tracer: tracerState(),
  });
  map.paintNow();
  bindTracer(round);
  tracerEpoch += 1;
  startTracerLoop(round, tracerEpoch);
}

function refreshTracer(): void {
  const round = playbackRound;
  const screenEl = document.querySelector<HTMLElement>(".tracer-screen");
  if (!round || !map || !screenEl || screenEl.querySelector(".tracer-picker")) {
    render();
    return;
  }
  const c = getCourse(courses, round.courseId);
  const hole = c.holes[tracerHole - 1];
  const hs = round.holes[tracerHole - 1];
  screenEl.setAttribute("data-hole", String(tracerHole));
  screenEl.setAttribute("data-phase", tracerPhase);
  const holeBtn = screenEl.querySelector(".tracer-hole");
  if (holeBtn) holeBtn.textContent = `Hole ${tracerHole}`;
  const meta = screenEl.querySelector(".tracer-meta");
  if (meta) meta.textContent = `PAR ${hs.par} · ${holeYardage(hole, round.teeId)}y`;
  const badge = document.getElementById("tracer-badge");
  if (badge) {
    syncTracerBadge(badge, hs);
    badge.hidden = true;
    screenEl.classList.remove("hole-enter");
    void screenEl.offsetWidth;
    screenEl.classList.add("hole-enter");
  }
  const frame = tracerFramePad();
  map.setScene({
    course: c,
    hole,
    pin: hs.pin,
    player: hole.teePoint,
    target: null,
    mode: "sat",
    demoDrag: false,
    fit: true,
    frameTop: frame.top,
    frameBottom: frame.bottom,
    tracer: tracerState(),
  });
  map.paintNow();
  paintTracer(round);
  tracerEpoch += 1;
  startTracerLoop(round, tracerEpoch);
}

function tracerFramePad(): { top: number; bottom: number } {
  const screenEl = document.querySelector<HTMLElement>(".tracer-screen");
  const bar = document.querySelector<HTMLElement>(".tracer-top");
  const dock = document.querySelector<HTMLElement>(".tracer-dock");
  if (!screenEl || !bar || !dock) return { top: 72, bottom: 88 };
  const box = screenEl.getBoundingClientRect();
  return {
    top: Math.ceil(bar.getBoundingClientRect().bottom - box.top) + 16,
    bottom: Math.ceil(box.bottom - dock.getBoundingClientRect().top) + 16,
  };
}

function tracerPickerHtml(round: Round): string {
  const cell = (n: number): string => {
    const hs = round.holes[n - 1];
    const played = holeStrokes(hs) > 0;
    return `<button class="pick-cell ${n === tracerHole ? "sel" : ""} ${played ? "played" : "unplayed"}" data-tracer-jump="${n}">
      <strong>${n}</strong>
      <span>${played ? holeStrokes(hs) : "–"}</span>
    </button>`;
  };
  const grid = (from: number): string => Array.from({ length: 9 }, (_, i) => cell(from + i)).join("");
  return `<div class="picker-scrim" data-act="tracer-close-picker"></div>
    <div class="hole-picker tracer-picker" role="dialog" aria-label="Jump to hole">
      <div class="pick-label">Front 9</div>
      <div class="pick-grid">${grid(1)}</div>
      <div class="pick-label">Back 9</div>
      <div class="pick-grid">${grid(10)}</div>
    </div>`;
}

function bindTracer(round: Round): void {
  app().querySelectorAll<HTMLElement>("[data-act=tracer-prev]").forEach((el) => {
    el.addEventListener("click", () => jumpTracerHole(tracerHole <= 1 ? 18 : tracerHole - 1));
  });
  app().querySelectorAll<HTMLElement>("[data-act=tracer-next]").forEach((el) => {
    el.addEventListener("click", () => jumpTracerHole(tracerHole >= 18 ? 1 : tracerHole + 1));
  });
  app().querySelector("[data-act=tracer-holes]")?.addEventListener("click", () => {
    tracerPicker = true;
    tracerPlaying = false;
    render();
  });
  app().querySelector("[data-act=tracer-close-picker]")?.addEventListener("click", () => {
    tracerPicker = false;
    if (tracerPhase !== "done" && tracerShots.length) tracerPlaying = true;
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-tracer-jump]").forEach((el) => {
    el.addEventListener("click", () => jumpTracerHole(Number(el.dataset.tracerJump)));
  });
  app().querySelector("[data-act=tracer-exit]")?.addEventListener("click", () => exitTracer());
  app().querySelector("[data-act=tracer-speed]")?.addEventListener("click", () => {
    replaySpeed = replaySpeed === 1 ? 2 : 1;
    const btn = document.querySelector("[data-act=tracer-speed]");
    if (btn) btn.textContent = `${replaySpeed}×`;
  });
  app().querySelector("[data-act=tracer-play]")?.addEventListener("click", () => {
    if (tracerPhase === "done" || tracerPhase === "badge") {
      beginTracerHole(tracerHole, true);
      refreshTracer();
      return;
    }
    tracerPlaying = !tracerPlaying;
    const btn = document.querySelector("[data-act=tracer-play]");
    if (btn) btn.textContent = tracerPlaying ? "❚❚" : "▶";
  });
  void round;
}

function paintTracer(round: Round): void {
  map?.setTracer(tracerState());
  const caption = document.getElementById("tracer-caption");
  if (caption) caption.textContent = tracerCaption(round);
  const score = document.getElementById("tracer-score");
  if (score) score.textContent = tracerScoreText(round);
  const badge = document.getElementById("tracer-badge");
  if (badge) {
    const hs = round.holes[tracerHole - 1];
    syncTracerBadge(badge, hs);
    badge.hidden = tracerPhase !== "badge";
  }
  const play = document.querySelector("[data-act=tracer-play]");
  if (play) play.textContent = tracerPlaying ? "❚❚" : "▶";
  const screenEl = document.querySelector(".tracer-screen");
  if (screenEl) screenEl.setAttribute("data-phase", tracerPhase);
}

function startTracerLoop(round: Round, epoch: number): void {
  cancelAnimationFrame(tracerRaf);
  tracerLast = performance.now();
  const tick = (now: number) => {
    if (!tracerOpen || screen !== "playback" || epoch !== tracerEpoch) return;
    const dt = Math.min(50, now - tracerLast);
    tracerLast = now;
    if (tracerPlaying && !tracerPicker) advanceTracer(round, dt);
    if (epoch !== tracerEpoch) return;
    paintTracer(round);
    tracerRaf = requestAnimationFrame(tick);
  };
  tracerRaf = requestAnimationFrame(tick);
}

function advanceTracer(round: Round, dt: number): void {
  if (tracerPhase === "overview") {
    tracerHold -= dt;
    if (tracerHold <= 0) {
      tracerPhase = tracerShots[0]?.putt ? "zoom" : "fly";
      tracerT = 0;
    }
    return;
  }
  if (tracerPhase === "fly") {
    const shot = tracerShots[tracerShot];
    tracerT += dt / flightMs(shot);
    tracerPulse = 0;
    if (tracerT >= 1) {
      tracerT = 1;
      tracerLanded = tracerShot + 1;
      tracerPhase = "pause";
      const upcoming = tracerShots[tracerShot + 1];
      tracerHold = (upcoming?.putt && !shot?.putt ? 350 : 700) / replaySpeed;
      tracerPulse = 0.02;
    }
    return;
  }
  if (tracerPhase === "pause") {
    tracerHold -= dt;
    tracerPulse = Math.min(1, tracerPulse + dt / (320 / replaySpeed));
    if (tracerHold <= 0) {
      const current = tracerShots[tracerShot];
      const upcoming = tracerShots[tracerShot + 1];
      if (upcoming?.putt && current && !current.putt && tracerZoom < 1) {
        tracerPhase = "zoom";
        tracerPulse = 0;
        return;
      }
      tracerShot += 1;
      tracerT = 0;
      tracerPulse = 0;
      if (tracerShot >= tracerShots.length) {
        tracerPhase = "badge";
        tracerHold = 2200 / replaySpeed;
      } else {
        tracerPhase = "fly";
      }
    }
    return;
  }
  if (tracerPhase === "zoom") {
    tracerZoom = Math.min(1, tracerZoom + dt / (850 / replaySpeed));
    if (tracerZoom >= 1) {
      tracerZoom = 1;
      tracerPulse = 0;
      tracerPhase = "reveal";
      tracerHold = 220 / replaySpeed;
    }
    return;
  }
  if (tracerPhase === "reveal") {
    tracerHold -= dt;
    if (tracerHold <= 0) {
      if (tracerShots[tracerShot] && !tracerShots[tracerShot].putt) tracerShot += 1;
      tracerT = 0;
      tracerPulse = 0;
      tracerPhase = tracerShot >= tracerShots.length ? "badge" : "fly";
      if (tracerPhase === "badge") tracerHold = 2200 / replaySpeed;
    }
    return;
  }
  if (tracerPhase === "badge") {
    tracerHold -= dt;
    if (tracerHold <= 0) {
      const next = nextPlayedHole(round, tracerHole);
      if (next) {
        beginTracerHole(next, true);
        refreshTracer();
      } else {
        tracerPhase = "done";
        tracerPlaying = false;
      }
    }
  }
}


function importHashBook(): void {
  if (!location.hash.includes("yb=")) return;
  const imported = importSharedBook(location.hash, books);
  if (!imported) return;
  if (!courses.some((courseItem) => courseItem.id === imported.courseId)) {
    toast("That Caddie Scout Book is for a course Talon doesn't have");
    return;
  }
  books.push(imported);
  saveBooks(books);
  history.replaceState(null, "", `${location.pathname}${location.search}`);
  toast(`Imported ${imported.name}`);
}

function toastUndo(msg: string): void {
  document.querySelector(".toast")?.remove();
  const el = document.createElement("div");
  el.className = "toast undo";
  el.innerHTML = `<span>${esc(msg)}</span><button type="button" data-act="undo-shot">Undo</button>`;
  document.body.appendChild(el);
  el.querySelector("[data-act=undo-shot]")?.addEventListener("click", () => undoLastShot());
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.remove(), 4000);
}

function undoLastShot(): void {
  if (!active || !undoShot) return;
  const hs = active.holes[undoShot.hole - 1];
  if (!hs) return;
  if (undoShot.id === "putt") {
    hs.putts = Math.max(0, hs.putts - 1);
    const putts = loggedPutts(hs);
    const last = putts.at(-1);
    if (last) hs.shots = hs.shots.filter((shot) => shot.id !== last.id);
    relinkPuttShots(hs);
  } else {
    hs.shots = hs.shots.filter((shot) => shot.id !== undoShot!.id);
    renumberHole(hs);
  }
  undoShot = null;
  document.querySelector(".toast")?.remove();
  persist();
  render();
}

function openShotSheet(): void {
  if (viewOnly() || holeEdit) return;
  shotSheet = true;
  shotWaitMap = false;
  planOpen = false;
  const gpsReady = !liveGpsActive() || liveFixUsable();
  shotDraft = emptyDraft(gpsReady ? "gps" : "map");
  render();
}

function shotSheetHtml(): string {
  const holeNo = active?.currentHole ?? 1;
  const clubs = bagClubs().slice(0, 15);
  const tiles = clubs.map((club) => `<button class="shot-tile ${shotDraft.club === club.name ? "on" : ""}" data-shot-club="${esc(club.name)}">${esc(club.name)}</button>`).join("");
  return `<div class="sheet-scrim-v18" data-act="close-shot"></div>
    <section class="shot-sheet" role="dialog" aria-label="Log shot">
      <div class="sheet-grabber" aria-hidden="true"></div>
      <div class="shot-head">
        <h2>Log Shot · Hole ${holeNo}</h2>
        <div class="shot-src" role="group" aria-label="Shot location">
          <button class="${shotDraft.source === "gps" ? "on" : ""}" data-shot-src="gps">GPS</button>
          <button class="${shotDraft.source === "map" ? "on" : ""}" data-shot-src="map">Tap Map</button>
        </div>
      </div>
      <p class="shot-hint">Tap a club to log & return to map · Tap Map to spot from outside the ropes</p>
      <div class="shot-grid">${tiles}<button class="shot-tile putt" data-shot-club="Putt">⚑ Putt</button></div>
      <button class="shot-cancel" data-act="close-shot">Cancel · or tap outside</button>
    </section>`;
}

function bindShotSheet(): void {
  app().querySelectorAll<HTMLElement>("[data-act=close-shot]").forEach((el) => {
    el.addEventListener("click", () => {
      shotSheet = false;
      shotWaitMap = false;
      shotDraft = emptyDraft("gps");
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-shot-src]").forEach((el) => {
    el.addEventListener("click", () => {
      const source = (el.dataset.shotSrc === "map" ? "map" : "gps") as ShotSource;
      shotDraft = chooseSource(shotDraft, source);
      if (source === "map") {
        shotSheet = false;
        shotWaitMap = true;
      }
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-shot-club]").forEach((el) => {
    el.addEventListener("click", () => {
      const club = el.dataset.shotClub || "7i";
      if (club === "Putt") {
        bumpPutts(1);
        undoShot = { hole: active?.currentHole ?? 1, id: "putt", club: "Putt" };
        shotSheet = false;
        render();
        toastUndo("Putt logged");
        return;
      }
      shotDraft = chooseClub(shotDraft, club);
      if (shotDraft.source === "gps") {
        if (liveGpsActive() && !liveFixUsable()) {
          shotDraft = chooseSource(shotDraft, "map");
          shotSheet = false;
          shotWaitMap = true;
          render();
          return;
        }
        logShot(club);
        return;
      }
      if (shotDraftReady(shotDraft, false) && shotDraft.spot) {
        logShotAt(club, shotDraft.spot);
        return;
      }
      shotSheet = false;
      shotWaitMap = true;
      render();
    });
  });
}

function fairwayMissLabel(miss: FairwayMiss): string {
  return miss === "L" ? "Left" : "Right";
}

function greenMissLabel(miss: GreenMiss): string {
  if (miss === "L") return "Left";
  if (miss === "R") return "Right";
  if (miss === "Front") return "Front";
  return "Back";
}

function missChips(labels: string[]): string {
  return labels.length ? `<div class="safe-miss-line">${labels.map((label) => `<span class="safe-chip">${esc(label)}</span>`).join("")}</div>` : "";
}

function holeHasNotes(book: YardageBook | null, hole: number): boolean {
  if (!book) return false;
  const plan = planFor(book, hole);
  return Boolean(plan.teeTarget || plan.teeTargetNote || plan.safeMissFairway.length || plan.safeMissGreen.length || plan.notes || book.pins.some((pin) => pin.hole === hole && pin.note.trim()));
}

function planDrawerHtml(): string {
  const book = activeBook();
  const plan = planFor(book, active?.currentHole ?? 1);
  const section = (label: string, body: string) => body ? `<div class="plan-card"><div class="lbl">${label}</div>${body}</div>` : "";
  const sections = [
    section("TEE TARGET", plan.teeTarget || plan.teeTargetNote ? `<strong>${esc(plan.teeTarget || "—")}</strong>${plan.teeTargetNote ? `<p>${esc(plan.teeTargetNote)}</p>` : ""}` : ""),
    section("SAFE MISS FAIRWAY", missChips(plan.safeMissFairway.map(fairwayMissLabel))),
    section("SAFE MISS GREEN", missChips(plan.safeMissGreen.map(greenMissLabel))),
    section("NOTES", plan.notes ? `<p>${esc(plan.notes)}</p>` : ""),
  ].filter(Boolean).join("");
  return `<div class="sheet-scrim-v18" data-act="close-plan"></div>
    <section class="plan-sheet v19-plan" role="dialog" aria-label="Hole Plan">
      <div class="sheet-grabber" data-plan-drag aria-hidden="true"></div>
      <div class="plan-body">
        <div class="plan-head"><div class="plan-title"><strong>Hole ${active?.currentHole ?? 1} Plan</strong>${book ? `<span class="plan-book"><span class="book-dot">●</span> ${esc(book.name)}</span>` : ""}</div><button class="sheet-done done-pill" data-act="close-plan">Done</button></div>
        <div class="plan-group">${sections || `<div class="plan-card"><strong>No notes for this hole</strong></div>`}</div>
      </div>
    </section>`;
}

function holeScoreSheetHtml(): string {
  if (!active) return "";
  const hs = active.holes[active.currentHole - 1];
  const card = syncHoleCard(hs, holeData(), course());
  const par3 = hs.par === 3;
  const badge = holeScoreBadge(card.strokes, hs.par);
  const yards = holeYardage(holeData(), active.teeId);
  return `<div class="score-scrim" data-act="close-score"></div>
    <section class="hole-score-sheet" role="dialog" aria-label="Hole Score">
      <div class="sheet-grabber" data-score-drag aria-hidden="true"></div>
      <div class="plan-head score-head"><div class="score-title"><strong>Hole ${hs.number} · Par ${hs.par}</strong><span>${yards} yd · Score entry</span></div><button class="sheet-done done-pill" data-act="close-score">Done</button></div>
      <div class="score-fields">
      <div class="score-card">
        <div class="lbl">STROKES <span class="score-badge">${badge}</span></div>
        <div class="score-step"><button data-score="strokes-minus" aria-label="Fewer strokes">−</button><strong>${card.strokes}</strong><button data-score="strokes-plus" aria-label="More strokes">+</button></div>
      </div>
      <div class="score-card">
        <div class="lbl">PUTTS</div>
        <div class="putt-track" role="group" aria-label="Putts">${[0, 1, 2, 3, 4].map((n) => `<button class="${(n === 4 ? card.putts >= 4 : card.putts === n) ? "on" : ""}" data-putts="${n}">${n === 4 ? "4+" : n}</button>`).join("")}</div>
      </div>
      <div class="score-card">
        <div class="lbl">PENALTIES</div>
        <div class="score-step"><button data-score="pen-minus" aria-label="Fewer penalties">−</button><strong class="${card.penalties >= 1 ? "hot" : ""}">${card.penalties}</strong><button data-score="pen-plus" aria-label="More penalties">+</button></div>
      </div>
      <div class="fair-gir ${par3 ? "par3" : ""}">
        ${par3 ? "" : `<div class="score-card"><div class="lbl">FAIRWAY</div><div class="seg-row">${(["L", "Hit", "R"] as const).map((item) => `<button class="${card.fairway === item ? "on" : ""}" data-fairway="${item}">${item}</button>`).join("")}</div></div>`}
        <div class="score-card"><div class="lbl">GIR</div><div class="seg-row"><button class="${card.gir === true ? "on" : ""}" data-gir="yes">Yes</button><button class="${card.gir === false ? "on" : ""}" data-gir="no">No</button></div></div>
      </div>
      </div>
      <button class="save-next" data-act="save-score">${hs.number === 18 ? "Save & Finish Round" : "Save & Next Hole →"}</button>
    </section>`;
}

function openBookList(from: "setup" | "round"): void {
  booksFrom = from;
  newBookDraft = null;
  scoutImportOpen = false;
  screen = "books";
  render();
}

function bindHoleScore(): void {
  if (viewOnly()) return;
  const sheet = app().querySelector<HTMLElement>(".hole-score-sheet");
  const grab = app().querySelector<HTMLElement>("[data-score-drag]");
  if (sheet && grab) bindSheetDrag(sheet, sheet, grab, () => { holeScoreOpen = false; render(); }, 45);
  app().querySelectorAll("[data-act=close-score]").forEach((el) => {
    el.addEventListener("click", () => { holeScoreOpen = false; render(); });
  });
  const edit = (mutate: (card: NonNullable<HoleScore["card"]>) => void) => {
    if (!active) return;
    const hs = active.holes[active.currentHole - 1];
    const card = syncHoleCard(hs, holeData(), course());
    mutate(card);
    hs.card = card;
    persist();
    render();
  };
  app().querySelector("[data-score=strokes-minus]")?.addEventListener("click", () => edit((card) => { card.strokes = Math.max(1, card.strokes - 1); card.strokesManual = true; }));
  app().querySelector("[data-score=strokes-plus]")?.addEventListener("click", () => edit((card) => { card.strokes += 1; card.strokesManual = true; }));
  app().querySelector("[data-score=pen-minus]")?.addEventListener("click", () => edit((card) => { card.penalties = Math.max(0, card.penalties - 1); card.penaltiesManual = true; }));
  app().querySelector("[data-score=pen-plus]")?.addEventListener("click", () => edit((card) => { card.penalties += 1; card.penaltiesManual = true; }));
  app().querySelectorAll<HTMLElement>("[data-putts]").forEach((el) => el.addEventListener("click", () => {
    if (!active) return;
    const hs = active.holes[active.currentHole - 1];
    const next = Number(el.dataset.putts);
    hs.putts = next;
    materializeMissingPutts(hs);
    while (loggedPutts(hs).length > hs.putts) {
      const last = loggedPutts(hs).at(-1);
      if (last) hs.shots = hs.shots.filter((shot) => shot.id !== last.id);
    }
    relinkPuttShots(hs);
    const card = syncHoleCard(hs, holeData(), course());
    card.putts = hs.putts;
    card.puttsManual = true;
    if (!card.strokesManual) card.strokes = Math.max(1, trackedStrokeTotal(hs));
    hs.card = card;
    persist();
    render();
  }));
  app().querySelectorAll<HTMLElement>("[data-fairway]").forEach((el) => el.addEventListener("click", () => edit((card) => { card.fairway = (el.dataset.fairway as "L" | "Hit" | "R") || ""; card.fairwayManual = true; })));
  app().querySelectorAll<HTMLElement>("[data-gir]").forEach((el) => el.addEventListener("click", () => edit((card) => { card.gir = el.dataset.gir === "yes"; card.girManual = true; })));
  app().querySelector("[data-act=save-score]")?.addEventListener("click", () => {
    if (!active) return;
    const hs = active.holes[active.currentHole - 1];
    const card = syncHoleCard(hs, holeData(), course());
    card.saved = true;
    hs.card = card;
    hs.putts = card.putts;
    hs.holed = true;
    applySavedCard(hs);
    persist();
    holeScoreOpen = false;
    if (hs.number === 18) askFinishRound();
    else jumpHole(hs.number + 1);
  });
}

function trackedStrokeTotal(hs: HoleScore): number {
  return hs.shots.filter((shot) => !shot.putt).length + hs.putts + hs.shots.reduce((sum, shot) => sum + (shot.penalty ?? 0), 0);
}


function bagButtons(options: { id: string; name: string }[], current: string, attr: "data-bag" | "data-start-profile"): string {
  const many = options.length >= 4 ? " many" : "";
  return `<div class="start-seg profiles bag-scroll bag-switch${many}" role="group" aria-label="Player bag">
      ${options.map((profile) => `<button class="${current === profile.id ? "on" : ""}" ${attr}="${esc(profile.id)}">${esc(profile.name)}</button>`).join("")}
    </div>`;
}


function bindPlanDrawer(): void {
  const sheet = app().querySelector<HTMLElement>(".plan-sheet");
  const body = app().querySelector<HTMLElement>(".plan-body");
  const grab = app().querySelector<HTMLElement>("[data-plan-drag]");
  if (sheet && body && grab) {
    bindSheetDrag(sheet, body, grab, () => {
      planOpen = false;
      render();
    }, 45);
  }
  app().querySelectorAll("[data-act=close-plan]").forEach((el) => {
    el.addEventListener("click", () => {
      planOpen = false;
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-plan-tab]").forEach((el) => {
    el.addEventListener("click", () => {
      planOpen = true;
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-bag]").forEach((el) => {
    el.addEventListener("click", () => {
      const id = el.dataset.bag === "default" ? null : el.dataset.bag || null;
      startProfileId = id;
      if (active) active.profileId = id;
      rememberMenuProfile(id);
      planOpen = true;
      persist();
      render();
    });
  });
  app().querySelector(".plan-sheet [data-act=scorecard]")?.addEventListener("click", () => {
    planOpen = false;
    screen = "scorecard";
    render();
  });
  app().querySelector(".plan-sheet [data-act=round-menu]")?.addEventListener("click", () => {
    planOpen = false;
    roundSheet = true;
    render();
  });
  app().querySelector("[data-act=profiles]")?.addEventListener("click", () => {
    screen = "profiles";
    render();
  });
}

function holePins(hole: number): BookPin[] {
  return activeBook()?.pins.filter((pin) => pin.hole === hole) ?? [];
}

function pinOrigin(): LatLng {
  if (screen === "scout") return selectedTeePoint(course().holes[scoutHole - 1], course().teeSets, prefs.teeId);
  return player ?? teeSpot();
}

function pinYards(origin: LatLng, at: LatLng): number {
  if (screen === "scout") return scoutPinYards(origin, at);
  return Math.round(yardsBetween(origin, at));
}

function aimCardVisible(): boolean {
  if (screen === "scout") return !scoutComposer && !scoutGear;
  return screen === "hole" && !holeScoreOpen && !planOpen && Boolean(map?.draggingTarget());
}

function calloutObstacles(host: HTMLElement): ScreenBox[] {
  const boxes: ScreenBox[] = [];
  const hostRect = host.getBoundingClientRect();
  host.querySelectorAll<HTMLElement>(".hero-yards, .live-bar, .green-icon, .caddie-yards, .caddie-yard-stack, .fmb, .target-card, .scout-bookbar, .aim-card").forEach((card) => {
    const rect = card.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return;
    boxes.push({
      x: rect.left - hostRect.left,
      y: rect.top - hostRect.top,
      w: rect.width,
      h: rect.height,
    });
  });
  const screenW = host.clientWidth || 500;
  boxes.push({ x: screenW - 95, y: 0, w: 95, h: 165 });
  return boxes;
}

function ensureOverlay(host: HTMLElement, selector: string, className: string): HTMLElement {
  const existing = host.querySelector<HTMLElement>(selector);
  if (existing) return existing;
  const el = document.createElement("div");
  el.className = className;
  host.appendChild(el);
  return el;
}

function paintMapOverlays(): void {
  const host = document.querySelector<HTMLElement>(".caddie-shell, .scout-screen, .map-pane");
  if (!host || !map) return;
  host.querySelectorAll(".crosshair").forEach((node) => node.remove());
  const holeNo = screen === "scout" ? scoutHole : active?.currentHole ?? 1;
  const pins = holePins(holeNo);
  const origin = pinOrigin();
  const width = host.clientWidth || 500;
  const height = host.clientHeight || 728;
  const greenAt = screen === "scout" ? scoutHoleData().pin : currentPin();
  const obstacles = calloutObstacles(host);
  const keep = new Set(pins.map((pin) => pin.id));
  host.querySelectorAll<HTMLElement>(".book-pin").forEach((el) => {
    if (!keep.has(el.dataset.pinId || "")) el.remove();
  });
  const livePins = screen !== "scout";
  const projected = pins.map((pin) => {
    const pt = map!.project(pin.at);
    return { id: pin.id, x: pt.x, y: pt.y };
  });
  const sides = labelSides(projected, width);
  const placedCards: ScreenBox[] = [];
  const pinOrder = [...pins].sort((a, b) => {
    const ay = projected.find((item) => item.id === a.id)?.y ?? 0;
    const by = projected.find((item) => item.id === b.id)?.y ?? 0;
    return ay - by || a.id.localeCompare(b.id);
  });
  for (const pin of pinOrder) {
    const pt = map.project(pin.at);
    const yards = pinYards(origin, pin.at);
    const selected = screen === "scout" && scoutEditId === pin.id;
    let el = host.querySelector<HTMLElement>(`.book-pin[data-pin-id="${CSS.escape(pin.id)}"]`);
    if (!el) {
      el = document.createElement("div");
      el.dataset.pinId = pin.id;
      el.innerHTML = `<button class="dot" data-pin="${esc(pin.id)}"></button>
        <button class="chip" data-pin="${esc(pin.id)}"></button>`;
      host.appendChild(el);
      bindPinNode(el);
    }
    const toPin = Math.round(yardsBetween(pin.at, greenAt));
    const liveClass = `book-pin ${pin.kind}${livePins ? " is-live" : ""}${selected ? " on" : ""}`;
    el.className = liveClass;
    el.style.left = `${pt.x}px`;
    el.style.top = `${pt.y}px`;
    const dot = el.querySelector<HTMLElement>(".dot");
    const chip = el.querySelector<HTMLElement>(".chip");
    if (dot) dot.setAttribute("aria-label", pinChipLabel(pin.kind, yards, pin.note));
    if (chip) {
      const html = pin.kind === "layup"
        ? `<span class="pill"><b>${toPin}</b><span class="layup-rule" aria-hidden="true"></span><b>${yards}</b></span>`
        : `<span class="pill">${yards}</span>`;
      if (chip.innerHTML !== html) chip.innerHTML = html;
    }
    const pill = chip?.querySelector<HTMLElement>(".pill");
    const pillW = Math.max(28, pill?.offsetWidth || chip?.offsetWidth || 36);
    const pillH = Math.max(18, pill?.offsetHeight || (pin.kind === "layup" ? 36 : 22));
    const chipW = Math.max(pillW, chip?.offsetWidth || pillW);
    const chipH = Math.max(pillH, chip?.offsetHeight || pillH);
    const pinObstacles = pinOrder
      .filter((other) => other.id !== pin.id)
      .map((other) => {
        const at = projected.find((item) => item.id === other.id);
        return { x: (at?.x ?? 0) - 5, y: (at?.y ?? 0) - 5, w: 10, h: 10 };
      });
    const place = selected
      ? placeSelectedPinLabel(pt.x, pt.y, pillW, pillH, width, height)
      : placePinCard({
        dotX: pt.x,
        dotY: pt.y,
        screenW: width,
        screenH: height,
        pillW,
        pillH,
        side: sides[pin.id] ?? "right",
        obstacles: [...obstacles, ...pinObstacles, ...placedCards],
        gap: 10,
      });
    placedCards.push({ x: place.pillX, y: place.pillY, w: pillW, h: pillH });
    if (chip) {
      chip.style.left = `${Math.round(place.pillX - pt.x - (chipW - pillW) / 2)}px`;
      chip.style.top = `${Math.round(place.pillY - pt.y - (chipH - pillH) / 2)}px`;
    }
  }
  host.querySelector(".target-chip")?.remove();
  host.querySelectorAll(".scout-leg").forEach((node) => node.remove());
  const aimPointLive = screen === "scout" ? scoutTarget : screen === "hole" ? target : null;
  const aimFrom = screen === "scout" ? origin : player;
  const aimPin = screen === "scout" ? scoutHoleData().pin : screen === "hole" ? currentPin() : null;
  if (aimCardVisible() && aimPointLive && aimFrom && aimPin) {
    paintAimCard(host, aimPointLive, yardsBetween(aimPointLive, aimPin), yardsBetween(aimFrom, aimPointLive));
  } else {
    host.querySelector(".aim-card")?.remove();
  }
  const popId = screen === "scout" ? null : pinPopover;
  const popPin = popId ? pins.find((item) => item.id === popId) : undefined;
  if (popPin && popPin.note.trim()) {
    const pt = map.project(popPin.at);
    const pop = ensureOverlay(host, ".pin-pop", "pin-pop");
    pop.style.left = `${Math.min(width - 180, Math.max(8, pt.x + 18))}px`;
    pop.style.top = `${Math.max(8, pt.y - 78)}px`;
    pop.innerHTML = `<strong>${esc(pinChipLabel(popPin.kind, pinYards(origin, popPin.at)))}</strong><div>${esc(popPin.note || "No note")}</div>`;
  } else {
    host.querySelector(".pin-pop")?.remove();
  }
}

function paintAimCard(host: HTMLElement, aim: LatLng, toGreen: number, toTarget: number): void {
  if (!map) return;
  const card = ensureOverlay(host, ".aim-card", "aim-card");
  const scoutCard = screen === "scout";
  const greenLabel = formatYards(toGreen, settings.units);
  const targetLabel = formatYards(toTarget, settings.units);
  const aimPin = screen === "scout" ? scoutHoleData().pin : currentPin();
  const aimFrom = screen === "scout" ? pinOrigin() : player;
  const showPlays = screen !== "scout" && !tournamentOn() && settings.playsLike && Boolean(wind);
  const playsPin = showPlays && wind ? formatYards(playsLikeYards(toGreen, bearingDeg(aim, aimPin), wind.speedMph, wind.directionFromDeg), settings.units) : null;
  const playsTarget = showPlays && wind && aimFrom ? formatYards(playsLikeYards(toTarget, bearingDeg(aimFrom, aim), wind.speedMph, wind.directionFromDeg), settings.units) : null;
  const pinPlays = playsPin != null ? `<em>${playsPin}</em>` : "";
  const targetPlays = playsTarget != null ? `<em>${playsTarget}</em>` : "";
  const html = `<div class="aim-top"><span class="aim-k">TO PIN</span><div class="aim-num"><strong>${greenLabel}</strong>${pinPlays}</div></div><i></i><div class="aim-bot"><span class="aim-k">TARGET</span><div class="aim-num"><strong>${targetLabel}</strong>${targetPlays}</div></div>`;
  if (card.innerHTML !== html) card.innerHTML = html;
  const canvas = host.querySelector("canvas");
  const dragging = canvas?.dataset.targetDrag === "1" || Boolean(map?.draggingTarget());
  card.classList.toggle("scout-aim", scoutCard);
  card.classList.toggle("dragging", scoutCard && dragging);
  card.style.left = "auto";
  card.style.right = "12px";
  card.style.top = "176px";
  card.style.transform = "none";
  host.classList.toggle("pins-dim", canvas?.dataset.targetDrag === "1");
}

function loadSampleBook(stayInScout: boolean): void {
  if (prefs.courseId !== SAMPLE_COURSE_ID) {
    toast("The sample book is for The Reserve at Spanos Park");
    return;
  }
  const template = buildSampleReserveBook(course(), prefs.teeId);
  const book = createBook(template.courseId, SAMPLE_BOOK_NAME, books);
  book.pins = template.pins.map((pin) => ({ ...pin, id: `${book.id}-${pin.id}`, at: { ...pin.at } }));
  book.plans = Object.fromEntries(Object.entries(template.plans).map(([hole, plan]) => [hole, { ...plan }]));
  books.push(book);
  scoutBookId = book.id;
  startBookId = book.id;
  scoutEditId = null;
  startPrefs[prefs.courseId] = { ...(startPrefs[prefs.courseId] ?? {}), bookId: book.id };
  persist();
  toast(`Loaded ${book.name}`);
  if (stayInScout && screen === "scout") {
    refreshScoutWork();
    paintMapOverlays();
  }
  render();
}

function placeSelectedPinLabel(dotX: number, dotY: number, pillW: number, pillH: number, screenW: number, screenH: number): { pillX: number; pillY: number } {
  const margin = 8;
  const gap = 58;
  let pillX = Math.round(dotX - pillW / 2);
  let pillY = Math.round(dotY - gap - pillH);
  pillX = Math.max(margin, Math.min(screenW - margin - pillW, pillX));
  if (pillY < margin) pillY = Math.round(dotY + gap);
  pillY = Math.max(margin, Math.min(screenH - margin - pillH, pillY));
  if (pillY < 165 && pillX + pillW > 400) pillX = Math.max(margin, 400 - pillW - 8);
  return { pillX, pillY };
}

function bindPinNode(el: HTMLElement): void {
  el.querySelectorAll<HTMLElement>("[data-pin]").forEach((node) => {
    node.addEventListener("click", (event) => {
      event.stopPropagation();
      const id = node.dataset.pin!;
      if (pinDragMoved) {
        pinDragMoved = false;
        return;
      }
      if (screen !== "scout") return;
      if (scoutEditId === id) {
        openScoutPinNote(id);
        return;
      }
      selectScoutPin(id);
    });
    node.addEventListener("pointerdown", (event) => startPinGesture(event, node.dataset.pin!));
  });
}

function selectScoutPin(id: string): void {
  scoutEditId = id;
  scoutComposer = null;
  scoutTool = "pin";
  scoutMenu = null;
  paintMapOverlays();
}

function openScoutPinNote(id: string): void {
  scoutEditId = id;
  scoutComposer = "pin";
  scoutTool = "pin";
  scoutMenu = null;
  scoutSheet = "up";
  applyScoutSheet();
  render();
}

let pinDragMoved = false;

function startPinGesture(event: PointerEvent, id: string): void {
  if (!map || screen !== "scout") return;
  const book = activeBook();
  if (!book) return;
  const pin = book.pins.find((item) => item.id === id);
  if (!pin) return;
  const selected = scoutEditId === id && !book.shared;
  pinDragMoved = false;
  const originX = event.clientX;
  const originY = event.clientY;
  let lastX = originX;
  let lastY = originY;
  const move = (ev: PointerEvent) => {
    const dx = ev.clientX - lastX;
    const dy = ev.clientY - lastY;
    if (!pinDragMoved && Math.hypot(ev.clientX - originX, ev.clientY - originY) < 8) return;
    pinDragMoved = true;
    if (!selected) {
      map?.panScreen(dx, dy);
      lastX = ev.clientX;
      lastY = ev.clientY;
      return;
    }
    const canvas = document.querySelector("canvas");
    if (!canvas || !map) return;
    const rect = canvas.getBoundingClientRect();
    pin.at = map.unproject(ev.clientX - rect.left, ev.clientY - rect.top);
    lastX = ev.clientX;
    lastY = ev.clientY;
    paintMapOverlays();
  };
  const up = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    const moved = pinDragMoved;
    window.setTimeout(() => {
      pinDragMoved = false;
    }, 0);
    if (!moved || !selected) return;
    book.updatedAt = Date.now();
    persist();
    paintMapOverlays();
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
}


function courseLabel(courseId: string): string {
  return courses.find((course) => course.id === courseId)?.displayName ?? courseId;
}

function renderBooks(): void {
  const ordered = [...books].sort((a, b) => b.updatedAt - a.updatedAt || a.name.localeCompare(b.name));
  const roundCourse = booksFrom === "round" ? active?.courseId ?? prefs.courseId : null;
  app().innerHTML = `
    <main class="screen scroll books-screen">
      <header class="topbar">
        <button class="icon-btn" data-act="books-back" aria-label="Back">‹</button>
        <h1>Caddie Scout Book</h1>
        <span style="width:44px"></span>
      </header>
      <button class="setup-book new-book" data-act="new-book">+ New Caddie Scout Book</button>
      <button class="setup-book" data-act="import-book">Import Book</button>
      ${scoutImportOpen ? `<textarea data-import-text placeholder="Paste a shared book"></textarea><button class="setup-book" data-act="import-paste">Import Pasted Book</button>` : ""}
      <input id="book-file" type="file" accept="application/json,.json" hidden />
      ${booksFrom === "round" ? `<button class="book-manage-row book-pick ${active?.bookId == null ? "on" : ""}" data-round-book="none"><span><strong>No Caddie Scout Book</strong><small>Play this round without pins or hole notes</small></span></button>` : ""}
      <div class="books-list">
        ${ordered.length ? ordered.map((book) => {
          const selectable = !roundCourse || book.courseId === roundCourse;
          const on = booksFrom === "round" && active?.bookId === book.id;
          return `<div class="book-manage-row ${on ? "on" : ""}">
            <button class="book-open" data-open-book="${esc(book.id)}" ${selectable ? "" : "disabled"}>
              <strong>${esc(book.name)}</strong>
              <small>${esc(courseLabel(book.courseId))} · ${holesCovered(book)} holes · ${pinCount(book)} pins${book.shared ? " · Shared" : ""}</small>
            </button>
            <button class="book-delete" data-delete-book="${esc(book.id)}">Delete</button>
          </div>`;
        }).join("") : `<p class="note">No Caddie Scout Books yet.</p>`}
      </div>
      ${newBookDraft ? newBookPopupHtml() : ""}
    </main>`;
  app().querySelector("[data-act=books-back]")?.addEventListener("click", () => {
    newBookDraft = null;
    scoutImportOpen = false;
    if (booksFrom === "round" && active && !active.finishedAt) screen = "hole";
    else screen = "setup";
    render();
  });
  app().querySelector("[data-act=new-book]")?.addEventListener("click", () => {
    newBookDraft = { courseId: booksFrom === "round" ? active?.courseId ?? prefs.courseId : prefs.courseId, name: "" };
    render();
  });
  app().querySelector("[data-act=import-book]")?.addEventListener("click", () => {
    scoutImportOpen = true;
    render();
  });
  app().querySelector("[data-act=import-paste]")?.addEventListener("click", () => {
    const pasted = app().querySelector<HTMLTextAreaElement>("[data-import-text]")?.value.trim();
    if (pasted) importBookText(pasted);
    else document.getElementById("book-file")?.click();
  });
  app().querySelector<HTMLInputElement>("#book-file")?.addEventListener("change", (event) => {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    void file.text().then((text) => importBookText(text));
  });
  app().querySelectorAll<HTMLElement>("[data-open-book]").forEach((el) => {
    el.addEventListener("click", () => {
      const id = el.dataset.openBook;
      const book = books.find((item) => item.id === id);
      if (!book) return;
      if (booksFrom === "round" && active) {
        if (book.courseId !== active.courseId) return;
        active.bookId = book.id;
        persist();
        screen = "hole";
        render();
        return;
      }
      openScoutBook(book.id);
    });
  });
  app().querySelector("[data-round-book=none]")?.addEventListener("click", () => {
    if (!active) return;
    active.bookId = null;
    persist();
    screen = "hole";
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-delete-book]").forEach((el) => {
    el.addEventListener("click", () => {
      const id = el.dataset.deleteBook;
      if (!id) return;
      askConfirm({
        title: "Delete Caddie Scout Book?",
        body: "This removes the book from this device.",
        action: "Delete",
        tone: "danger",
        onConfirm: () => deleteYardageBook(id),
      });
    });
  });
  bindNewBookPopup();
}

function newBookPopupHtml(): string {
  if (!newBookDraft) return "";
  return `<div class="book-popup">
    <div class="confirm-card" role="dialog" aria-modal="true" aria-label="New Caddie Scout Book">
      <strong>New Caddie Scout Book</strong>
      <p>Choose the course, then name the Caddie Scout Book.</p>
      <div class="book-course-picks" role="group" aria-label="Course">
        ${courses.map((course) => `<button type="button" class="${newBookDraft?.courseId === course.id ? "on" : ""}" data-new-course="${esc(course.id)}">${esc(course.displayName)}</button>`).join("")}
      </div>
      <input class="plan-input" data-new-book-name maxlength="48" placeholder="Caddie Scout Book name" value="${esc(newBookDraft.name)}" />
      <div class="confirm-actions">
        <button type="button" class="confirm-cancel" data-act="cancel-new-book">Cancel</button>
        <button type="button" class="confirm-go go" data-act="create-book">Create</button>
      </div>
    </div>
  </div>`;
}

function bindNewBookPopup(): void {
  if (!newBookDraft) return;
  app().querySelectorAll<HTMLElement>("[data-new-course]").forEach((el) => {
    el.addEventListener("click", () => {
      if (!newBookDraft) return;
      const name = app().querySelector<HTMLInputElement>("[data-new-book-name]")?.value ?? newBookDraft.name;
      newBookDraft = { courseId: el.dataset.newCourse || newBookDraft.courseId, name };
      render();
    });
  });
  app().querySelector<HTMLInputElement>("[data-new-book-name]")?.addEventListener("input", (event) => {
    if (!newBookDraft) return;
    newBookDraft.name = (event.target as HTMLInputElement).value;
  });
  app().querySelector("[data-act=cancel-new-book]")?.addEventListener("click", () => {
    newBookDraft = null;
    render();
  });
  app().querySelector("[data-act=create-book]")?.addEventListener("click", () => {
    if (!newBookDraft) return;
    const name = (app().querySelector<HTMLInputElement>("[data-new-book-name]")?.value ?? newBookDraft.name).trim();
    if (!name) {
      toast("Name this Caddie Scout Book");
      return;
    }
    const book = createBook(newBookDraft.courseId, name, books);
    books.push(book);
    newBookDraft = null;
    persist();
    if (booksFrom === "round" && active && book.courseId === active.courseId) {
      active.bookId = book.id;
      persist();
      screen = "hole";
      render();
      return;
    }
    openScoutBook(book.id);
  });
  app().querySelector<HTMLInputElement>("[data-new-book-name]")?.focus();
}

function deleteYardageBook(id: string): void {
  const forgotten = forgetBook(books, id);
  books = forgotten.books;
  scoutEditId = null;
  if (scoutBookId === id) scoutBookId = null;
  if (startBookId === id) startBookId = null;
  if (active?.bookId === id) active.bookId = null;
  if (forgotten.courseId && startPrefs[forgotten.courseId]?.bookId === id) {
    startPrefs[forgotten.courseId] = { ...startPrefs[forgotten.courseId], bookId: null };
  }
  persist();
  paintMapOverlays();
  render();
}

function renderStartSheet(): void {
  const c = getCourse(courses, prefs.courseId);
  const t = getTee(c, prefs.teeId);
  const courseBooks = booksForCourse(books, c.id).sort((a, b) => b.updatedAt - a.updatedAt || a.name.localeCompare(b.name));
  const profileButtons = [{ id: "default", name: "Default" }, ...profiles.map((profile) => ({ id: profile.id, name: profile.name }))];
  app().innerHTML = `
    <main class="start-screen">
      <header class="start-head">
        <button class="start-x" data-act="close-start" aria-label="Close">✕</button>
        <div>
          <h1>Start Round</h1>
          <p>${esc(c.displayName)}</p>
        </div>
      </header>
      <div class="start-cards">
        <section class="start-card">
          <div class="start-kicker"><span>Tee Box</span><b>${esc(teeShortName(t))} · ${t.totalYardage.toLocaleString()} yd</b></div>
          <div class="start-seg" role="group" aria-label="Tee box">
            ${c.teeSets.map((teeSet) => `<button class="${teeSet.id === prefs.teeId ? "on" : ""}" data-start-tee="${esc(teeSet.id)}"><i style="background:${teeDotColor(teeSet)}"></i>${esc(teeShortName(teeSet))}</button>`).join("")}
          </div>
        </section>
        <div class="start-kicker bag-head"><span>PLAYER BAG</span><button class="profile-pill" data-act="profiles">Profiles</button></div>
        <section class="start-card bag-card">
          ${bagButtons(profileButtons, startProfileId ?? "default", "data-start-profile")}
          <p class="start-help">Choose which player's bag and carry chart this round uses</p>
        </section>
        <div class="start-kicker"><span>CADDIE SCOUT BOOK</span><span>${courseBooks.length ? `${courseBooks.length} book${courseBooks.length === 1 ? "" : "s"} · Optional` : "Optional"}</span></div>
        <section class="start-card">
          ${prefs.courseId === SAMPLE_COURSE_ID && !hasSampleBook() ? `<button class="menu-row sample-book" data-act="load-sample">Load 18-Hole Sample</button>` : ""}
          ${courseBooks.length ? `<button class="book-row ${startBookId == null ? "on" : ""}" data-start-book="none">
              <i class="book-radio"></i>
              <span><strong>No Caddie Scout Book</strong><small>Play without pins or hole notes</small></span>
              ${startBookId == null ? `<span class="book-selected">SELECTED</span>` : ""}
            </button>${courseBooks.map((book) => `
            <button class="book-row ${startBookId === book.id ? "on" : ""}" data-start-book="${esc(book.id)}">
              <i class="book-radio"></i>
              <span><strong>${esc(book.name)}</strong><small>${holesCovered(book)} holes · ${book.shared ? "Shared with you" : `${pinCount(book)} pins`}</small></span>
              ${startBookId === book.id ? `<span class="book-selected">SELECTED</span>` : book.shared ? `<span>☺</span>` : ""}
            </button>`).join("")}` : `<button class="book-row" data-act="yardage-book"><i class="book-radio"></i><span><strong>No Caddie Scout Book · Scout one</strong><small>Optional — never blocks Start</small></span></button>`}
        </section>
        <div class="start-kicker"><span>ROUND MODE</span></div>
        <section class="start-card">
          <button class="mode-row" data-act="toggle-trn">
            <span><strong>Tournament Legal <em>USGA 4.3</em></strong><small>Strips wind, slope & club recommendations</small></span>
            <span class="switch gold ${startTournament ? "on" : ""}"><i></i></span>
          </button>
        </section>
      </div>
      <button class="start-cta" data-act="confirm-start">Start Round →</button>
    </main>`;
  app().querySelector("[data-act=close-start]")?.addEventListener("click", () => {
    screen = "setup";
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-start-tee]").forEach((el) => {
    el.addEventListener("click", () => {
      prefs.teeId = el.dataset.startTee || prefs.teeId;
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-start-profile]").forEach((el) => {
    el.addEventListener("click", () => {
      startProfileId = el.dataset.startProfile === "default" ? null : el.dataset.startProfile || null;
      rememberMenuProfile(startProfileId);
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-start-book]").forEach((el) => {
    el.addEventListener("click", () => {
      const raw = el.dataset.startBook || "";
      const picked = raw === "none" || raw === "" ? null : raw;
      startBookId = picked !== null && picked === startBookId ? null : picked;
      if (!startPrefs[prefs.courseId]?.caddieTouched) startCaddie = startBookId != null;
      startPrefs[prefs.courseId] = { ...(startPrefs[prefs.courseId] ?? {}), bookId: startBookId };
      render();
    });
  });
  app().querySelector("[data-act=toggle-caddie]")?.addEventListener("click", () => {
    startCaddie = !startCaddie;
    startPrefs[prefs.courseId] = { ...(startPrefs[prefs.courseId] ?? {}), caddieHud: startCaddie, caddieTouched: true };
    render();
  });
  app().querySelector("[data-act=toggle-trn]")?.addEventListener("click", () => {
    startTournament = !startTournament;
    render();
  });
  app().querySelector("[data-act=confirm-start]")?.addEventListener("click", () => requestStartRound());
  app().querySelector("[data-act=load-sample]")?.addEventListener("click", () => loadSampleBook(false));
  app().querySelector("[data-act=yardage-book]")?.addEventListener("click", () => openBookList("setup"));
  app().querySelector(".book-row.on")?.scrollIntoView({ block: "nearest" });
  app().querySelector("[data-act=profiles]")?.addEventListener("click", () => {
    screen = "profiles";
    render();
  });
}

function rememberScoutBook(book: YardageBook, push: boolean): void {
  if (push) books.push(book);
  scoutBookId = book.id;
  startBookId = book.id;
  startPrefs[prefs.courseId] = { ...(startPrefs[prefs.courseId] ?? {}), bookId: book.id };
  persist();
}

function openScout(): void {
  openBookList("setup");
}

function openScoutBook(id: string): void {
  const book = books.find((item) => item.id === id);
  if (!book) return;
  if (!courses.some((courseItem) => courseItem.id === book.courseId)) {
    toast("That Caddie Scout Book is for a course Talon doesn't have");
    return;
  }
  prefs.courseId = book.courseId;
  prefs.teeId = getCourse(courses, book.courseId).teeSets.some((tee) => tee.id === prefs.teeId)
    ? prefs.teeId
    : getCourse(courses, book.courseId).teeSets[1]?.id ?? getCourse(courses, book.courseId).teeSets[0].id;
  book.updatedAt = Date.now();
  rememberScoutBook(book, false);
  scoutHole = 1;
  scoutTool = "pin";
  scoutKind = "carry";
  scoutNote = "";
  scoutTarget = null;
  scoutTargetHole = 0;
  scoutEditId = null;
  scoutMenu = null;
  scoutImportOpen = false;
  scoutSheet = "auto";
  screen = "scout";
  stopGps();
  render();
}

function scoutHoleData(): HoleData {
  return course().holes[scoutHole - 1];
}

function scoutTee(): LatLng {
  return selectedTeePoint(scoutHoleData(), course().teeSets, prefs.teeId);
}

function ensureScoutTarget(): void {
  if (scoutTarget && scoutTargetHole === scoutHole) return;
  scoutTarget = seedScoutTarget(scoutTee(), scoutHoleData().pin);
  scoutTargetHole = scoutHole;
}

function scoutIsExpanded(): boolean {
  if (document.documentElement.classList.contains("kb-open")) return true;
  if (scoutSheet === "up") return true;
  if (scoutSheet === "down") return false;
  return scoutTool === "plan" || scoutTool === "books" || scoutMenu != null || scoutComposer === "pin";
}

function scoutFrameBottom(): number {
  return 164;
}

function applyScoutSheet(): void {
  const work = document.querySelector<HTMLElement>(".scout-work");
  if (!work || screen !== "scout" || !map) return;
  work.classList.toggle("expanded", scoutIsExpanded());
  requestAnimationFrame(() => {
    if (!map || screen !== "scout") return;
    const hole = scoutHoleData();
    map.setScene({
      course: course(),
      hole,
      pin: hole.pin,
      player: scoutTee(),
      target: scoutTarget,
      mode: settings.mapMode,
      demoDrag: false,
      fit: true,
      frameTop: 204,
      frameBottom: scoutFrameBottom(),
      view: "hole",
      pinEdit: false,
      scoutTap: false,
      placeHold: false,
    });
    paintMapOverlays();
  });
}

function scoutComposerHtml(): string {
  const book = activeBook();
  const plan = planFor(book, scoutHole);
  const pin = book?.pins.find((item) => item.id === scoutEditId);
  const locked = Boolean(book?.shared);
  const lock = locked ? " disabled" : "";
  const saved = locked ? "Shared · Duplicate to edit" : "Auto-saved";
  if (scoutComposer === "rename") {
    return `<div class="scout-composer" role="dialog" aria-label="Rename Book">
      <header><button data-act="close-composer">‹ Map</button><div><strong>Rename Book</strong><span>${esc(book?.name || "")} · ${saved}</span></div><button class="done-pill" data-act="close-composer">Done</button></header>
      <label>BOOK NAME</label>
      <input class="tee-narrow" data-rename-live value="${esc(book?.name || "")}"${lock} />
    </div>`;
  }
  if (scoutComposer === "pin" && pin) {
    const yards = scoutPinYards(scoutTee(), pin.at);
    const kind = pin.kind === "carry" ? "Carry" : pin.kind === "layup" ? "Layup" : "Avoid";
    return `<div class="scout-composer" role="dialog" aria-label="Pin Note">
      <header><button data-act="close-composer">‹ Map</button><div><strong>${kind} Pin · ${yards}</strong><span>${esc(book?.name || "")} · ${saved}</span></div><button class="done-pill" data-act="close-composer">Done</button></header>
      <label>PIN NOTE</label>
      <input data-edit-note value="${esc(pin.note)}"${lock} />
      <div class="scout-kinds">${(["carry", "layup", "avoid"] as PinKind[]).map((item) => `<button class="${pin.kind === item ? "on " : ""}${item}" data-edit-kind="${item}"${lock}>${item === "carry" ? "● Carry" : item === "layup" ? "● Layup" : "◆ Avoid"}</button>`).join("")}</div>
      <button class="pin-delete" data-act="delete-pin"${lock}>Delete Pin</button>
    </div>`;
  }
  return `<div class="scout-composer" role="dialog" aria-label="Hole Plan">
    <header class="plan-only"><div><strong>Hole ${scoutHole} Plan</strong><span>${esc(book?.name || "Caddie Scout Book")} · ${saved}</span></div><button class="done-pill" data-act="close-composer">Done</button></header>
    <label>TEE TARGET</label>
    <input class="tee-narrow" data-plan="teeTarget" value="${esc(plan.teeTarget)}"${lock} />
    <label>SAFE MISS FAIRWAY</label>
    <div class="scout-kinds">${(["L", "R"] as FairwayMiss[]).map((miss) => `<button class="${plan.safeMissFairway.includes(miss) ? "on carry" : ""}" data-fairway-miss="${miss}"${lock}>${fairwayMissLabel(miss)}</button>`).join("")}</div>
    <label>SAFE MISS GREEN</label>
    <div class="scout-kinds">${(["L", "R", "Front", "Back"] as GreenMiss[]).map((miss) => `<button class="${plan.safeMissGreen.includes(miss) ? "on carry" : ""}" data-green-miss="${miss}"${lock}>${greenMissLabel(miss)}</button>`).join("")}</div>
    <label>NOTES</label>
    <textarea data-plan="notes"${lock}>${esc(plan.notes)}</textarea>
  </div>`;
}

function scoutGearHtml(): string {
  const book = activeBook();
  const courseName = course().displayName;
  const row = (act: string, icon: string, title: string, sub = "", disabled = false) =>
    `<button class="gear-row" data-act="${act}"${disabled ? " disabled" : ""}><span class="gear-ico">${icon}</span><span class="gear-copy"><strong>${title}</strong>${sub ? `<small>${sub}</small>` : ""}</span><span class="gear-chev" aria-hidden="true">›</span></button>`;
  return `<div class="scout-gear-sheet" role="dialog" aria-label="Caddie Scout Book">
    <div class="gear-head"><button class="done-pill" data-act="close-gear">Done</button><div class="gear-title"><strong>Caddie Scout Book</strong><span>${book ? `${esc(book.name)} · ${esc(courseName)}` : esc(courseName)}</span></div></div>
    <div class="gear-body">
      <div class="gear-card"><div class="lbl"><span>ACTIVE BOOK</span><small>${book ? `${esc(book.name)} · ${pinCount(book)} pins` : ""}</small></div>
        ${row("rename-book", GEAR_ICO.rename, "Rename Book", "", Boolean(book?.shared))}
        ${row("share-book", GEAR_ICO.share, "Share / Export Book", "Caddie link or JSON file")}
        ${row("dup-active", GEAR_ICO.dup, "Duplicate Book", "Create an editable copy")}
      </div>
      <div class="gear-card"><div class="lbl">SCOUT SETTINGS</div>
        ${row("pin-sheet", GEAR_ICO.sheet, "18-Hole Pin Sheet", "Optional · Tap to edit")}
        <div class="gear-row map-style-row"><span class="gear-ico">${GEAR_ICO.map}</span><span class="gear-copy"><strong>Map Style</strong></span><div class="map-seg" role="group" aria-label="Map Style"><button class="${settings.mapMode === "sat" ? "on" : ""}" data-act="map-sat">Satellite</button><button class="${settings.mapMode === "vec" ? "on" : ""}" data-act="map-vec">Vector</button></div></div>
      </div>
    </div>
  </div>`;
}

function pinSheetScreenHtml(): string {
  const book = activeBook();
  return `<div class="scout-composer pin-sheet-screen" role="dialog" aria-label="18-Hole Pin Sheet">
    <header class="plan-only"><button data-act="pin-sheet-back">‹ Settings</button><div><strong>18-Hole Pin Sheet</strong><span>${esc(book?.name || "Caddie Scout Book")}</span></div></header>
    ${pinSheetHtml()}
  </div>`;
}

function pinSheetHtml(): string {
  const book = activeBook();
  const rows = Array.from({ length: 18 }, (_, i) => {
    const hole = course().holes[i];
    const tee = selectedTeePoint(hole, course().teeSets, prefs.teeId);
    const fmb = frontMiddleBack(tee, hole, hole.pin);
    const pins = book?.pins.filter((pin) => pin.hole === i + 1) ?? [];
    const plan = planFor(book, i + 1);
    return `<tr data-scout-hole="${i + 1}"><td>${i + 1}</td><td>${Math.round(fmb.front)}/${Math.round(fmb.middle)}/${Math.round(fmb.back)}</td><td>${esc(pins.map((pin) => pinChipLabel(pin.kind, null, pin.note)).join(", ") || "—")}</td><td>${esc(plan.notes || plan.teeTarget || "—")}</td></tr>`;
  }).join("");
  return `<table class="pin-sheet"><thead><tr><th>Hole</th><th>F/M/B</th><th>Pins</th><th>Notes</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="start-help">Tap a hole row to open it on the map.</p>`;
}

function hasSampleBook(): boolean {
  return booksForCourse(books, prefs.courseId).some((book) => book.name === SAMPLE_BOOK_NAME);
}

function renderScout(): void {
  const hole = scoutHoleData();
  ensureScoutTarget();
  const book = activeBook();
  const yards = holeYardage(hole, prefs.teeId);
  app().innerHTML = `
    <div class="scout-screen">
      <canvas id="hole-canvas" aria-label="Scout map"></canvas>
      <header class="scout-bar">
        <button class="scout-exit" data-act="exit-scout">‹ Exit</button>
        <div class="scout-stepper">
          <button class="live-step" data-scout-step="-1" aria-label="Previous hole">‹</button>
          <div class="scout-hole"><strong>Hole ${scoutHole}</strong><span>PAR ${hole.par} · ${yards} YD</span></div>
          <button class="live-step" data-scout-step="1" aria-label="Next hole">›</button>
        </div>
        <button class="scout-gear" data-act="scout-gear" aria-label="Caddie Scout Book menu">${GEAR}</button>
      </header>
      <div class="book-line scout-bookname"><span class="book-dot">●</span> ${esc(book?.name || "No Caddie Scout Book")} · ${book ? pinCount(book) : 0} pins</div>
      <div class="hero-yards" id="scout-yards"></div>
      <div class="scout-hint">Tap a pin to select it, then drag to move</div>
      <div class="scout-dock">
        <div class="scout-kinds">
          <button class="${scoutKind === "carry" ? "on carry" : ""}" data-kind="carry"><span class="kind-mark carry">●</span> Carry</button>
          <button class="${scoutKind === "layup" ? "on layup" : ""}" data-kind="layup"><span class="kind-mark layup">●</span> Layup</button>
          <button class="${scoutKind === "avoid" ? "on avoid" : ""}" data-kind="avoid"><span class="kind-mark avoid">◆</span> Avoid</button>
        </div>
        <div class="scout-actions">
          <button class="scout-drop" data-act="drop-pin">+ Drop Pin at Target</button>
          <button class="scout-plan" data-act="scout-plan">${PLAN_ICON}<span>Hole Plan</span>${holeHasNotes(book, scoutHole) ? `<i class="note-dot-flag" aria-hidden="true"></i>` : ""}</button>
        </div>
      </div>
      ${scoutComposer ? scoutComposerHtml() : ""}
      ${scoutGear && scoutMenu === "sheet" ? pinSheetScreenHtml() : scoutGear ? scoutGearHtml() : ""}
    </div>`;
  updateScoutYards();
  const canvas = document.getElementById("hole-canvas") as HTMLCanvasElement;
  map = new HoleMap({
    canvas,
    onView: () => paintMapOverlays(),
    onChange: () => {
      const next = map?.getTarget();
      if (next) {
        scoutTarget = next;
        scoutTargetHole = scoutHole;
      }
      if (scoutEditId && scoutComposer !== "pin") scoutEditId = null;
      paintMapOverlays();
    },
  });
  map.resize();
  const tee = scoutTee();
  map.setScene({
    course: course(),
    hole,
    pin: hole.pin,
    player: tee,
    target: scoutTarget,
    mode: settings.mapMode,
    demoDrag: false,
    fit: true,
    frameTop: 204,
    frameBottom: scoutFrameBottom(),
    view: "hole",
    pinEdit: false,
    scoutTap: false,
    placeHold: false,
  });
  paintMapOverlays();
  bindScout();
}

function updateScoutYards(): void {
  const box = document.getElementById("scout-yards");
  if (!box) return;
  const hole = scoutHoleData();
  const fmb = frontMiddleBack(scoutTee(), hole, hole.pin);
  const units = settings.units;
  box.innerHTML = `
    <div class="lbl">BACK</div><div class="bf">${formatYards(fmb.back, units)}</div>
    <div class="lbl">MID</div><div class="mid">${formatYards(fmb.middle, units)}</div>
    <div class="lbl">FRONT</div><div class="bf">${formatYards(fmb.front, units)}</div>`;
}

function refreshScoutWork(): void {
  const book = activeBook();
  const nameEl = app().querySelector(".scout-bookname");
  if (nameEl) nameEl.innerHTML = `<span class="book-dot">●</span> ${esc(book?.name || "No Caddie Scout Book")} · ${book ? pinCount(book) : 0} pins`;
  if (screen === "scout" && (scoutComposer || scoutGear)) render();
}


function goScoutHole(next: number): void {
  scoutHole = Math.min(18, Math.max(1, next));
  scoutMenu = null;
  scoutEditId = null;
  scoutTarget = null;
  scoutTargetHole = 0;
  render();
}

function saveScoutPinAtTarget(): void {
  const book = activeBook();
  const at = map?.getTarget() ?? scoutTarget;
  const noteInput = app().querySelector<HTMLInputElement>("[data-scout-note]");
  if (noteInput) scoutNote = noteInput.value;
  if (!book) {
    toast("Create or load a Caddie Scout Book first");
    return;
  }
  if (book.shared) {
    toast("Duplicate this shared book to edit");
    return;
  }
  if (!at) return;
  dropPinAtTarget(book.pins, scoutHole, scoutKind, at, scoutNote, uid());
  book.updatedAt = Date.now();
  scoutNote = "";
  persist();
  refreshScoutWork();
  paintMapOverlays();
  toast(`${scoutKind === "carry" ? "Carry" : scoutKind === "layup" ? "Layup" : "Avoid"} pin dropped`);
}

function bindScout(): void {
  app().querySelector("[data-act=exit-scout]")?.addEventListener("click", () => {
    askConfirm({
      title: "Are you sure?",
      body: "Save this Caddie Scout Book before leaving?",
      action: "Save",
      tone: "go",
      onConfirm: () => {
        const book = activeBook();
        if (book) book.updatedAt = Date.now();
        persist();
        scoutImportOpen = false;
        scoutComposer = null;
        scoutGear = false;
        scoutSheet = "auto";
        openBookList(booksFrom === "round" ? "round" : "setup");
      },
    });
  });
  app().querySelectorAll<HTMLElement>("[data-scout-step]").forEach((el) => {
    el.addEventListener("click", () => goScoutHole(scoutHole + Number(el.dataset.scoutStep || 0)));
  });
  app().querySelector("[data-act=scout-gear]")?.addEventListener("click", () => {
    scoutGear = true;
    scoutComposer = null;
    render();
  });
  app().querySelector("[data-act=scout-plan]")?.addEventListener("click", () => {
    scoutComposer = "plan";
    scoutGear = false;
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-kind]").forEach((el) => {
    el.addEventListener("click", () => {
      scoutKind = (el.dataset.kind as PinKind) || "carry";
      render();
    });
  });
  app().querySelector("[data-act=drop-pin]")?.addEventListener("click", () => saveScoutPinAtTarget());
  bindScoutComposer();
  bindScoutGear();
}

function bindScoutComposer(): void {
  app().querySelectorAll("[data-act=close-composer]").forEach((el) => {
    el.addEventListener("click", () => {
      saveScoutPlan();
      scoutComposer = null;
      scoutEditId = null;
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-plan]").forEach((el) => {
    el.addEventListener("input", () => saveScoutPlan());
  });
  const toggleMiss = (kind: "fairway" | "green", value: string) => {
    const book = activeBook();
    if (!book || book.shared) return;
    const plan = planFor(book, scoutHole);
    if (kind === "fairway" && (value === "L" || value === "R")) {
      plan.safeMissFairway = plan.safeMissFairway.includes(value) ? plan.safeMissFairway.filter((item) => item !== value) : [...plan.safeMissFairway, value];
    }
    if (kind === "green" && (value === "L" || value === "R" || value === "Front" || value === "Back")) {
      plan.safeMissGreen = plan.safeMissGreen.includes(value) ? plan.safeMissGreen.filter((item) => item !== value) : [...plan.safeMissGreen, value];
    }
    plan.safeMiss = "";
    book.plans[String(scoutHole)] = plan;
    book.updatedAt = Date.now();
    persist();
    render();
  };
  app().querySelectorAll<HTMLElement>("[data-fairway-miss]").forEach((el) => {
    el.addEventListener("click", () => toggleMiss("fairway", el.dataset.fairwayMiss || ""));
  });
  app().querySelectorAll<HTMLElement>("[data-green-miss]").forEach((el) => {
    el.addEventListener("click", () => toggleMiss("green", el.dataset.greenMiss || ""));
  });
  app().querySelector<HTMLInputElement>("[data-edit-note]")?.addEventListener("input", (event) => {
    const book = activeBook();
    const pin = book?.pins.find((item) => item.id === scoutEditId);
    if (!book || book.shared || !pin) return;
    pin.note = (event.target as HTMLInputElement).value;
    persist();
  });
  app().querySelectorAll<HTMLElement>("[data-edit-kind]").forEach((el) => {
    el.addEventListener("click", () => {
      const book = activeBook();
      const pin = book?.pins.find((item) => item.id === scoutEditId);
      if (!book || book.shared || !pin) return;
      pin.kind = el.dataset.editKind as PinKind;
      persist();
      render();
    });
  });
  app().querySelector("[data-act=delete-pin]")?.addEventListener("click", () => {
    const book = activeBook();
    if (!book || book.shared || !scoutEditId) return;
    book.pins = book.pins.filter((pin) => pin.id !== scoutEditId);
    scoutEditId = null;
    scoutComposer = null;
    persist();
    render();
  });
  app().querySelector<HTMLInputElement>("[data-rename-live]")?.addEventListener("input", (event) => {
    const book = activeBook();
    if (!book || book.shared) return;
    book.name = (event.target as HTMLInputElement).value.trim() || book.name;
    book.updatedAt = Date.now();
    persist();
  });
}

function bindScoutGear(): void {
  app().querySelector("[data-act=close-gear]")?.addEventListener("click", () => {
    scoutGear = false;
    scoutMenu = null;
    render();
  });
  app().querySelector("[data-act=rename-book]")?.addEventListener("click", () => {
    if (activeBook()?.shared) return;
    scoutGear = false;
    scoutComposer = "rename";
    render();
  });
  app().querySelector("[data-act=share-book]")?.addEventListener("click", () => {
    const book = activeBook();
    if (book) void shareBook(book);
  });
  app().querySelector("[data-act=dup-active]")?.addEventListener("click", () => duplicateActiveBook());
  app().querySelector("[data-act=pin-sheet]")?.addEventListener("click", () => {
    scoutMenu = "sheet";
    render();
  });
  app().querySelector("[data-act=pin-sheet-back]")?.addEventListener("click", () => {
    scoutMenu = null;
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-scout-hole]").forEach((el) => {
    el.addEventListener("click", () => {
      scoutGear = false;
      scoutMenu = null;
      goScoutHole(Number(el.dataset.scoutHole) || 1);
    });
  });
  app().querySelector("[data-act=map-sat]")?.addEventListener("click", () => {
    settings.mapMode = "sat";
    persist();
    render();
  });
  app().querySelector("[data-act=map-vec]")?.addEventListener("click", () => {
    settings.mapMode = "vec";
    persist();
    render();
  });
}


function saveScoutPlan(): void {
  const book = activeBook();
  if (!book || book.shared) return;
  const plan = planFor(book, scoutHole);
  const tee = app().querySelector<HTMLInputElement>("[data-plan=teeTarget]");
  const notes = app().querySelector<HTMLTextAreaElement>("[data-plan=notes]");
  if (tee) plan.teeTarget = tee.value;
  if (notes) plan.notes = notes.value;
  plan.safeMissNote = "";
  plan.greenNote = "";
  book.plans[String(scoutHole)] = plan;
  book.updatedAt = Date.now();
  persist();
}

function duplicateActiveBook(): void {
  const book = activeBook();
  if (!book) return;
  const copy = duplicateBook(book, books);
  books.push(copy);
  persist();
  toast(`Duplicated ${copy.name}`);
  render();
}

function importBookText(text: string): void {
  const imported = importSharedBook(text, books);
  if (!imported) {
    toast("Could not import that Caddie Scout Book");
    return;
  }
  if (!courses.some((courseItem) => courseItem.id === imported.courseId)) {
    toast("That Caddie Scout Book is for a course Talon doesn't have");
    return;
  }
  books.push(imported);
  scoutImportOpen = false;
  persist();
  toast(`Imported ${imported.name}`);
  if (screen === "books") {
    render();
    return;
  }
  scoutBookId = imported.id;
  render();
}

async function shareBook(book: YardageBook): Promise<void> {
  const json = JSON.stringify(sharePayload(book), null, 2);
  const file = new File([json], `${book.name.replaceAll(" ", "-")}.json`, { type: "application/json" });
  const link = `${location.origin}${location.pathname}${encodeShareHash(book)}`;
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: book.name, text: link });
      return;
    }
    if (navigator.share) {
      await navigator.share({ title: book.name, text: link });
      return;
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") return;
  }
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name;
  anchor.click();
  URL.revokeObjectURL(url);
  try {
    await navigator.clipboard.writeText(link);
    toast("Book downloaded · link copied");
  } catch {
    toast("Book downloaded");
  }
}

function renderProfiles(): void {
  const editing = profiles.find((profile) => profile.id === profileEditId) ?? null;
  app().innerHTML = `
    <main class="screen scroll profiles-screen">
      <header class="topbar">
        <button class="icon-btn" data-act="back" aria-label="Back">‹</button>
        <h1 style="margin:0;font-size:20px">Player Profiles</h1>
        <span style="width:44px"></span>
      </header>
      <p class="note">Optional. Rounds and Caddie Scout Books work with Default.</p>
      <button class="menu-row" data-act="new-profile">New profile</button>
      ${profiles.map((profile) => `<button class="menu-row" data-edit-profile="${esc(profile.id)}">${esc(profile.name)}</button>`).join("")}
      ${editing ? `<section class="card profile-card">
        <input class="plan-input" data-profile-name value="${esc(editing.name)}" />
        ${editing.clubs.filter((club) => club.id !== "pt").map((club) => `<label class="carry-row"><span>${esc(club.name)}</span><input data-carry="${esc(club.id)}" type="number" min="0" value="${club.carry}" style="width:72px;min-height:44px" /></label>`).join("")}
        <button class="menu-row" data-act="save-profile">Save profile</button>
        <button class="menu-row" data-act="delete-profile">Delete profile</button>
      </section>` : ""}
    </main>`;
  app().querySelector("[data-act=back]")?.addEventListener("click", () => {
    screen = active && !active.finishedAt ? "hole" : "setup";
    render();
  });
  app().querySelector("[data-act=new-profile]")?.addEventListener("click", () => {
    const profile = createProfile("Player", profiles, settings.clubs);
    profiles.push(profile);
    profileEditId = profile.id;
    persist();
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-edit-profile]").forEach((el) => {
    el.addEventListener("click", () => {
      profileEditId = el.dataset.editProfile || null;
      render();
    });
  });
  app().querySelector("[data-act=save-profile]")?.addEventListener("click", () => {
    const profile = profiles.find((item) => item.id === profileEditId);
    if (!profile) return;
    const name = app().querySelector<HTMLInputElement>("[data-profile-name]")?.value.trim();
    if (name) profile.name = name.slice(0, 24);
    app().querySelectorAll<HTMLInputElement>("[data-carry]").forEach((input) => {
      const club = profile.clubs.find((item) => item.id === input.dataset.carry);
      if (club) club.carry = Math.max(0, Number(input.value) || 0);
    });
    persist();
    render();
  });
  app().querySelector("[data-act=delete-profile]")?.addEventListener("click", () => {
    profiles = profiles.filter((profile) => profile.id !== profileEditId);
    if (startProfileId === profileEditId) startProfileId = null;
    if (menuProfileId === profileEditId) rememberMenuProfile(null);
    if (roundsProfileFilter === profileEditId) roundsProfileFilter = "all";
    profileEditId = null;
    persist();
    render();
  });
}
