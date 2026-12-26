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
import { fairwayMissLayout, fairwayMissMarks, fairwayPlotY, fairwayScale, girPlotLayout, girPlotPoint, lagDotPx, lagInBucket, lagLeaveCallout, lagLeaveChartPoint, lagLeaveSummary, lagPlotLayout, spreadFairwayDots, spreadRadialMarks, SHOT_LAND_MS, SHOT_LEAD_MS, type LagBucket } from "./dispersionPlot";
import { gpsFixFresh, gpsNearHole, liveHoleUsesGps } from "./gpsFix";
import { filledViewportHeight } from "./viewportFill";
import { carryDigitsValid, sanitizeCarryDigits } from "./carryInput";
import { buildHighlightReel, highlightAdvanceStillArmed, type HighlightShot } from "./highlights";
import { liveClubTapLogsAtGps, mapPlacementArmed } from "./liveShot";
import { clampPuttToPolygon, manualPuttSpot, nextManualPuttFeet, puttFeetFromPin } from "./puttPlace";
import { applySavedCard, holeResultReady, scoreBadge as holeScoreBadge, syncHoleCard } from "./holeCard";
import { golferMenuStats, scoredRoundTotals } from "./roundStats";
import talonMarkUrl from "../public/talon-mark-apex.svg?url";
import {
  bearingDeg,
  destination,
  detectLie,
  formatDistance,
  formatYards,
  fixNearCourse,
  frontMiddleBack,
  lieLabel,
  nearestPointOnPolygon,
  playsLikeYards,
  pointInPolygon,
  classifyGreenMiss,
  lateralCrossMeters,
  lateralMissSide,
  pinFitsHole,
  suggestClub,
  unitSuffix,
  windRelativeLabel,
  yardsBetween,
  YD_PER_M,
} from "./geo";
import { HoleMap, type TracerShot, type TracerState } from "./map/holeMap";
import { placePinCard, type ScreenBox } from "./pinCallout";
import { keyboardOpen, lockComposerViewport } from "./keyboard";
import { needsPortraitLock, suppressPortraitLockForKeyboard } from "./portraitLock";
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
import { benchmarkLabel, strokesGainedForHole, strokesGainedRound } from "./sg";
import { careerOverview, finishedRounds, loadCareerFilter, saveCareerFilter, scoringMix, windowRounds, type CareerFilter } from "./career";
import { bagGaps, clearManualClubYards, clubPavg, loadClubDistanceMode, loadInclusionOverrides, loadManualClubYards, saveClubDistanceMode, saveInclusionOverride, saveManualClubYards } from "./pavg";
import { cachedElevation, fetchElevation, slopeYards } from "./elevation";
import { elevationFetchDue, elevationRefreshShouldRender } from "./elevRefresh";
import { caddiePlaysPillLabel, playsTelemetryOn } from "./playsTelemetry";
import { approachOptions, holeMapped, teeOptions } from "./strategy";
import { tierLabel } from "./sgTables";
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
  clubTitle,
  createProfile,
  insertClubByCarry,
  loadLastProfileId,
  loadProfiles,
  visibleBag,
  profileBenchmark,
  profileById,
  roundProfileId,
  saveLastProfileId,
  saveProfiles,
  type PlayerProfile,
} from "./profiles";
import {
  chooseClub,
  chooseSource,
  emptyDraft,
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
  Club,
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
function greenPinOffset(hole: HoleData, pin: LatLng): { x: number; y: number; title: string; detail: string } {
  const front = hole.greenFront ?? hole.pin;
  const back = hole.greenBack ?? hole.pin;
  const center = hole.greenCenter ?? hole.pin;
  const depth = Math.max(8, yardsBetween(front, back));
  const along = yardsBetween(front, pin);
  const t = Math.max(0.12, Math.min(0.88, along / depth));
  const sideM = lateralCrossMeters(front, back, pin);
  const sideYd = Math.round(Math.abs(sideM) * YD_PER_M);
  const side = sideM > 0 ? "LEFT" : "RIGHT";
  const fromFrontCenter = yardsBetween(front, center);
  const depthYd = Math.round(Math.abs(along - fromFrontCenter));
  const towardBack = along >= fromFrontCenter;
  const x = 36 + (sideM > 0 ? -1 : 1) * Math.min(10, sideYd);
  const y = 40 - t * 28;
  const title = depthYd < 2 && sideYd < 2 ? "CENTER PIN" : `${towardBack ? "BACK" : "FRONT"}${sideYd >= 1 ? `-${side}` : " PIN"}`;
  const detail = `${Math.max(1, depthYd)}Y ${towardBack ? "BACK" : "FRONT"}<br>${Math.max(1, sideYd)}Y ${side}`;
  return { x, y, title, detail };
}

function greenMiniHtml(hole?: HoleData, pin?: LatLng): string {
  const spot = hole && pin ? greenPinOffset(hole, pin) : { x: 36, y: 26 };
  return `<svg class="green-mini" viewBox="0 0 72 48" aria-hidden="true"><ellipse cx="36" cy="26" rx="26" ry="16" fill="rgba(198,249,50,0.08)" stroke="#C6F932" stroke-width="2"/><ellipse cx="36" cy="26" rx="14" ry="8" fill="none" stroke="#C6F932" stroke-width="1.2" stroke-dasharray="3 3"/><path d="M${spot.x} ${spot.y - 8}v16M${spot.x - 8} ${spot.y}h16" stroke="#C6F932" stroke-width="1.2"/><circle cx="${spot.x}" cy="${spot.y}" r="2.2" fill="#C6F932"/></svg>`;
}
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
let careerPane: "overview" | "sg" | "t2g" | "putt" | "bag" = "overview";
let clubDetailName = "7i";
let bagPaneFrom: "setup" | "career" | "profiles" = "setup";
let caddieCardOpen = false;
let caddieAim: "center" | "flag" = "center";
let strategyPick = 0;
let scoutStrategy: "safe" | "attack" = "safe";
let caddieChoice = "";
let clubAuditFilter: "all" | "counted" | "excluded" = "all";
let careerPillar: "all" | "ott" | "app" | "arg" | "putt" = "app";
let elevRefreshKey = "";
const elevCooldown = new Map<string, number>();
let clubManualOpen = false;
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
let scoutExit: "ask" | "delete" | null = null;
let profileSwitchOpen = false;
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
let placeFocusLive = false;
let placeLie: Shot["lie"] | null = null;
let undoDeleted: { hole: number; at: number; shot: Shot } | null = null;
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
let tracerPhase: "overview" | "fly" | "pause" | "zoom" | "reveal" | "badge" | "next" | "done" = "fly";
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
let shotGpsFallback = false;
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
let scoutComposer: "plan" | "rename" | null = null;
let scoutPinMenu = false;
let scoutPinNoteOpen = false;
let scoutRefit = true;
let scoutCameraHole = 0;
let scoutOverview: { center: LatLng; scale: number; rotation: number } | null = null;
let scoutGear = false;
let booksFrom: "setup" | "round" | "start" = "setup";
let newBookDraft: { courseId: string; name: string } | null = null;
let scoutSheet: "auto" | "up" | "down" = "auto";
let restoreCamera: { center: LatLng; scale: number; rotation: number } | null = null;
let skipNextHoleFit = false;
let profileEditId: string | null = null;
let profilesFrom: Screen = "setup";
let profilePane: "list" | "bag" | "edit" | "new" = "list";
let profileNameDraft = "";
let profileFocus: "name" | "carry" | "club" | "new" | null = null;
let profileFocusClub: string | null = null;
let historyDepth = 0;
let applyingHistory = false;
let ignoreHistoryPop = 0;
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

function benchmarkFor(round?: Round | null): SgBenchmark {
  const id = round?.profileId ?? active?.profileId ?? selectedProfileId();
  return profileBenchmark(profileById(profiles, id), settings.sgBenchmark);
}

function caddieOn(): boolean {
  return Boolean(active?.caddieHud) && !viewOnly() && !roundEdit && !holeEdit;
}

function seedCaddieTarget(): void {
  if (target || !player || viewOnly() || roundEdit || holeEdit) return;
  const hole = holeData();
  const pin = currentPin();
  const origin = yardsBetween(player, hole.greenCenter) > 999 || livePreviewTee() ? teeSpot(hole) : player;
  const total = yardsBetween(origin, pin);
  if (total < 40) return;
  const carry = Math.min(165, Math.max(40, total - 30));
  target = destination(origin, bearingDeg(origin, pin), carry);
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
  return Boolean(round.finishedAt) || h.holed || Boolean(h.counted);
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
  return (first || lie === "tee") && holeScore ? suggestedTeeClub(holeScore) : suggestClub(remain, smartBag(), lie);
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

function brandWordmarkHtml(): string {
  return `<span class="brand-wordmark" aria-label="Talon">TALON</span>`;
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
      svg.innerHTML = `<rect width="54" height="54" rx="12" fill="#0A0B0D"/><path d="M14 34c8-16 18-22 28-24-6 8-8 16-8 24 6-2 12-2 16 2-10 2-18 8-22 16-2-8-8-14-14-18z" fill="#C6F932"/>`;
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
  if (liveGpsOnHole() && gps) {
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

function clubDisplay(name: string): string {
  const raw = name.trim();
  if (/^(dr|driver)$/i.test(raw)) return "DRIVER";
  const wood = raw.match(/^(\d+)\s*w(?:ood)?$/i);
  if (wood) return `${wood[1]}-WOOD`;
  const iron = raw.match(/^(\d+)\s*i(?:ron)?$/i);
  if (iron) return `${iron[1]}-IRON`;
  if (/^(pw|gw|sw|lw)$/i.test(raw)) return raw.toUpperCase();
  if (/^(pt|putter)$/i.test(raw)) return "PUTTER";
  return raw.toUpperCase();
}

function clubCode(name: string): string {
  const raw = name.trim();
  if (/^(dr|driver)$/i.test(raw)) return "DR";
  const wood = raw.match(/^(\d+)\s*w(?:ood)?$/i);
  if (wood) return `${wood[1]}W`;
  const iron = raw.match(/^(\d+)\s*i(?:ron)?$/i);
  if (iron) return `${iron[1]}I`;
  if (/^(pw|gw|sw|lw|pt)$/i.test(raw)) return raw.toUpperCase();
  return raw.toUpperCase();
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

function smartBag() {
  return bagClubs().map((club) => ({ ...club, carry: displayClubYards(club.name, club.carry) }));
}

function refreshElevationPair(from: LatLng, to: LatLng): void {
  const key = `${from.lat.toFixed(4)},${from.lng.toFixed(4)}>${to.lat.toFixed(4)},${to.lng.toFixed(4)}`;
  if (elevRefreshKey === key) return;
  if (cachedElevation(from.lat, from.lng) != null && cachedElevation(to.lat, to.lng) != null) return;
  if (!elevationFetchDue(elevCooldown.get(key), Date.now())) return;
  elevRefreshKey = key;
  elevCooldown.set(key, Date.now());
  void Promise.all([fetchElevation(from.lat, from.lng), fetchElevation(to.lat, to.lng)]).then(([fromMeters, toMeters]) => {
    elevRefreshKey = "";
    if (!elevationRefreshShouldRender(fromMeters, toMeters)) return;
    if (screen === "hole") updateHoleHud();
    else if (screen === "strategy" || screen === "scout") render();
  });
}

function telemetryOn(): boolean {
  return playsTelemetryOn(tournamentOn(), settings.playsLike);
}

function slopeBetween(from: LatLng, to: LatLng): number | null {
  return slopeYards(cachedElevation(from.lat, from.lng), cachedElevation(to.lat, to.lng));
}

/** Plays-like yards. Null means GPS ONLY. Never invents a missing slope or wind term. */
function playsYards(distance: number, bearing: number, from: LatLng, to: LatLng): number | null {
  if (tournamentOn() || !settings.playsLike) return null;
  refreshElevationPair(from, to);
  const slope = slopeBetween(from, to);
  if (!wind && slope == null) return null;
  let yards = distance;
  if (wind) yards = playsLikeYards(distance, bearing, wind.speedMph, wind.directionFromDeg);
  if (slope != null) yards += slope;
  return Math.max(1, yards);
}

function iosStandalone(): boolean {
  return Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
}

function safeAreaInsets(): { top: number; bottom: number } {
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)";
  document.body.appendChild(probe);
  const style = getComputedStyle(probe);
  const top = Math.round(parseFloat(style.paddingTop) || 0);
  const bottom = Math.round(parseFloat(style.paddingBottom) || 0);
  probe.remove();
  return { top, bottom };
}

function viewportReadoutText(): string {
  const standalone = standaloneDisplay();
  const mode = iosStandalone() ? "ios" : standalone ? "pwa" : "web";
  const sat = safeAreaInsets();
  return `v1.0.0 · in:${window.innerWidth}×${window.innerHeight} · cl:${document.documentElement.clientWidth}×${document.documentElement.clientHeight} · scr:${window.screen.width}×${window.screen.height} · dpr:${window.devicePixelRatio} · sa:${mode} · sat:${sat.top}/${sat.bottom}`;
}

function fillViewportReadout(): void {
  const text = viewportReadoutText();
  document.querySelectorAll<HTMLElement>("[data-viewport-readout]").forEach((el) => {
    el.textContent = text;
  });
}

function standaloneDisplay(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    iosStandalone()
  );
}

function viewportHeight(): number {
  const visual = window.visualViewport;
  return filledViewportHeight({
    innerHeight: window.innerHeight,
    clientHeight: document.documentElement.clientHeight,
    visualHeight: visual?.height ?? 0,
    visualOffsetTop: visual?.offsetTop ?? 0,
    screenWidth: window.screen?.width ?? window.innerWidth,
    screenHeight: window.screen?.height ?? window.innerHeight,
    layoutWidth: window.innerWidth,
    keyboard: keyboardOpen(),
    standalone: standaloneDisplay(),
  });
}

function clearViewportBox(): void {
  const root = document.getElementById("app");
  document.documentElement.style.height = "";
  document.body.style.height = "";
  document.documentElement.style.bottom = "";
  document.body.style.bottom = "";
  if (root) {
    root.style.height = "";
    root.style.bottom = "";
  }
}

function lockViewport(): void {
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
  const root = document.getElementById("app");
  // Keep html/body/#app inside the visible WebView. iOS standalone clips
  // anything taller than window.innerHeight and hides the bottom controls.
  if (standaloneDisplay() && !keyboardOpen()) {
    clearViewportBox();
    document.documentElement.style.setProperty("--vvh", `${Math.min(viewportHeight(), window.innerHeight)}px`);
    return;
  }
  const viewH = Math.min(viewportHeight(), window.innerHeight);
  if (!(viewH > 1)) return;
  const px = `${Math.round(viewH)}px`;
  document.documentElement.style.height = px;
  document.body.style.height = px;
  document.documentElement.style.bottom = "";
  document.body.style.bottom = "";
  if (root) {
    root.style.height = px;
    root.style.bottom = "";
  }
}

window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (offCourseNoticeOpen) {
    e.preventDefault();
    dismissOffCourseNotice();
    return;
  }
  if (confirmDialog) {
    e.preventDefault();
    dismissConfirm();
    return;
  }
  if (scoutExit) {
    e.preventDefault();
    scoutExit = null;
    render();
    return;
  }
  if (profileSwitchOpen) {
    e.preventDefault();
    profileSwitchOpen = false;
    render();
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
  if (!rounds.some((r) => r.id === "sample-reserve-blue-v6")) {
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
    void fetchWind(getCourse(courses, prefs.courseId).center.lat, getCourse(courses, prefs.courseId).center.lng).then((w) => {
      wind = w;
      if (screen === "hole") updateHoleHud();
    });
    void fetchElevation(getCourse(courses, prefs.courseId).center.lat, getCourse(courses, prefs.courseId).center.lng);
  }
  let resumeTimers: number[] = [];
  const resumeMap = () => {
    for (const id of resumeTimers) window.clearTimeout(id);
    resumeTimers = [];
    lockViewport();
    map?.resize();
    map?.invalidateSize({ animate: false, pan: false });
    fillViewportReadout();
    requestAnimationFrame(() => {
      lockViewport();
      map?.resize();
      map?.invalidateSize({ animate: false, pan: false });
      fillViewportReadout();
    });
    for (const delay of [120, 150, 350, 420, 900]) {
      resumeTimers.push(window.setTimeout(() => {
        lockViewport();
        map?.resize();
        map?.invalidateSize({ animate: false, pan: false });
        fillViewportReadout();
      }, delay));
    }
  };
  window.addEventListener("resize", resumeMap);
  window.addEventListener("orientationchange", resumeMap);
  window.visualViewport?.addEventListener("scroll", resumeMap);
  window.addEventListener("pageshow", () => {
    resumeMap();
    if (liveGpsActive() && (screen === "hole" || screen === "green")) {
      startGps();
      refreshGpsFix();
    }
  });
  window.addEventListener("focus", () => {
    resumeMap();
    if (liveGpsActive() && (screen === "hole" || screen === "green")) refreshGpsFix();
  });
  window.visualViewport?.addEventListener("resize", resumeMap);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      resumeMap();
      if (liveGpsActive() && (screen === "hole" || screen === "green")) {
        startGps();
        refreshGpsFix();
      }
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
  installPortraitLock();
  installAppHistory();
  render();
}

function uiDepth(): number {
  let depth = 0;
  if (screen === "setup") depth = 0;
  else if (screen === "profiles") {
    depth = profilesFrom === "setup" ? 1 : 2;
    if (profilePane === "bag" || profilePane === "new") depth += 1;
    if (profilePane === "edit") depth += 2;
  } else if (screen === "books") {
    depth = booksFrom === "setup" ? 1 : 2;
  } else if (screen === "scout") {
    depth = booksFrom === "setup" ? 2 : 3;
  } else if (screen === "green" || screen === "shots" || screen === "scorecard" || screen === "playback") {
    depth = 2;
  } else depth = 1;
  if (roundSheet || holeScoreOpen || planOpen || shotSheet || placeFocus || shotEditorOpen || holePicker || confirmDialog || newBookDraft || scoutImportOpen || scoutExit || profileSwitchOpen) depth += 1;
  if (scoutGear || scoutComposer || scoutMenu) depth += 1;
  if (offCourseNoticeOpen) depth += 1;
  return depth;
}

function syncAppHistory(): void {
  const depth = uiDepth();
  if (applyingHistory) {
    historyDepth = depth;
    return;
  }
  if (depth > historyDepth) {
    history.pushState({ talon: depth }, "");
  } else if (depth < historyDepth && history.state && (history.state as { talon?: number }).talon) {
    const steps = historyDepth - depth;
    ignoreHistoryPop = 1;
    if (steps === 1) history.back();
    else history.go(-steps);
  }
  historyDepth = depth;
}

function installAppHistory(): void {
  history.replaceState({ talon: 0 }, "");
  window.addEventListener("popstate", () => {
    if (ignoreHistoryPop > 0) {
      ignoreHistoryPop -= 1;
      return;
    }
    applyingHistory = true;
    const moved = goBack();
    applyingHistory = false;
    if (!moved) historyDepth = 0;
  });
}

function goBack(): boolean {
  if (offCourseNoticeOpen) {
    dismissOffCourseNotice();
    return true;
  }
  if (confirmDialog) {
    confirmDialog = null;
    render();
    return true;
  }
  if (scoutExit) {
    scoutExit = null;
    render();
    return true;
  }
  if (profileSwitchOpen) {
    profileSwitchOpen = false;
    render();
    return true;
  }
  if (screen === "profiles") {
    if (profilePane !== "list") {
      goProfileBack();
      return true;
    }
    goProfileBack();
    return true;
  }
  if (holePicker) {
    holePicker = false;
    render();
    return true;
  }
  if (holeScoreOpen) {
    holeScoreOpen = false;
    render();
    return true;
  }
  if (planOpen) {
    planOpen = false;
    render();
    return true;
  }
  if (placeFocus) {
    cancelPlaceShot();
    return true;
  }
  if (shotEditorOpen) {
    closeShotAdjust(true);
    return true;
  }
  if (shotSheet || shotWaitMap) {
    shotSheet = false;
    shotWaitMap = false;
    render();
    return true;
  }
  if (roundSheet) {
    roundSheet = false;
    render();
    return true;
  }
  if (screen === "green") {
    screen = "hole";
    render();
    return true;
  }
  if (screen === "books") {
    if (newBookDraft || scoutImportOpen) {
      newBookDraft = null;
      scoutImportOpen = false;
      render();
      return true;
    }
    if (booksFrom === "round" && active && !active.finishedAt) screen = "hole";
    else if (booksFrom === "start") screen = "start";
    else screen = "setup";
    render();
    return true;
  }
  if (screen === "scout") {
    if (scoutExit) {
      scoutExit = null;
      render();
      return true;
    }
    if (scoutComposer || scoutGear || scoutMenu) {
      scoutComposer = null;
      scoutGear = false;
      scoutMenu = null;
      render();
      return true;
    }
    openBookList(booksFrom === "round" ? "round" : booksFrom === "start" ? "start" : "setup");
    return true;
  }
  if (screen === "career" || screen === "bag" || screen === "club" || screen === "gameplan" || screen === "strategy") {
    if (screen === "club") screen = "bag";
    else if (screen === "bag" && bagPaneFrom === "career") screen = "career";
    else if (screen === "strategy") screen = active && !active.finishedAt ? "hole" : "scout";
    else if (screen === "gameplan") screen = "scout";
    else screen = "setup";
    render();
    return true;
  }
  if (screen === "start" || screen === "settings" || screen === "rounds" || screen === "scorecard" || screen === "shots") {
    if (screen === "scorecard" && active?.finishedAt) {
      playbackRound = active;
      active = null;
      roundView = false;
      screen = "playback";
    } else if (screen === "settings" && active && !active.finishedAt) screen = "hole";
    else if (screen === "shots" || screen === "scorecard") screen = "hole";
    else screen = "setup";
    render();
    return true;
  }
  if (screen === "playback") {
    screen = "rounds";
    render();
    return true;
  }
  if (screen === "hole") {
    screen = "setup";
    render();
    return true;
  }
  return false;
}

let portraitViewport = true;

function editableFocused(): boolean {
  const el = document.activeElement;
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return true;
  return el instanceof HTMLElement && el.isContentEditable;
}

function deviceRotatedToLandscape(): boolean {
  const orientation = window.screen?.orientation?.type ?? "";
  if (orientation.startsWith("portrait")) return false;
  const screenWidth = window.screen?.width ?? 0;
  const screenHeight = window.screen?.height ?? 0;
  if (screenWidth > 0 && screenHeight >= screenWidth) return false;
  // A keyboard can make an upright viewport wider than it is tall. The last
  // untyped layout tells us the phone was still being held in portrait.
  if (portraitViewport) return false;
  return orientation.startsWith("landscape") || screenWidth > screenHeight;
}

function installPortraitLock(): void {
  const sync = () => {
    const typing = keyboardOpen() || editableFocused();
    if (!typing) portraitViewport = window.innerHeight >= window.innerWidth;
    const landscape = needsPortraitLock(window.innerWidth, window.innerHeight)
      && !suppressPortraitLockForKeyboard(typing, deviceRotatedToLandscape());
    document.documentElement.classList.toggle("need-portrait", landscape);
    let note = document.querySelector<HTMLElement>(".rotate-lock");
    if (!note) {
      note = document.createElement("div");
      note.className = "rotate-lock";
      note.setAttribute("role", "status");
      note.textContent = "Rotate your phone to portrait";
      document.body.appendChild(note);
    }
  };
  sync();
  window.addEventListener("resize", sync);
  window.addEventListener("orientationchange", sync);
  window.visualViewport?.addEventListener("resize", sync);
  window.addEventListener("focusin", sync);
  window.addEventListener("focusout", () => window.setTimeout(sync, 0));
  const orientation = window.screen.orientation as ScreenOrientation & { lock?: (mode: string) => Promise<void> };
  void orientation.lock?.("portrait").catch(() => undefined);
}

let preservedMapCanvas: HTMLCanvasElement | null = null;
let mountedMapScreen: "hole" | "scout" | "green" | null = null;
let mountedMapHole = 0;

function mapScreenName(): "hole" | "scout" | "green" | null {
  if (screen === "hole" || screen === "edit") return "hole";
  if (screen === "scout") return "scout";
  if (screen === "green") return "green";
  return null;
}

function currentMapHole(): number {
  if (screen === "scout") return scoutHole;
  return active?.currentHole ?? 0;
}

function mountHoleMap(canvas: HTMLCanvasElement, options: ConstructorParameters<typeof HoleMap>[0]): HoleMap {
  if (preservedMapCanvas && map) {
    canvas.replaceWith(preservedMapCanvas);
    map.reattachHost();
    preservedMapCanvas = null;
    return map;
  }
  map = new HoleMap({ ...options, canvas });
  return map;
}

function render(): void {
  document.getElementById("boot-splash")?.remove();
  if (screen === "scout") {
    saveScoutPlan();
    if (map && !scoutRefit && scoutCameraHole === scoutHole) restoreCamera = map.getCamera();
    else if (scoutRefit) restoreCamera = null;
    scoutRefit = false;
  }
  persist();
  if (!document.querySelector(".toast.undo")) document.querySelector(".toast")?.remove();
  const nextMap = mapScreenName();
  preservedMapCanvas = null;
  if (map && nextMap && mountedMapScreen === nextMap && map.canvasElement().isConnected) {
    if (mountedMapHole === currentMapHole()) restoreCamera = map.getCamera();
    else if (nextMap !== "scout") restoreCamera = null;
    preservedMapCanvas = map.canvasElement();
    preservedMapCanvas.remove();
  } else {
    destroyMap();
    mountedMapScreen = null;
  }
  if (screen !== "setup") expandedCourseId = null;
  if (screen === "setup") renderSetup();
  else if (screen === "start") renderStartSheet();
  else if (screen === "books") renderBooks();
  else if (screen === "scout") renderScout();
  else if (screen === "profiles") renderProfiles();
  else if (screen === "career") renderCareer();
  else if (screen === "bag") renderMyBag();
  else if (screen === "club") renderClubDetail();
  else if (screen === "gameplan") renderGameplan();
  else if (screen === "strategy") renderStrategy();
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
  mountScoutExit();
  mountProfileSwitch();
  if (offCourseNoticeOpen) mountOffCourseNotice();
  mountedMapScreen = map ? mapScreenName() : null;
  mountedMapHole = currentMapHole();
  bindBrandMarks(app());
  applyKeptScroll();
  syncAppHistory();
  if (screen !== "profiles") document.querySelector(".kb-accessory")?.remove();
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
    : cacheStatus.running
      ? "Caching course"
      : "Tap to cache this course";
  const action = cacheStatus.ready ? "CACHED" : "CACHE";
  const live = typeof navigator !== "undefined" && navigator.onLine ? "Live satellite" : "Vector fallback";
  return `<span class="offline-status">${status}</span><span class="offline-course">This course · ${live}</span><span class="cache-action">${action}</span>`;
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
  return `${formatYards(value, settings.units)}<small>${unitSuffix(settings.units)}</small>`;
}

function renderSetup(): void {
  const c = getCourse(courses, prefs.courseId);
  const t = getTee(c, prefs.teeId);
  const golferId = menuGolferId();
  const golferName = profileById(profiles, golferId)?.name ?? "Default";
  const golferInitial = (golferName.trim()[0] || "D").toUpperCase();
  const stats = golferMenuStats(rounds, golferId, profileBenchmark(profileById(profiles, golferId), settings.sgBenchmark));
  const selectedIndex = Math.max(0, courses.findIndex((courseItem) => courseItem.id === prefs.courseId));
  app().innerHTML = `
    <main class="screen setup-screen">
      <header class="topbar">
        <div class="brand">
          ${brandMarkHtml(46, "brand-mark")}
          <div>
            <h1>${brandWordmarkHtml()}</h1>
            <p class="brand-tag">GPS · TELEMETRY</p>
          </div>
        </div>
        <div class="top-actions">
          <button class="rounds-pill" data-act="rounds">Rounds</button>
          <button class="icon-btn" data-act="settings" aria-label="Settings">${GEAR}</button>
        </div>
      </header>
      <button class="offline-sub cache-strip" data-act="cache"><i class="cache-dot" aria-hidden="true"></i>${offlineSubtitleHtml()}</button>
      ${settings.tournamentMode ? `<p class="note">Tournament Mode is on · USGA Rule 4.3</p>` : ""}
      <section class="setup-stats" aria-label="Golfer stats">
        <div class="setup-stats-head">
          <button type="button" class="setup-stats-switch" data-act="switch-profile" aria-label="Switch player, ${esc(golferName)}">
            <span class="setup-stats-badge" aria-hidden="true">${esc(golferInitial)}</span>
            <strong class="setup-stats-name">${esc(golferName)}</strong>
          </button>
          <span class="setup-stats-window">Last 10 rounds</span>
        </div>
        <button type="button" class="setup-stats-row" data-act="career" aria-label="Open Career Telemetry">
          <div><strong>${menuStatText(stats.scoringAvg, "score")}</strong><i class="micro-bar"></i><span>Scoring avg</span></div>
          <div class="${stats.sgAvg == null ? "" : stats.sgAvg > 0 ? "is-up" : stats.sgAvg < 0 ? "is-down" : ""}"><strong>${menuStatText(stats.sgAvg, "sg")}</strong><i class="micro-bar"></i><span>Strokes gained vs goal</span></div>
          <div><strong>${menuStatText(stats.driveAvg, "drive")}</strong><i class="micro-bar"></i><span>Avg drive</span></div>
        </button>
        ${stats.scoringAvg == null ? `<p class="setup-empty">Play a round to see stats</p>` : ""}
      </section>
      <div class="section-row">
        <div class="section-label">SELECT COURSE & TEES</div>
        <span class="course-count">${String(selectedIndex + 1).padStart(2, "0")} / ${String(courses.length).padStart(2, "0")}</span>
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
        <button class="setup-book" data-act="yardage-book"><span class="setup-book-ico" aria-hidden="true">☰</span><span><strong>Caddie Scout Book</strong><small>YARDAGE BOOK &amp; TARGETS</small></span><b aria-hidden="true">›</b></button>
        <button class="cta ${active && !active.finishedAt ? "secondary-cta" : ""}" data-act="start">
          <span>Start Round · ${esc(teeShortName(t))} Tees · ${distNum(t.totalYardage).toLocaleString()} ${unitSuffix(settings.units)}</span>
          <i class="cta-arrow" aria-hidden="true">→</i>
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
        ${selected && t ? `<span class="tee-chip">${esc(teeShortName(t)).toUpperCase()} TEES</span><span class="selected-flag">SELECTED</span>` : ""}
        <h2>${esc(c.displayName)}</h2>
        ${selected ? `<svg class="course-vector" viewBox="0 0 72 48" aria-hidden="true"><path d="M10 40 C 22 34, 28 18, 46 16 S 62 22, 64 10" fill="none" stroke="#C6F932" stroke-width="1.6" stroke-dasharray="3 3"/><circle cx="10" cy="40" r="2.4" fill="#F8FAFC"/><path d="M64 10v-8l8 3-8 3z" fill="#C6F932"/></svg>` : `<span class="course-chevron" aria-hidden="true">›</span>`}
      </div>
      <div class="course-sub">${
        selected && t
          ? expanded
            ? `<span>${esc(city)}</span><span>PAR ${c.par}</span><span>18H</span> · <b>Selected · ${esc(teeShortName(t))} Tees (${t.rating.toFixed(1)} / ${t.slope})</b>`
            : `<span>${esc(city)}</span><span>PAR ${c.par}</span><span>18H</span> · <b>${esc(teeShortName(t))} Tees</b>`
          : `${esc(city)} · Par ${c.par} · 18`
      }</div>
      ${
        expanded
          ? `<div class="tee-row${c.teeSets.length > 4 ? " many" : ""}">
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
      } else if (act === "career") {
        screen = "career";
        careerPane = "overview";
        render();
      } else if (act === "switch-profile") {
        profileSwitchOpen = true;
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
      requestAnimationFrame(() => {
        document.querySelector<HTMLElement>(".course-card.expanded")?.scrollIntoView({ block: "nearest" });
      });
    });
  });
}

function restoreRoundPlayer(): void {
  if (!active) return;
  const hs = active.holes[active.currentHole - 1];
  const last = hs?.shots.filter((s) => !s.putt).at(-1);
  if (active.mode === "demo") player = last ? { ...last.end } : { ...teeSpot() };
  else if (gps && liveGpsOnHole()) player = { lat: gps.lat, lng: gps.lng };
  else if (livePreviewTee()) player = { ...teeSpot() };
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
  startProfileId = menuGolferId();
  startBookId = selectedBookId(books, prefs.courseId, pref.bookId);
  startCaddie = suggestedCaddieHud(startBookId ? 1 : 0, pref);
  startTournament = pref.tournamentLegal ?? settings.tournamentMode;
  screen = "start";
  render();
}

function gpsAwayFromHole(): boolean {
  if (!gps || !active) return false;
  const hole = holeData();
  const pin = currentPin();
  const fmb = frontMiddleBack(gps, hole, pin);
  return !gpsNearHole(yardsBetween(gps, hole.greenCenter), [fmb.front, fmb.middle, fmb.back, yardsBetween(gps, pin)]);
}

function livePreviewTee(): boolean {
  return liveGpsActive() && Boolean(gps) && gpsAwayFromHole();
}

function liveFixFresh(): boolean {
  if (!gps) return false;
  const onCourse = active ? !gpsAwayFromHole() && fixNearCourse(gps, getCourse(courses, active.courseId).center) : false;
  return gpsFixFresh(Date.now() - lastFixAt, gps.accuracy, onCourse);
}

function liveFixUsable(): boolean {
  if (!liveFixFresh() || !gps) return false;
  // A later permission or timeout error must not discard a fix that is still fresh.
  if (gpsError && gpsError !== "Location permission denied" && gpsError !== "Waiting for GPS fix") return false;
  const center = active ? getCourse(courses, active.courseId).center : selectedCourse().center;
  if (!fixNearCourse(gps, center)) return false;
  return !active || !gpsAwayFromHole();
}

function liveGpsOnHole(): boolean {
  return liveHoleUsesGps(liveGpsActive(), liveFixUsable(), Boolean(gps) && !gpsAwayFromHole());
}

function applyLivePlayer(): void {
  if (!liveGpsActive()) return;
  if (gps && liveGpsOnHole()) {
    player = { lat: gps.lat, lng: gps.lng };
    return;
  }
  if (livePreviewTee()) player = { ...teeSpot() };
}

function distText(yards: number): string {
  return formatDistance(yards, settings.units);
}

function distNum(yards: number): number {
  return formatYards(yards, settings.units);
}

function carryText(carryYards: number): string {
  return distText(carryYards);
}

function carryFromInput(value: string): number | null {
  const digits = sanitizeCarryDigits(value);
  if (!carryDigitsValid(digits)) return null;
  const n = Number(digits);
  if (settings.units === "meters") return Math.round(n * YD_PER_M);
  return Math.round(n);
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
    (pos) => applyGpsFix(pos),
    (err) => {
      if (liveFixFresh() && (err.code === err.PERMISSION_DENIED || err.code === err.TIMEOUT || err.code === err.POSITION_UNAVAILABLE)) {
        gpsError = "";
        if (screen === "hole") updateHoleHud();
        else if (screen === "green") refreshGreenGpsNote();
        return;
      }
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

function applyGpsFix(pos: GeolocationPosition): void {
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
  applyLivePlayer();
  maybeShowOffCourseNotice();
  if (shotSheet && liveGpsActive() && liveGpsOnHole() && shotDraft.source === "map" && shotGpsFallback) {
    shotDraft = chooseSource(shotDraft, "gps");
    shotGpsFallback = false;
    render();
    return;
  }
  if (liveGpsActive() && (screen === "hole" || screen === "green")) {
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
}

function refreshGpsFix(): void {
  if (!navigator.geolocation || !liveGpsActive()) return;
  navigator.geolocation.getCurrentPosition(
    (pos) => applyGpsFix(pos),
    () => undefined,
    { enableHighAccuracy: true, maximumAge: 0, timeout: 8000 },
  );
}

const OFFCOURSE_NOTICE_KEY = "talon-offcourse-notice";
let offCourseNoticeOpen = false;

function offCourseNoticeSeen(roundId: string): boolean {
  try {
    return localStorage.getItem(OFFCOURSE_NOTICE_KEY) === roundId;
  } catch {
    return false;
  }
}

function rememberOffCourseNotice(roundId: string): void {
  try {
    localStorage.setItem(OFFCOURSE_NOTICE_KEY, roundId);
  } catch {
    /* private mode still keeps the in-memory flag for this session */
  }
}

function maybeShowOffCourseNotice(): void {
  if (!active || !livePreviewTee()) {
    if (offCourseNoticeOpen && gps && !gpsAwayFromHole()) dismissOffCourseNotice();
    return;
  }
  if (screen !== "hole" && screen !== "green") return;
  if (offCourseNoticeSeen(active.id) || offCourseNoticeOpen) return;
  offCourseNoticeOpen = true;
  rememberOffCourseNotice(active.id);
  mountOffCourseNotice();
  syncAppHistory();
}

function dismissOffCourseNotice(): void {
  offCourseNoticeOpen = false;
  document.querySelector(".offcourse-scrim")?.remove();
  syncAppHistory();
}

function mountOffCourseNotice(): void {
  document.querySelector(".offcourse-scrim")?.remove();
  if (!offCourseNoticeOpen || (screen !== "hole" && screen !== "green")) return;
  document.body.insertAdjacentHTML(
    "beforeend",
    `<div class="offcourse-scrim">
      <div class="confirm-card offcourse-card" role="dialog" aria-modal="true" aria-labelledby="offcourse-title" aria-describedby="offcourse-body">
        <strong id="offcourse-title">Away from the course</strong>
        <p id="offcourse-body">Talon detected you're not at the course right now, so this round is opening in Preview mode with tee-box yardages. Live GPS will turn on automatically once you're at the course.</p>
        <div class="confirm-actions offcourse-actions">
          <button type="button" class="confirm-go go" data-offcourse="ok">Got it</button>
        </div>
      </div>
    </div>`,
  );
  const scrim = document.querySelector<HTMLElement>(".offcourse-scrim");
  scrim?.addEventListener("click", (event) => {
    if (event.target === scrim) dismissOffCourseNotice();
  });
  scrim?.querySelector("[data-offcourse=ok]")?.addEventListener("click", () => dismissOffCourseNotice());
}

function stopGps(): void {
  if (gpsWatch != null) navigator.geolocation.clearWatch(gpsWatch);
  gpsWatch = null;
  window.clearInterval(gpsStaleTimer);
  gpsStaleTimer = 0;
}

function renderSettings(): void {
  app().innerHTML = `
    <main class="screen scroll settings-screen">
      <header class="topbar">
        <button class="icon-btn" data-act="back" aria-label="Back">‹</button>
        <h1 class="settings-title">Settings</h1>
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
            (c) => `<div class="row-between"><span>${esc(c.name)}</span><span class="tabular">${carryText(c.carry)}</span></div>`,
          )
          .join("")}
      </section>
      <section class="card">
        <div class="row-between">
          <div>
            <strong>Offline course geometry</strong>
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
        <p class="note">Plays-Like uses Open-Meteo wind and elevation when both are available. Offline or missing data falls back to GPS ONLY.</p>
        <button class="util" data-act="open-bag">My Bag</button>
      </section>
      <section class="card">
        <h3>Saved Rounds</h3>
        <p class="note">Removes finished rounds from this device. Settings and an unfinished round stay put.</p>
        <button class="ghost danger-text" data-act="clear-rounds">Clear Saved Rounds</button>
      </section>
      <p class="viewport-readout" data-viewport-readout></p>
    </main>`;
  const courseAttrib = document.getElementById("course-attrib");
  if (courseAttrib) courseAttrib.textContent = courseAttribution();
  fillViewportReadout();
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
  app().querySelector("[data-act=profiles]")?.addEventListener("click", () => openProfiles("settings"));
  app().querySelector("[data-act=open-bag]")?.addEventListener("click", () => {
    bagPaneFrom = "setup";
    screen = "bag";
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
          <h1 class="rounds-title">ROUNDS</h1>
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
          return `<div class="round-row card">
            <button class="round-open" data-round="${esc(r.id)}">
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
  app().querySelectorAll<HTMLElement>(".round-row").forEach((row) => {
    row.addEventListener("click", (event) => {
      const hit = event.target;
      if (hit instanceof Element && hit.closest(".round-actions")) return;
      const id = row.querySelector<HTMLElement>("[data-round]")?.dataset.round;
      const r = rounds.find((x) => x.id === id);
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
      <p class="score-legend"><span class="legend-item"><span class="badge par">4</span> Par</span><span class="legend-item"><span class="badge birdie">3</span> Birdie</span><span class="legend-item"><span class="badge eagle">2</span> Eagle+</span><span class="legend-item"><span class="badge bogey">5</span> Bogey</span><span class="legend-item"><span class="badge dbl">6</span> Double+</span><span class="legend-item">${viewOnly() ? "Tap a hole to view it" : roundEdit || holeEdit ? "Tap a hole to edit shots" : "Tap a hole to open it"}</span></p>
      ${viewOnly() ? `<button class="cta" data-act="view-back"><span>Back to Summary</span><span class="cta-arrow" aria-hidden="true">→</span></button>` : active.finishedAt || roundEdit ? `<button class="cta" data-act="done-edit"><span>Done Editing</span><span class="cta-arrow" aria-hidden="true">→</span></button>` : `<button class="cta finish-cta" data-act="finish"><span>Finish Round</span><span class="cta-arrow" aria-hidden="true">→</span></button>`}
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
    <td>${sc ? scoreBadge(sc, h.par, holeResultReady(h) || Boolean(active?.finishedAt)) : "–"}</td>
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
  const played = holes.filter((h) => (round.finishedAt ? holeStrokes(h) > 0 : (h.holed || h.counted) && holeStrokes(h) > 0));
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

function scoreBadge(score: number, par: number, saved = true): string {
  if (!saved) return `<span class="badge">${score}</span>`;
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
  const played = round.holes.filter((h) => (round.finishedAt ? holeStrokes(h) > 0 : (h.holed || h.counted) && holeStrokes(h) > 0));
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

function leaveScoutBook(): void {
  saveScoutPlan();
  const book = activeBook();
  if (book) book.updatedAt = Date.now();
  persist();
  scoutExit = null;
  scoutImportOpen = false;
  scoutComposer = null;
  scoutGear = false;
  scoutSheet = "auto";
  openBookList(booksFrom === "round" ? "round" : booksFrom === "start" ? "start" : "setup");
}

function mountScoutExit(): void {
  document.querySelector(".scout-exit-scrim")?.remove();
  if (!scoutExit || screen !== "scout") return;
  const book = activeBook();
  const name = book?.name || "this book";
  const asking = scoutExit === "ask";
  document.body.insertAdjacentHTML(
    "beforeend",
    `<div class="confirm-scrim scout-exit-scrim">
      <div class="confirm-card" role="dialog" aria-modal="true" aria-labelledby="scout-exit-title">
        <strong id="scout-exit-title">${asking ? "Leave this book?" : "Are you sure you want to delete this book?"}</strong>
        <p>${asking ? `${esc(name)} stays as it is.` : `${esc(name)} will be deleted.`}</p>
        <div class="confirm-actions scout-exit-actions">
          ${asking
            ? `<button type="button" class="confirm-go go" data-scout-exit="leave">Leave</button>
               <button type="button" class="confirm-go danger" data-scout-exit="delete">Exit and Delete</button>`
            : `<button type="button" class="confirm-cancel" data-scout-exit="back">Cancel</button>
               <button type="button" class="confirm-go danger" data-scout-exit="confirm-delete">Delete</button>`}
        </div>
      </div>
    </div>`,
  );
  const scrim = document.querySelector<HTMLElement>(".scout-exit-scrim");
  scrim?.addEventListener("click", (event) => {
    if (event.target === scrim) {
      scoutExit = null;
      render();
    }
  });
  scrim?.querySelector("[data-scout-exit=leave]")?.addEventListener("click", () => leaveScoutBook());
  scrim?.querySelector("[data-scout-exit=delete]")?.addEventListener("click", () => {
    scoutExit = "delete";
    render();
  });
  scrim?.querySelector("[data-scout-exit=back]")?.addEventListener("click", () => {
    scoutExit = "ask";
    render();
  });
  scrim?.querySelector("[data-scout-exit=confirm-delete]")?.addEventListener("click", () => {
    const id = scoutBookId;
    scoutExit = null;
    if (id) deleteYardageBook(id, false);
    scoutComposer = null;
    scoutGear = false;
    scoutSheet = "auto";
    openBookList(booksFrom === "round" ? "round" : booksFrom === "start" ? "start" : "setup");
  });
}

function applyProfileSwitch(id: string | null): void {
  rememberMenuProfile(id);
  startProfileId = id;
  startPrefs[prefs.courseId] = { ...(startPrefs[prefs.courseId] ?? {}), profileId: id };
  if (active && !active.finishedAt) {
    active.profileId = id;
    clearClubOverride();
  }
  profileSwitchOpen = false;
  persist();
  render();
}

function mountProfileSwitch(): void {
  document.querySelector(".profile-switch-scrim")?.remove();
  if (!profileSwitchOpen || screen !== "setup") return;
  const current = menuGolferId() ?? "default";
  const rows = [{ id: "default", name: "Default" }, ...profiles.map((profile) => ({ id: profile.id, name: profile.name }))];
  document.body.insertAdjacentHTML(
    "beforeend",
    `<div class="confirm-scrim profile-switch-scrim">
      <div class="confirm-card profile-switch-card" role="dialog" aria-modal="true" aria-label="Switch player">
        <strong>Switch player</strong>
        <p>The home stats and the next round use this bag.</p>
        <div class="profile-switch-list">
          ${rows.map((row) => `<button type="button" class="profile-switch-row ${current === row.id ? "on" : ""}" data-switch-profile="${esc(row.id)}"><span>${esc(row.name)}</span>${current === row.id ? "<small>Loaded</small>" : ""}</button>`).join("")}
        </div>
        <button type="button" class="profile-switch-manage" data-switch-manage>Manage profiles</button>
      </div>
    </div>`,
  );
  const scrim = document.querySelector<HTMLElement>(".profile-switch-scrim");
  scrim?.addEventListener("click", (event) => {
    if (event.target === scrim) {
      profileSwitchOpen = false;
      render();
    }
  });
  scrim?.querySelectorAll<HTMLElement>("[data-switch-profile]").forEach((el) => {
    el.addEventListener("click", () => {
      const id = el.dataset.switchProfile === "default" ? null : el.dataset.switchProfile || null;
      applyProfileSwitch(id);
    });
  });
  scrim?.querySelector("[data-switch-manage]")?.addEventListener("click", () => {
    profileSwitchOpen = false;
    openProfiles("setup");
  });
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
    if (holeStrokes(h) > 0) h.counted = true;
    if (h.putts > 0) h.holed = true;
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
  undoDeleted = null;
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
    <div class="hole-shell live-shell ${viewOnly() ? "view-only" : ""} ${caddieCardOpen ? "caddie-open" : ""}">
      <header class="live-bar hole-header ${caddieCardOpen ? "caddie-head" : ""}">
          ${caddieCardOpen ? caddieHeaderHtml(h, hs) : `${viewOnly() ? `<button class="live-gear" data-act="view-hole-back" aria-label="Back">‹</button>` : roundEdit ? `<button class="live-gear" data-act="done-edit" aria-label="Done editing">‹</button>` : holeEdit ? `<button class="live-gear" data-act="edit-back" aria-label="Back">‹</button>` : `<button class="live-gear caddie-menu hole-menu" data-act="round-menu" aria-label="Round menu">${GEAR}</button>`}
          <div class="live-stepper hole-nav">
            <button class="live-step hole-step" data-act="prev" aria-label="Previous hole">‹</button>
            <button class="live-hole hole-num" data-act="holes" aria-label="Choose hole"><strong>HOLE ${h.number}</strong><span class="hole-meta"><i>PAR ${hs.par}</i><i>${distNum(yards)} ${unitSuffix(settings.units).toUpperCase()}</i></span></button>
            <button class="live-step hole-step" data-act="next" aria-label="Next hole">›</button>
          </div>
          <button class="score-pill ${tone}" data-act="scorecard" aria-label="Open scorecard">${formatRel(rel)}</button>`}
      </header>
      ${book ? `<div class="book-line">● ${esc(book.name)}</div>` : ""}
      <div class="player-wind" id="player-wind"></div>
      <div class="hero-yards" id="hero-yards"></div>
      <button class="set-pin hole-set-pin" data-act="set-pin" aria-label="Set Pin"><span>⚑</span><span>SET PIN</span></button>
      <button class="green-icon" data-act="green" aria-label="Green View">${greenMiniHtml(h, currentPin())}<span class="green-copy"><b>GREEN VIEW</b><em class="green-pin-read">${greenPinOffset(h, currentPin()).title} ↗</em><small class="green-pin-detail">${greenPinOffset(h, currentPin()).detail}</small></span></button>
      <div class="map-pane ${shotEditorOpen ? "editing-shot" : ""} ${placeFocus ? "placing-focus" : ""}">
        <canvas id="hole-canvas" aria-label="Hole map"></canvas>
        <div id="target-card" hidden></div>
        <div class="hud-right" id="hud-right" hidden></div>
        <div class="bottom-left-stack">
          <div id="last-shot" class="last-shot" hidden></div>
          ${livePreviewTee() && !roundEdit && !viewOnly() ? `<span class="demo-chip offcourse-chip">Off-course</span>` : active.mode === "demo" && !roundEdit && !viewOnly() ? `<button class="demo-chip" data-act="reset-demo">PREVIEW</button>` : ""}
          ${roundEdit ? `<button class="done-edit-pill" data-act="done-edit">Done Editing</button>` : ""}
          ${viewOnly() ? `<button class="done-edit-pill" data-act="edit-from-view">Edit</button>` : ""}
        </div>
        <button class="gps-recenter" data-act="recenter" aria-label="Recenter map">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2 19.2 19 12 15.4 4.8 19z" fill="currentColor"/></svg>
        </button>
        <div class="attrib">${settings.mapMode === "sat" ? "Google · OSM" : "© OpenStreetMap · ODbL"}</div>
        <div id="gps-warn"></div>
        ${placeFocus ? placeConfirmHtml() : ""}
        ${shotEditorOpen ? `<div class="shot-adjust-hint" id="shot-adjust-readout">Slide the map to place the shot</div>` : ""}
        <div id="club-strip" class="club-strip"></div>
        ${shotSheet ? shotSheetHtml() : ""}
        <div class="dock live-dock" id="dock">
          <button class="live-plan" data-act="plan">${PLAN_ICON}<span>Hole Plan</span>${book && holeHasNotes(book, h.number) ? `<i class="note-dot-flag" aria-hidden="true"></i>` : ""}</button>
          ${
            holeEdit
              ? `<button class="live-track shot-cta add-shot ${placeShot ? "placing" : ""}" data-act="add-shot">+ Add Shot</button>`
              : `<button class="live-track shot-cta" data-act="shot">+ Track Shot</button>`
          }
          <button class="live-score" data-act="hole-score"><svg class="plan-ico" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="2.2" y="2.2" width="11.6" height="11.6" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5 8.1 7.1 10.2 11.2 5.8" fill="none" stroke="currentColor" stroke-width="1.4"/></svg><span>Score</span></button>
        </div>
        ${caddieCardOpen ? liveCaddieCardHtml() : ""}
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
  map = mountHoleMap(canvas, {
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
  applyLivePlayer();
  if (!player) player = { ...teeSpot(h) };
  if (livePreviewTee()) player = { ...teeSpot(h) };
  seedCaddieTarget();
  keepEditPlayerOnHole();
  const heldCamera = Boolean(restoreCamera);
  syncMap(!heldCamera);
  map.paintNow();
  map.invalidateSize({ animate: false, pan: false });
  requestAnimationFrame(() => {
    if (skipNextHoleFit) {
      skipNextHoleFit = false;
      return;
    }
    if (screen === "hole" && map && !shotEditorOpen) {
      map.invalidateSize({ animate: false, pan: false });
      syncMap(!heldCamera);
    }
  });
  maybeShowOffCourseNotice();
  updateHoleHud();
  bindHole();
  if (shotEditorOpen && selectedShotId) {
    focusSelectedShot(!shotAdjustSnap);
    refreshShotAdjustReadout();
  }
  if (placeFocus && map && !placeFocusLive) beginShotPlaceFocus(defaultPlaceSpot());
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
    const ready = holeResultReady(hs);
  const badge =
      ready && strokes > 0 && diff === -1
        ? `<span class="pick-badge birdie">${strokes}</span>`
        : ready && strokes > 0 && diff === 1
          ? `<span class="pick-badge bogey">${strokes}</span>`
          : ready && strokes > 0 && diff <= -2
            ? `<span class="pick-badge eagle">${strokes}</span>`
            : ready && strokes > 0 && diff >= 2
              ? `<span class="pick-badge dbl">${strokes}</span>`
              : "";
    return `<button class="pick-cell ${n === current ? "sel" : ""}" data-jump="${n}">
      <strong>${n}</strong>
      <span>P${hs.par} · ${distNum(holeYardage(hole, active!.teeId))}${unitSuffix(settings.units)}</span>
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
  const headerEl = document.querySelector<HTMLElement>(".live-bar") ?? document.querySelector<HTMLElement>(".hole-header") ?? document.querySelector<HTMLElement>(".caddie-pill");
  const dockEl = document.querySelector<HTMLElement>(".dock") ?? document.querySelector<HTMLElement>(".caddie-dock");
  const headerBox = headerEl?.getBoundingClientRect();
  const header = Math.ceil((headerBox?.bottom ?? 56) + 8);
  const sheet = document.querySelector<HTMLElement>(".shot-adjust-bar");
  const dock = sheet
    ? Math.ceil(sheet.getBoundingClientRect().height) + 28
    : Math.ceil(dockEl?.getBoundingClientRect().height ?? 78) + 8;
  const framed = viewOnly() || roundEdit || holeEdit;
  map.setScene({
    units: settings.units,
    course: course(),
    hole: h,
    pin: currentPin(),
    player: player ?? teeSpot(h),
    target,
    mode: settings.mapMode,
    demoDrag: active.mode === "demo" && !roundEdit,
    liveGps: liveGpsOnHole(),
    gpsAccuracyM: liveGpsOnHole() ? (gps?.accuracy ?? 0) : 0,
    frameMode: viewOnly() || roundEdit || holeEdit || livePreviewTee() || swingsOf(active.holes[h.number - 1]).length === 0 ? "overview" : "approach",
    editShots: !viewOnly() && (roundEdit || holeEdit),
    tapShots: !viewOnly() && !placeFocus && !shotEditorOpen,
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
  map.setCaddieFocus(caddieCardOpen);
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

function defaultPlaceSpot(): LatLng {
  if (liveGpsOnHole() && gps) return { lat: gps.lat, lng: gps.lng };
  if (active) {
    const last = swingsOf(active.holes[active.currentHole - 1]).at(-1);
    if (last) return { ...(last.end ?? last.start) };
  }
  if (player) return { ...player };
  return { ...teeSpot() };
}

function placeYardageText(): string {
  if (!map || !active) return "";
  const at = map.getCenter();
  const pin = currentPin();
  const hole = holeData();
  const hs = active.holes[active.currentHole - 1];
  const last = swingsOf(hs).at(-1);
  const from = last ? last.start : teeSpot(hole);
  const fromLabel = last ? "from last" : "from tee";
  const unit = unitSuffix(settings.units);
  const traveled = yardsBetween(from, at);
  const fromText = traveled < 15 ? `${Math.max(1, Math.round(traveled * 3))} ft ${fromLabel}` : `${formatYards(traveled, settings.units)} ${unit} ${fromLabel}`;
  if (pointInPolygon(at, hole.greenPolygon)) {
    const feet = Math.max(1, Math.round(yardsBetween(at, pin) * 3));
    return `${fromText} · ${feet} ft to pin`;
  }
  const toPin = yardsBetween(at, pin);
  return `${fromText} · ${formatYards(toPin, settings.units)} ${unit} to pin`;
}

function placeConfirmHtml(): string {
  const club = userPickedClub ?? shotDraft.club ?? "";
  const lie = placeLie ?? "fairway";
  const clubs = bagClubs();
  return `<div class="place-confirm">
    <span id="place-yards">${esc(placeYardageText())}</span>
    <div class="place-clubs" role="group" aria-label="Club">
      ${clubs.map((item) => `<button type="button" class="${item.name === club ? "on" : ""}" data-place-club="${esc(item.name)}">${esc(item.name)}</button>`).join("")}
    </div>
    <div class="place-tools" role="group" aria-label="Lie">
      ${(["fairway", "rough", "sand", "recovery"] as Shot["lie"][]).map((item) => `<button type="button" class="${lie === item ? "on" : ""}" data-place-lie="${item}">${esc(liePillLabel(item))}</button>`).join("")}
    </div>
    <div class="place-confirm-row">
      <button data-act="cancel-place">Cancel</button>
      <button class="place-here" data-act="place-here">Place Shot</button>
    </div>
  </div>`;
}

function refreshPlaceConfirm(): void {
  const label = document.getElementById("place-yards");
  if (label) label.textContent = placeYardageText();
}

function onMapPlaceTap(at: LatLng): void {
  beginShotPlaceFocus(at);
}

function startManualPlace(club?: string | null): void {
  if (viewOnly()) return;
  if (club) {
    userPickedClub = club;
    shotDraft = chooseClub(shotDraft, club);
  }
  shotSheet = false;
  shotWaitMap = false;
  placeShot = true;
  placeFocus = true;
  placeFocusLive = false;
  placeLie = null;
  clubPicker = false;
  render();
}

function beginShotPlaceFocus(at: LatLng): void {
  if (viewOnly() || !map) return;
  placeFocus = true;
  placeShot = true;
  placeFocusLive = true;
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
    pane.querySelectorAll<HTMLElement>("[data-place-club]").forEach((el) => {
      el.addEventListener("click", () => {
        userPickedClub = el.dataset.placeClub || userPickedClub;
        shotDraft = chooseClub(shotDraft, userPickedClub || "7i");
        syncPlacePrompt();
      });
    });
    pane.querySelectorAll<HTMLElement>("[data-place-lie]").forEach((el) => {
      el.addEventListener("click", () => {
        placeLie = (el.dataset.placeLie as Shot["lie"]) || placeLie;
        syncPlacePrompt();
      });
    });
    return;
  }
}

function cancelPlaceShot(): void {
  placeShot = false;
  placeFocus = false;
  placeFocusLive = false;
  placeLie = null;
  shotWaitMap = false;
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

function refreshOffCourseChrome(): void {
  if (!active || screen !== "hole" || roundEdit || viewOnly()) return;
  const stack = document.querySelector<HTMLElement>(".bottom-left-stack");
  if (!stack) return;
  const chip = stack.querySelector<HTMLElement>(".offcourse-chip");
  if (livePreviewTee()) {
    if (!chip) stack.insertAdjacentHTML("afterbegin", `<span class="demo-chip offcourse-chip">Off-course</span>`);
    return;
  }
  chip?.remove();
}

function updateHoleHud(): void {
  if (!map || !active || screen !== "hole") return;
  const hud = map.hud();
  if (!hud) return;
  const units = settings.units;
  const hero = document.getElementById("hero-yards");
  if (hero) {
    const custom = Boolean(pinOverride) || yardsBetween(currentPin(), holeData().pin) > 2;
    const midYards = custom ? Math.round(yardsBetween(player ?? teeSpot(), currentPin())) : hud.middle;
    const playsValue = player ? playsYards(midYards, bearingDeg(player, currentPin()), player, currentPin()) : null;
    const plays = playsValue == null ? null : formatYards(playsValue, units);
    hero.innerHTML = `
      <div class="lbl">BACK</div><div class="bf">${formatYards(hud.back, units)}</div>
      <div class="mid-well"><div class="lbl">${custom ? "PIN" : "MID"}</div><div class="mid ${custom ? "pin" : ""}">${formatYards(midYards, units)}</div></div>
      <div class="lbl">FRONT</div><div class="bf">${formatYards(hud.front, units)}</div>
      ${plays ? `<div class="plays">PLAYS ${plays}</div>` : tournamentOn() ? "" : `<div class="plays gps-only">GPS ONLY</div>`}`;
  }
  const greenBtn = document.querySelector<HTMLElement>(".green-icon");
  if (greenBtn && active) {
    const hole = holeData();
    const pin = currentPin();
    const read = greenPinOffset(hole, pin);
    greenBtn.innerHTML = `${greenMiniHtml(hole, pin)}<span class="green-copy"><b>GREEN VIEW</b><em class="green-pin-read">${read.title} ↗</em><small class="green-pin-detail">${read.detail}</small></span>`;
  }
  const windStrip = document.getElementById("player-wind");
  if (windStrip) {
    const name = (profileById(profiles, active.profileId ?? menuProfileId)?.name ?? "DEFAULT").toUpperCase();
    const windBit = !tournamentOn() && wind && player
      ? `<span class="wind-chip">WIND ${Math.round(wind.speedMph)}${windArrow(wind.directionFromDeg, bearingDeg(player, currentPin()))}</span>`
      : "";
    windStrip.hidden = caddieCardOpen;
    windStrip.innerHTML = `<strong><i class="live-dot" aria-hidden="true"></i>${esc(name)}</strong>${windBit}`;
    windStrip.querySelector("[data-act=live-caddie]")?.addEventListener("click", () => {
      caddieCardOpen = true;
      render();
    });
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
            startManualPlace(club);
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
  refreshOffCourseChrome();
  const stale = liveGpsActive() && (gpsStale || (lastFixAt > 0 && Date.now() - lastFixAt > 5000));
  renderCompanion(hud, stale ? "yard-dim" : "");
  const warn = document.getElementById("gps-warn");
  if (warn) {
    if (!liveGpsActive()) warn.innerHTML = "";
    else if (gpsError && !liveFixFresh()) warn.innerHTML = `<div class="gps-warn">${esc(gpsError)}</div>`;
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
  const showPlays = telemetryOn();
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
      <span class="gps-pill">${viewOnly() ? "VIEW" : roundEdit || active.finishedAt ? "EDIT" : active.mode === "demo" || livePreviewTee() ? "PREVIEW" : gps ? "GPS" : "GPS …"}</span>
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
  const text = greenGpsNote || (gpsError && !liveFixFresh() ? gpsError : "") || (gpsStale && !liveFixFresh() ? "GPS fix is stale" : "");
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

function writeBenchmark(bench: SgBenchmark, round?: Round | null): void {
  const id = round?.profileId ?? active?.profileId ?? selectedProfileId();
  const profile = profileById(profiles, id);
  if (profile) profile.sgBenchmark = bench;
  else settings.sgBenchmark = bench;
}

function roundSettingsHtml(): string {
  if (!active) return "";
  const tees = course().teeSets;
  const activeTee = tee();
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
            <div class="sheet-line sheet-toggle">
              <div>
                <strong>Tournament Mode <em>USGA 4.3</em></strong>
                <span>On hides Plays-Like yardages, wind adjustments, and club suggestions. Off keeps Plays-Like, wind, and club suggestions active.</span>
              </div>
              <button class="switch ${tournamentOn() ? "on" : ""}" data-act="trn" aria-pressed="${tournamentOn()}" aria-label="Tournament Mode"><i></i></button>
            </div>
          </div>
        </div>
        <footer class="sheet-about">
          <div class="sheet-about-mark">${brandMarkHtml(48)}</div>
          <strong>Talon</strong>
          <span>v1.0.0</span>
          <p>4-Course Pack</p>
          <p>Spanos · Micke Grove · Swenson · Pala Mesa</p>
        </footer>
        <p class="viewport-readout" data-viewport-readout></p>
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
  const gear = app().querySelector<HTMLElement>(".live-bar [data-act=round-menu]");
  const openRoundMenu = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
    if (roundSheet) return;
    roundSheet = true;
    render();
  };
  gear?.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
  });
  gear?.addEventListener("click", openRoundMenu);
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
  app().querySelector("[data-act=set-pin]")?.addEventListener("click", () => openGreenView());
  app().querySelector("[data-act=live-caddie]")?.addEventListener("click", () => {
    caddieCardOpen = true;
    render();
  });
  app().querySelector("[data-act=close-caddie]")?.addEventListener("click", () => {
    caddieCardOpen = false;
    render();
  });
  app().querySelector("[data-act=compare-caddie]")?.addEventListener("click", () => {
    screen = "strategy";
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-caddie-aim]").forEach((el) => {
    el.addEventListener("click", () => {
      caddieAim = el.dataset.caddieAim === "flag" ? "flag" : "center";
      render();
    });
  });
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
    startManualPlace(userPickedClub);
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
  fillViewportReadout();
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
  app().querySelector(".round-sheet [data-act=trn]")?.addEventListener("click", () => {
    const next = !tournamentOn();
    settings.tournamentMode = next;
    settings.playsLike = !next;
    if (active) active.tournamentLegal = next;
    persist();
    render();
  });
  app().querySelector("[data-act=caddie]")?.addEventListener("click", () => switchHud());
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
  if (holeStrokes(hs) > 0) hs.counted = true;
  if (hs.putts > 0) hs.holed = true;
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
  if (!roundEdit && n !== active.currentHole && holeStrokes(hs) > 0) {
    hs.counted = true;
    if (hs.putts > 0 || hs.holed) hs.holed = true;
  }
  persist();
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
  caddieChoice = "";
  clearClubOverride();
  placeShot = false;
  placeFocus = false;
  placeFocusLive = false;
  placeLie = null;
  map?.cancelPlaceFocus();
  holePicker = false;
  player = active.mode === "demo" || roundEdit ? { ...teeSpot() } : player;
  seedCaddieTarget();
  render();
}

function logShot(club: string): void {
  if (viewOnly() || !active) return;
  if (liveGpsActive() && !liveFixUsable()) {
    toast("Waiting for GPS fix — tap map to place shot");
    return;
  }
  const liveAt = liveGpsOnHole() && gps ? { lat: gps.lat, lng: gps.lng } : null;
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
  undoDeleted = null;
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
  const swings = swingsOf(hs);
  const index = swings.findIndex((item) => item.id === shot.id);
  const landed = shot.distanceYards >= 1 || yardsBetween(shot.start, shot.end) >= 1;
  const toPin = yardsBetween(shot.start, currentPin());
  const pinLabel = toPin < 15 ? `${Math.max(1, Math.round(toPin * 3))} ft` : distText(toPin);
  if (!landed) {
    const prev = index > 0 ? swings[index - 1] : null;
    const from = prev ? prev.start : teeSpot(holeData(hs.number));
    const traveled = yardsBetween(from, shot.start);
    const fromLabel = prev ? "from last" : "from tee";
    const fromText = traveled < 15 ? `${Math.max(1, Math.round(traveled * 3))} ft ${fromLabel}` : `${distText(traveled)} ${fromLabel}`;
    return `${clubLabel(shot.club)} · ${fromText} · ${pinLabel} to pin`;
  }
  const length = shot.distanceYards > 0 ? shot.distanceYards : yardsBetween(shot.start, shot.end);
  const lengthLabel = length < 15 ? `${Math.max(1, Math.round(length * 3))} ft` : distText(length);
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
  return `<div class="shot-adjust-bar" role="toolbar" aria-label="Edit Shot">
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
    const at = hs.shots.findIndex((s) => s.id === selectedShotId);
    const removed = at >= 0 ? hs.shots[at] : undefined;
    hs.shots = hs.shots.filter((s) => s.id !== selectedShotId);
    if (removed) undoDeleted = { hole: active.currentHole, at, shot: { ...removed, start: { ...removed.start }, end: { ...removed.end }, origin: removed.origin ? { ...removed.origin } : removed.origin } };
    closeShotAdjust(true);
    if (removed) toastUndo(`${clubLabel(removed.club)} deleted`);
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
  const shown = yards < 15 ? `${Math.max(1, Math.round(yards * 3))} ft` : distText(yards);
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
  if (liveGpsOnHole() && gps) return { lat: gps.lat, lng: gps.lng };
  if (livePreviewTee()) return { ...teeSpot() };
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
  const button = app().querySelector<HTMLElement>("[data-act=gps-putt]");
  if (button) button.style.width = "";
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
        <div class="live-hole"><strong>GREEN VIEW</strong><span>PAR ${h.par}</span></div>
        <button class="score-pill ${tone}" data-act="scorecard" aria-label="Open scorecard">${formatRel(rel)}</button>
      </header>
      <div class="hero-yards" id="hero-yards"></div>
      <div id="green-gps-note" class="gps-warn" hidden></div>
      ${viewOnly() ? "" : `<button class="set-pin" data-act="set-pin" aria-label="Set Pin"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M7.2 21V3.6" stroke="#C6F932" stroke-width="2.1" stroke-linecap="round"/><path d="M8.4 4.2h10.2l-2.5 3.7 2.5 3.7H8.4z" fill="#C6F932"/></svg><span>Set Pin</span></button>
      <div class="green-dock v19">
        <button data-act="gps-putt">GPS PUTT</button>
        <div class="putt-stepper">
          <button data-act="putt-minus" aria-label="Fewer putts">−</button>
          <strong>PUTTS ${putts}</strong>
          <button data-act="putt-plus" aria-label="More putts">+</button>
        </div>
      </div>`}
    </div>`;
  const canvas = document.getElementById("hole-canvas") as HTMLCanvasElement;
  map = mountHoleMap(canvas, {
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
  applyLivePlayer();
  syncGreen();
  paintGreenYards();
  paintGreenSg();
  refreshGreenGpsNote();
  maybeShowOffCourseNotice();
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
    units: settings.units,
    course: course(),
    hole: h,
    pin: currentPin(),
    player: liveGpsOnHole() && gps ? { lat: gps.lat, lng: gps.lng } : (livePreviewTee() ? teeSpot(h) : (player ?? teeSpot(h))),
    target: null,
    mode: settings.mapMode,
    demoDrag: false,
    view: "green",
    puttMarks: greenPutts,
    selectedPutt,
    approachTarget: approachTarget ?? h.greenCenter,
    liveGps: liveGpsOnHole(),
    gpsAccuracyM: liveGpsOnHole() ? (gps?.accuracy ?? 0) : 0,
    showApproach: !liveGpsOnHole() && !roundEdit,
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
  const lie = placeLie ?? (fromShotBar ? placedShotLie(at, hs) : detectLie(at, hole, course()));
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
    lieLocked: Boolean(placeLie),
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
  placeFocusLive = false;
  placeLie = null;
  shotWaitMap = false;
  clubPicker = false;
  clearClubOverride();
  map?.cancelPlaceFocus();
  undoDeleted = null;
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
    units: settings.units,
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
  const sg = strokesGainedRound(round, benchmarkFor(round));
  const played = round.holes.filter((h) => holeStrokes(h) > 0);
  const total = played.reduce((a, h) => a + holeStrokes(h), 0);
  const toPar = played.reduce((a, h) => a + holeStrokes(h) - h.par, 0);
  const parPlayed = played.reduce((a, h) => a + h.par, 0);
  const out = played.filter((h) => h.number <= 9).reduce((a, h) => a + holeStrokes(h), 0);
  const inn = played.filter((h) => h.number >= 10).reduce((a, h) => a + holeStrokes(h), 0);
  const mix = scoreMix(played);
  const clubs = clubPerformance(round);
  const bench = benchmarkLabel(benchmarkFor(round));
  const analytics = buildRoundAnalytics(round, c, benchmarkFor(round));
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
      <div class="summary-actions">
        <button class="watch-replay" data-act="replay">▶ Watch Shot Tracer Replay</button>
        <button class="watch-replay edit-round" data-act="edit-round">EDIT</button>
      </div>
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
          <svg class="tele-mini" viewBox="0 0 72 36" aria-hidden="true"><ellipse cx="36" cy="18" rx="22" ry="12" fill="rgba(198,249,50,0.08)" stroke="#C6F932" stroke-width="1.4"/><circle cx="36" cy="18" r="2" fill="#F8FAFC"/><circle cx="30" cy="16" r="2" fill="#C6F932"/><circle cx="42" cy="20" r="2" fill="#C6F932"/><circle cx="38" cy="14" r="2" fill="#F5B73B"/></svg>
        </button>
        <button class="tele-card" data-drill="putts" aria-label="Putting drill-down">
          <i class="tele-chevron" aria-hidden="true">›</i>
          <div class="tele-head"><span>PUTTS</span></div>
          <strong>${analytics.putts.total}</strong>
          <small>${esc(analytics.putts.perHole)} / hole</small>
          <small class="tele-miss">${esc(analytics.putts.perGir)} / GIR</small>
          <div class="hit-miss putt-mix" aria-hidden="true"><i class="hit" style="width:${analytics.putts.one + analytics.putts.two + analytics.putts.three ? Math.round((analytics.putts.one / (analytics.putts.one + analytics.putts.two + analytics.putts.three)) * 100) : 0}%"></i><i class="mid" style="width:${analytics.putts.one + analytics.putts.two + analytics.putts.three ? Math.round((analytics.putts.two / (analytics.putts.one + analytics.putts.two + analytics.putts.three)) * 100) : 0}%"></i><i class="miss" style="width:${analytics.putts.one + analytics.putts.two + analytics.putts.three ? Math.round((analytics.putts.three / (analytics.putts.one + analytics.putts.two + analytics.putts.three)) * 100) : 0}%"></i></div>
        </button>
        <button class="tele-card" data-drill="drive" aria-label="Average drive drill-down">
          <i class="tele-chevron" aria-hidden="true">›</i>
          <div class="tele-head"><span>AVG DRIVE</span></div>
          <strong>${esc(analytics.drive.avg)}</strong>
          <small>Smart ${esc(analytics.drive.smart)}</small>
          <small class="tele-miss">Long ${esc(analytics.drive.longest)}</small>
          <div class="drive-micro" aria-hidden="true"><i style="width:${analytics.drive.max ? Math.max(8, Math.round((analytics.drive.avgYards / analytics.drive.max) * 100)) : 0}%"></i></div>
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
          <span><em>OTT</em><b>VIEW ›</b></span>
          <span><em>APP</em><b>VIEW ›</b></span>
          <span><em>ARG</em><b>VIEW ›</b></span>
          <span class="putt-hot"><em>PUTT</em><b class="${sg.putt >= 0 ? "pos" : "neg"}">${signed(sg.putt)}</b></span>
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
          <span><i class="par"></i>Par</span>
          <span><i class="birdie"></i>Birdie</span>
          <span><i class="eagle"></i>Eagle+</span>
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
    if (!holeResultReady(hole)) continue;
    const label = holeScoreBadge(holeStrokes(hole), hole.par, true);
    if (label === "HOLE IN ONE" || label === "ALBATROSS" || label === "EAGLE") mix.eagle += 1;
    else if (label === "BIRDIE") mix.birdie += 1;
    else if (label === "PAR") mix.par += 1;
    else if (label === "BOGEY") mix.bogey += 1;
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
          return `<button class="hole-tile ${holeResultReady(h) ? holeShape(score, h.par) : ""}" data-hole="${h.number}" aria-label="Replay hole ${h.number}"><b>${score}</b><em>${h.number}</em></button>`;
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

function showShareFallback(text: string): void {
  document.querySelector(".share-fallback")?.remove();
  const wrap = document.createElement("div");
  wrap.className = "share-fallback";
  wrap.innerHTML = `<div class="share-fallback-card" role="dialog" aria-label="Round summary">
    <strong>Round summary</strong>
    <textarea readonly>${esc(text)}</textarea>
    <button type="button" class="profile-new" data-share-copy>Copy summary</button>
    <button type="button" class="profile-delete" data-share-close>Close</button>
  </div>`;
  document.body.appendChild(wrap);
  wrap.querySelector("[data-share-close]")?.addEventListener("click", () => wrap.remove());
  wrap.querySelector("[data-share-copy]")?.addEventListener("click", () => {
    const area = wrap.querySelector("textarea");
    area?.focus();
    area?.select();
    void navigator.clipboard?.writeText(text).then(() => toast("Summary copied")).catch(() => toast("Select the summary to copy it"));
  });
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
    showShareFallback(text);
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
    const text = `${c.displayName}\n${teeShortName(t)} Tees · ${total} (${formatRel(scoreToPar(round))})\nStrokes gained ${signed(sg.total)} vs ${benchmarkLabel(benchmarkFor(round))}`;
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
      writeBenchmark(el.dataset.bench as SgBenchmark, round);
      persist();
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
  const reel = buildHighlightReel(round, strokesGainedRound(round, benchmarkFor(round)).shots);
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
  const reel = buildHighlightReel(round, strokesGainedRound(round, benchmarkFor(round)).shots);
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
      writeBenchmark(el.dataset.bench as SgBenchmark, playbackRound);
      persist();
      keepScroll(".drill-body");
      render();
    });
  });
}

function bindPlotDots(): void {
  const round = playbackRound;
  if (!round || !plotExpand) return;
  const analytics = buildRoundAnalytics(round, getCourse(courses, round.courseId), benchmarkFor(round));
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
  const analytics = buildRoundAnalytics(playbackRound, getCourse(courses, playbackRound.courseId), benchmarkFor(playbackRound));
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
  const analytics = buildRoundAnalytics(round, getCourse(courses, round.courseId), benchmarkFor(round));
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
    sg: ["Strokes Gained", `vs ${benchmarkLabel(benchmarkFor(playbackRound))}`],
  } as const;
  const [title, sub] = titles[summarySheet ?? "fwy"];
  return `<div class="drill-scrim" data-act="drill-close"></div>
    <section class="drill-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="drill-drag" data-drill-drag>
        <div class="sheet-grab" aria-hidden="true"><i></i></div>
      </div>
      <div class="drill-head">
        <button class="drill-back" data-act="drill-close" aria-label="Back to round">‹ ROUND</button>
        <div class="drill-title"><strong>${esc(title)}</strong><span>${esc(sub)}</span></div>
        <button class="drill-done done-pill" data-act="drill-close" aria-label="Done">✕</button>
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
    `<text class="yard-label" x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="${anchor}" fill="#E8FFF8" stroke="#0A0B0D" stroke-width="3" paint-order="stroke" font-size="${font}" font-weight="800">${yards}</text>`;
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
      <text class="miss-label" x="${mark.right.toFixed(1)}" y="${labelY}" text-anchor="middle" fill="#FF5A6E" font-size="${missFont}" font-weight="800">${mark.yards}</text>`;
  }).join("") + `<text x="${layout.cx.toFixed(1)}" y="362" text-anchor="middle" fill="#94A3B8" font-size="9" font-weight="800" letter-spacing="0.08em">YD OFF CENTER</text>`;
  const placed = spreadFairwayDots(f.dots, layout, yFor, { minSep: expanded ? 22 : 15, labelGap: expanded ? 0 : 7 });
  const clusterHits = f.dots.filter((dot) => dot.side === "fairway");
  const clusterBox = clusterHits.length ? (() => {
    const avgYards = clusterHits.reduce((sum, dot) => sum + dot.yards, 0) / clusterHits.length;
    const avgOff = clusterHits.reduce((sum, dot) => sum + dot.lateralYards, 0) / clusterHits.length;
    const cx = layout.cx + avgOff * layout.offPx;
    const cy = yFor(avgYards);
    const labelX = Math.max(layout.cx - 52, Math.min(layout.cx + 52, cx));
    const labelY = Math.max(42, Math.min(300, cy - 4));
    return { x: labelX - 68, y: labelY - 12, w: 136, h: 16 };
  })() : null;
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
    if (clusterBox && hits(clusterBox)) return false;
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
    const fill = dot.side === "fairway" ? "#C6F932" : dot.side === "left" ? "#F5B73B" : "#FF5A6E";
    const labelX = holeLabels[index].x;
    const labelY = holeLabels[index].y;
    const tag = expanded ? "" : `<text class="plot-dot" data-plot="fwy" data-dot="${index}" x="${labelX.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="${mark.anchor}" fill="#F5F8FB" stroke="#0A0B0D" stroke-width="3" paint-order="stroke" font-size="9" font-weight="800">H${dot.hole}</text>`;
    const circle = `<circle class="plot-dot" data-plot="fwy" data-dot="${index}" cx="${mark.x.toFixed(1)}" cy="${mark.y.toFixed(1)}" r="${expanded ? 6.5 : 5.2}" fill="${fill}" stroke="#0A0B0D" stroke-width="1.2"/>`;
    return `${circle}${tag}`;
  }).join("");
  return `<svg class="fwy-plot" viewBox="0 0 400 378" style="--plot-aspect: 1.0582" role="img" aria-label="Fairway dispersion">
    <rect x="4" y="16" width="392" height="328" rx="22" fill="#102016"/>
    <path d="M4 16 H${(layout.cx - layout.stripHalf).toFixed(1)} V344 H4 Z" fill="#1a3324"/>
    <path d="M${(layout.cx + layout.stripHalf).toFixed(1)} 16 H396 V344 H${(layout.cx + layout.stripHalf).toFixed(1)} Z" fill="#1a3324"/>
    <path d="M${(layout.cx - layout.stripHalf + 6).toFixed(1)} 28 C${(layout.cx - layout.stripHalf).toFixed(1)} 120 ${(layout.cx - layout.stripHalf).toFixed(1)} 230 ${(layout.cx - layout.stripHalf + 8).toFixed(1)} 332 H${(layout.cx + layout.stripHalf - 8).toFixed(1)} C${(layout.cx + layout.stripHalf).toFixed(1)} 230 ${(layout.cx + layout.stripHalf).toFixed(1)} 120 ${(layout.cx + layout.stripHalf - 6).toFixed(1)} 28 Z" fill="#1f7a45"/>
    <rect x="${(layout.cx - 22).toFixed(1)}" y="324" width="44" height="16" rx="3" fill="#d6c39a"/>
    ${guides}
    ${arcs}
    ${fairwayClusterHtml(f, layout, yFor)}
    ${dots}
  </svg>`;
}

function fairwayClusterHtml(f: RoundAnalytics["fwy"], layout: { cx: number; offPx: number }, yFor: (yards: number) => number): string {
  const hits = f.dots.filter((dot) => dot.side === "fairway");
  if (!hits.length) return "";
  const avgYards = hits.reduce((sum, dot) => sum + dot.yards, 0) / hits.length;
  const avgOff = hits.reduce((sum, dot) => sum + dot.lateralYards, 0) / hits.length;
  const cx = layout.cx + avgOff * layout.offPx;
  const cy = yFor(avgYards);
  const labelX = Math.max(layout.cx - 52, Math.min(layout.cx + 52, cx));
  const labelY = Math.max(42, Math.min(300, cy - 4));
  return `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="52" ry="30" fill="rgba(198,249,50,0.08)" stroke="#C6F932" stroke-width="1.4" stroke-dasharray="5 4"/><text x="${labelX.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle" fill="#C6F932" stroke="#14301c" stroke-width="4" paint-order="stroke" font-size="11" font-weight="800">AVG CLUSTER · ${Math.round(avgYards)} YD</text>`;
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
    <circle cx="${layout.cx}" cy="${layout.cy}" r="${greenR.toFixed(1)}" fill="#0f3d2c" stroke="rgba(198,249,50,0.42)" stroke-width="1.4"/>
    ${ringHtml}
    <circle cx="${layout.cx}" cy="${layout.cy}" r="5.5" fill="#07140f" stroke="#d7efe6" stroke-width="1.2"/>
    <circle cx="${layout.cx}" cy="${layout.cy}" r="2.1" fill="#e8fff8"/>`;
}

function girPlotHtml(dots: RoundAnalytics["gir"]["dots"], expanded = false): string {
  const layout = girPlotLayout(dots, 108);
  const rings = [10, 20, 30].filter((ft) => ft < layout.greenFt - 1).map((ft) => ft * layout.ftPx);
  const placed = spreadRadialMarks(
    dots.map((dot) => girPlotPoint(dot, layout)),
    layout.cx,
    layout.cy,
    { minSep: expanded ? 22 : 18, ringsPx: rings, labelBand: 0, labelGap: 0, labelSep: 0 },
  );
  const dotR = expanded ? 6.5 : 5;
  const marks = dots.map((dot, index) => {
    const pt = placed[index];
    const yRaw = !dot.hit && dot.miss === "long" ? Math.max(pt.y, 40) : !dot.hit && dot.miss === "short" ? Math.min(pt.y, 372) : pt.y;
    const x = Math.min(286 - dotR, Math.max(74 + dotR, pt.x));
    const y = Math.min(372 - dotR, Math.max(28 + dotR, yRaw));
    return `<circle class="plot-dot" data-plot="gir" data-dot="${index}" data-hit="${dot.hit ? "1" : "0"}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${dotR}" fill="${dot.hit ? "#C6F932" : "#FF5A6E"}" stroke="#0A0B0D" stroke-width="1.2"/>`;
  }).join("");
  const hitProx = dots.filter((dot) => dot.hit).map((dot) => dot.proxFt);
  const avgProx = hitProx.length ? hitProx.reduce((sum, value) => sum + value, 0) / hitProx.length : null;
  const avgR = avgProx == null ? 0 : avgProx * layout.ftPx;
  const avgLabelY = avgProx == null ? layout.cy : Math.max(28, layout.cy - Math.max(10, avgR - 8));
  const avgRing = avgProx == null ? "" : `<circle cx="${layout.cx}" cy="${layout.cy}" r="${avgR.toFixed(1)}" fill="none" stroke="#C6F932" stroke-width="1.6" stroke-dasharray="5 4"/><text class="gir-avg-label" x="${layout.cx.toFixed(1)}" y="${avgLabelY.toFixed(1)}" text-anchor="middle" fill="#C6F932" stroke="#0A0B0D" stroke-width="3" paint-order="stroke" font-size="11" font-weight="800">${avgProx.toFixed(1)} FT AVG</text>`;
  const longN = dots.filter((dot) => dot.miss === "long").length;
  const shortN = dots.filter((dot) => dot.miss === "short").length;
  const leftN = dots.filter((dot) => dot.miss === "left").length;
  const rightN = dots.filter((dot) => dot.miss === "right").length;
  const primary = shortN >= longN && shortN >= leftN && shortN >= rightN && shortN > 0 ? " · PRIMARY MISS" : "";
  const missLabels = `<text x="${layout.cx}" y="16" text-anchor="middle" fill="#FF5A6E" font-size="11" font-weight="800">LONG (${longN})</text><text x="6" y="${layout.cy + 4}" fill="#FF5A6E" font-size="11" font-weight="800">L (${leftN})</text><text x="354" y="${layout.cy + 4}" text-anchor="end" fill="#FF5A6E" font-size="11" font-weight="800">R (${rightN})</text><text x="${layout.cx}" y="400" text-anchor="middle" fill="#FF5A6E" font-size="11" font-weight="800">SHORT (${shortN}${primary})</text>`;
  return `<svg class="gir-plot" viewBox="0 0 360 408" style="--plot-aspect: 0.8824" role="img" aria-label="GIR proximity">
    ${telemetryGreen(layout, layout.greenFt, [10, 20, 30], expanded)}
    ${avgRing}
    ${marks}
    ${missLabels}
  </svg>`;
}

function visibleLagLeaves(dots: RoundAnalytics["putts"]["lagLeaves"]): Array<RoundAnalytics["putts"]["lagLeaves"][number] & { sourceIndex: number }> {
  return dots.map((dot, sourceIndex) => ({ ...dot, sourceIndex })).filter((dot) => lagInBucket(dot.feet, lagBucket));
}

function lagPlotHtml(dots: RoundAnalytics["putts"]["lagLeaves"], expanded = false): string {
  const shown = visibleLagLeaves(dots);
  const chart = shown.map((dot, index) => lagLeaveChartPoint(dot, index));
  const layout = lagPlotLayout(chart);
  const greenFt = 164 / Math.max(0.01, layout.ftPx);
  const rings = [3, 6, 10].filter((ft) => ft < greenFt - 1).map((ft) => ft * layout.ftPx);
  const placed = spreadRadialMarks(
    chart.map((dot) => lagDotPx(dot, layout)),
    layout.cx,
    layout.cy,
    { minSep: expanded ? 16 : 14, ringsPx: rings, labelBand: expanded ? 18 : 14, labelGap: expanded ? 16 : 0, labelSep: expanded ? 18 : 14 },
  );
  const marks = shown.map((dot, index) => {
    const pt = placed[index];
    const fill = dot.made ? "#C6F932" : dot.feet >= 40 ? "#FF5A6E" : "#F5B73B";
    return `<circle class="plot-dot" data-plot="lag" data-dot="${dot.sourceIndex}" cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="${expanded ? 6.5 : 5}" fill="${fill}" stroke="#0A0B0D" stroke-width="1.2"/>`;
  }).join("");
  const tapR = 3 * layout.ftPx;
  const tapLabel = lagTapInLabel(layout, tapR, placed);
  return `<svg class="lag-plot" viewBox="0 0 360 392" style="--plot-aspect: 0.9184" role="img" aria-label="Putting lag leave">
    ${telemetryGreen(layout, greenFt, [3, 6, 10], expanded)}
    <circle cx="${layout.cx}" cy="${layout.cy}" r="${tapR.toFixed(1)}" fill="none" stroke="#C6F932" stroke-width="1.4" stroke-dasharray="4 3"/>
    <text x="${tapLabel.x.toFixed(1)}" y="${tapLabel.y.toFixed(1)}" text-anchor="${tapLabel.anchor}" fill="#C6F932" stroke="rgba(10,11,13,0.85)" stroke-width="3.5" paint-order="stroke" font-size="10" font-weight="800">3<tspan dx="4">FT</tspan><tspan dx="4">TAP-IN</tspan></text>
    ${marks}
  </svg>`;
}

function lagTapInLabel(
  layout: { cx: number; cy: number },
  tapR: number,
  placed: Array<{ x: number; y: number }>,
): { x: number; y: number; anchor: "start" | "end" } {
  const candidates: Array<{ x: number; y: number; anchor: "start" | "end" }> = [
    { x: layout.cx + tapR + 10, y: layout.cy - tapR - 12, anchor: "start" },
    { x: layout.cx - tapR - 10, y: layout.cy - tapR - 12, anchor: "end" },
    { x: layout.cx + tapR + 10, y: layout.cy + tapR + 18, anchor: "start" },
    { x: layout.cx - tapR - 10, y: layout.cy + tapR + 18, anchor: "end" },
  ];
  const scored = candidates.map((spot) => ({
    spot,
    gap: placed.length ? Math.min(...placed.map((pt) => Math.hypot(pt.x - spot.x, pt.y - spot.y))) : 99,
  }));
  scored.sort((a, b) => b.gap - a.gap);
  return scored[0]?.spot ?? candidates[0];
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
      <div><span>FAIRWAY %</span><strong class="volt">${f.holes ? `${f.pct}%` : "—"}</strong><small>${esc(f.hitFrac)}</small></div>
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
      <div class="mix-bar fwy-bar" aria-hidden="true"><i class="fwy-left" style="width:${f.leftPct}%"></i><i class="fwy-hit" style="width:${f.hitPct}%"></i><i class="fwy-right" style="width:${f.rightPct}%"></i></div>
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
      <div><span>GIR %</span><strong class="volt">${g.holes ? `${g.pct}%` : "—"}</strong><small>${esc(g.hitFrac)}</small></div>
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
      <div><span>PUTTS PER GIR</span><strong class="volt">${esc(p.perGir)}</strong><small>${p.girPutts} putts on ${p.girCount} GIRs</small></div>
      <div><span>TOTAL FEET MADE</span><strong>${esc(p.feetMade)}</strong><small>holed putts</small></div>
      <div><span>LONGEST MADE</span><strong>${esc(p.longest)}</strong><small>Championship make</small></div>
    </section>
    <section class="drill-card">
      <div class="putt-callout"><span>Avg 1st-Putt Distance <b>${esc(p.avgFirst)}</b></span><span class="sg-pill ${p.sgPutt >= 0 ? "pos" : "neg"}">${signedSg(p.sgPutt)} SG</span></div>
    </section>
    <section class="drill-card putt-count-card">
      <div class="drill-kicker">PUTT COUNT</div>
      <div class="stack-bar" aria-hidden="true">
        <i class="one" style="width:${(p.one / stackTotal) * 100}%"></i>
        <i class="two" style="width:${(p.two / stackTotal) * 100}%"></i>
        <i class="three" style="width:${(p.three / stackTotal) * 100}%"></i>
      </div>
      <div class="miss-readout">
        <div><b class="one">${p.one}</b><span>1-Putts</span></div>
        <div><b>${p.two}</b><span>2-Putts</span></div>
        <div><b class="three">${p.three}</b><span>3+ Putts</span></div>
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
      <div class="drill-kicker drive-kicker"><span>DRIVE DISTANCE</span><span class="drive-legend"><i class="fwy"></i>Fwy <i class="rgh"></i>Rough <i class="trb"></i>Trbl</span></div>
      <div class="drive-chart${d.rows.length > 6 ? " many" : ""}" data-drive-chart="${d.rows.length}">
        <div class="drive-avg-pill">AVG ${Math.round(d.avgYards)} YD</div>
        <div class="drive-yards">
          ${d.rows.map((r) => `<em>${yardLabel(r.yards)}</em>`).join("")}
        </div>
        <div class="drive-track" style="--avg:${avgFrac.toFixed(4)}">
          <div class="drive-avg"></div>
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
      ${d.rows.map((r) => `<div class="log-row drive-log"><span class="hole-badge">H${r.hole}</span><b class="club-code">${esc(r.club)}</b><div><strong>${Math.round(r.yards)} yd</strong><span class="${r.sg >= 0 ? "pos" : "neg"}">${signedSg(r.sg)} SG</span></div><span class="result-pill ${r.tone === "fairway" ? "hit" : r.tone === "hazard" ? "miss" : "left"}">${esc(r.lie)}</span>${replayBtn(r.shotId, `HOLE ${r.hole} · DRIVE`)}</div>`).join("") || `<p class="note">No drives</p>`}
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
        ${(["pga", "0", "5", "10", "15", "20"] as SgBenchmark[]).map((b) => `<button class="${benchmarkFor(playbackRound ?? active) === b ? "active" : ""}" data-bench="${b}">${b === "pga" ? "PGA" : b}</button>`).join("")}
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
  const sg = strokesGainedRound(round, benchmarkFor(round)).shots.find((s) => s.shot.id === shot.id);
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
    units: settings.units,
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
  return distText(yards);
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

function holeResultName(score: number, par: number, saved = true): string {
  if (!saved) return "";
  if (saved && score === 1 && par === 3) return "HOLE IN ONE";
  const d = score - par;
  if (d <= -3) return "ALBATROSS";
  if (d === -2) return "EAGLE";
  if (d === -1) return "BIRDIE";
  if (d === 0) return "PAR";
  if (d === 1) return "BOGEY";
  return "DOUBLE+";
}

function holeResultLabel(score: number, par: number, saved = true): string {
  const name = holeResultName(score, par, saved);
  return name ? `${name} · ${score}` : `${score}`;
}

function holeResultTone(score: number, par: number, saved = true): string {
  if (!saved) return "";
  if (score === 1 && par === 3) return "ace";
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
  badge.className = `tracer-badge stinger ${holeResultTone(holeStrokes(hs), hs.par, holeResultReady(hs))}`;
  const round = playbackRound;
  badge.innerHTML = round ? stingerHtml(round) : holeResultBadge(holeStrokes(hs), hs.par, holeResultReady(hs));
}

function holeResultBadge(score: number, par: number, saved = true): string {
  const tone = holeResultTone(score, par, saved);
  const celebrate = tone === "birdie" || tone === "eagle" || tone === "albatross" || tone === "ace";
  const sparkle = celebrate
    ? `<i class="spark s1"></i><i class="spark s2"></i><i class="spark s3"></i><i class="spark s4"></i><i class="spark s5"></i><i class="spark s6"></i>`
    : "";
  const name = holeResultName(score, par, saved);
  return `${sparkle}${name ? `<span class="score-name">${name}</span>` : ""}<strong>${score}</strong>`;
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

function shotTelemetryHtml(round: Round): string {
  const hs = round.holes[tracerHole - 1];
  const index = Math.min(tracerShot, Math.max(0, tracerShots.length - 1));
  const shot = tracerShots[index];
  const swingIndex = tracerShots.slice(0, index + 1).filter((item) => !item.putt).length - 1;
  const swing = shot?.putt ? null : swingsOf(hs)[Math.max(0, swingIndex)];
  const club = shot?.putt ? "PT" : swing?.club || shot?.label || "—";
  const carry = shot?.putt ? Math.round(shot.yards) : swing ? Math.round(swing.distanceYards) : 0;
  const total = shot?.putt ? carry : swing ? Math.round(swing.distanceYards) : 0;
  const leave = shot?.putt
    ? puttFeetFromPin(hs.pin, shot.end)
    : swing
      ? Math.max(0, Math.round(swing.startToPin - swing.distanceYards))
      : 0;
  const sgRows = strokesGainedForHole(hs, benchmarkFor(round));
  const sg = sgRows[Math.min(index, Math.max(0, sgRows.length - 1))]?.sg ?? null;
  const sgBit = sg == null ? "" : `<span class="${sg >= 0 ? "volt" : "coral"}">SG ${sg >= 0 ? "+" : ""}${sg.toFixed(2)}</span>`;
  const shotNo = shot?.putt ? shot.label.replace(/\D/g, "") || String(index + 1) : String(Math.max(1, swingIndex + 1));
  return `<span>${shot?.putt ? "PUTT" : "SHOT"} ${shotNo}</span><strong>${esc(club)}</strong><span>${carry || "—"} / ${total || "—"}</span><span>LEAVE ${shot ? leave : "—"}</span>${sgBit}`;
}

function tracerCaption(round: Round): string {
  const hs = round.holes[tracerHole - 1];
  if (!tracerShots.length) return "No shots on this hole";
  if (tracerPhase === "badge" || tracerPhase === "done") {
    return holeResultLabel(holeStrokes(hs), hs.par, holeResultReady(hs));
  }
  if (tracerPhase === "overview") return `Hole ${tracerHole} · overview`;
  if (tracerPhase === "zoom" || tracerPhase === "reveal") {
    const putt = tracerShots.find((item, index) => index >= tracerShot && item.putt);
    if (putt) return `Putt ${putt.label.slice(1)} · ${putt.yardsLabel}`;
  }
  const shot = tracerShots[Math.min(tracerShot, tracerShots.length - 1)];
  if (!shot) return holeResultLabel(holeStrokes(hs), hs.par, holeResultReady(hs));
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
  tracerPhase = !tracerShots.length ? "done" : "overview";
  const reduceMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  tracerHold = (reduceMotion ? 300 : 2200) / replaySpeed;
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
  app().innerHTML = `
    <div class="tracer-screen hole-enter" data-hole="${tracerHole}">
      <canvas id="hole-canvas" aria-label="Shot tracer replay"></canvas>
      <header class="tracer-top">
        <div class="tracer-hole-nav">
          <button class="hole-step" data-act="tracer-prev" aria-label="Previous hole">‹</button>
          <button class="tracer-hole" data-act="tracer-holes" aria-label="Choose hole">HOLE ${tracerHole}</button>
          <button class="hole-step" data-act="tracer-next" aria-label="Next hole">›</button>
        </div>
        <div class="tracer-meta">PAR ${hs.par} · ${holeYardage(hole, round.teeId)}y</div>
        <div class="score-gold" id="tracer-score">${tracerScoreText(round)}</div>
        <button class="tracer-exit" data-act="tracer-exit" aria-label="Exit replay">✕</button>
      </header>
      <div class="shot-telemetry" id="shot-telemetry">${shotTelemetryHtml(round)}</div>
      <div class="tracer-badge stinger ${holeResultTone(holeStrokes(hs), hs.par, holeResultReady(hs))}" id="tracer-badge" ${tracerPhase === "badge" ? "" : "hidden"}>${stingerHtml(round)}</div>
      <div class="up-next" id="up-next" ${tracerPhase === "next" ? "" : "hidden"}>${upNextHtml(round)}</div>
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
    units: settings.units,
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
  if (holeBtn) holeBtn.textContent = `HOLE ${tracerHole}`;
  const telemetry = document.getElementById("shot-telemetry");
  if (telemetry) telemetry.innerHTML = shotTelemetryHtml(round);
  const meta = screenEl.querySelector(".tracer-meta");
  if (meta) meta.textContent = `PAR ${hs.par} · ${holeYardage(hole, round.teeId)}y`;
  const badge = document.getElementById("tracer-badge");
  if (badge) {
    syncTracerBadge(badge, hs);
    badge.hidden = tracerPhase !== "badge";
    const nextCard = document.getElementById("up-next");
    if (nextCard && round) {
      nextCard.innerHTML = upNextHtml(round);
      nextCard.hidden = tracerPhase !== "next";
    }
    screenEl.classList.remove("hole-enter");
    void screenEl.offsetWidth;
    screenEl.classList.add("hole-enter");
  }
  const frame = tracerFramePad();
  map.setScene({
    units: settings.units,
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
    replaySpeed = replaySpeed === 1 ? 1.5 : replaySpeed === 1.5 ? 2 : 1;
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
  const telemetry = document.getElementById("shot-telemetry");
  if (telemetry) telemetry.innerHTML = shotTelemetryHtml(round);
  const score = document.getElementById("tracer-score");
  if (score) score.textContent = tracerScoreText(round);
  const badge = document.getElementById("tracer-badge");
  if (badge) {
    const hs = round.holes[tracerHole - 1];
    syncTracerBadge(badge, hs);
    badge.hidden = tracerPhase !== "badge";
    const upNext = document.getElementById("up-next");
    if (upNext) upNext.hidden = tracerPhase !== "next";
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
        tracerHold = stingerHoldMs(round) / replaySpeed;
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
      if (tracerPhase === "badge") tracerHold = stingerHoldMs(round) / replaySpeed;
    }
    return;
  }
  if (tracerPhase === "badge") {
    tracerHold -= dt;
    if (tracerHold <= 0) {
      const next = nextPlayedHole(round, tracerHole);
      if (next) {
        tracerPhase = "next";
        tracerHold = 2800 / replaySpeed;
      } else {
        tracerPhase = "done";
        tracerPlaying = false;
      }
    }
    return;
  }
  if (tracerPhase === "next") {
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
  toastTimer = window.setTimeout(() => {
    el.remove();
    undoDeleted = null;
  }, 4000);
}

function undoLastShot(): void {
  if (active && undoDeleted) {
    const hs = active.holes[undoDeleted.hole - 1];
    if (hs && !hs.shots.some((shot) => shot.id === undoDeleted!.shot.id)) {
      hs.shots.splice(Math.min(undoDeleted.at, hs.shots.length), 0, { ...undoDeleted.shot, start: { ...undoDeleted.shot.start }, end: { ...undoDeleted.shot.end }, origin: undoDeleted.shot.origin ? { ...undoDeleted.shot.origin } : undoDeleted.shot.origin });
      renumberHole(hs);
    }
    undoDeleted = null;
    undoShot = null;
    document.querySelector(".toast")?.remove();
    persist();
    render();
    return;
  }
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
  refreshGpsFix();
  shotSheet = true;
  shotWaitMap = false;
  planOpen = false;
  const gpsReady = !liveGpsActive() || liveFixUsable();
  shotGpsFallback = liveGpsActive() && !gpsReady;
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
      <p class="shot-hint">Tap a club to log at GPS · Tap Map to place the shot by moving the map</p>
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
        startManualPlace(shotDraft.club);
        return;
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
        undoDeleted = null;
        shotSheet = false;
        render();
        toastUndo("Putt logged");
        return;
      }
      shotDraft = chooseClub(shotDraft, club);
      if (shotDraft.source === "gps") {
        if (liveGpsActive() && !liveFixUsable()) {
          shotDraft = chooseSource(shotDraft, "map");
          startManualPlace(club);
          return;
        }
        logShot(club);
        return;
      }
      startManualPlace(club);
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
  const resultReady = holeResultReady(hs) || Boolean(active.finishedAt);
  const badge = holeScoreBadge(card.strokes, hs.par, resultReady);
  const yards = holeYardage(holeData(), active.teeId);
  return `<div class="score-scrim" data-act="close-score"></div>
    <section class="hole-score-sheet" role="dialog" aria-label="Hole Score">
      <div class="sheet-grabber" data-score-drag aria-hidden="true"></div>
      <div class="plan-head score-head"><div class="score-title"><strong>Hole ${hs.number} · Par ${hs.par}</strong><span>${distText(yards)} · Score entry</span></div><button class="sheet-done done-pill" data-act="close-score">Done</button></div>
      <div class="score-fields">
      <div class="score-card">
        <div class="lbl">STROKES ${badge ? `<span class="score-badge">${badge}</span>` : `<span class="score-badge">${card.strokes} ${card.strokes === 1 ? "stroke" : "strokes"}</span>`}</div>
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

function openBookList(from: "setup" | "round" | "start"): void {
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
  app().querySelector("[data-act=profiles]")?.addEventListener("click", () => openProfiles("hole"));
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
  if (screen === "scout") return false;
  return screen === "hole" && !holeScoreOpen && !planOpen && !caddieCardOpen && Boolean(target);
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
    const yards = distNum(pinYards(origin, pin.at));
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
    const toPin = distNum(yardsBetween(pin.at, greenAt));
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
    const pinObstacles = pinOrder.map((other) => {
      const at = projected.find((item) => item.id === other.id);
      return { x: (at?.x ?? 0) - 8, y: (at?.y ?? 0) - 8, w: 16, h: 16 };
    });
    const place = placePinCard({
      dotX: pt.x,
      dotY: pt.y,
      screenW: width,
      screenH: height,
      pillW,
      pillH,
      side: sides[pin.id] ?? "right",
      obstacles: [...obstacles, ...pinObstacles, ...placedCards],
      gap: 16,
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
  paintScoutPinMenu(host);
  syncScoutZoomButton(host);
}

function paintAimCard(host: HTMLElement, aim: LatLng, toGreen: number, toTarget: number): void {
  if (!map) return;
  const card = ensureOverlay(host, ".aim-card", "aim-card");
  const scoutCard = screen === "scout";
  const greenLabel = formatYards(toGreen, settings.units);
  const targetLabel = formatYards(toTarget, settings.units);
  const aimPin = screen === "scout" ? scoutHoleData().pin : currentPin();
  const aimFrom = screen === "scout" ? pinOrigin() : player;
  const showPlays = screen !== "scout" && telemetryOn();
  const playsPinValue = showPlays ? playsYards(toGreen, bearingDeg(aim, aimPin), aim, aimPin) : null;
  const playsTargetValue = showPlays && aimFrom
    ? playsYards(toTarget, bearingDeg(aimFrom, aim), aimFrom, aim)
    : null;
  const playsPin = playsPinValue == null ? null : formatYards(playsPinValue, settings.units);
  const playsTarget = playsTargetValue == null ? null : formatYards(playsTargetValue, settings.units);
  const pinPlays = playsPin != null ? `<em>PLY ${playsPin}</em>` : "";
  const targetPlays = playsTarget != null ? `<em>PLY ${playsTarget}</em>` : "";
  const carryClub = screen === "hole" ? suggestedClubNow() : "";
  const carryChip = carryClub ? `<b class="carry-chip">${esc(carryClub)} · CARRY</b>` : "";
  const html = `<div class="aim-top"><span class="aim-k">TO PIN</span><div class="aim-num"><strong>${greenLabel}</strong>${pinPlays}</div></div><i></i><div class="aim-bot"><span class="aim-k">TARGET</span><div class="aim-num"><strong>${targetLabel}</strong>${targetPlays}${carryChip}</div></div>`;
  if (card.innerHTML !== html) card.innerHTML = html;
  if (screen === "hole" && card.dataset.caddieBound !== "1") {
    card.dataset.caddieBound = "1";
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", "Open Live Caddie");
    card.addEventListener("click", () => {
      if (screen !== "hole" || caddieCardOpen) return;
      caddieCardOpen = true;
      render();
    });
  }
  const canvas = host.querySelector("canvas");
  const dragging = canvas?.dataset.targetDrag === "1" || Boolean(map?.draggingTarget());
  card.classList.toggle("scout-aim", scoutCard);
  card.classList.toggle("dragging", scoutCard && dragging);
  card.style.left = "auto";
  card.style.right = "12px";
  card.style.transform = "none";
  if (screen === "hole") {
    const pinBtn = document.querySelector<HTMLElement>(".hole-set-pin");
    const hostRect = host.getBoundingClientRect();
    const pinBottom = pinBtn ? pinBtn.getBoundingClientRect().bottom - hostRect.top : 168;
    card.style.top = `${Math.round(pinBottom + 8)}px`;
  } else {
    card.style.top = "176px";
  }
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
      const onCard = node.classList.contains("chip");
      if (scoutEditId === id && onCard) {
        openScoutPinNote(id);
        return;
      }
      selectScoutPin(id);
    });
    node.addEventListener("pointerdown", (event) => {
      event.stopPropagation();
      startPinGesture(event, node.dataset.pin!, node.classList.contains("chip"));
    });
  });
}

function selectScoutPin(id: string): void {
  if (scoutPinMenu) saveScoutPinMenu();
  scoutEditId = id;
  scoutPinMenu = false;
  scoutPinNoteOpen = false;
  scoutComposer = null;
  scoutTool = "pin";
  scoutMenu = null;
  paintMapOverlays();
}

function openScoutPinNote(id: string): void {
  scoutEditId = id;
  scoutPinMenu = true;
  scoutTool = "pin";
  scoutMenu = null;
  paintMapOverlays();
}

function saveScoutPinMenu(): void {
  const book = activeBook();
  const pin = book?.pins.find((item) => item.id === scoutEditId);
  const note = document.querySelector<HTMLInputElement>("[data-pin-note]");
  if (!book || book.shared || !pin || !note) return;
  pin.note = note.value;
  book.updatedAt = Date.now();
  persist();
}

function releaseScoutPin(): void {
  if (!scoutEditId && !scoutPinMenu) return;
  saveScoutPinMenu();
  scoutPinMenu = false;
  scoutPinNoteOpen = false;
  scoutEditId = null;
  paintMapOverlays();
}

function paintScoutPinMenu(host: HTMLElement): void {
  const book = activeBook();
  const pin = scoutPinMenu && scoutEditId ? book?.pins.find((item) => item.id === scoutEditId) : undefined;
  const card = pin ? host.querySelector<HTMLElement>(`.book-pin[data-pin-id="${CSS.escape(pin.id)}"] .pill`) : null;
  if (!pin || !card || screen !== "scout") {
    host.querySelector(".pin-menu")?.remove();
    return;
  }
  const menu = ensureOverlay(host, ".pin-menu", "pin-menu");
  const locked = Boolean(book?.shared);
  const lock = locked ? " disabled" : "";
  const kindBtn = (kind: PinKind, label: string) =>
    `<button class="${pin.kind === kind ? "on " : ""}${kind}" data-pin-kind="${kind}"${lock}>${label}</button>`;
  const html = `<div class="pin-menu-kinds">${kindBtn("carry", "● Carry")}${kindBtn("layup", "● Layup")}${kindBtn("avoid", "◆ Avoid")}</div>
    ${scoutPinNoteOpen
      ? `<label class="pin-menu-note"><span>Add note</span><input data-pin-note value="${esc(pin.note)}"${lock} /></label>
        <button class="pin-menu-delete" data-act="delete-pin"${lock}>Delete Pin</button>`
      : `<button class="pin-menu-add" data-act="pin-add-note"${lock}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 20h4l10.5-10.5-4-4L4 16v4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M13.2 6.8l4 4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>Add note</button>`}`;
  if (menu.dataset.sig !== html) {
    menu.innerHTML = html;
    menu.dataset.sig = html;
    bindScoutPinMenu(menu);
    if (scoutPinNoteOpen) menu.querySelector<HTMLInputElement>("[data-pin-note]")?.focus();
  }
  const hostRect = host.getBoundingClientRect();
  const cardRect = card.getBoundingClientRect();
  const menuW = menu.offsetWidth || 248;
  const menuH = menu.offsetHeight || 96;
  let left = cardRect.left - hostRect.left;
  let top = cardRect.bottom - hostRect.top + 8;
  left = Math.max(8, Math.min(host.clientWidth - menuW - 8, left));
  if (top + menuH > host.clientHeight - 156) top = Math.max(8, cardRect.top - hostRect.top - menuH - 8);
  if (top < 165 && left + menuW > 400) left = Math.max(8, 400 - menuW - 8);
  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(top)}px`;
}

function bindScoutPinMenu(menu: HTMLElement): void {
  menu.addEventListener("pointerdown", (event) => event.stopPropagation());
  menu.querySelectorAll<HTMLElement>("[data-pin-kind]").forEach((el) => {
    el.addEventListener("click", (event) => {
      event.stopPropagation();
      const book = activeBook();
      const pin = book?.pins.find((item) => item.id === scoutEditId);
      if (!book || book.shared || !pin) return;
      pin.kind = el.dataset.pinKind as PinKind;
      book.updatedAt = Date.now();
      persist();
      menu.dataset.sig = "";
      paintMapOverlays();
    });
  });
  menu.querySelector("[data-act=pin-add-note]")?.addEventListener("click", (event) => {
    event.stopPropagation();
    scoutPinNoteOpen = true;
    menu.dataset.sig = "";
    paintMapOverlays();
  });
  menu.querySelector<HTMLInputElement>("[data-pin-note]")?.addEventListener("input", () => saveScoutPinMenu());
  menu.querySelector("[data-act=delete-pin]")?.addEventListener("click", (event) => {
    event.stopPropagation();
    deleteScoutPin();
  });
}

function deleteScoutPin(): void {
  const book = activeBook();
  if (!book || book.shared || !scoutEditId) return;
  book.pins = book.pins.filter((pin) => pin.id !== scoutEditId);
  scoutEditId = null;
  scoutPinMenu = false;
  scoutPinNoteOpen = false;
  book.updatedAt = Date.now();
  persist();
  paintMapOverlays();
  const nameEl = app().querySelector(".scout-bookname");
  if (nameEl) nameEl.innerHTML = `<span class="book-dot">●</span> ${esc(book.name)} · ${pinCount(book)} pins`;
}

function syncScoutZoomButton(host: HTMLElement): void {
  if (screen !== "scout") return;
  const btn = host.querySelector<HTMLElement>(".scout-zoom");
  if (!btn || !map) return;
  const camera = map.getCamera();
  const overview = scoutOverview;
  const zoomed = Boolean(overview && (camera.scale > overview.scale * 1.06 || yardsBetween(camera.center, overview.center) > 8));
  btn.hidden = !zoomed || Boolean(scoutComposer) || scoutGear;
  const card = host.querySelector<HTMLElement>(".aim-card");
  const hostRect = host.getBoundingClientRect();
  const below = card ? card.getBoundingClientRect().bottom - hostRect.top + 12 : 280;
  btn.style.top = `${Math.round(below)}px`;
  btn.style.right = "16px";
  btn.style.bottom = "auto";
}

let pinDragMoved = false;

function startPinGesture(event: PointerEvent, id: string, fromCard: boolean): void {
  if (!map || screen !== "scout") return;
  const book = activeBook();
  if (!book) return;
  const pin = book.pins.find((item) => item.id === id);
  if (!pin) return;
  const selected = scoutEditId === id && fromCard && !book.shared;
  pinDragMoved = false;
  const originX = event.clientX;
  const originY = event.clientY;
  let lastX = originX;
  let lastY = originY;
  const canvas0 = document.querySelector("canvas");
  const rect0 = canvas0?.getBoundingClientRect();
  const pinScreen = map.project(pin.at);
  const grabX = rect0 ? event.clientX - rect0.left - pinScreen.x : 0;
  const grabY = rect0 ? event.clientY - rect0.top - pinScreen.y : 0;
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
    pin.at = map.unproject(ev.clientX - rect.left - grabX, ev.clientY - rect.top - grabY);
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
  const roundCourse = booksFrom === "round" ? active?.courseId ?? prefs.courseId : booksFrom === "start" ? prefs.courseId : null;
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
    else if (booksFrom === "start") screen = "start";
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
      if (booksFrom === "start") {
        startBookId = book.id;
        startPrefs[prefs.courseId] = { ...(startPrefs[prefs.courseId] ?? {}), bookId: book.id };
        persist();
        screen = "start";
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
    if (booksFrom === "start" && book.courseId === prefs.courseId) {
      startBookId = book.id;
      startPrefs[prefs.courseId] = { ...(startPrefs[prefs.courseId] ?? {}), bookId: book.id };
      persist();
      screen = "start";
      render();
      return;
    }
    openScoutBook(book.id);
  });
  app().querySelector<HTMLInputElement>("[data-new-book-name]")?.focus();
}

function deleteYardageBook(id: string, redraw = true): void {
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
  if (redraw) render();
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
          <div class="start-kicker"><span>Tee Box</span><b>${esc(teeShortName(t))} · ${distNum(t.totalYardage).toLocaleString()} ${unitSuffix(settings.units)}</b></div>
          <div class="start-seg${c.teeSets.length > 4 ? " many" : ""}" role="group" aria-label="Tee box">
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
  app().querySelector("[data-act=yardage-book]")?.addEventListener("click", () => openBookList("start"));
  app().querySelector(".book-row.on")?.scrollIntoView({ block: "nearest" });
  app().querySelector("[data-act=profiles]")?.addEventListener("click", () => openProfiles("start"));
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
  scoutPinMenu = false;
  scoutPinNoteOpen = false;
  scoutMenu = null;
  scoutImportOpen = false;
  scoutSheet = "auto";
  scoutRefit = true;
  scoutOverview = null;
  screen = "scout";
  stopGps();
  render();
}

function scoutHoleWindow(hole: number): number[] {
  const start = Math.min(14, Math.max(1, hole - 2));
  return [0, 1, 2, 3, 4].map((offset) => start + offset);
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
  return scoutTool === "plan" || scoutTool === "books" || scoutMenu != null;
}

function scoutFrame(): { top: number; bottom: number } {
  const bar = document.querySelector<HTMLElement>(".scout-bar")?.getBoundingClientRect();
  const book = document.querySelector<HTMLElement>(".book-line")?.getBoundingClientRect();
  const card = document.querySelector<HTMLElement>(".scout-strategy-card")?.getBoundingClientRect();
  const holes = document.querySelector<HTMLElement>(".scout-holes")?.getBoundingClientRect();
  const top = Math.ceil(Math.max(bar?.bottom ?? 72, book?.bottom ?? 0) + 8);
  const chromeTop = card?.top ?? holes?.top ?? window.innerHeight - 168;
  const bottom = Math.ceil(window.innerHeight - chromeTop + 8);
  return { top: Math.max(84, top), bottom: Math.max(120, bottom) };
}

function applyScoutSheet(): void {
  const work = document.querySelector<HTMLElement>(".scout-work");
  if (!work || screen !== "scout" || !map) return;
  work.classList.toggle("expanded", scoutIsExpanded());
  requestAnimationFrame(() => {
    if (!map || screen !== "scout") return;
    const hole = scoutHoleData();
    const camera = map.getCamera();
    map.setScene({
    units: settings.units,
      course: course(),
      hole,
      pin: hole.pin,
      player: scoutTee(),
      target: scoutTarget,
      mode: settings.mapMode,
      demoDrag: false,
      fit: false,
      camera,
      frameTop: scoutFrame().top,
      frameBottom: scoutFrame().bottom,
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
      <div class="gear-card scout-pin-tools">
        <div class="lbl">PIN AT TARGET</div>
        <div class="scout-kinds">
          <button class="${scoutKind === "carry" ? "on carry" : ""}" data-kind="carry"><span class="kind-mark carry">●</span> Carry</button>
          <button class="${scoutKind === "layup" ? "on layup" : ""}" data-kind="layup"><span class="kind-mark layup">●</span> Layup</button>
          <button class="${scoutKind === "avoid" ? "on avoid" : ""}" data-kind="avoid"><span class="kind-mark avoid">◆</span> Avoid</button>
        </div>
        <button class="scout-drop" data-act="drop-pin">+ Drop Pin at Target</button>
        <button class="scout-plan" data-act="scout-plan">${PLAN_ICON}<span>Hole Plan</span>${holeHasNotes(book, scoutHole) ? `<i class="note-dot-flag" aria-hidden="true"></i>` : ""}</button>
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
        <button class="scout-exit" data-act="exit-scout" aria-label="Exit scout">‹</button>
        <div class="scout-stepper">
          <div class="scout-hole"><strong><i class="scout-live" aria-hidden="true"></i>SCOUT · HOLE ${scoutHole}</strong><span>PAR ${hole.par} · ${distNum(yards)} ${unitSuffix(settings.units).toUpperCase()} · HCP ${hole.handicap}</span></div>
        </div>
        <button data-act="gameplan">GAMEPLAN</button>
        <button class="tourn-pill ${tournamentOn() ? "on" : ""}" data-act="trn" aria-pressed="${tournamentOn()}">TOURN</button>
        <button class="scout-gear" data-act="scout-gear" aria-label="Caddie Scout Book menu">${GEAR}</button>
      </header>
      ${scoutStrategyHtml(hole)}
      <div class="book-line scout-bookname"><span class="book-dot">●</span> ${esc(book?.name || "No Caddie Scout Book")} · ${book ? pinCount(book) : 0} pins</div>
      <div class="hero-yards" id="scout-yards"></div>
      <button class="gps-recenter scout-zoom" data-act="scout-zoom" aria-label="Hole overview" hidden>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2 19.2 19 12 15.4 4.8 19z" fill="currentColor"/></svg>
      </button>
      <div class="scout-holes" role="tablist" aria-label="Scout holes">
        <button data-scout-hole="${Math.max(1, scoutHole - 1)}" aria-label="Previous scout hole">‹</button>
        ${scoutHoleWindow(scoutHole).map((n) => `<button class="${scoutHole === n ? "on" : ""}" data-scout-hole="${n}">H${n}</button>`).join("")}
        <button data-scout-hole="${Math.min(18, scoutHole + 1)}" aria-label="Next scout hole">›</button>
      </div>
      ${scoutComposer ? scoutComposerHtml() : ""}
      ${scoutGear && scoutMenu === "sheet" ? pinSheetScreenHtml() : scoutGear ? scoutGearHtml() : ""}
    </div>`;
  updateScoutYards();
  const canvas = document.getElementById("hole-canvas") as HTMLCanvasElement;
  map = mountHoleMap(canvas, {
    canvas,
    onView: () => paintMapOverlays(),
    onChange: () => {
      const next = map?.getTarget();
      if (next) {
        scoutTarget = next;
        scoutTargetHole = scoutHole;
      }
      paintMapOverlays();
      syncScoutZoomButton(document.querySelector<HTMLElement>(".scout-screen") ?? document.body);
    },
  });
  map.resize();
  const tee = scoutTee();
  const camera = restoreCamera;
  restoreCamera = null;
  const frame = scoutFrame();
  map.setScene({
    units: settings.units,
    course: course(),
    hole,
    pin: hole.pin,
    player: tee,
    target: scoutTarget,
    mode: settings.mapMode,
    demoDrag: false,
    fit: !camera,
    camera: camera ?? undefined,
    fitAnchor: tee,
    frameTop: frame.top,
    frameBottom: frame.bottom,
    view: "hole",
    pinEdit: false,
    scoutTap: false,
    placeHold: false,
  });
  const scoutPlan = teeOptions(hole, tee, smartBag(), settings.sgBenchmark);
  const safePlan = scoutPlan[0];
  const attackPlan = scoutPlan[scoutPlan.length - 1] ?? safePlan;
  if (safePlan && attackPlan) {
    const bearing = bearingDeg(tee, hole.pin);
    map.setStrategyOverlay({
      origin: tee,
      safe: destination(tee, bearing, safePlan.yards / 1.0936133),
      attack: destination(tee, bearing + 8, attackPlan.yards / 1.0936133),
      pin: hole.pin,
      carryYards: holeMapped(hole) ? hole.bunkers.slice(0, 2).map((bunker) => Math.round(yardsBetween(tee, bunker.polygon[0] ?? hole.pin))) : [],
      throughYards: hole.par === 5 ? Math.round(safePlan.yards + 40) : null,
      safeClub: clubCode(safePlan.club),
      attackClub: clubCode(attackPlan.club),
      safeLeave: safePlan.leave,
      safeFwy: safePlan.fairwayPct,
      attackYards: attackPlan.yards,
      attackFwy: attackPlan.fairwayPct,
    });
  } else {
    map.setStrategyOverlay(null);
  }
  scoutCameraHole = scoutHole;
  if (!camera) scoutOverview = map.getCamera();
  paintMapOverlays();
  bindScout();
  map.invalidateSize({ animate: false, pan: false });
  requestAnimationFrame(() => {
    if (screen !== "scout" || !map) return;
    map.invalidateSize({ animate: false, pan: false });
    if (!camera) {
      const next = scoutFrame();
      map.setScene({
        units: settings.units,
        course: course(),
        hole: scoutHoleData(),
        pin: scoutHoleData().pin,
        player: scoutTee(),
        target: scoutTarget,
        mode: settings.mapMode,
        demoDrag: false,
        fit: true,
        fitAnchor: scoutTee(),
        frameTop: next.top,
        frameBottom: next.bottom,
        view: "hole",
        pinEdit: false,
        scoutTap: false,
        placeHold: false,
      });
      scoutOverview = map.getCamera();
      paintMapOverlays();
    }
  });
}

function updateScoutYards(): void {
  const box = document.getElementById("scout-yards");
  if (!box) return;
  const hole = scoutHoleData();
  const fmb = frontMiddleBack(scoutTee(), hole, hole.pin);
  const units = settings.units;
  box.innerHTML = `
    <div class="lbl">BACK</div><div class="bf">${formatYards(fmb.back, units)}</div>
    <div class="mid-well"><div class="lbl">MID</div><div class="mid">${formatYards(fmb.middle, units)}</div></div>
    <div class="lbl">FRONT</div><div class="bf">${formatYards(fmb.front, units)}</div>`;
}

function refreshScoutWork(): void {
  const book = activeBook();
  const nameEl = app().querySelector(".scout-bookname");
  if (nameEl) nameEl.innerHTML = `<span class="book-dot">●</span> ${esc(book?.name || "No Caddie Scout Book")} · ${book ? pinCount(book) : 0} pins`;
  if (screen === "scout" && (scoutComposer || scoutGear)) render();
}


function goScoutHole(next: number): void {
  saveScoutPlan();
  scoutHole = Math.min(18, Math.max(1, next));
  scoutMenu = null;
  scoutEditId = null;
  scoutPinMenu = false;
  scoutPinNoteOpen = false;
  scoutTarget = null;
  scoutTargetHole = 0;
  scoutRefit = true;
  scoutOverview = null;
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
    scoutExit = "ask";
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-scout-step]").forEach((el) => {
    el.addEventListener("click", () => goScoutHole(scoutHole + Number(el.dataset.scoutStep || 0)));
  });
  app().querySelectorAll<HTMLElement>("[data-scout-hole]").forEach((el) => {
    el.addEventListener("click", () => goScoutHole(Number(el.dataset.scoutHole || scoutHole)));
  });
  app().querySelector("[data-act=gameplan]")?.addEventListener("click", () => {
    screen = "gameplan";
    render();
  });
  app().querySelector("[data-act=trn]")?.addEventListener("click", () => {
    settings.tournamentMode = !settings.tournamentMode;
    if (active) active.tournamentLegal = settings.tournamentMode;
    saveSettings(settings);
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-strategy]").forEach((el) => {
    el.addEventListener("click", () => {
      scoutStrategy = el.dataset.strategy === "attack" ? "attack" : "safe";
      render();
    });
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
      app().querySelectorAll<HTMLElement>("[data-kind]").forEach((button) => {
        const kind = (button.dataset.kind as PinKind) || "carry";
        button.className = scoutKind === kind ? `on ${kind}` : "";
      });
    });
  });
  app().querySelector("[data-act=drop-pin]")?.addEventListener("click", () => saveScoutPinAtTarget());
  app().querySelector("[data-act=scout-zoom]")?.addEventListener("click", () => scoutZoomOverview());
  app().querySelector(".scout-screen")?.addEventListener("pointerdown", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest(".book-pin, .pin-menu, .scout-zoom")) return;
    if (scoutEditId || scoutPinMenu) releaseScoutPin();
  });
  bindScoutComposer();
  bindScoutGear();
}

function scoutZoomOverview(): void {
  if (!map || screen !== "scout") return;
  const hole = scoutHoleData();
  map.setScene({
    units: settings.units,
    course: course(),
    hole,
    pin: hole.pin,
    player: scoutTee(),
    target: scoutTarget,
    mode: settings.mapMode,
    demoDrag: false,
    fit: true,
    fitAnchor: scoutTee(),
    frameTop: scoutFrame().top,
    frameBottom: scoutFrame().bottom,
    view: "hole",
    pinEdit: false,
    scoutTap: false,
    placeHold: false,
  });
  scoutOverview = map.getCamera();
  scoutCameraHole = scoutHole;
  paintMapOverlays();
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
    saveScoutPlan();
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
  app().querySelector("[data-act=delete-pin]")?.addEventListener("click", () => deleteScoutPin());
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

function openProfiles(from: Screen): void {
  profilesFrom = from;
  profilePane = "list";
  profileEditId = null;
  profileFocus = null;
  profileFocusClub = null;
  screen = "profiles";
  render();
}

function selectedProfileId(): string | null {
  return startProfileId ?? menuProfileId;
}

function profileInitial(name: string): string {
  return (name.trim()[0] || "P").toUpperCase();
}

function clubShort(club: Club): string {
  if (club.name.trim().length <= 3) return club.name.trim();
  const shorts: Record<string, string> = {
    Driver: "Dr",
    "3 Wood": "3W",
    "5 Wood": "5W",
    "4 Iron": "4i",
    "4 Hybrid": "4H",
    "5 Iron": "5i",
    "6 Iron": "6i",
    "7 Iron": "7i",
    "8 Iron": "8i",
    "9 Iron": "9i",
    "Pitching Wedge": "PW",
    "Gap Wedge": "GW",
    "Sand Wedge": "SW",
    "Lob Wedge": "LW",
  };
  return shorts[clubTitle(club.name)] ?? clubMark(club.name);
}

function bagSummary(clubs: Club[]): string {
  const bag = visibleBag(clubs);
  if (!bag.length) return "No clubs yet";
  const driver = bag.find((club) => club.id === "dr") ?? bag[0];
  const iron = bag.find((club) => club.id === "7i") ?? bag[Math.min(1, bag.length - 1)];
  return `${bag.length} clubs · ${esc(clubShort(driver))} ${distNum(driver.carry)} · ${esc(clubShort(iron))} ${distNum(iron.carry)} ${unitSuffix(settings.units)}`;
}

function bagStrip(clubs: Club[]): string {
  const bag = visibleBag(clubs);
  const picks = ["dr", "5w", "7i", "pw", "sw"].map((id) => bag.find((club) => club.id === id)).filter((club): club is Club => Boolean(club));
  const shown = picks.length ? picks : bag.slice(0, 5);
  return shown.map((club) => `<span>${esc(clubShort(club))} ${distNum(club.carry)}</span>`).join("");
}

function clubBadgeClass(club: Club): string {
  return /^(pw|gw|sw|lw)$/i.test(club.id) || /wedge/i.test(club.name) || /wedge/i.test(clubTitle(club.name)) ? "profile-club-badge wedge" : "profile-club-badge";
}

function profileAvatarClass(index: number): string {
  return index % 2 === 1 ? "profile-avatar gold" : "profile-avatar";
}

function activeProfile(): PlayerProfile | null {
  return profiles.find((profile) => profile.id === profileEditId) ?? null;
}

function saveProfileName(profile: PlayerProfile, value: string): void {
  const name = value.trim().slice(0, 24);
  if (name) profile.name = name;
  persist();
}

function saveClubCarry(profile: PlayerProfile, clubId: string, value: string): boolean {
  const carry = carryFromInput(value);
  const club = profile.clubs.find((item) => item.id === clubId);
  if (!club || carry == null) {
    toast("Enter a carry greater than 0");
    return false;
  }
  club.carry = carry;
  persist();
  return true;
}

function profileFields(): HTMLElement[] {
  return [...app().querySelectorAll<HTMLElement>("[data-profile-field]")];
}

function appleTouchKeyboard(): boolean {
  return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

let profileKeyboardDismissedUntil = 0;

function profileKeyboardHeldClosed(): boolean {
  return Date.now() < profileKeyboardDismissedUntil;
}

function dismissProfileKeyboard(): void {
  profileKeyboardDismissedUntil = Date.now() + 700;
  commitProfileFocus();
  profileFocus = null;
  profileFocusClub = null;
  const activeNode = document.activeElement;
  if (activeNode instanceof HTMLElement) activeNode.blur();
  document.querySelector(".kb-accessory")?.remove();
}

function syncProfileAccessory(): void {
  document.querySelector(".kb-accessory")?.remove();
  if (screen !== "profiles" || !profileFocus || appleTouchKeyboard()) return;
  const bar = document.createElement("div");
  bar.className = "kb-accessory";
  const unit = settings.units === "meters" ? "meters" : "yards";
  const club = profileFocusClub ? activeProfile()?.clubs.find((item) => item.id === profileFocusClub) : null;
  const clubLabel = club ? clubTitle(club.name) : "club";
  const label = profileFocus === "carry" ? `Editing ${clubLabel} · carry in ${unit}` : profileFocus === "club" ? `Renaming ${clubLabel}` : "Editing player name";
  bar.innerHTML = `<span>${label}</span><button type="button" data-kb-step="-1" aria-label="Previous field">⌃</button><button type="button" data-kb-step="1" aria-label="Next field">⌄</button><button type="button" class="kb-done" data-kb-done>Done</button>`;
  document.body.appendChild(bar);
  const done = bar.querySelector<HTMLElement>("[data-kb-done]");
  done?.addEventListener("pointerdown", (event) => event.preventDefault());
  done?.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    dismissProfileKeyboard();
    render();
  });
  bar.querySelectorAll<HTMLElement>("[data-kb-step]").forEach((btn) => {
    btn.addEventListener("mousedown", (event) => event.preventDefault());
    btn.addEventListener("click", () => {
      const fields = profileFields();
      const current = profileFieldBeingEdited(fields);
      const index = current ? fields.indexOf(current) : -1;
      const next = index >= 0 ? fields[index + Number(btn.dataset.kbStep || 0)] : undefined;
      if (!next) return;
      if (current instanceof HTMLInputElement) commitProfileInput(current);
      next.focus();
    });
  });
}

function profileFieldBeingEdited(fields: HTMLElement[]): HTMLElement | undefined {
  const active = fields.find((field) => field === document.activeElement);
  if (active) return active;
  if (profileFocus === "carry" && profileFocusClub) {
    return fields.find((field) => field.getAttribute("data-carry") === profileFocusClub);
  }
  if (profileFocus === "club" && profileFocusClub) {
    return fields.find((field) => field.getAttribute("data-club-name") === profileFocusClub);
  }
  if (profileFocus === "new") return fields.find((field) => field.hasAttribute("data-new-profile-name"));
  if (profileFocus === "name") return fields.find((field) => field.hasAttribute("data-profile-name"));
  return undefined;
}

function commitProfileInput(input: HTMLInputElement): void {
  const profile = activeProfile();
  if (input.matches("[data-profile-name]") && profile) saveProfileName(profile, input.value);
  if (input.matches("[data-new-profile-name]")) profileNameDraft = input.value;
  if (input.matches("[data-carry]") && profile) saveClubCarry(profile, input.dataset.carry || "", input.value);
  if (input.matches("[data-club-name]") && profile) {
    const club = profile.clubs.find((item) => item.id === input.dataset.clubName);
    const name = input.value.trim().slice(0, 24);
    if (club && name) club.name = name;
    persist();
  }
}

function commitProfileFocus(): void {
  const focused = document.activeElement;
  if (focused instanceof HTMLInputElement && focused.matches("[data-profile-field]")) {
    commitProfileInput(focused);
    return;
  }
  app().querySelectorAll<HTMLInputElement>("[data-profile-field]").forEach((input) => commitProfileInput(input));
}

function bindProfileKeyboard(): void {
  app().querySelectorAll<HTMLInputElement>("[data-profile-field]").forEach((input) => {
    input.addEventListener("focus", () => {
      if (profileKeyboardHeldClosed()) {
        input.blur();
        return;
      }
      profileFocus = (input.dataset.profileField as typeof profileFocus) || null;
      profileFocusClub = input.dataset.carry || input.dataset.clubName || null;
      syncProfileAccessory();
    });
    if (input.matches("[data-carry]")) {
      input.addEventListener("input", () => {
        const next = sanitizeCarryDigits(input.value);
        if (input.value !== next) input.value = next;
      });
    }
    input.addEventListener("change", () => commitProfileInput(input));
    input.addEventListener("blur", () => commitProfileInput(input));
  });
}

function restoreProfileFocus(): void {
  if (profileKeyboardHeldClosed() || !profileFocus) {
    syncProfileAccessory();
    return;
  }
  const selector = profileFocus === "carry" && profileFocusClub
    ? `[data-carry="${CSS.escape(profileFocusClub)}"]`
    : profileFocus === "club" && profileFocusClub
      ? `[data-club-name="${CSS.escape(profileFocusClub)}"]`
      : profileFocus === "new"
        ? "[data-new-profile-name]"
        : "[data-profile-name]";
  const input = app().querySelector<HTMLInputElement>(selector);
  input?.focus();
  syncProfileAccessory();
}

function bindBagDrag(profile: PlayerProfile): void {
  const list = app().querySelector<HTMLElement>(".profile-bag-list");
  if (!list) return;
  const rowsOf = () => [...list.querySelectorAll<HTMLElement>("[data-edit-club]")];
  const begin = (row: HTMLElement, event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const activeNode = document.activeElement;
    if (activeNode instanceof HTMLElement) activeNode.blur();
    const pointerId = event.pointerId;
    const startY = event.clientY;
    const box = row.getBoundingClientRect();
    const grabOffset = event.clientY - box.top;
    const originNext = row.nextElementSibling;
    const placeholder = document.createElement("div");
    placeholder.className = "profile-drag-slot";
    placeholder.style.height = `${box.height}px`;
    row.after(placeholder);
    row.classList.add("dragging");
    list.classList.add("reordering");
    row.style.width = `${box.width}px`;
    row.style.left = `${box.left}px`;
    row.style.top = `${box.top}px`;
    const shiftRows = (clientY: number) => {
      const rows = rowsOf().filter((item) => item !== row);
      const before = new Map(rows.map((item) => [item, item.getBoundingClientRect().top]));
      let target: HTMLElement | null = null;
      for (const item of rows) {
        const rect = item.getBoundingClientRect();
        if (clientY < rect.top + rect.height / 2) {
          target = item;
          break;
        }
      }
      if (!target) list.appendChild(placeholder);
      else list.insertBefore(placeholder, target);
      for (const item of rows) {
        const delta = (before.get(item) ?? 0) - item.getBoundingClientRect().top;
        if (!delta) continue;
        item.style.transition = "none";
        item.style.transform = `translate3d(0, ${delta}px, 0)`;
        requestAnimationFrame(() => {
          item.style.transition = "transform 160ms ease";
          item.style.transform = "translate3d(0, 0, 0)";
        });
      }
      row.style.transform = `translate3d(0, ${clientY - grabOffset - box.top}px, 0) scale(1.03)`;
      void startY;
    };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      ev.preventDefault();
      shiftRows(ev.clientY);
    };
    const finish = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("blur", cancel);
      const slot = placeholder.getBoundingClientRect();
      row.style.transition = "transform 160ms ease, top 160ms ease";
      row.style.transform = `translate3d(0, ${slot.top - box.top}px, 0) scale(1)`;
      window.setTimeout(() => {
        placeholder.replaceWith(row);
        row.classList.remove("dragging");
        list.classList.remove("reordering");
        row.style.width = "";
        row.style.left = "";
        row.style.top = "";
        row.style.transform = "";
        row.style.transition = "";
        rowsOf().forEach((item) => { item.style.transform = ""; });
        const order = rowsOf().map((item) => item.dataset.editClub || "");
        const bag = visibleBag(profile.clubs);
        const byId = new Map(bag.map((club) => [club.id, club]));
        const next = order.map((clubId) => byId.get(clubId)).filter((club): club is NonNullable<typeof club> => Boolean(club));
        if (next.length !== bag.length || next.every((club, index) => club.id === bag[index].id)) return;
        const hidden = profile.clubs.filter((club) => !bag.some((item) => item.id === club.id));
        profile.clubs = [...next, ...hidden];
        persist();
        render();
      }, 170);
    };
    const cancel = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("blur", cancel);
      if (originNext && originNext.parentElement === list) list.insertBefore(row, originNext);
      else list.appendChild(row);
      placeholder.remove();
      row.classList.remove("dragging");
      list.classList.remove("reordering");
      row.style.cssText = "";
      rowsOf().forEach((item) => { item.style.transform = ""; item.style.transition = ""; });
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("blur", cancel);
    shiftRows(event.clientY);
  };
  rowsOf().forEach((row) => {
    row.addEventListener("pointerdown", (event) => {
      const target = event.target as HTMLElement;
      if (target.closest("input, .profile-remove")) return;
      const handle = target.closest("[data-drag-club]");
      if (handle) {
        begin(row, event);
        return;
      }
      const pointerId = event.pointerId;
      const originY = event.clientY;
      const arm = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        if (Math.abs(ev.clientY - originY) < 8) return;
        window.removeEventListener("pointermove", arm);
        window.removeEventListener("pointerup", disarm);
        window.removeEventListener("pointercancel", disarm);
        begin(row, ev);
      };
      const disarm = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        window.removeEventListener("pointermove", arm);
        window.removeEventListener("pointerup", disarm);
        window.removeEventListener("pointercancel", disarm);
      };
      window.addEventListener("pointermove", arm, { passive: false });
      window.addEventListener("pointerup", disarm);
      window.addEventListener("pointercancel", disarm);
    });
  });
}

function renderProfiles(): void {
  const profile = activeProfile();
  const selected = selectedProfileId();
  if (profilePane !== "list" && profilePane !== "new" && !profile) profilePane = "list";
  const unit = unitSuffix(settings.units);
  let body = "";
  if (profilePane === "list") {
    body = `
      <header class="profile-head">
        <button class="icon-btn" data-act="back" aria-label="Back">‹</button>
        <div class="profile-head-copy"><h1>Player Profiles</h1><p>Each player keeps their own bag</p></div>
      </header>
      <p class="profile-note">Optional. Rounds and Caddie Scout Books work with Default.</p>
      <div class="profile-scroll">
        <p class="profile-kicker">PLAYERS ${profiles.length}</p>
        ${profiles.map((item, index) => `
          <button class="profile-card-btn" data-open-profile="${esc(item.id)}">
            <span class="profile-card-top">
              <span class="${profileAvatarClass(index)}">${esc(profileInitial(item.name))}</span>
              <span class="profile-card-copy"><strong>${esc(item.name)}${selected === item.id ? `<span class="profile-selected">SELECTED</span>` : ""}</strong><small>${bagSummary(item.clubs)}</small></span>
              <span aria-hidden="true">›</span>
            </span>
            <span class="profile-strip">${bagStrip(item.clubs)}</span>
          </button>`).join("")}
        <div class="profile-default">
          <span class="profile-avatar muted">D</span>
          <span class="profile-card-copy"><strong>Default bag <span class="profile-built">BUILT-IN</span></strong><small>Used when no player is picked. Can't be edited.</small></span>
        </div>
      </div>
      <button class="profile-new" data-act="new-profile">+ New profile</button>`;
  } else if (profilePane === "new") {
    body = `
      <header class="profile-head">
        <button class="icon-btn" data-act="back" aria-label="Back">‹</button>
        <div class="profile-head-copy"><h1>New profile</h1><p>Name this player</p></div>
      </header>
      <div class="profile-scroll">
        <label class="profile-name-card"><span class="profile-avatar">N</span><span class="profile-card-copy"><small>PLAYER NAME</small><input class="profile-name-input" data-profile-field="new" data-new-profile-name maxlength="24" value="${esc(profileNameDraft)}" placeholder="Player name" /></span></label>
      </div>
      <button class="profile-new" data-act="create-profile">Create profile</button>`;
  } else if (profile && profilePane === "bag") {
    const bag = visibleBag(profile.clubs);
    body = `
      <header class="profile-head">
        <button class="icon-btn" data-act="back" aria-label="Back">‹</button>
        <div class="profile-head-copy"><h1>${esc(profile.name)}</h1><p>Player profile</p></div>
        <button class="profile-edit-bag" data-act="edit-bag">Edit bag</button>
      </header>
      <div class="profile-scroll">
        <div class="profile-name-card">
          <span class="profile-avatar">${esc(profileInitial(profile.name))}</span>
          <span class="profile-card-copy"><small>PLAYER NAME</small>${profileFocus === "name"
            ? `<input class="profile-name-input" data-profile-field="name" data-profile-name maxlength="24" value="${esc(profile.name)}" />`
            : `<strong>${esc(profile.name)} <button class="profile-pencil" data-act="rename-player" aria-label="Rename player">✎</button></strong>`}</span>
        </div>
        <p class="profile-kicker">STROKES GAINED BENCHMARK</p>
        <div class="sheet-bench-seg" role="group" aria-label="Strokes Gained Benchmark">
          ${(["pga", "0", "5", "10", "15", "20"] as SgBenchmark[])
            .map((b) => `<button class="${profileBenchmark(profile, settings.sgBenchmark) === b ? "active" : ""}" data-profile-bench="${b}">${b === "pga" ? "PGA" : b}</button>`)
            .join("")}
        </div>
        <p class="profile-kicker">BAG · ${bag.length} clubs</p>
        <div class="profile-bag-list">
          ${bag.map((club) => `
            <div class="profile-club-row">
              <span class="${clubBadgeClass(club)}">${esc(clubShort(club))}</span>
              <span>${esc(clubTitle(club.name))}</span>
              <span class="profile-carry">${distNum(club.carry)} ${unit}</span>
            </div>`).join("")}
        </div>
        <button class="profile-delete" data-act="delete-profile">Delete profile</button>
      </div>`;
  } else if (profile) {
    const bag = visibleBag(profile.clubs);
    body = `
      <header class="profile-head">
        <button class="icon-btn" data-act="back" aria-label="Back">‹</button>
        <div class="profile-head-copy"><h1>Edit bag</h1><p>${esc(profile.name)} · ${bag.length} clubs</p></div>
        <button class="profile-done" data-act="done-bag">Done</button>
      </header>
      <div class="profile-scroll">
        <p class="profile-note">Drag ≡ to reorder · tap a name to rename · − to remove</p>
        <div class="profile-bag-list">
          ${bag.map((club) => `
            <div class="profile-edit-row${profileFocusClub === club.id ? " on" : ""}" data-edit-club="${esc(club.id)}">
              <button class="profile-drag" data-drag-club="${esc(club.id)}" aria-label="Reorder ${esc(clubTitle(club.name))}">≡</button>
              <span class="${clubBadgeClass(club)}">${esc(clubShort(club))}</span>
              <input class="profile-club-name" data-profile-field="club" data-club-name="${esc(club.id)}" value="${esc(clubTitle(club.name))}" />
              <label class="profile-carry-edit"><input class="profile-carry-input" data-profile-field="carry" data-carry="${esc(club.id)}" inputmode="numeric" value="${distNum(club.carry)}" /><span>${unit}</span></label>
              <button class="profile-remove" data-remove-club="${esc(club.id)}" aria-label="Remove ${esc(clubTitle(club.name))}">−</button>
            </div>`).join("")}
        </div>
      </div>
      <button class="profile-add" data-act="add-club">+ Add club</button>`;
  }
  app().innerHTML = `<main class="screen profiles-screen">${body}</main>`;
  app().querySelector("[data-act=back]")?.addEventListener("click", () => goProfileBack());
  app().querySelectorAll<HTMLElement>("[data-open-profile]").forEach((el) => {
    el.addEventListener("click", () => {
      profileEditId = el.dataset.openProfile || null;
      profilePane = "bag";
      profileFocus = null;
      render();
    });
  });
  app().querySelector("[data-act=new-profile]")?.addEventListener("click", () => {
    profilePane = "new";
    profileNameDraft = "";
    profileFocus = "new";
    render();
  });
  app().querySelector("[data-act=create-profile]")?.addEventListener("click", () => {
    const name = app().querySelector<HTMLInputElement>("[data-new-profile-name]")?.value ?? profileNameDraft;
    if (!name.trim()) {
      toast("Name this player");
      profileFocus = "new";
      render();
      return;
    }
    const created = createProfile(name, profiles, settings.clubs);
    profiles.push(created);
    profileEditId = created.id;
    profilePane = "bag";
    profileFocus = null;
    persist();
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-profile-bench]").forEach((el) => {
    el.addEventListener("click", () => {
      if (!profile) return;
      profile.sgBenchmark = el.dataset.profileBench as SgBenchmark;
      persist();
      render();
    });
  });
  app().querySelector("[data-act=edit-bag]")?.addEventListener("click", () => {
    profileKeyboardDismissedUntil = 0;
    profilePane = "edit";
    profileFocus = null;
    render();
  });
  app().querySelector("[data-act=done-bag]")?.addEventListener("click", () => {
    commitProfileFocus();
    profilePane = "bag";
    profileFocus = null;
    render();
  });
  app().querySelector("[data-act=rename-player]")?.addEventListener("click", () => {
    profileFocus = "name";
    render();
  });
  app().querySelector(".profile-name-card")?.addEventListener("click", (event) => {
    if ((event.target as HTMLElement).closest("input, button")) return;
    if (profilePane !== "bag") return;
    profileFocus = "name";
    render();
  });
  app().querySelector("[data-act=add-club]")?.addEventListener("click", () => {
    if (!profile) return;
    const club = { id: `club-${Date.now().toString(36)}`, name: "Club", carry: 150 };
    profile.clubs = insertClubByCarry(profile.clubs, club);
    profileFocus = "club";
    profileFocusClub = club.id;
    persist();
    render();
    requestAnimationFrame(() => {
      app().querySelector<HTMLElement>(`[data-edit-club="${CSS.escape(club.id)}"]`)?.scrollIntoView({ block: "nearest" });
    });
  });
  app().querySelectorAll<HTMLElement>("[data-remove-club]").forEach((el) => {
    el.addEventListener("click", () => {
      if (!profile) return;
      profile.clubs = profile.clubs.filter((club) => club.id !== el.dataset.removeClub);
      persist();
      render();
    });
  });
  app().querySelector("[data-act=delete-profile]")?.addEventListener("click", () => {
    if (!profile) return;
    askConfirm({
      title: "Delete profile?",
      body: `${profile.name} and this bag will be removed from this device.`,
      action: "Delete profile",
      tone: "danger",
      onConfirm: () => {
        profiles = profiles.filter((item) => item.id !== profile.id);
        if (startProfileId === profile.id) startProfileId = null;
        if (menuProfileId === profile.id) rememberMenuProfile(null);
        if (roundsProfileFilter === profile.id) roundsProfileFilter = "all";
        profileEditId = null;
        profilePane = "list";
        persist();
        render();
      },
    });
  });
  if (profile && profilePane === "edit") bindBagDrag(profile);
  bindProfileKeyboard();
  restoreProfileFocus();
}

function goProfileBack(): void {
  commitProfileFocus();
  profileFocus = null;
  profileFocusClub = null;
  if (profilePane === "edit") {
    profilePane = "bag";
    render();
    return;
  }
  if (profilePane === "bag" || profilePane === "new") {
    profilePane = "list";
    profileEditId = null;
    render();
    return;
  }
  screen = profilesFrom;
  if (screen === "hole" && !(active && !active.finishedAt)) screen = "setup";
  render();
}

function menuRounds(): Round[] {
  return finishedRounds(rounds, menuGolferId());
}

function displayClubYards(club: string, fallback: number): number {
  const mode = loadClubDistanceMode();
  const manual = loadManualClubYards()[club];
  if (manual && manual > 0) return manual;
  if (mode === "manual") return fallback;
  const stat = clubPavg(rounds, club, {
    profileId: menuGolferId(),
    mode: mode === "all" ? "all" : "pavg",
    overrides: loadInclusionOverrides(),
  });
  return stat.pavg != null ? stat.pavg : fallback;
}

function clubYardsLabel(yards: number | null): string {
  if (yards == null || !Number.isFinite(yards)) return "—";
  return `${formatYards(yards, settings.units)} ${unitSuffix(settings.units)}`;
}

function caddieHeaderHtml(h: HoleData, hs: HoleScore): string {
  const from = player ?? teeSpot();
  const pin = currentPin();
  const gpsYards = Math.round(yardsBetween(from, pin));
  const bearing = bearingDeg(from, pin);
  const slope = telemetryOn() ? slopeBetween(from, pin) : null;
  const windDelta = telemetryOn() && wind ? Math.round(playsLikeYards(gpsYards, bearing, wind.speedMph, wind.directionFromDeg) - gpsYards) : null;
  const shot = swingsOf(hs).length + 1;
  const lie = (player ? detectLie(player, h, course()) : "tee").toUpperCase();
  const slopeBit = slope == null ? "" : `${slope >= 0 ? "+" : ""}${Math.round(slope)} YD SLOPE`;
  const windBit = windDelta == null ? "" : `${windDelta >= 0 ? "+" : ""}${windDelta} YD WIND`;
  const delta = [slopeBit, windBit].filter(Boolean).join(" · ") || "GPS ONLY";
  const pillOn = telemetryOn();
  const pillLabel = caddiePlaysPillLabel(tournamentOn(), settings.playsLike);
  return `<div class="caddie-hole-copy"><strong>HOLE ${h.number} · PAR ${hs.par}</strong><span>SHOT ${shot} · ${esc(lie)}</span></div>
    <div class="caddie-head-right">
      <button class="plays-on-pill${pillOn ? "" : " muted"}" data-act="live-caddie" aria-label="Live Caddie plays like">${esc(pillLabel)}</button>
      <span class="caddie-wind-delta">${esc(delta)}</span>
    </div>`;
}

function liveCaddieCardHtml(): string {
  if (!active) return "";
  const pin = currentPin();
  const from = player ?? teeSpot();
  const gpsYards = Math.round(yardsBetween(from, pin));
  const bearing = bearingDeg(from, pin);
  const playsValue = playsYards(gpsYards, bearing, from, pin);
  const plays = playsValue == null ? gpsYards : Math.round(playsValue);
  const slope = telemetryOn() ? slopeBetween(from, pin) : null;
  const windDelta = telemetryOn() && wind ? Math.round(playsLikeYards(gpsYards, bearing, wind.speedMph, wind.directionFromDeg) - gpsYards) : null;
  const club = caddieChoice || suggestedClubNow();
  const bag = bagClubs().find((item) => item.name === club);
  const pavg = displayClubYards(club, bag?.carry ?? plays);
  const slopeBit = slope == null ? "" : `<span>${slope >= 0 ? "+" : ""}${Math.round(slope)} YD SLOPE</span>`;
  const windBit = windDelta == null ? "" : `<span>${windDelta >= 0 ? "+" : ""}${windDelta} YD WIND</span>`;
  return `<aside class="live-caddie-card" role="dialog" aria-label="Live Caddie">
    <div class="caddie-card-head">
      <p class="eyebrow">LIVE CADDIE · OPTIMAL CALL</p>
      <button class="caddie-close" data-act="close-caddie" aria-label="Dismiss Live Caddie">×</button>
    </div>
    <div class="caddie-yards-row">
      <div><span>ACTUAL GPS ${formatYards(gpsYards, settings.units)} ${unitSuffix(settings.units).toUpperCase()}</span><strong>${formatYards(plays, settings.units)}</strong><small>${playsValue == null ? "GPS ONLY" : "PLAYS LIKE"}</small><div class="caddie-delta">${slopeBit}${windBit}</div></div>
      <div class="caddie-rec"><span>RECOMMENDED</span><strong>${esc(clubDisplay(club))}</strong><small>P-AVG ${formatYards(pavg, settings.units)}</small></div>
    </div>
    <div class="caddie-aim-toggle" role="group" aria-label="Aim target">
      <button class="${caddieAim === "center" ? "on" : ""}" data-caddie-aim="center">CENTER GREEN</button>
      <button class="${caddieAim === "flag" ? "on" : ""}" data-caddie-aim="flag">ATTACK FLAG</button>
      <button class="util" data-act="compare-caddie">COMPARE OPTIONS ›</button>
    </div>
  </aside>`;
}

function scoutStrategyHtml(hole: HoleData): string {
  const options = teeOptions(hole, scoutTee(), smartBag(), settings.sgBenchmark);
  if (!options.length) return "";
  const safe = options[0];
  const attack = options[options.length - 1] ?? safe;
  const pick = scoutStrategy === "attack" ? attack : safe;
  const pct = holeMapped(hole) && pick.fairwayPct != null ? `${pick.fairwayPct}% FWY` : "GPS LINE";
  const carry = Math.round(pick.yards);
  const risk = pick.hazardPct != null && pick.hazardPct >= 18 ? "⚠ NO MISS RIGHT" : "SAFE LINE";
  return `<aside class="scout-strategy-card">
    <i class="scout-grab" aria-hidden="true"></i>
    <div class="tac-top">
      <p class="eyebrow">OPTIMAL TEE PLAN</p>
      <div class="strategy-toggle">
        <button class="${scoutStrategy === "safe" ? "on" : ""}" data-strategy="safe">SAFE ${esc(clubCode(safe.club))}</button>
        <button class="${scoutStrategy === "attack" ? "on" : ""}" data-strategy="attack">ATTACK ${esc(clubCode(attack.club))}</button>
      </div>
    </div>
    <strong>${esc(clubDisplay(pick.club).toUpperCase())} · ${esc(pick.line.toUpperCase())}</strong>
    <span>${formatYards(pick.yards, settings.units)} → ${formatYards(pick.leave, settings.units)} IN · ${pct}</span>
    <div class="risk-pills"><em>${carry} YD CARRY</em><em class="${risk.startsWith("⚠") ? "warn" : ""}">${risk}</em></div>
    <p class="caddie-note">${esc(pick.note.replace(pick.club, clubDisplay(pick.club)))}</p>
  </aside>`;
}

function stingerHoldMs(round: Round): number {
  const hs = round.holes[tracerHole - 1];
  const rel = holeStrokes(hs) - hs.par;
  if (rel <= -2) return 3000;
  if (rel === -1) return 2620;
  return 2070;
}

function stingerHtml(round: Round): string {
  const hs = round.holes[tracerHole - 1];
  const score = holeStrokes(hs);
  const rel = score - hs.par;
  const name = rel <= -3 ? "ALBATROSS" : rel <= -2 ? "EAGLE" : rel === -1 ? "BIRDIE" : rel === 0 ? "PAR" : rel === 1 ? "BOGEY" : "DOUBLE+";
  const mark = rel <= -3 ? "−3" : rel <= -2 ? "−2" : rel === -1 ? "−1" : rel === 0 ? "E" : rel === 1 ? "+1" : `+${rel}`;
  const reset = rel >= 2 ? `<small>RESET ON NEXT TEE</small>` : "";
  return `<div class="stinger-emblem ${rel <= -2 ? "eagle" : rel === -1 ? "birdie" : rel === 0 ? "par" : "over"}"><b>${score}</b></div>
    <strong>${name} ${mark}</strong>
    <span>HOLE ${hs.number} · PAR ${hs.par}</span>${reset}`;
}

function upNextHtml(round: Round): string {
  const next = nextPlayedHole(round, tracerHole);
  if (!next) return "";
  const hole = getCourse(courses, round.courseId).holes[next - 1];
  const hs = round.holes[next - 1];
  return `<p>UP NEXT · MULTI-HOLE REPLAY</p><strong>HOLE ${next}</strong><span>PAR ${hs.par} · ${formatYards(holeYardage(hole, round.teeId), settings.units)} ${unitSuffix(settings.units).toUpperCase()}</span><i class="up-next-bar"><b></b></i>`;
}

function careerFilter(): CareerFilter {
  return loadCareerFilter(settings.sgBenchmark);
}

function renderCareer(): void {
  const filter = careerFilter();
  const history = menuRounds();
  const overview = careerOverview(history, filter, (id) => courses.find((course) => course.id === id));
  const mix = scoringMix(overview.rounds);
  const windows: CareerFilter["window"][] = ["L5", "L10", "L20", "SZN", "ALL"];
  const pane = careerPane;
  const title = pane === "overview" ? "CAREER TELEMETRY" : pane === "sg" ? "STROKES GAINED" : pane === "t2g" ? "TEE TO GREEN" : pane === "putt" ? "PUTTING" : "SMART BAG";
  app().innerHTML = `
    <main class="screen scroll career-screen">
      <header class="career-head">
        <button class="icon-btn" data-act="career-back" aria-label="Back">‹</button>
        <div><h1>${title}</h1><p>${overview.count} ${overview.count === 1 ? "ROUND" : "ROUNDS"} · ${filter.window} · vs ${esc(tierLabel(filter.benchmark))}</p></div>
      </header>
      <div class="career-filters" role="group" aria-label="Career window">
        ${windows.map((window) => `<button class="${filter.window === window ? "on" : ""}" data-window="${window}">${window}</button>`).join("")}
        <label class="bench-pick">vs <select data-career-bench>${(["pga", "0", "5", "10", "15", "20"] as SgBenchmark[]).map((tier) => `<option value="${tier}" ${filter.benchmark === tier ? "selected" : ""}>${tierLabel(tier)}</option>`).join("")}</select></label>
      </div>
      ${filter.courseId ? `<button class="course-filter-chip" data-act="clear-course">Course filter · clear</button>` : ""}
      ${overview.building ? `<p class="building-state">Play 3 rounds to see trends · ${history.length} logged</p>` : ""}
      ${pane === "overview" ? careerOverviewHtml(overview, mix, history) : pane === "sg" ? careerSgHtml(overview) : pane === "t2g" ? careerT2gHtml(overview) : pane === "putt" ? careerPuttHtml(overview) : careerBagHtml()}
    </main>`;
  bindCareer();
}

function careerOverviewHtml(overview: ReturnType<typeof careerOverview>, mix: ReturnType<typeof scoringMix>, history: Round[]): string {
  const pct = (n: number) => (mix.holes ? `${Math.round((n / mix.holes) * 100)}%` : "—");
  const scores = overview.rounds.map(roundScore);
  const bestScore = scores.length ? Math.min(...scores) : null;
  const focus = focusPriority(overview);
  const prior = priorWindowRounds();
  const priorSg = prior.length ? prior.reduce((sum, round) => sum + strokesGainedRound(round, careerFilter().benchmark).total, 0) / prior.length : null;
  const trend = overview.sgPerRound != null && priorSg != null ? overview.sgPerRound - priorSg : null;
  return `
    <section class="career-hero trajectory">
      <div><span>HANDICAP INDEX</span><strong>${overview.handicap == null ? "—" : overview.handicap.toFixed(1)}</strong><small>${overview.building ? "Needs 3 rounds" : "WHS-style"}</small></div>
      <div><span>SCORING AVG</span><strong>${overview.scoringAvg == null ? "—" : overview.scoringAvg.toFixed(1)}</strong><small>${overview.low == null ? "—" : `L10 · LOW ${overview.low}`}</small></div>
      <div><span>TOTAL SG/RD</span><strong class="${(overview.sgPerRound ?? 0) >= 0 ? "volt" : "coral"}">${overview.sgPerRound == null ? "—" : signed(overview.sgPerRound)}</strong><small>${trend == null ? (overview.building ? "Building" : "—") : `${trend >= 0 ? "↑" : "↓"} ${signed(trend)} TREND`}</small></div>
      ${overview.building ? "" : trendChart(overview.rounds)}
    </section>
    <section class="career-card">
      <h2>4-PILLAR STROKES GAINED · ${careerFilter().window}</h2>
      <p class="note">0.00 = ${esc(tierLabel(careerFilter().benchmark))}</p>
      ${pillarRow("Driving", overview.pillars.ott, "ott")}
      ${pillarRow("Approach", overview.pillars.app, "app")}
      ${pillarRow("Short Game", overview.pillars.arg, "arg")}
      ${pillarRow("Putting", overview.pillars.putt, "putt")}
    </section>
    <section class="career-card focus-card">
      <h2>▲ #1 FOCUS PRIORITY</h2>
      <strong>${esc(focus.title)}</strong>
      <p>${esc(focus.copy)}</p>
      <button class="focus-cta" data-act="career-focus">${esc(focus.action)}</button>
    </section>
    <section class="career-card">
      <h2>SCORING MIX &amp; PAR EFFICIENCY</h2>
      <div class="mix-bar" aria-hidden="true"><i class="eagle" style="width:${mix.holes ? (mix.eagle / mix.holes) * 100 : 0}%"></i><i class="birdie" style="width:${mix.holes ? (mix.birdie / mix.holes) * 100 : 0}%"></i><i class="par" style="width:${mix.holes ? (mix.par / mix.holes) * 100 : 0}%"></i><i class="bogey" style="width:${mix.holes ? (mix.bogey / mix.holes) * 100 : 0}%"></i><i class="dbl" style="width:${mix.holes ? (mix.dbl / mix.holes) * 100 : 0}%"></i></div>
      <p>${pct(mix.eagle)} EGL · ${pct(mix.birdie)} BRD · ${pct(mix.par)} PAR · ${pct(mix.bogey)} BOG · ${pct(mix.dbl)} DBL+</p>
      <div class="best-grid">
        <div><span>LOW ROUND</span><strong>${bestScore ?? "—"}</strong></div>
        <div><span>LONG DRIVE</span><strong>${longDriveLabel(overview.rounds)}</strong></div>
        <div><span>BEST GIR</span><strong>${bestGirLabel(overview.rounds)}</strong></div>
        <div><span>BRD STREAK</span><strong>${birdieStreak(overview.rounds)}</strong></div>
      </div>
      <button data-act="career-t2g">TEE TO GREEN ›</button>
      <button data-act="career-putt">PUTTING ›</button>
      <button data-act="career-bag">SMART BAG ›</button>
    </section>
    <section class="career-card">
      <h2>COURSE MASTERY · TAP TO FILTER</h2>
      ${courses.map((course) => {
        const rows = history.filter((round) => round.courseId === course.id);
        const avg = rows.length ? rows.reduce((sum, round) => sum + roundScore(round), 0) / rows.length : null;
        const best = rows.length ? Math.min(...rows.map(roundScore)) : null;
        return `<button class="ledger-row" data-career-course="${esc(course.id)}"><span>${esc(course.displayName)}</span><strong>${avg == null ? "—" : avg.toFixed(1)}</strong><em>${rows.length} RDS · BEST ${best ?? "—"}</em></button>`;
      }).join("")}
    </section>
    <section class="career-card">
      <h2>RECENT ROUNDS LEDGER</h2>
      ${overview.rounds.slice(0, 6).map((round) => {
        const course = getCourse(courses, round.courseId);
        const score = roundScore(round);
        const rel = score - course.par;
        return `<button class="ledger-row" data-open-round="${esc(round.id)}"><span>${esc(course.displayName)}</span><strong>${score}</strong><em>${rel > 0 ? "+" : ""}${rel} · ${signed(strokesGainedRound(round, careerFilter().benchmark).total)} SG</em></button>`;
      }).join("") || `<p>No finished rounds yet.</p>`}
    </section>`;
}

function pillarRow(label: string, value: number, pillar: string): string {
  const width = Math.min(46, Math.abs(value) * 12);
  return `<button class="pillar-row" data-career-pane="${pillar}"><span>${label}</span><i class="pillar-track"><b class="${value >= 0 ? "pos" : value > -0.4 ? "mild" : "neg"}" style="width:${width}%"></b></i><strong class="${value >= 0 ? "volt" : "coral"}">${signed(value)}</strong></button>`;
}

function trendChart(rounds: Round[]): string {
  if (rounds.length < 3) return "";
  const chronological = rounds.slice().reverse();
  const scores = chronological.map(roundScore);
  const min = Math.min(...scores) - 1;
  const max = Math.max(...scores) + 1;
  const points = scores.map((score, index) => {
    const x = 8 + (index * 284) / Math.max(1, scores.length - 1);
    const y = 12 + ((max - score) / Math.max(1, max - min)) * 72;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return `<svg class="trend-chart" viewBox="0 0 300 96" role="img" aria-label="Score trend">${points.length ? `<polyline fill="none" stroke="#C6F932" stroke-width="2.4" points="${points.join(" ")}"></polyline>` : ""}</svg>`;
}

function priorWindowRounds(): Round[] {
  const filter = careerFilter();
  const history = windowRounds(menuRounds(), { ...filter, window: "ALL" });
  const current = windowRounds(menuRounds(), filter);
  if (filter.window === "ALL" || filter.window === "SZN" || current.length < 3) return [];
  return history.slice(current.length, current.length * 2);
}

function focusPriority(overview: ReturnType<typeof careerOverview>): { title: string; copy: string; action: string; pane: "sg" | "putt" | "t2g" } {
  const pillars = [
    { key: "app" as const, title: "APPROACH", value: overview.pillars.app, pane: "sg" as const, action: "VIEW APPROACH TRENDS ›" },
    { key: "ott" as const, title: "DRIVING", value: overview.pillars.ott, pane: "t2g" as const, action: "VIEW TEE TO GREEN ›" },
    { key: "arg" as const, title: "SHORT GAME", value: overview.pillars.arg, pane: "t2g" as const, action: "VIEW TEE TO GREEN ›" },
    { key: "putt" as const, title: "PUTTING", value: overview.pillars.putt, pane: "putt" as const, action: "VIEW PUTTING ›" },
  ];
  const worst = pillars.slice().sort((a, b) => a.value - b.value)[0];
  if (!overview.count) return { title: "PLAY A ROUND", copy: "Career trends start after the first finished round.", action: "BACK TO MENU", pane: "sg" };
  return {
    title: worst.title,
    copy: `${worst.title} is ${signed(worst.value)} SG per round versus ${tierLabel(careerFilter().benchmark)}. Tightening this area is the largest current gain.`,
    action: worst.action,
    pane: worst.pane,
  };
}

function longDriveLabel(rounds: Round[]): string {
  let best = 0;
  for (const round of rounds) {
    for (const hole of round.holes) {
      const drive = hole.shots.find((shot) => !shot.putt && (shot.lie === "tee" || shot.index === 0));
      if (drive && drive.distanceYards > best) best = drive.distanceYards;
    }
  }
  return best ? `${formatYards(best, settings.units)} ${unitSuffix(settings.units)}` : "—";
}

function bestGirLabel(rounds: Round[]): string {
  let best: number | null = null;
  for (const round of rounds) {
    const analytics = buildRoundAnalytics(round, getCourse(courses, round.courseId), careerFilter().benchmark);
    if (!analytics.gir.holes) continue;
    if (best == null || analytics.gir.pct > best) best = analytics.gir.pct;
  }
  return best == null ? "—" : `${Math.round(best)}%`;
}

function birdieStreak(rounds: Round[]): string {
  let best = 0;
  for (const round of rounds) {
    let streak = 0;
    for (const hole of round.holes) {
      const strokes = holeStrokes(hole);
      if (strokes > 0 && strokes < hole.par) {
        streak += 1;
        best = Math.max(best, streak);
      } else streak = 0;
    }
  }
  return best ? String(best) : "—";
}

function careerSgHtml(overview: ReturnType<typeof careerOverview>): string {
  const key = careerPillar === "all" ? "total" : careerPillar;
  const label = key === "total" ? "TOTAL" : key === "ott" ? "DRIVING" : key === "arg" ? "SHORT GAME" : key === "putt" ? "PUTTING" : "APPROACH";
  const value = key === "total" ? (overview.sgPerRound ?? 0) : overview.pillars[key];
  return `<div class="career-filters">${(["all", "ott", "app", "arg", "putt"] as const).map((pillar) => `<button class="${careerPillar === pillar ? "on" : ""}" data-pillar="${pillar}">${pillar === "all" ? "ALL" : pillar === "ott" ? "DRIVE" : pillar === "app" ? "APPR" : pillar === "arg" ? "SHORT" : "PUTT"}</button>`).join("")}</div>
  <section class="career-card"><h2>${label} SG / ROUND</h2><strong class="${value >= 0 ? "volt" : "coral"}">${signed(value)}</strong>
    <p>BENCHMARK 0.00 (${esc(tierLabel(careerFilter().benchmark))})</p>
    ${overview.building ? "" : trendChart(overview.rounds)}
    ${distanceBucketHtml(overview.rounds)}
    ${overview.rounds.map((round) => `<button class="ledger-row" data-open-round="${esc(round.id)}"><span>${esc(getCourse(courses, round.courseId).displayName)}</span><b>${signed(strokesGainedRound(round, careerFilter().benchmark)[key])}</b></button>`).join("")}
  </section>`;
}

function distanceBucketHtml(rounds: Round[]): string {
  const buckets = [
    { label: "50–100y", min: 50, max: 100 },
    { label: "100–125y", min: 100, max: 125 },
    { label: "125–175y", min: 125, max: 175 },
    { label: "175–225y", min: 175, max: 225 },
  ];
  const sgRows = rounds.flatMap((round) => round.holes.flatMap((hole) => strokesGainedForHole(hole, careerFilter().benchmark)));
  return `<h2>DISTANCE BUCKET MATRIX</h2><div class="bucket-matrix">${buckets.map((bucket) => {
    const shots = rounds.flatMap((round) => round.holes.flatMap((hole) => hole.shots.filter((shot) => !shot.putt && shot.startToPin >= bucket.min && shot.startToPin < bucket.max)));
    if (!shots.length) {
      return `<article class="bucket-card empty"><strong>${bucket.label}</strong><span>0% GIR</span><span>0 ft PROX</span><b>0.00</b><i class="sg-diverge" aria-hidden="true"></i><small>0 shots</small></article>`;
    }
    const girPct = Math.round((shots.filter((shot) => shot.endLie === "green").length / shots.length) * 100);
    const prox = shots.map((shot) => shot.proximityFt ?? (shot.endLie === "green" ? Math.max(4, Math.round(shot.distanceYards * 0.08)) : null)).filter((value): value is number => value != null);
    const proxLabel = prox.length ? `${Math.round(prox.reduce((sum, value) => sum + value, 0) / prox.length)} ft` : "—";
    const bucketSg = sgRows.filter((row) => !row.shot.putt && row.shot.startToPin >= bucket.min && row.shot.startToPin < bucket.max);
    const sgAvg = bucketSg.length ? bucketSg.reduce((sum, row) => sum + row.sg, 0) / bucketSg.length : null;
    const tone = girPct >= 50 ? "good" : girPct >= 35 ? "mid" : "leak";
    const mag = sgAvg == null || Math.abs(sgAvg) < 0.005 ? 0 : Math.min(50, Math.max(3, Math.abs(sgAvg) * 48));
    const bar = mag === 0
      ? `<i class="sg-diverge" aria-hidden="true"></i>`
      : `<i class="sg-diverge" aria-hidden="true"><b class="${(sgAvg ?? 0) >= 0 ? "pos" : "neg"}" style="width:${mag}%"></b></i>`;
    return `<article class="bucket-card ${tone}"><strong>${bucket.label}</strong><span>${girPct}% GIR</span><span>${proxLabel === "—" ? "— PROX" : `${proxLabel} PROX`}</span><b class="${(sgAvg ?? 0) >= 0 ? "volt" : "coral"}">${sgAvg == null ? "—" : signed(sgAvg)}</b>${bar}<small>${shots.length} shots</small></article>`;
  }).join("")}</div>`;
}

function careerT2gHtml(overview: ReturnType<typeof careerOverview>): string {
  const rows = overview.rounds.map((round) => buildRoundAnalytics(round, getCourse(courses, round.courseId), careerFilter().benchmark));
  const fwyRows = rows.filter((row) => row.fwy.holes);
  const girRows = rows.filter((row) => row.gir.holes);
  const fwy = fwyRows.length ? fwyRows.reduce((sum, row) => sum + row.fwy.pct, 0) / fwyRows.length : null;
  const gir = girRows.length ? girRows.reduce((sum, row) => sum + row.gir.pct, 0) / girRows.length : null;
  const scramble = girRows.length ? girRows.reduce((sum, row) => sum + row.gir.scramblePct, 0) / girRows.length : null;
  const sandHoles = overview.rounds.flatMap((round) => round.holes.filter((hole) => hole.shots.some((shot) => shot.lie === "sand" || shot.endLie === "sand")));
  const sandSaves = sandHoles.length ? (sandHoles.filter((hole) => holeStrokes(hole) > 0 && holeStrokes(hole) <= hole.par).length / sandHoles.length) * 100 : null;
  const dots = overview.rounds.flatMap((round) => round.holes.flatMap((hole) => hole.shots.filter((shot) => !shot.putt && (shot.proximityFt != null || shot.endLie === "green")).map((shot) => shot.proximityFt ?? Math.max(6, Math.round((shot.distanceYards || 18) * 0.08)))));
  const radius = dots.length ? Math.max(12, Math.round(dots.reduce((sum, value) => sum + value, 0) / dots.length)) : 18;
  const note = overview.building ? `<p class="note">Low sample · ${overview.count} logged round${overview.count === 1 ? "" : "s"}</p>` : "";
  const miss = girRows[0]?.gir.misses;
  const missSplit = miss ? `${miss.left}L / ${miss.right}R` : "—";
  const ellipse = `<svg class="career-ellipse" viewBox="0 0 280 180" role="img" aria-label="Current dispersion ellipse"><text x="140" y="16" text-anchor="middle" fill="#94A3B8" font-size="10">LONG</text><text x="6" y="90" fill="#94A3B8" font-size="10">LEFT</text><text x="274" y="90" text-anchor="end" fill="#94A3B8" font-size="10">RIGHT</text><text x="140" y="158" text-anchor="middle" fill="#94A3B8" font-size="10">SHORT</text><ellipse cx="140" cy="86" rx="86" ry="52" fill="rgba(198,249,50,0.08)" stroke="#C6F932" stroke-width="2.2"/><circle cx="140" cy="86" r="3.5" fill="#F8FAFC"/>${dots.slice(0, 16).map((ft, index) => {
    const ang = (index / Math.max(1, Math.min(16, dots.length))) * Math.PI * 2;
    const r = Math.min(48, ft * 1.4);
    return `<circle cx="${(140 + Math.cos(ang) * r).toFixed(1)}" cy="${(86 + Math.sin(ang) * r * 0.62).toFixed(1)}" r="3.2" fill="#C6F932"/>`;
  }).join("")}<text x="140" y="176" text-anchor="middle" fill="#C6F932" font-size="12">${radius} YD RADIUS</text></svg>`;
  return `<section class="career-card"><h2>FWY &amp; GIR ROLLING TREND</h2>
    <div class="t2g-kpis"><div><span>FAIRWAYS</span><strong>${fwy == null ? "—" : `${Math.round(fwy)}%`}</strong></div><div><span>GREENS (GIR)</span><strong>${gir == null ? "—" : `${Math.round(gir)}%`}</strong></div></div>
    ${note}
    ${overview.building ? "" : trendChart(overview.rounds)}
    <h2>DISPERSION FOOTPRINT</h2>
    ${ellipse}
    <div class="t2g-kpis"><div><span>MISS RADIUS</span><strong>${radius} YD</strong></div><div><span>MISS SPLIT</span><strong>${esc(missSplit)}</strong></div></div>
    <div class="ring-row">
      <div class="ring-card"><span>UP &amp; DOWN</span><strong>${scramble == null ? "—" : `${Math.round(scramble)}%`}</strong><i class="ring" style="--pct:${scramble ?? 0}"></i></div>
      <div class="ring-card"><span>SAND SAVES</span><strong>${sandSaves == null ? "—" : `${Math.round(sandSaves)}%`}</strong><i class="ring sand" style="--pct:${Math.round(sandSaves ?? 0)}"></i></div>
    </div>
  </section>`;
}

function careerPuttHtml(overview: ReturnType<typeof careerOverview>): string {
  const rows = overview.rounds.map((round) => buildRoundAnalytics(round, getCourse(courses, round.courseId), careerFilter().benchmark));
  const putts = rows.length ? rows.reduce((sum, row) => sum + row.putts.total, 0) / rows.length : null;
  const three = overview.rounds.flatMap((round) => round.holes).filter((hole) => holeStrokes(hole) > 0);
  const threePct = three.length ? (three.filter((hole) => hole.putts >= 3).length / three.length) * 100 : null;
  const labels = rows[0]?.putts.buckets.map((bucket) => bucket.label) ?? ["< 5 ft", "5–10 ft", "10–20 ft", "20+ ft"];
  const ladder = labels.map((label, index) => {
    const widths = rows.map((row) => row.putts.buckets[index]?.width ?? 0);
    const width = widths.length ? widths.reduce((sum, value) => sum + value, 0) / widths.length : 0;
    return `<div class="make-col"><b>${Math.round(width)}%</b><i style="height:${Math.max(8, Math.min(100, width))}%"></i><span>${esc(label)}</span></div>`;
  }).join("");
  const leaves = rows.flatMap((row) => row.putts.lagLeaves.map((dot) => dot.leaveFt ?? dot.feet ?? 0)).filter((value) => value > 0);
  const leave = leaves.length ? leaves.reduce((sum, value) => sum + value, 0) / leaves.length : null;
  const midMake = rows.length ? rows.reduce((sum, row) => sum + (row.putts.buckets[1]?.width ?? 0), 0) / rows.length : null;
  const note = overview.building ? `<p class="note">Low sample · ${overview.count} logged round${overview.count === 1 ? "" : "s"}</p>` : "";
  const gap = midMake == null ? "" : `<p class="gap-banner gap-pill">${esc(labels[1] ?? "5–10 ft")} · ${Math.round(midMake)}% MAKE FROM LOGGED ROUNDS</p>`;
  return `<section class="career-card">
    <div class="putt-kpis"><div><span>PUTTS / RD</span><strong>${putts == null ? "—" : putts.toFixed(1)}</strong></div><div><span>SG PUTT</span><strong class="${overview.pillars.putt >= 0 ? "volt" : "coral"}">${signed(overview.pillars.putt)}</strong></div><div><span>3-PUTT %</span><strong>${threePct == null ? "—" : `${threePct.toFixed(1)}%`}</strong></div></div>
    ${note}
    <h2>MAKE % BY DISTANCE</h2>
    <div class="make-ladder">${ladder}</div>
    ${gap}
    <div class="lag-leave-card"><svg class="lag-ring" viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="34" fill="none" stroke="rgba(255,90,110,0.55)" stroke-width="2" stroke-dasharray="4 4"/><circle cx="48" cy="48" r="22" fill="none" stroke="#C6F932" stroke-width="3"/><circle cx="48" cy="48" r="4" fill="#F8FAFC"/></svg><div><span>LAG LEAVE · 25+ FT</span><strong>${leave == null ? "—" : `${leave.toFixed(1)} ft`}</strong><small>3.0 FT TAP-IN GOAL</small></div></div>
  </section>`;
}

function clubDispersionHtml(yards: number[], pavg: number | null): string {
  const values = yards.filter((value) => Number.isFinite(value));
  const lo = values.length ? Math.min(...values) : 140;
  const hi = values.length ? Math.max(...values) : 180;
  const span = Math.max(12, hi - lo);
  const dots = values.map((value, index) => {
    const x = 22 + ((value - lo) / span) * 276;
    const y = 28 + ((index * 19) % 62);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="#C6F932" stroke="#0A0B0D" stroke-width="1"/>`;
  }).join("");
  const avgX = pavg == null ? 160 : 22 + ((pavg - lo) / span) * 276;
  return `<svg class="club-dispersion" viewBox="0 0 320 132" role="img" aria-label="Distance dispersion"><text x="12" y="16" fill="#94A3B8" font-size="10" font-weight="700">DISTANCE DISPERSION</text><line x1="22" y1="104" x2="298" y2="104" stroke="rgba(255,255,255,0.18)"/><line x1="${avgX.toFixed(1)}" y1="24" x2="${avgX.toFixed(1)}" y2="104" stroke="#C6F932" stroke-width="1.4" stroke-dasharray="4 3"/><ellipse cx="${avgX.toFixed(1)}" cy="58" rx="42" ry="24" fill="rgba(198,249,50,0.10)" stroke="#C6F932" stroke-width="1.6"/>${dots}<text x="22" y="122" fill="#94A3B8" font-size="10">${Math.round(lo)} YD</text><text x="${avgX.toFixed(1)}" y="122" text-anchor="middle" fill="#C6F932" font-size="10" font-weight="800">P-AVG</text><text x="298" y="122" text-anchor="end" fill="#94A3B8" font-size="10">${Math.round(hi)} YD</text></svg>`;
}

function optionMiniGreen(index: number): string {
  if (index === 1) {
    return `<svg class="mini-green" viewBox="0 0 88 56" aria-hidden="true"><rect width="88" height="56" rx="8" fill="#102418"/><ellipse cx="46" cy="30" rx="22" ry="14" fill="#1E4A32" stroke="#C6F932" stroke-width="1.4"/><ellipse cx="68" cy="36" rx="9" ry="6" fill="#C7B892" stroke="#FF5A6E" stroke-width="1.2"/><ellipse cx="54" cy="24" rx="11" ry="8" fill="rgba(245,183,59,0.22)" stroke="#F5B73B" stroke-dasharray="3 2"/><circle cx="56" cy="22" r="2.2" fill="#F8FAFC"/><path d="M56 22 V12" stroke="#F5B73B" stroke-width="1.4"/><path d="M56 12 L64 15 L56 18 Z" fill="#F5B73B"/></svg>`;
  }
  if (index >= 2) {
    return `<svg class="mini-green" viewBox="0 0 88 56" aria-hidden="true"><rect width="88" height="56" rx="8" fill="#102418"/><ellipse cx="48" cy="30" rx="22" ry="14" fill="#1E4A32" stroke="#C6F932" stroke-width="1.4"/><ellipse cx="22" cy="38" rx="10" ry="6" fill="#C7B892"/><ellipse cx="48" cy="38" rx="10" ry="6" fill="rgba(148,163,184,0.22)" stroke="#94A3B8" stroke-dasharray="3 2"/><circle cx="48" cy="38" r="2" fill="#F8FAFC"/></svg>`;
  }
  return `<svg class="mini-green" viewBox="0 0 88 56" aria-hidden="true"><rect width="88" height="56" rx="8" fill="#102418"/><ellipse cx="48" cy="30" rx="22" ry="14" fill="#1E4A32" stroke="#C6F932" stroke-width="1.4"/><ellipse cx="22" cy="38" rx="10" ry="6" fill="#C7B892"/><ellipse cx="48" cy="30" rx="10" ry="7" fill="rgba(198,249,50,0.20)" stroke="#C6F932" stroke-dasharray="3 2"/><circle cx="48" cy="30" r="2" fill="#F8FAFC"/><path d="M48 30 V18" stroke="#C6F932" stroke-width="1.4"/><path d="M48 18 L56 21 L48 24 Z" fill="#C6F932"/></svg>`;
}

function clubLoft(name: string): string {
  const lofts: Record<string, string> = {
    Dr: "10.5°", "3W": "15°", "5W": "18°", "4i": "22°", "5i": "25°", "6i": "28°",
    "7i": "32°", "8i": "36°", "9i": "40°", PW: "44°", GW: "50°", SW: "54°", LW: "58°", Pt: "3.5°",
  };
  return lofts[name] ?? "";
}

function bagRack(name: string): "woods" | "irons" | "wedges" {
  if (/^(dr|driver|\d+w)$/i.test(name) || /wood|driver/i.test(name)) return "woods";
  if (/^(pt|putter)$/i.test(name) || /wedge|^pw$|^gw$|^sw$|^lw$/i.test(name)) return "wedges";
  return "irons";
}

function shortCourseHole(courseId: string, hole: number): string {
  const name = courseLabel(courseId)
    .replace(/^The Reserve at /i, "")
    .replace(/ Golf Links$/i, "")
    .replace(/ Resort$/i, "")
    .replace(/ Championship.*$/i, "");
  return `${name} · H${hole}`;
}

function bagGapScale(yards: number, lo: number, hi: number): number {
  if (hi <= lo) return 0;
  return Math.max(0, Math.min(100, ((yards - lo) / (hi - lo)) * 100));
}

function careerBagHtml(): string {
  const mode = loadClubDistanceMode();
  const clubs = bagClubs().filter((club) => club.carry > 0);
  const rows = clubs.map((club) => {
    const stat = clubPavg(rounds, club.name, { profileId: menuGolferId(), mode: mode === "all" ? "all" : "pavg", overrides: loadInclusionOverrides() });
    return { club: club.name, yards: displayClubYards(club.name, club.carry), stat };
  });
  const gaps = bagGaps(rows.map((row) => ({ club: row.club, yards: row.yards })));
  const shotCount = rows.reduce((sum, row) => sum + row.stat.n, 0);
  const yardValues = rows.flatMap((row) => [row.yards, row.stat.min, row.stat.max].filter((value): value is number => value != null && value > 0));
  const lo = Math.max(60, Math.min(80, ...(yardValues.length ? yardValues : [80])));
  const hi = Math.max(280, ...(yardValues.length ? yardValues : [280]));
  return `<section class="career-card smart-bag-card">
    <p class="note">${careerFilter().window} · ${shotCount} SHOTS</p>
    <div class="mode-switch"><button data-mode="pavg" class="${mode !== "all" ? "on" : ""}">P-AVG</button><button data-mode="all" class="${mode === "all" ? "on" : ""}">ALL SHOTS</button></div>
    ${gaps.map((gap) => `<p class="gap-pill gap-banner">⚠ ${gap.gap} YD GAP · ${esc(gap.from)} → ${esc(gap.to)} · RECOMMENDED 12–15 YD</p>`).join("")}
    <div class="gapping-scale" aria-hidden="true"><span>${Math.round(lo)}</span><span>${Math.round((lo + hi) / 2)}</span><span>${Math.round(hi)}</span></div>
    ${rows.map((row) => {
      const left = bagGapScale(row.stat.min ?? row.yards, lo, hi);
      const right = bagGapScale(row.stat.max ?? row.yards, lo, hi);
      const mark = bagGapScale(row.yards, lo, hi);
      const width = Math.max(2, right - left);
      return `<button class="gap-row" data-club-detail="${esc(row.club)}">
        <span class="gap-club">${esc(row.club)}</span>
        <span class="gap-track"><i style="left:${left}%;width:${width}%"></i><b style="left:${mark}%"></b></span>
        <strong>${clubYardsLabel(row.yards)}</strong>
        <small>n=${row.stat.n}</small>
      </button>`;
    }).join("")}
    <p class="disclosure">EXCLUDED SHOTS STILL COUNT IN SCORING &amp; STROKES GAINED</p>
  </section>`;
}

function roundScore(round: Round): number {
  return round.holes.reduce((sum, hole) => sum + holeStrokes(hole), 0);
}

function bindCareer(): void {
  app().querySelector("[data-act=career-back]")?.addEventListener("click", () => {
    if (careerPane !== "overview") {
      careerPane = "overview";
      render();
      return;
    }
    screen = "setup";
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-window]").forEach((el) => {
    el.addEventListener("click", () => {
      const filter = careerFilter();
      filter.window = el.dataset.window as CareerFilter["window"];
      saveCareerFilter(filter);
      render();
    });
  });
  app().querySelector<HTMLSelectElement>("[data-career-bench]")?.addEventListener("change", (event) => {
    const filter = careerFilter();
    filter.benchmark = (event.target as HTMLSelectElement).value as SgBenchmark;
    settings.sgBenchmark = filter.benchmark;
    saveSettings(settings);
    saveCareerFilter(filter);
    render();
  });
  app().querySelector("[data-act=clear-course]")?.addEventListener("click", () => {
    const filter = careerFilter();
    filter.courseId = null;
    saveCareerFilter(filter);
    render();
  });
  app().querySelector("[data-act=career-t2g]")?.addEventListener("click", () => { careerPane = "t2g"; render(); });
  app().querySelector("[data-act=career-putt]")?.addEventListener("click", () => { careerPane = "putt"; render(); });
  app().querySelector("[data-act=career-bag]")?.addEventListener("click", () => { careerPane = "bag"; render(); });
  app().querySelector("[data-act=career-focus]")?.addEventListener("click", () => {
    const overview = careerOverview(menuRounds(), careerFilter(), (id) => courses.find((course) => course.id === id));
    if (!overview.count) {
      screen = "setup";
      render();
      return;
    }
    const focus = focusPriority(overview);
    careerPane = focus.pane;
    if (focus.pane === "sg") careerPillar = "app";
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-career-pane]").forEach((el) => {
    el.addEventListener("click", () => {
      const pillar = el.dataset.careerPane;
      careerPillar = pillar === "ott" || pillar === "arg" || pillar === "putt" ? pillar : "app";
      careerPane = pillar === "putt" ? "putt" : "sg";
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-pillar]").forEach((el) => {
    el.addEventListener("click", () => {
      const pillar = el.dataset.pillar;
      careerPillar = pillar === "ott" || pillar === "app" || pillar === "arg" || pillar === "putt" || pillar === "all" ? pillar : "app";
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-career-course]").forEach((el) => {
    el.addEventListener("click", () => {
      const filter = careerFilter();
      filter.courseId = el.dataset.careerCourse || null;
      saveCareerFilter(filter);
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-mode]").forEach((el) => {
    el.addEventListener("click", () => {
      saveClubDistanceMode(el.dataset.mode === "all" ? "all" : "pavg");
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-club-detail]").forEach((el) => {
    el.addEventListener("click", () => {
      clubDetailName = el.dataset.clubDetail || "7i";
      clubManualOpen = Boolean(loadManualClubYards()[clubDetailName]);
      bagPaneFrom = "career";
      screen = "club";
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-open-round]").forEach((el) => {
    el.addEventListener("click", () => {
      const round = rounds.find((item) => item.id === el.dataset.openRound);
      if (!round) return;
      playbackRound = round;
      tracerOpen = false;
      screen = "playback";
      render();
    });
  });
}

function renderMyBag(): void {
  const mode = loadClubDistanceMode();
  const clubs = (profileById(profiles, menuGolferId())?.clubs ?? settings.clubs);
  const inBag = clubs.filter((club) => club.carry > 0 || club.name.toLowerCase() === "pt");
  const rows = inBag.map((club) => {
    const stat = clubPavg(rounds, club.name, { profileId: menuGolferId(), mode: "pavg", overrides: loadInclusionOverrides() });
    const yards = club.carry > 0 ? displayClubYards(club.name, club.carry) : null;
    return { club, stat, yards };
  });
  const gaps = bagGaps(rows.map((row) => ({ club: row.club.name, yards: row.yards })));
  const topGap = gaps[0];
  const racks: Array<{ id: "woods" | "irons" | "wedges"; label: string }> = [
    { id: "woods", label: "WOODS" },
    { id: "irons", label: "IRONS" },
    { id: "wedges", label: "WEDGES & PUTTER" },
  ];
  const railMarks = rows
    .filter((row) => row.yards != null && row.yards >= 80 && row.yards <= 280)
    .slice()
    .sort((a, b) => (a.yards ?? 0) - (b.yards ?? 0));
  let lastLabelAt = -100;
  const railLabels = railMarks.map((row) => {
    const at = bagGapScale(row.yards ?? 80, 80, 280);
    const show = at - lastLabelAt >= 22;
    if (show) lastLabelAt = at;
    return { row, at, show };
  });
  app().innerHTML = `
    <main class="screen scroll bag-screen">
      <header class="career-head">
        <button class="icon-btn" data-act="bag-back" aria-label="Back">‹</button>
        <div><h1>MY BAG</h1><p>${inBag.length}/14 ${inBag.length > 14 ? "OVER LIMIT" : "LEGAL"}</p></div>
      </header>
      <div class="mode-switch">
        <button data-mode="pavg" class="${mode === "pavg" ? "on" : ""}">P-AVG</button>
        <button data-mode="manual" class="${mode === "manual" ? "on" : ""}">MANUAL</button>
      </div>
      <section class="bag-rail" aria-label="Bag gapping mini-rail">
        <div class="bag-rail-head">
          <span>BAG GAPPING MINI-RAIL · P-AVG (YD)</span>
          ${topGap ? `<em class="gap-pill">⚠ ${topGap.gap} YD GAP (${esc(topGap.from)} → ${esc(topGap.to)})</em>` : `<em class="gap-pill ok">GAPS IN RANGE</em>`}
        </div>
        <div class="bag-rail-track">
          <i class="bag-rail-line"></i>
          ${railLabels.map((mark, index) => `<b class="${index % 2 ? "below" : "above"}" style="left:${mark.at}%">${mark.show ? `<span>${esc(mark.row.club.name)}</span>` : ""}</b>`).join("")}
        </div>
        <div class="bag-rail-scale"><span>80</span><span>180</span><span>280</span></div>
      </section>
      ${racks.map((rack) => {
        const group = rows.filter((row) => bagRack(row.club.name) === rack.id);
        if (!group.length) return "";
        return `<section class="bag-rack">
          <header><span>${rack.label}</span><small>${group.length} CLUBS</small></header>
          ${group.map((row, index) => {
            const putter = row.club.name.toLowerCase() === "pt";
            const yards = putter ? "IN BAG" : row.yards == null ? "—" : clubYardsLabel(row.yards);
            const carry = row.stat.pavg ?? row.yards;
            const total = row.stat.max ?? row.yards;
            const width = row.yards == null ? 8 : Math.max(8, Math.min(100, ((row.yards - 60) / 220) * 100));
            const prev = group[index - 1];
            const inverted = !putter && row.yards != null && prev?.yards != null && row.yards > prev.yards + 2;
            const warn = inverted
              ? `<em class="gap-pill">⚠ ${esc(row.club.name)} ${Math.round(row.yards ?? 0)} &gt; ${esc(prev?.club.name ?? "")} ${Math.round(prev?.yards ?? 0)}</em>`
              : "";
            const shotWord = row.stat.n === 1 ? "SHOT" : "SHOTS";
            return `<button class="bag-row rack-row${warn ? " has-gap" : ""}" data-club-detail="${esc(row.club.name)}">
              <strong class="club-code">${esc(row.club.name)}<small>${esc(clubLoft(row.club.name) || "—")}</small></strong>
              <span class="rack-mid"><span class="bag-yard-bar" aria-hidden="true"><i style="width:${width}%"></i></span><small>${putter ? "IN BAG" : `${carry == null ? "—" : Math.round(carry)} CARRY · ${total == null ? "—" : Math.round(total)} TOTAL · ${row.stat.n} ${shotWord}`}</small></span>
              <span class="rack-end"><b>${yards}</b></span>
              ${warn}
            </button>`;
          }).join("")}
        </section>`;
      }).join("")}
      <p class="note">TAP ANY CLUB TO TUNE DISTANCE &amp; AUDIT OUTLIERS</p>
    </main>`;
  app().querySelector("[data-act=bag-back]")?.addEventListener("click", () => {
    screen = bagPaneFrom === "career" ? "career" : "setup";
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-mode]").forEach((el) => {
    el.addEventListener("click", () => {
      saveClubDistanceMode(el.dataset.mode === "manual" ? "manual" : "pavg");
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-club-detail]").forEach((el) => {
    el.addEventListener("click", () => {
      clubDetailName = el.dataset.clubDetail || "7i";
      clubManualOpen = Boolean(loadManualClubYards()[clubDetailName]);
      screen = "club";
      render();
    });
  });
}

function renderClubDetail(): void {
  const stat = clubPavg(rounds, clubDetailName, { profileId: menuGolferId(), mode: "pavg", overrides: loadInclusionOverrides() });
  const manual = loadManualClubYards()[clubDetailName];
  if (manual) clubManualOpen = true;
  const shown = stat.shots.filter((shot) => clubAuditFilter === "all" || (clubAuditFilter === "counted" ? shot.included : !shot.included));
  app().innerHTML = `
    <main class="screen scroll club-screen">
      <header class="career-head">
        <button class="icon-btn" data-act="club-back" aria-label="Back">‹</button>
        <div><h1>${esc(clubTitle(clubDetailName))}</h1><p>${stat.used} USED · ${stat.excluded} EXCL${clubLoft(clubDetailName) ? ` · ${clubLoft(clubDetailName)}` : ""}</p></div>
        <span class="in-bag-pill">IN BAG</span>
      </header>
      <section class="career-hero club-hero">
        <div class="club-pavg"><span>P-AVG TOTAL DISTANCE</span><strong>${manual ? formatYards(manual, settings.units) : stat.pavg == null ? "—" : formatYards(stat.pavg, settings.units)}</strong><small>${manual ? "MANUAL OVERRIDE" : esc(stat.label)}</small></div>
        <div class="club-minmax">
          <div><span>MIN</span><strong>${stat.min == null ? "—" : formatYards(stat.min, settings.units)}</strong></div>
          <div><span>MAX</span><strong>${stat.max == null ? "—" : formatYards(stat.max, settings.units)}</strong></div>
          <div><span>SPREAD</span><strong>${stat.spread == null ? "—" : `±${stat.spread.toFixed(1)}`}</strong></div>
        </div>
      </section>
      <div class="spec-row">
        <div><span>LOFT</span><strong>${esc(clubLoft(clubDetailName) || "—")}</strong></div>
        <div><span>SHAFT</span><strong>—</strong></div>
        <div><span>SHOTS</span><strong>${stat.n}</strong></div>
      </div>
      ${clubDispersionHtml(stat.shots.map((shot) => shot.yards), stat.pavg)}
      <div class="mode-switch">
        <button data-club-mode="auto" class="${clubManualOpen ? "" : "on"}">AUTO P-AVG</button>
        <button data-club-mode="manual" class="${clubManualOpen ? "on" : ""}">MANUAL OVERRIDE</button>
      </div>
      ${clubManualOpen ? `<label class="manual-override">MANUAL OVERRIDE <input data-manual-yards inputmode="numeric" value="${manual ?? ""}" /></label>` : ""}
      <div class="mode-switch audit-filters">
        <button data-audit="all" class="${clubAuditFilter === "all" ? "on" : ""}">ALL SHOTS (${stat.n})</button>
        <button data-audit="counted" class="${clubAuditFilter === "counted" ? "on" : ""}">COUNTED (${stat.used})</button>
        <button data-audit="excluded" class="${clubAuditFilter === "excluded" ? "on" : ""}">EXCLUDED (${stat.excluded})</button>
      </div>
      <div class="shot-audit">
        ${shown.map((shot) => `<button class="audit-row ${shot.included ? "used" : "excluded"}" data-shot-toggle="${esc(shot.id)}" data-included="${shot.included ? "1" : "0"}"><span><b>${esc(shortCourseHole(shot.courseId, shot.hole))}</b><small>${esc(shot.lie)} · ${esc(shot.reason || "Counted")}</small></span><strong>${formatYards(shot.yards, settings.units)} ${unitSuffix(settings.units)}</strong><em class="audit-pill ${shot.included ? "used" : "excluded"}">${shot.included ? "USED" : "EXCLUDED"}</em></button>`).join("") || `<p>— · 0 shots</p>`}
      </div>
      <p class="disclosure">Excluded shots still count in Scoring &amp; Strokes Gained</p>
    </main>`;
  app().querySelector("[data-act=club-back]")?.addEventListener("click", () => {
    screen = "bag";
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-club-mode]").forEach((el) => {
    el.addEventListener("click", () => {
      if (el.dataset.clubMode === "auto") {
        clubManualOpen = false;
        clearManualClubYards(clubDetailName);
      } else {
        clubManualOpen = true;
      }
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-audit]").forEach((el) => {
    el.addEventListener("click", () => {
      const next = el.dataset.audit;
      clubAuditFilter = next === "counted" || next === "excluded" ? next : "all";
      render();
    });
  });
  app().querySelector<HTMLInputElement>("[data-manual-yards]")?.addEventListener("change", (event) => {
    const raw = (event.target as HTMLInputElement).value.trim();
    if (!raw) clearManualClubYards(clubDetailName);
    else {
      const yards = Number(raw);
      if (yards > 0) saveManualClubYards(clubDetailName, yards);
    }
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-shot-toggle]").forEach((el) => {
    el.addEventListener("click", () => {
      const id = el.dataset.shotToggle || "";
      saveInclusionOverride(id, el.dataset.included === "1" ? "excluded" : "used");
      render();
    });
  });
}

function renderGameplan(): void {
  const book = activeBook() ?? books.find((item) => item.courseId === prefs.courseId) ?? null;
  const c = getCourse(courses, prefs.courseId);
  const tee = getTee(c, prefs.teeId);
  const plans = c.holes.map((hole) => {
    const plan = planFor(book, hole.number);
    const pins = book?.pins.filter((pin) => pin.hole === hole.number) ?? [];
    const option = teeOptions(hole, selectedTeePoint(hole, c.teeSets, prefs.teeId), smartBag(), settings.sgBenchmark)[0];
    const planned = option?.club || "—";
    const club = hole.par === 3 && /^(dr|driver)$/i.test(planned) ? (option?.club && !/^(dr|driver)$/i.test(option.club) ? option.club : "7i") : planned;
    return { hole, plan, pins, option, club, locked: Boolean(club && club !== "—") };
  });
  const exp = plans.reduce((sum, row) => sum + (row.option?.expected ?? row.hole.par), 0);
  const drivers = plans.filter((row) => /^(dr|driver)$/i.test(row.club)).length;
  const layups = plans.filter((row) => row.hole.par === 5).length;
  app().innerHTML = `
    <main class="screen scroll gameplan-screen">
      <header class="career-head">
        <button class="icon-btn gameplan-back" data-act="gameplan-back" aria-label="Back to scout">‹ SCOUT</button>
        <div><h1>${esc(c.displayName.replace(/^The Reserve at /i, "")).toUpperCase()} GAMEPLAN</h1><p>${esc(teeShortName(tee))} · ${tee.totalYardage.toLocaleString()} YD</p></div>
      </header>
      <div class="gameplan-kpis">
        <div><span>EXP SCORE</span><strong>${exp.toFixed(1)}</strong></div>
        <div><span>DRIVERS</span><strong>${drivers}</strong><small>HLS</small></div>
        <div><span>LAYUPS</span><strong>${layups}</strong><small>HLS</small></div>
        <div><span>✓ TOURN. LEGAL</span><strong class="volt">${smartBag().length <= 14 ? "✓" : "—"}</strong></div>
      </div>
      <div class="gameplan-locks-row"><h2 class="gameplan-locks">FRONT 9 TACTICAL LOCKS</h2><span class="gameplan-locked">${plans.filter((row) => row.locked).length} / 18 LOCKED</span></div>
      <div class="gameplan-scroll">
      <div class="gameplan-list">
        ${plans.map((row, index) => {
          const risk = row.hole.par === 3 ? (row.option?.hazardPct != null && row.option.hazardPct >= 18 ? "WATER LONG" : "GREEN") : row.option?.hazardPct != null && row.option.hazardPct >= 18 ? "⚠ NO MISS RIGHT" : row.hole.par === 5 ? "LAYUP SHORT" : "GREEN LIGHT";
          const riskClass = risk.startsWith("⚠") || risk === "WATER LONG" ? "warn" : risk === "LAYUP SHORT" ? "layup" : "green";
          const yards = holeYardage(row.hole, prefs.teeId);
          const leave = row.option?.leave ?? 0;
          const line = `${formatYards(yards, settings.units)} YD · ${formatYards(leave, settings.units)} YD IN`;
          const note = row.plan.teeTarget || row.plan.notes || row.pins.map((pin) => pin.note || pin.kind).join(", ") || row.option?.line || "Center fairway";
          const card = `<button class="gameplan-row" data-gameplan-hole="${row.hole.number}">
            <span class="gp-hole"><strong>H${row.hole.number}</strong><small>PAR ${row.hole.par}</small></span>
            <b class="club-code${clubCode(row.club) === "DR" ? "" : " volt"}">${esc(clubCode(row.club))}<small>TEE</small></b>
            <span class="gameplan-note"><b>${esc(note)}</b><small>${esc(line)}</small></span>
            <em class="risk-pill ${riskClass}">${risk}</em>
          </button>`;
          return index === 5 ? `${card}<p class="gameplan-more">HOLES 7 – 18 LOCKED BELOW · TAP ANY HOLE TO EDIT</p>` : card;
        }).join("")}
      </div>
      </div>
      <button class="cta gameplan-cta" data-act="start-gameplan">START ROUND WITH GAMEPLAN →</button>
    </main>`;
  app().querySelector("[data-act=gameplan-back]")?.addEventListener("click", () => {
    screen = "scout";
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-gameplan-hole]").forEach((el) => {
    el.addEventListener("click", () => {
      scoutHole = Number(el.dataset.gameplanHole);
      screen = "scout";
      render();
    });
  });
  app().querySelector("[data-act=start-gameplan]")?.addEventListener("click", () => openStartSheet());
  fitGameplanViewport();
}

function fitGameplanViewport(): void {
  const scroll = app().querySelector<HTMLElement>(".gameplan-scroll");
  const mark = scroll?.querySelector<HTMLElement>(".gameplan-more");
  if (!scroll || !mark) return;
  const top = scroll.getBoundingClientRect().top;
  const bottom = mark.getBoundingClientRect().bottom;
  scroll.style.maxHeight = `${Math.max(160, Math.floor(bottom - top - 2))}px`;
}

function renderStrategy(): void {
  const hole = active ? holeData() : scoutHoleData();
  const live = Boolean(active && !active.finishedAt);
  const pin = live ? currentPin() : hole.pin;
  const from = live ? (player ?? teeSpot()) : scoutTee();
  const gpsYards = Math.round(yardsBetween(from, pin));
  const bearing = bearingDeg(from, pin);
  const playsValue = playsYards(gpsYards, bearing, from, pin);
  const effective = playsValue == null ? gpsYards : Math.round(playsValue);
  const slope = telemetryOn() ? slopeBetween(from, pin) : null;
  const windYards = telemetryOn() && wind ? Math.round(playsLikeYards(gpsYards, bearing, wind.speedMph, wind.directionFromDeg) - gpsYards) : null;
  const tee = live ? teeSpot() : scoutTee();
  const onTee = yardsBetween(from, tee) < 28;
  const options = onTee
    ? teeOptions(hole, from, smartBag(), settings.sgBenchmark).slice(0, 3)
    : approachOptions(from, hole, smartBag(), settings.sgBenchmark, effective);
  if (strategyPick >= options.length) strategyPick = 0;
  const chosen = options[strategyPick] ?? options[0];
  const slopeLabel = slope == null ? "—" : `${slope >= 0 ? "+" : ""}${Math.round(slope)}`;
  const windLabel = windYards == null ? "—" : `${windYards >= 0 ? "+" : ""}${windYards}`;
  const ranks = ["RECOMMENDED", "AGGRESSIVE", "CONSERVATIVE"];
  app().innerHTML = `
    <main class="screen strategy-screen">
      <header class="career-head strategy-head">
        <button class="icon-btn strategy-back" data-act="strategy-back" aria-label="Back to live map">‹ LIVE MAP</button>
        <div><h1>CADDIE STRATEGY</h1><p>HOLE ${hole.number} · ${formatYards(effective, settings.units)} ${unitSuffix(settings.units).toUpperCase()}</p></div>
        <button class="tourn-switch ${tournamentOn() ? "on" : ""}" data-act="trn" aria-pressed="${tournamentOn()}"><span>TOURN</span><i></i></button>
      </header>
      <div class="strategy-scroll">
      <section class="career-card plays-formula">
        <h2>PLAYSLIKE TELEMETRY</h2>
        <div class="formula-tiles">
          <div><span>GPS</span><strong>${formatYards(gpsYards, settings.units)}</strong></div>
          <i>+</i>
          <div><span>SLOPE</span><strong>${slopeLabel}</strong></div>
          <i>+</i>
          <div><span>WIND</span><strong>${windLabel}</strong></div>
          <i>=</i>
          <div><span>EFFECTIVE</span><strong class="volt">${formatYards(effective, settings.units)}</strong></div>
        </div>
        <p class="note">Tournament Mode hides slope &amp; wind (USGA Rule 4.3).</p>
        ${!settings.playsLike || playsValue == null ? `<p class="note">GPS ONLY</p>` : `<p class="note">GPS + SLOPE + WIND = EFFECTIVE</p>`}
      </section>
      <p class="strategy-kicker">OPTIONS · RANKED BY EXP SCORE</p>
      ${options.map((option, index) => `<button class="career-card option-card ${index === strategyPick ? "on" : ""}" data-pick-option="${index}">
        <div class="option-top">
          <div>
            <h2>OPTION ${String.fromCharCode(65 + index)} · ${ranks[index] ?? "OPTION"}</h2>
            <strong>${esc(clubDisplay(option.club).toUpperCase())} · ${esc(option.line.toUpperCase())}</strong>
            <p class="note">${esc(option.note.replace(option.club, clubDisplay(option.club)))}</p>
          </div>
          ${optionMiniGreen(index)}
        </div>
        <div class="option-metrics"><span>EXP SCORE <b>${option.expected.toFixed(2)}</b></span><span>${option.greenPct != null ? "GIR PROB" : "FWY PROB"} <b>${option.greenPct != null ? `${option.greenPct}%` : option.fairwayPct == null ? "—" : `${option.fairwayPct}%`}</b></span><span>TROUBLE <b class="${(option.hazardPct ?? 0) >= 18 ? "hot" : ""}">${option.hazardPct == null ? "—" : `${option.hazardPct}%`}</b></span><span>AVG PROX <b>${option.leave <= 40 ? `${Math.max(3, Math.round(option.leave * 3))} FT` : `${Math.max(8, option.leave)} YD`}</b></span></div>
      </button>`).join("")}
      </div>
      <button class="cta strategy-cta" data-pick-club="${esc(chosen?.club ?? "")}">SELECT ${esc(clubDisplay(chosen?.club ?? "CLUB"))} • ${esc((chosen?.line ?? "TARGET").toUpperCase())}</button>
    </main>`;
  app().querySelector("[data-act=strategy-back]")?.addEventListener("click", () => {
    screen = active && !active.finishedAt ? "hole" : "scout";
    render();
  });
  app().querySelector("[data-act=trn]")?.addEventListener("click", () => {
    settings.tournamentMode = !settings.tournamentMode;
    if (active) active.tournamentLegal = settings.tournamentMode;
    saveSettings(settings);
    render();
  });
  app().querySelectorAll<HTMLElement>("[data-pick-option]").forEach((el) => {
    el.addEventListener("click", () => {
      strategyPick = Number(el.dataset.pickOption || 0);
      render();
    });
  });
  app().querySelectorAll<HTMLElement>("[data-pick-club]").forEach((el) => {
    el.addEventListener("click", () => {
      caddieChoice = el.dataset.pickClub || "";
      caddieCardOpen = true;
      screen = active && !active.finishedAt ? "hole" : "scout";
      render();
    });
  });
}
