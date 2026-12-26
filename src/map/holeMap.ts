import {
  clipRayToRect,
  destination,
  detectLie,
  fairwayApproachBearing,
  fairwayApproachPoint,
  bearingDeg,
  frontMiddleBack,
  lieLabel,
  nearestPointOnPolygon,
  pointInPolygon,
  yardsBetween,
  formatYards,
  unitSuffix,
} from "../geo";
import { TILE_CACHE } from "../offline";
import { clubMark } from "../clubMark";
import type { CourseData, HoleData, LatLng, MapMode, Shot, Units } from "../types";
import { MERC_Z, mercator as merc, projectPoint, unprojectPoint, unmercator as unmerc, zoomAbout } from "./project";
import { fallbackProvider, isPlaceholderTile, satelliteProvider } from "./tileProvider";
import { TILE_CACHE_LIMIT, evictLru, satelliteTileZoom, touchLru } from "./tileZoom";

const TILE = 256;
const MAX_Z = satelliteProvider.maxNativeZoom;

export type MapView = "hole" | "green" | "edit";

export interface StrategyOverlay {
  origin: LatLng;
  safe: LatLng;
  attack: LatLng;
  pin: LatLng;
  carryYards: number[];
  throughYards?: number | null;
  safeClub?: string;
  attackClub?: string;
  safeLeave?: number;
  safeFwy?: number | null;
  attackYards?: number;
  attackFwy?: number | null;
}

export interface TracerShot {
  start: LatLng;
  end: LatLng;
  yards: number;
  putt: boolean;
  label: string;
  yardsLabel: string;
}

export interface TracerState {
  hole: number;
  shots: TracerShot[];
  activeIndex: number;
  t: number;
  landed: number;
  pulse: number;
  phase: string;
  greenZoom?: number;
  tone?: "gold";
}

export interface MapHudModel {
  front: number;
  middle: number;
  back: number;
  carry: number | null;
  toGreen: number | null;
  lie: string;
}

export interface HoleMapOptions {
  canvas: HTMLCanvasElement;
  onChange?: () => void;
  onTileMissOffline?: () => void;
  onShotTap?: (shotId: string) => void;
  onShotMoved?: (shotId: string, at: LatLng) => void;
  onShotDrag?: (shotId: string, at: LatLng) => void;
  onApproachTarget?: (point: LatLng) => void;
  onPlaceShot?: (point: LatLng) => void;
  onPlacePutt?: (point: LatLng) => void;
  onPuttTap?: (index: number) => void;
  onImagery?: () => void;
  onHoleTap?: (point: LatLng, screen: { x: number; y: number }) => void;
  onView?: () => void;
}

interface TileRec {
  img: HTMLImageElement | null;
  status: "loading" | "ready" | "error" | "placeholder" | "fallback";
  source: "google" | "esri";
  drawZ: number;
  drawX: number;
  drawY: number;
  readyAt: number;
  startedAt: number;
  loadGen: number;
  retries: number;
  objectUrl?: string;
}

export class HoleMap {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private course: CourseData | null = null;
  private hole: HoleData | null = null;
  private pin: LatLng | null = null;
  private player: LatLng | null = null;
  private target: LatLng | null = null;
  private strategyOverlay: StrategyOverlay | null = null;
  private caddieFocus = false;
  private mode: MapMode = "sat";
  private view: MapView = "hole";
  private rotation = 0;
  private center: LatLng = { lat: 0, lng: 0 };
  private scale = 1;
  private tiles = new Map<string, TileRec>();
  private frameTiles = new Set<string>();
  private mapPills: Array<{ x: number; y: number; w: number; h: number }> = [];
  private raf = 0;
  private dragging: "none" | "target" | "player" | "pan" | "pin" | "shot" | "putt" = "none";
  private lastPtr = { x: 0, y: 0 };
  private pointers = new Map<number, { x: number; y: number }>();
  private pinchDist = 0;
  private pinMode = false;
  private demoDrag = false;
  private playbackShots: Shot[] = [];
  private playbackProgress = 1;
  private tracer: TracerState | null = null;
  private holeShots: Shot[] = [];
  private puttMarks: LatLng[] = [];
  private selectedPutt = -1;
  private dragShotId: string | null = null;
  private dragPutt = -1;
  private missCount = 0;
  private frameTop = 0;
  private frameBottom = 0;
  private frameLeft = 0;
  private frameRight = 0;
  private viewShiftY = 0;
  private fitAnchor: LatLng | null = null;
  private fitBounds: LatLng[] | null = null;
  private onChange?: () => void;
  private onTileMissOffline?: () => void;
  private onShotTap?: (shotId: string) => void;
  private onShotMoved?: (shotId: string, end: LatLng) => void;
  private onShotDrag?: (shotId: string, at: LatLng) => void;
  private onPlaceShot?: (point: LatLng) => void;
  private onPlacePutt?: (point: LatLng) => void;
  private onPuttTap?: (index: number) => void;
  private onHoleTap?: (point: LatLng, screen: { x: number; y: number }) => void;
  private onView?: () => void;
  private placeMode = false;
  private placeFocus = false;
  private shotAdjust = false;
  private puttAdjust = false;
  private adjustInset = 0;
  private placeHold = false;
  private placeHoldTimer = 0;
  private placeHoldFired = false;
  private placeHoldDown = { x: 0, y: 0 };
  private placeHoldWorld: LatLng | null = null;
  private placeAnim = 0;
  private dpr = 1;
  private width = 0;
  private height = 0;
  private moved = false;
  private downAt = 0;
  private longPress = 0;
  private sharpenPending = false;
  private gradedTiles = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
  private wasMultiTouch = false;
  private multiTouchTimer = 0;
  private targetDragOrigin: LatLng | null = null;
  private approachTarget: LatLng | null = null;
  private imageryFallback = false;
  private onApproachTarget?: (point: LatLng) => void;
  private onImagery?: () => void;
  private selectedShotId: string | null = null;
  private moveShotId: string | null = null;
  private greenMinScale = 1.2;
  private tracerHoleCam: { center: LatLng; scale: number; viewShiftY: number } | null = null;
  private tracerOverlayBorn = 0;
  private tracerBaseZ = 0;
  private tileFadePending = false;
  private puttLabelBorn = new Map<string, number>();
  private settleTimer = 0;
  private sizeRetries = 0;
  private sizeObserver: ResizeObserver | null = null;
  private boundHost: HTMLElement | null = null;
  private hostContextMenu = (event: Event) => event.preventDefault();
  private hostTouchStart = (event: TouchEvent) => this.onTouchStart(event);
  private hostTouchMove = (event: TouchEvent) => this.onTouchMove(event);
  private hostTouchEnd = (event: TouchEvent) => this.onTouchEnd(event);
  private hostTouchCancel = (event: TouchEvent) => {
    this.onTouchEnd(event);
    if (event.touches.length === 0) this.resetInteraction();
  };
  private sightlineHold = false;
  private sightlineArmed = false;
  private sightlineDown = { x: 0, y: 0 };
  private dragOffset = { x: 0, y: 0 };
  private touchDriven = false;
  private liveGps = false;
  private gpsAccuracyM = 0;
  private showApproach = true;
  private puttPlace = false;
  private editShots = false;
  private tapShots = false;
  private puttEdit = true;
  private pinEdit = true;
  private scoutTap = false;
  private greenTapPin = false;
  private frameMode: "overview" | "approach" = "overview";
  private units: Units = "yards";
  private fitted = false;
  private cameraHold: { center: LatLng; scale: number; rotation: number; until: number } | null = null;
  private dragMoved = false;
  private shotDown = { x: 0, y: 0 };

  constructor(opts: HoleMapOptions) {
    this.canvas = opts.canvas;
    const ctx = opts.canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unsupported");
    this.ctx = ctx;
    this.onChange = opts.onChange;
    this.onTileMissOffline = opts.onTileMissOffline;
    this.onShotTap = opts.onShotTap;
    this.onShotMoved = opts.onShotMoved;
    this.onShotDrag = opts.onShotDrag;
    this.onApproachTarget = opts.onApproachTarget;
    this.onPlaceShot = opts.onPlaceShot;
    this.onPlacePutt = opts.onPlacePutt;
    this.onPuttTap = opts.onPuttTap;
    this.onImagery = opts.onImagery;
    this.onHoleTap = opts.onHoleTap;
    this.onView = opts.onView;
    this.bind();
    this.resize();
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    cancelAnimationFrame(this.placeAnim);
    window.clearTimeout(this.longPress);
    window.clearTimeout(this.placeHoldTimer);
    window.clearTimeout(this.multiTouchTimer);
    window.clearTimeout(this.settleTimer);
    this.sizeObserver?.disconnect();
    this.sizeObserver = null;
    for (const rec of this.tiles.values()) this.revokeTile(rec);
    this.tiles.clear();
    window.removeEventListener("resize", this.onResume);
    window.removeEventListener("orientationchange", this.onResume);
    window.removeEventListener("pageshow", this.onResume);
    window.removeEventListener("focus", this.onResume);
    window.removeEventListener("blur", this.onBackground);
    document.removeEventListener("visibilitychange", this.onVisibility);
    window.visualViewport?.removeEventListener("resize", this.onResume);
    this.unbindHost();
    if (this.canvas.parentElement) this.canvas.replaceWith(this.canvas.cloneNode(false));
  }

  canvasElement(): HTMLCanvasElement {
    return this.canvas;
  }

  /** Move the live canvas into a rebuilt map host without dropping pan, zoom, or tiles. */
  reattachHost(): void {
    this.bindHost();
    this.resize();
  }

  private unbindHost(): void {
    const host = this.boundHost;
    if (!host) return;
    host.removeEventListener("contextmenu", this.hostContextMenu);
    host.removeEventListener("touchstart", this.hostTouchStart, true);
    host.removeEventListener("touchmove", this.hostTouchMove, true);
    host.removeEventListener("touchend", this.hostTouchEnd, true);
    host.removeEventListener("touchcancel", this.hostTouchCancel, true);
    this.boundHost = null;
  }

  private bindHost(): void {
    const host = this.canvas.parentElement ?? this.canvas;
    if (this.boundHost === host) return;
    this.unbindHost();
    this.sizeObserver?.disconnect();
    this.sizeObserver = null;
    host.addEventListener("contextmenu", this.hostContextMenu);
    host.addEventListener("touchstart", this.hostTouchStart, { capture: true, passive: false });
    host.addEventListener("touchmove", this.hostTouchMove, { capture: true, passive: false });
    host.addEventListener("touchend", this.hostTouchEnd, { capture: true, passive: false });
    host.addEventListener("touchcancel", this.hostTouchCancel, { capture: true, passive: false });
    this.boundHost = host;
    if (typeof ResizeObserver !== "undefined") {
      this.sizeObserver = new ResizeObserver(() => this.onHostResize());
      this.sizeObserver.observe(host);
    }
  }

  setScene(args: {
    course: CourseData;
    hole: HoleData;
    pin: LatLng;
    player: LatLng;
    target: LatLng | null;
    mode: MapMode;
    demoDrag: boolean;
    playbackShots?: Shot[];
    playbackProgress?: number;
    tracer?: TracerState | null;
    fit?: boolean;
    frameTop?: number;
    frameBottom?: number;
    frameLeft?: number;
    frameRight?: number;
    view?: MapView;
    shots?: Shot[];
    puttMarks?: LatLng[];
    selectedPutt?: number;
    fitAnchor?: LatLng | null;
    fitBounds?: LatLng[] | null;
    editPoint?: LatLng | null;
    approachTarget?: LatLng | null;
    selectedShotId?: string | null;
    moveShotId?: string | null;
    placeMode?: boolean;
    placeFocus?: boolean;
    placeHold?: boolean;
    liveGps?: boolean;
    gpsAccuracyM?: number;
    showApproach?: boolean;
    puttPlace?: boolean;
    editShots?: boolean;
    tapShots?: boolean;
    puttEdit?: boolean;
    pinEdit?: boolean;
    frameMode?: "overview" | "approach";
    scoutTap?: boolean;
    greenTapPin?: boolean;
    camera?: { center: LatLng; scale: number; rotation: number };
    units?: Units;
  }): void {
    const holeChanged = this.hole?.number !== args.hole.number || this.course?.id !== args.course.id;
    const nextTop = args.frameTop ?? 0;
    const nextBottom = args.frameBottom ?? 0;
    const nextLeft = args.frameLeft ?? 0;
    const nextRight = args.frameRight ?? 0;
    const nextView = args.view ?? "hole";
    const frameChanged = nextTop !== this.frameTop || nextBottom !== this.frameBottom || nextLeft !== this.frameLeft || nextRight !== this.frameRight || nextView !== this.view;
    this.frameTop = nextTop;
    this.frameBottom = nextBottom;
    this.frameLeft = nextLeft;
    this.frameRight = nextRight;
    if (holeChanged) this.retryIncompleteTiles();
    this.course = args.course;
    this.hole = args.hole;
    this.pin = args.pin;
    this.player = args.player;
    this.target = args.target;
    this.mode = args.mode;
    this.units = args.units ?? this.units;
    this.demoDrag = args.demoDrag;
    this.view = nextView;
    this.playbackShots = args.playbackShots ?? [];
    this.playbackProgress = args.playbackProgress ?? 1;
    this.tracer = args.tracer ?? null;
    this.holeShots = args.shots ?? [];
    this.puttMarks = args.puttMarks ?? [];
    this.selectedPutt = args.selectedPutt ?? -1;
    this.fitAnchor = args.fitAnchor ?? null;
    this.fitBounds = args.fitBounds?.length ? args.fitBounds.map((p) => ({ ...p })) : null;
    if (args.approachTarget !== undefined) this.approachTarget = args.approachTarget;
    else if (nextView !== "green") this.approachTarget = null;
    if (args.selectedShotId !== undefined) this.selectedShotId = args.selectedShotId;
    if (args.moveShotId !== undefined) this.moveShotId = args.moveShotId;
    if (args.placeMode !== undefined) this.placeMode = args.placeMode;
    if (args.placeFocus !== undefined) this.placeFocus = args.placeFocus;
    if (args.placeHold !== undefined) this.placeHold = args.placeHold;
    if (args.liveGps !== undefined) this.liveGps = args.liveGps;
    if (args.gpsAccuracyM !== undefined) this.gpsAccuracyM = args.gpsAccuracyM;
    if (args.showApproach !== undefined) this.showApproach = args.showApproach;
    if (args.puttPlace !== undefined) this.puttPlace = args.puttPlace;
    if (args.editShots !== undefined) this.editShots = args.editShots;
    if (args.tapShots !== undefined) this.tapShots = args.tapShots;
    if (args.puttEdit !== undefined) this.puttEdit = args.puttEdit;
    if (args.pinEdit !== undefined) this.pinEdit = args.pinEdit;
    if (args.scoutTap !== undefined) this.scoutTap = args.scoutTap;
    if (args.greenTapPin !== undefined) this.greenTapPin = args.greenTapPin;
    const modeChanged = args.frameMode !== undefined && args.frameMode !== this.frameMode;
    if (args.frameMode !== undefined) this.frameMode = args.frameMode;
    if (!this.placeHold) this.clearPlaceHoldTimer();
    const tracerZoom = this.tracer?.greenZoom ?? 0;
    if (args.camera) {
      this.cameraHold = {
        center: { ...args.camera.center },
        scale: args.camera.scale,
        rotation: args.camera.rotation,
        until: performance.now() + 700,
      };
    } else if (args.fit) {
      this.cameraHold = null;
    }
    const holdingCamera = Boolean(this.cameraHold && performance.now() < this.cameraHold.until);
    const shouldFit = !args.camera && !holdingCamera && !this.placeFocus && !this.shotAdjust && !this.puttAdjust && tracerZoom <= 0 && (args.fit || holeChanged || frameChanged || modeChanged || !this.fitted);
    if (shouldFit) {
      this.rotation = this.holeRotation(args.hole);
      if (this.frameMode === "approach" && this.player && this.pin && this.view === "hole") {
        this.rotation = (-bearing(this.player, this.pin) * Math.PI) / 180;
      }
    }
    if (args.editPoint && this.view === "edit") this.center = { ...args.editPoint };
    // A mid-zoom refit snaps the hole camera and then the green tween, which reads as a jump.
    if (shouldFit) {
      this.fitView();
      this.keepAimInFrame();
    }
    if (args.camera) {
      this.center = { ...args.camera.center };
      this.scale = args.camera.scale;
      this.rotation = args.camera.rotation;
      this.fitted = true;
    }
    if (this.tracer) {
      if (tracerZoom <= 0 || holeChanged) this.rememberTracerHoleCam();
      this.syncTracerCamera(this.tracer);
    }
    if (this.width < 2 || this.height < 2) this.resize();
    if (holeChanged) this.paintNow();
    else this.requestDraw();
  }

  setMapMode(mode: MapMode): void {
    this.mode = mode;
    this.requestDraw();
  }

  setPinMode(on: boolean): void {
    this.pinMode = on;
    this.requestDraw();
  }

  setTarget(target: LatLng | null): void {
    this.target = target;
    this.requestDraw();
  }

  setPlaybackProgress(p: number): void {
    this.playbackProgress = p;
    this.requestDraw();
  }

  setTracer(state: TracerState | null): void {
    this.tracer = state;
    if (state) this.syncTracerCamera(state);
    this.requestDraw();
  }

  paintNow(): void {
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    this.draw();
  }

  getTarget(): LatLng | null {
    return this.target;
  }
  draggingTarget(): boolean {
    return this.dragging === "target";
  }

  panScreen(dx: number, dy: number): void {
    this.panBy(dx, dy);
    this.requestDraw();
    this.onView?.();
  }
  getPlayer(): LatLng | null {
    return this.player;
  }
  getPin(): LatLng | null {
    return this.pin;
  }
  getCamera(): { center: LatLng; scale: number; rotation: number } {
    return { center: { ...this.center }, scale: this.scale, rotation: this.rotation };
  }
  getCenter(): LatLng {
    const focus = this.focusScreen();
    return this.fromScreen(focus.x, focus.y);
  }

  private focusScreen(): { x: number; y: number } {
    if (!this.shotAdjust && !this.puttAdjust) return { x: this.width / 2, y: this.height / 2 };
    return { x: this.width / 2, y: Math.max(24, (this.height - this.adjustInset) / 2) };
  }

  beginPlaceFocus(point: LatLng): void {
    this.placeFocus = true;
    this.placeMode = true;
    cancelAnimationFrame(this.placeAnim);
    const startCenter = merc(this.center);
    const endCenter = merc(point);
    const startScale = this.scale;
    const endScale = 2;
    const startShift = this.viewShiftY;
    const started = performance.now();
    const duration = 480;
    const step = (now: number) => {
      const t = Math.min(1, (now - started) / duration);
      const eased = 1 - (1 - t) ** 3;
      this.center = unmerc(
        startCenter.x + (endCenter.x - startCenter.x) * eased,
        startCenter.y + (endCenter.y - startCenter.y) * eased,
      );
      this.scale = startScale * (endScale / startScale) ** eased;
      this.viewShiftY = startShift * (1 - eased);
      this.requestDraw();
      if (t < 1) this.placeAnim = requestAnimationFrame(step);
      else {
        this.placeAnim = 0;
        this.center = { ...point };
        this.scale = endScale;
        this.viewShiftY = 0;
        this.onChange?.();
        this.requestDraw();
      }
    };
    this.placeAnim = requestAnimationFrame(step);
  }

  cancelPlaceFocus(): void {
    cancelAnimationFrame(this.placeAnim);
    this.placeAnim = 0;
    this.placeFocus = false;
  }

  endShotAdjust(): void {
    cancelAnimationFrame(this.placeAnim);
    this.placeAnim = 0;
    this.shotAdjust = false;
    this.adjustInset = 0;
    this.viewShiftY = 0;
  }

  isPuttAdjusting(): boolean {
    return this.puttAdjust;
  }

  endPuttAdjust(): void {
    this.puttAdjust = false;
    if (!this.shotAdjust) {
      this.adjustInset = 0;
      this.viewShiftY = 0;
    }
  }

  beginPuttAdjust(point: LatLng, inset: number): void {
    this.puttAdjust = true;
    this.adjustInset = Math.max(0, inset);
    this.center = { ...point };
    this.viewShiftY = -this.adjustInset / 2;
    this.scale = this.clampScale(Math.max(this.scale, 14));
    this.requestDraw();
  }

  anchorPuttAdjust(point: LatLng): void {
    if (!this.puttAdjust) return;
    this.center = { ...point };
    this.viewShiftY = -this.adjustInset / 2;
    this.requestDraw();
  }

  beginShotAdjust(point: LatLng, inset: number, animate = true): void {
    this.shotAdjust = true;
    this.adjustInset = Math.max(0, inset);
    this.placeMode = false;
    cancelAnimationFrame(this.placeAnim);
    const endShift = -this.adjustInset / 2;
    const endScale = 2;
    if (!animate) {
      this.center = { ...point };
      this.scale = endScale;
      this.viewShiftY = endShift;
      this.requestDraw();
      return;
    }
    const startCenter = merc(this.center);
    const endCenter = merc(point);
    const startScale = this.scale;
    const startShift = this.viewShiftY;
    const started = performance.now();
    const duration = 480;
    const step = (now: number) => {
      const t = Math.min(1, (now - started) / duration);
      const eased = 1 - (1 - t) ** 3;
      this.center = unmerc(
        startCenter.x + (endCenter.x - startCenter.x) * eased,
        startCenter.y + (endCenter.y - startCenter.y) * eased,
      );
      this.scale = startScale * (endScale / startScale) ** eased;
      this.viewShiftY = startShift + (endShift - startShift) * eased;
      this.requestDraw();
      if (t < 1) this.placeAnim = requestAnimationFrame(step);
      else {
        this.placeAnim = 0;
        this.center = { ...point };
        this.scale = endScale;
        this.viewShiftY = endShift;
        this.requestDraw();
      }
    };
    this.placeAnim = requestAnimationFrame(step);
  }
  getApproachTarget(): LatLng | null {
    return this.approachTarget;
  }
  imageryAttribution(): string {
    if (this.mode !== "sat") return "© OpenStreetMap · ODbL";
    return this.imageryFallback ? "Esri · OSM" : "Google · OSM";
  }
  getPuttMarks(): LatLng[] {
    return this.puttMarks.map((p) => ({ ...p }));
  }

  recenter(): void {
    this.fitView();
    this.sharpenPending = true;
    this.requestDraw();
  }

  setSelectedShot(id: string | null): void {
    this.selectedShotId = id;
    this.requestDraw();
  }

  setMoveShot(id: string | null): void {
    this.moveShotId = id;
    this.requestDraw();
  }

  project(p: LatLng): { x: number; y: number } {
    return this.toScreen(p);
  }

  unproject(x: number, y: number): LatLng {
    return this.fromScreen(x, y);
  }

  resize(): void {
    const host = this.canvas.parentElement;
    const hostRect = host?.getBoundingClientRect();
    const canvasRect = this.canvas.getBoundingClientRect();
    // Replay canvases are pinned to the viewport. Size the bitmap to whichever
    // box actually reaches the screen edge so a short parent cannot leave a band.
    const rect = {
      width: Math.max(hostRect?.width ?? 0, canvasRect.width),
      height: Math.max(hostRect?.height ?? 0, canvasRect.height),
    };
    // A backgrounded iOS tab can report a collapsed box. Keep the last good size
    // so the bitmap is not rebuilt into a stretched sliver.
    if (rect.width < 2 || rect.height < 2) {
      this.scheduleSizeRetry();
      return;
    }
    this.sizeRetries = 0;
    const nextDpr = Math.min(window.devicePixelRatio || 1, 3);
    const nextW = Math.max(1, Math.round(rect.width));
    const nextH = Math.max(1, Math.round(rect.height));
    const sizeChanged = nextW !== this.width || nextH !== this.height || nextDpr !== this.dpr;
    this.dpr = nextDpr;
    this.width = nextW;
    this.height = nextH;
    // Fill the host so a stale pixel height cannot leave a dark band under the map.
    this.canvas.style.width = "100%";
    this.canvas.style.height = "100%";
    this.canvas.style.transform = "none";
    this.canvas.style.transformOrigin = "0 0";
    const bitmapW = Math.max(1, Math.round(this.width * this.dpr));
    const bitmapH = Math.max(1, Math.round(this.height * this.dpr));
    if (this.canvas.width !== bitmapW || this.canvas.height !== bitmapH) {
      this.canvas.width = bitmapW;
      this.canvas.height = bitmapH;
    }
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = "high";
    const hold = this.cameraHold && performance.now() < this.cameraHold.until ? this.cameraHold : null;
    if (hold) {
      this.center = { ...hold.center };
      this.scale = hold.scale;
      this.rotation = hold.rotation;
      this.fitted = true;
    } else if (this.hole && sizeChanged && !this.placeFocus && !this.shotAdjust && !this.puttAdjust) {
      this.fitView();
      this.keepAimInFrame();
    } else if (this.hole && sizeChanged) this.keepAimInFrame();
    if ((this.shotAdjust || this.puttAdjust) && sizeChanged) this.viewShiftY = -this.adjustInset / 2;
    if (this.tracer) {
      // Size changes refit the hole first. Save that framing, then restore the in-flight green zoom.
      if (sizeChanged || (this.tracer.greenZoom ?? 0) <= 0) this.rememberTracerHoleCam();
      this.syncTracerCamera(this.tracer);
    }
    if (sizeChanged) this.paintNow();
    else this.requestDraw();
  }

  private scheduleSizeRetry(): void {
    if (this.sizeRetries >= 8) return;
    this.sizeRetries += 1;
    window.clearTimeout(this.settleTimer);
    this.settleTimer = window.setTimeout(() => this.resize(), 60 * this.sizeRetries);
  }

  settleSize(): void {
    this.resetInteraction();
    this.resize();
    requestAnimationFrame(() => this.resize());
    window.clearTimeout(this.settleTimer);
    this.settleTimer = window.setTimeout(() => this.resize(), 150);
  }

  invalidateSize(_options?: { animate?: boolean; pan?: boolean }): void {
    this.settleSize();
  }

  resetInteraction(): void {
    this.pointers.clear();
    this.dragging = "none";
    this.dragShotId = null;
    this.dragPutt = -1;
    this.sightlineHold = false;
    this.sightlineArmed = false;
    this.targetDragOrigin = null;
    this.dragOffset = { x: 0, y: 0 };
    this.wasMultiTouch = false;
    this.pinchDist = 0;
    this.touchDriven = false;
    this.moved = false;
    this.placeHoldFired = false;
    this.placeHoldWorld = null;
    window.clearTimeout(this.longPress);
    this.clearPlaceHoldTimer();
    window.clearTimeout(this.multiTouchTimer);
  }

  hud(): MapHudModel | null {
    if (!this.hole || !this.player || !this.pin) return null;
    const fmb = frontMiddleBack(this.player, this.hole, this.pin);
    let carry: number | null = null;
    let toGreen: number | null = null;
    if (this.target) {
      carry = yardsBetween(this.player, this.target);
      toGreen = yardsBetween(this.target, this.pin);
    }
    const lie = this.course
      ? lieLabel(detectLie(this.target ?? this.player, this.hole, this.course))
      : "";
    return { ...fmb, carry, toGreen, lie };
  }

  private holeRotation(hole: HoleData): number {
    const b = this.view === "green" ? fairwayApproachBearing(hole) : bearing(hole.teePoint, hole.greenCenter);
    return (-b * Math.PI) / 180;
  }

  private fitView(): void {
    if (!this.hole) return;
    if (this.fitBounds?.length) {
      this.fitShotBounds(this.fitBounds);
      this.fitted = true;
      return;
    }
    if (this.view === "green") this.fitGreen();
    else if (this.view === "edit") this.fitEdit();
    else if (this.frameMode === "approach") this.fitApproach();
    else this.fitHole();
    this.fitted = true;
  }

  private fitShotBounds(pts: LatLng[]): void {
    const rot = this.rotation;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of pts) {
      const m = merc(p);
      const rx = m.x * Math.cos(rot) - m.y * Math.sin(rot);
      const ry = m.x * Math.sin(rot) + m.y * Math.cos(rot);
      minX = Math.min(minX, rx);
      maxX = Math.max(maxX, rx);
      minY = Math.min(minY, ry);
      maxY = Math.max(maxY, ry);
    }
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const inv = -rot;
    this.center = unmerc(cx * Math.cos(inv) - cy * Math.sin(inv), cx * Math.sin(inv) + cy * Math.cos(inv));
    this.fitPoints(pts, 0.12);
  }

  private fitHole(): void {
    if (!this.hole) return;
    const tee = this.fitAnchor ?? this.hole.teePoint;
    const pts = [tee, this.hole.teePoint, this.hole.greenCenter, this.hole.pin, ...this.hole.greenPolygon, ...this.hole.routingLine];
    this.center = {
      lat: (tee.lat + this.hole.greenCenter.lat) / 2,
      lng: (tee.lng + this.hole.greenCenter.lng) / 2,
    };
    const tight = Boolean(this.tracer);
    this.fitPoints(pts, tight ? 0.035 : 0.05);
    this.anchorFrame(tee, this.pin ?? this.hole.greenCenter, tight ? 0.94 : 0.92, tight ? 0.05 : 0.06);
  }

  private keepAimInFrame(): void {
    if (!this.hole || this.view !== "hole" || this.fitBounds?.length || this.placeFocus || this.shotAdjust || this.puttAdjust || this.tracer) return;
    if (this.width < 2 || this.height < 2) return;
    const points = (this.frameMode === "approach"
      ? [this.player, this.target, this.pin, this.hole.greenCenter]
      : [this.player, this.target, this.pin, this.hole.teePoint, this.hole.greenCenter]
    ).filter((point): point is LatLng => Boolean(point));
    const padX = 28;
    const padTop = Math.max(28, this.frameTop + 8);
    const padBottom = Math.max(28, this.frameBottom + 8);
    const off = points.some((point) => {
      const screen = this.toScreen(point);
      return screen.x < padX || screen.x > this.width - padX || screen.y < padTop || screen.y > this.height - padBottom;
    });
    if (!off) return;
    this.fitShotBounds(points);
    this.fitted = true;
  }

  private fitApproach(): void {
    if (!this.hole || !this.player || !this.pin) {
      this.fitHole();
      return;
    }
    const pts = [this.player, this.pin, this.hole.greenCenter, this.hole.greenFront, this.hole.greenBack, ...this.hole.greenPolygon];
    this.center = {
      lat: (this.player.lat + this.pin.lat) / 2,
      lng: (this.player.lng + this.pin.lng) / 2,
    };
    this.fitPoints(pts, 0.12);
    this.anchorFrame(this.player, this.pin, 0.82, 0.16);
  }

  private anchorFrame(near: LatLng, far: LatLng, nearFrac: number, farFrac: number): void {
    if (this.height < 40 || this.width < 40) return;
    const top = this.frameTop + 16;
    const bottom = this.height - this.frameBottom - 16;
    const usable = Math.max(80, bottom - top);
    const nearTarget = top + usable * nearFrac;
    const farTarget = top + usable * farFrac;
    const want = Math.max(40, nearTarget - farTarget);
    const rot = this.rotation;
    const spun = (p: LatLng) => {
      const m = merc(p);
      return {
        x: m.x * Math.cos(rot) - m.y * Math.sin(rot),
        y: m.x * Math.sin(rot) + m.y * Math.cos(rot),
      };
    };
    const nearRot = spun(near);
    const farRot = spun(far);
    const span = nearRot.y - farRot.y;
    if (span > 1) this.scale = this.clampScale(want / span);
    const centerY = nearRot.y - (nearTarget - this.height / 2 - this.viewShiftY) / this.scale;
    const centerX = (nearRot.x + farRot.x) / 2;
    const inv = -rot;
    this.center = unmerc(
      centerX * Math.cos(inv) - centerY * Math.sin(inv),
      centerX * Math.sin(inv) + centerY * Math.cos(inv),
    );
  }

  private fitGreen(): void {
    if (!this.hole) return;
    this.center = { ...(this.pin ?? this.hole.greenCenter) };
    this.viewShiftY = (this.frameTop - this.frameBottom) / 2;
    // Native Google z=21 is scale 4 on the z=19 mercator grid.
    this.scale = 4;
    if (!this.greenFitsViewport()) {
      let lo = 1.2;
      let hi = 4;
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        this.scale = mid;
        if (this.greenFitsViewport()) lo = mid;
        else hi = mid;
      }
      this.scale = lo;
    }
    this.greenMinScale = this.scale;
  }

  private clampScale(next: number): number {
    const min = this.view === "green" ? this.greenMinScale : 0.12;
    const max = this.view === "green" ? 28 : 8;
    return clamp(next, min, max);
  }

  private rememberTracerHoleCam(): void {
    this.tracerHoleCam = {
      center: { ...this.center },
      scale: this.scale,
      viewShiftY: this.viewShiftY,
    };
  }

  private measureGreenCamera(): { center: LatLng; scale: number; viewShiftY: number } {
    const saved = {
      center: { ...this.center },
      scale: this.scale,
      viewShiftY: this.viewShiftY,
      view: this.view,
    };
    this.view = "green";
    this.fitGreen();
    const cam = { center: { ...this.center }, scale: this.scale, viewShiftY: this.viewShiftY };
    this.center = saved.center;
    this.scale = saved.scale;
    this.viewShiftY = saved.viewShiftY;
    this.view = saved.view;
    return cam;
  }

  private syncTracerCamera(state: TracerState): void {
    const zoom = clamp(state.greenZoom ?? 0, 0, 1);
    if (zoom <= 0) {
      this.tracerOverlayBorn = 0;
      this.tracerBaseZ = 0;
      this.puttLabelBorn.clear();
      this.applyTracerCamera(state);
      this.prefetchTracerTiles();
      return;
    }
    if (!this.tracerBaseZ) this.tracerBaseZ = this.tileZoom();
    // Green outline, pin emphasis, and putt start fade in only after the camera settles.
    if (zoom >= 1) {
      if (!this.tracerOverlayBorn) this.tracerOverlayBorn = performance.now();
    } else {
      this.tracerOverlayBorn = 0;
    }
    this.applyTracerCamera(state);
    this.prefetchTracerTiles();
  }

  private tracerFade(born: number): number {
    if (!born) return 0;
    return clamp((performance.now() - born) / 220, 0, 1);
  }

  private tracerFadePending(): boolean {
    if (!this.tracer) return false;
    if ((this.tracer.greenZoom ?? 0) >= 1 && this.tracerFade(this.tracerOverlayBorn) < 1) return true;
    for (const born of this.puttLabelBorn.values()) {
      if (this.tracerFade(born) < 1) return true;
    }
    return false;
  }

  private applyTracerCamera(state: TracerState): void {
    const zoom = clamp(state.greenZoom ?? 0, 0, 1);
    this.canvas.dataset.tracerZoom = zoom.toFixed(3);
    if (!this.tracerHoleCam) this.rememberTracerHoleCam();
    const hole = this.tracerHoleCam;
    if (!hole) return;
    if (zoom <= 0) {
      this.center = { ...hole.center };
      this.scale = hole.scale;
      this.viewShiftY = hole.viewShiftY;
      return;
    }
    const green = this.measureGreenCamera();
    // Ease the camera over 850ms. Scale travels in log space, and the pin stays
    // on a straight screen path so the green never slides off the hole framing.
    const eased = zoom < 0.5 ? 4 * zoom * zoom * zoom : 1 - Math.pow(-2 * zoom + 2, 3) / 2;
    const mixed = eased * 0.75 + zoom * 0.25;
    const anchor = this.pin ?? this.hole?.pin;
    this.viewShiftY = hole.viewShiftY + (green.viewShiftY - hole.viewShiftY) * mixed;
    const startScale = Math.max(hole.scale, 0.01);
    const endScale = Math.max(green.scale, 0.01);
    this.scale = startScale * Math.pow(endScale / startScale, mixed);
    if (!anchor) {
      this.center = {
        lat: hole.center.lat + (green.center.lat - hole.center.lat) * mixed,
        lng: hole.center.lng + (green.center.lng - hole.center.lng) * mixed,
      };
      return;
    }
    const from = this.projectCam(hole, anchor);
    const to = this.projectCam(green, anchor);
    this.center = this.centerPlacing(anchor, {
      x: from.x + (to.x - from.x) * mixed,
      y: from.y + (to.y - from.y) * mixed,
    });
  }

  private projectCam(cam: { center: LatLng; scale: number; viewShiftY: number }, point: LatLng): { x: number; y: number } {
    const saved = { center: this.center, scale: this.scale, viewShiftY: this.viewShiftY };
    this.center = cam.center;
    this.scale = cam.scale;
    this.viewShiftY = cam.viewShiftY;
    const screen = this.toScreen(point);
    this.center = saved.center;
    this.scale = saved.scale;
    this.viewShiftY = saved.viewShiftY;
    return screen;
  }

  private centerPlacing(point: LatLng, screen: { x: number; y: number }): LatLng {
    const rx = (screen.x - this.width / 2) / this.scale;
    const ry = (screen.y - this.height / 2 - this.viewShiftY) / this.scale;
    const rot = -this.rotation;
    const dx = rx * Math.cos(rot) - ry * Math.sin(rot);
    const dy = rx * Math.sin(rot) + ry * Math.cos(rot);
    const m = merc(point);
    return unmerc(m.x - dx, m.y - dy);
  }

  private greenFitsViewport(): boolean {
    if (!this.hole) return false;
    const pts = [...this.hole.greenPolygon, this.pin ?? this.hole.pin, ...this.puttMarks];
    return pts.every((p) => {
      const s = this.toScreen(p);
      return s.x > 18 && s.x < this.width - 18 && s.y > this.frameTop + 16 && s.y < this.height - this.frameBottom - 16;
    });
  }

  private fitEdit(): void {
    this.viewShiftY = 0;
    // Native z=19 detail around the shot, slightly overzoomed for lie placement.
    this.scale = 2.15;
  }

  private fitPoints(pts: LatLng[], padFrac: number): void {
    const w = this.width || 390;
    const h = this.height || 520;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const rot = this.rotation;
    const c = merc(this.center);
    for (const p of pts) {
      const m = merc(p);
      const dx = m.x - c.x;
      const dy = m.y - c.y;
      const rx = dx * Math.cos(rot) - dy * Math.sin(rot);
      const ry = dx * Math.sin(rot) + dy * Math.cos(rot);
      minX = Math.min(minX, rx);
      maxX = Math.max(maxX, rx);
      minY = Math.min(minY, ry);
      maxY = Math.max(maxY, ry);
    }
    const spanX = Math.max(40, maxX - minX);
    const spanY = Math.max(40, maxY - minY);
    const padLeft = this.frameLeft > 0 ? this.frameLeft : Math.max(18, w * padFrac);
    const padRight = this.frameRight > 0 ? this.frameRight : Math.max(18, w * padFrac);
    const padTop = this.frameTop > 0 && this.fitBounds?.length ? this.frameTop : Math.max(h * padFrac, this.frameTop + 12);
    const padBottom = this.frameBottom > 0 && this.fitBounds?.length ? this.frameBottom : Math.max(h * padFrac, this.frameBottom + 12);
    this.scale = Math.min((w - padLeft - padRight) / spanX, (h - padTop - padBottom) / spanY);
    this.scale *= 0.98;
    this.viewShiftY = (padTop - padBottom) / 2;
  }

  private bind(): void {
    const el = this.canvas;
    el.addEventListener("pointerdown", (e) => this.onDown(e));
    el.addEventListener("pointermove", (e) => this.onMove(e));
    el.addEventListener("pointerup", (e) => this.onUp(e));
    el.addEventListener("pointercancel", (e) => this.onPointerGone(e));
    el.addEventListener("lostpointercapture", (e) => this.onPointerGone(e));
    el.addEventListener("wheel", (e) => this.onWheel(e), { passive: false });
    el.addEventListener("contextmenu", (e) => e.preventDefault());
    this.bindHost();
    window.addEventListener("resize", this.onResume);
    window.addEventListener("orientationchange", this.onResume);
    window.addEventListener("pageshow", this.onResume);
    window.addEventListener("focus", this.onResume);
    window.addEventListener("blur", this.onBackground);
    document.addEventListener("visibilitychange", this.onVisibility);
    window.visualViewport?.addEventListener("resize", this.onResume);
    el.addEventListener("touchcancel", this.onBackground);
  }

  private onResume = (): void => {
    this.settleSize();
  };

  private onBackground = (): void => {
    this.resetInteraction();
  };

  private onVisibility = (): void => {
    if (document.visibilityState === "visible") this.settleSize();
    else this.resetInteraction();
  };

  private onHostResize = (): void => {
    const host = this.canvas.parentElement;
    const rect = host?.getBoundingClientRect();
    if (!rect || rect.width < 2 || rect.height < 2) return;
    const nextW = Math.round(rect.width);
    const nextH = Math.round(rect.height);
    if (nextW === this.width && nextH === this.height) return;
    this.settleSize();
  };

  private onTouchStart(e: TouchEvent): void {
    if (!this.touchOnMap(e)) return;
    this.touchDriven = true;
    if (e.cancelable) e.preventDefault();
    for (const touch of Array.from(e.changedTouches)) {
      this.beginPointer(touch.identifier, touch.clientX, touch.clientY, false);
    }
  }

  private onTouchMove(e: TouchEvent): void {
    if (!this.touchDriven) return;
    if (e.cancelable) e.preventDefault();
    for (const touch of Array.from(e.touches)) {
      this.movePointer(touch.identifier, touch.clientX, touch.clientY);
    }
  }

  private onTouchEnd(e: TouchEvent): void {
    if (!this.touchDriven) return;
    if (e.cancelable) e.preventDefault();
    for (const touch of Array.from(e.changedTouches)) {
      this.endPointer(touch.identifier, touch.clientX, touch.clientY);
    }
    if (e.touches.length === 0) this.touchDriven = false;
  }

  private touchOnMap(e: TouchEvent): boolean {
    const node = e.target;
    if (!(node instanceof Node)) return false;
    return node === this.canvas || this.canvas.contains(node);
  }

  private onPointerGone(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    this.dropPointer(e.pointerId);
  }

  private dropPointer(pointerId: number): void {
    const had = this.pointers.has(pointerId);
    this.pointers.delete(pointerId);
    window.clearTimeout(this.longPress);
    if (this.pointers.size < 2) this.pinchDist = 0;
    if (this.pointers.size === 0) {
      this.wasMultiTouch = false;
      if (had && this.dragging === "shot" && this.dragShotId) {
        const shot = this.holeShots.find((s) => s.id === this.dragShotId);
        if (shot) this.onShotMoved?.(shot.id, shot.start);
      }
      this.clearGesture();
    } else if (this.pointers.size === 1) {
      this.wasMultiTouch = false;
    }
    this.sharpenPending = true;
    this.requestDraw();
  }

  private onDown(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    this.canvas.setPointerCapture(e.pointerId);
    this.beginPointer(e.pointerId, e.clientX, e.clientY, true);
  }

  private beginPointer(pointerId: number, clientX: number, clientY: number, mouseLike: boolean): void {
    if (mouseLike && this.pointers.size >= 1 && !this.wasMultiTouch) {
      const only = [...this.pointers.values()][0];
      if (only && Math.hypot(only.x - clientX, only.y - clientY) > 2 && this.pointers.size === 1) {
        const age = performance.now() - this.downAt;
        if (age > 700) this.pointers.clear();
      }
    }
    this.pointers.set(pointerId, { x: clientX, y: clientY });
    window.clearTimeout(this.multiTouchTimer);
    if (this.pointers.size >= 2) {
      this.wasMultiTouch = true;
      this.moved = true;
      window.clearTimeout(this.longPress);
      this.clearPlaceHoldTimer();
      this.sightlineArmed = false;
      this.sightlineHold = false;
      if (this.dragging === "target" && this.targetDragOrigin) {
        if (this.view === "green") this.approachTarget = { ...this.targetDragOrigin };
        else this.target = { ...this.targetDragOrigin };
      }
      this.dragging = "none";
      this.dragShotId = null;
      this.dragPutt = -1;
      this.pinchDist = this.currentPinch();
      this.requestDraw();
      return;
    }
    if (this.wasMultiTouch) return;
    this.moved = false;
    this.downAt = performance.now();
    window.clearTimeout(this.longPress);
    this.clearPlaceHoldTimer();
    this.placeHoldFired = false;
    this.sightlineArmed = false;
    this.sightlineHold = false;
    const pt = this.localClient(clientX, clientY);
    this.lastPtr = pt;
    if (this.placeFocus || this.shotAdjust || this.puttAdjust) {
      cancelAnimationFrame(this.placeAnim);
      this.placeAnim = 0;
      this.dragging = "pan";
      return;
    }
    if (this.view === "hole" && this.placeMode) {
      this.dragging = "pan";
      return;
    }
    if (this.view === "edit") {
      this.dragging = "pan";
      return;
    }
    if (this.view === "green") {
      const puttIdx = this.puttEdit ? this.hitPutt(pt) : -1;
      if (puttIdx >= 0) {
        this.dragging = "putt";
        this.dragPutt = puttIdx;
        const dot = this.toScreen(this.puttMarks[puttIdx]);
        this.dragOffset = { x: dot.x - pt.x, y: dot.y - pt.y };
        return;
      }
      if (this.showApproach && this.approachTarget && this.hit(pt, this.approachTarget, 28)) {
        this.dragging = "target";
        this.targetDragOrigin = { ...this.approachTarget };
        this.dragOffset = { x: 0, y: 0 };
        return;
      }
      if (this.pinEdit && this.pin && this.hit(pt, this.pin, 28)) {
        this.dragging = "pin";
        return;
      }
      if (this.nearSightline(pt)) {
        this.armSightline(pt);
        return;
      }
      this.dragging = "pan";
      return;
    }
    const shot = this.hitShot(pt);
    if (shot && (this.moveShotId === shot.id || this.editShots)) {
      this.dragShotId = shot.id;
      this.dragging = "shot";
      this.dragMoved = false;
      this.shotDown = { x: pt.x, y: pt.y };
      return;
    }
    if (this.pinEdit && this.pin && this.hit(pt, this.pin, 26)) {
      this.dragging = "pin";
      return;
    }
    if (this.target && this.hit(pt, this.target, 28)) {
      this.dragging = "target";
      this.targetDragOrigin = { ...this.target };
      this.dragOffset = { x: 0, y: 0 };
      return;
    }
    if (this.demoDrag && this.player && this.hit(pt, this.player, 26)) {
      this.dragging = "player";
      return;
    }
    const tightShot = shot && this.hitShotWithin(pt, shot, 14);
    if (this.nearSightline(pt) && !tightShot) {
      this.armSightline(pt);
      return;
    }
    if (shot) {
      this.dragShotId = shot.id;
      this.dragging = "pan";
      return;
    }
    this.dragging = "pan";
    this.armPlaceHold(pt);
  }

  private armSightline(pt: { x: number; y: number }): void {
    this.dragging = "pan";
    this.sightlineArmed = true;
    this.sightlineHold = false;
    this.sightlineDown = { x: pt.x, y: pt.y };
    window.clearTimeout(this.longPress);
    this.longPress = window.setTimeout(() => {
      if (!this.sightlineArmed || this.sightlineHold) return;
      const travel = Math.hypot(this.lastPtr.x - this.sightlineDown.x, this.lastPtr.y - this.sightlineDown.y);
      if (travel > 10) return;
      this.engageSightline(this.lastPtr);
    }, 150);
  }

  private engageSightline(pt: { x: number; y: number }): void {
    const aim = this.view === "green" ? this.approachTarget : this.target;
    if (!aim) return;
    window.clearTimeout(this.longPress);
    this.sightlineArmed = false;
    this.sightlineHold = true;
    this.dragging = "target";
    this.moved = true;
    this.targetDragOrigin = { ...aim };
    const circle = this.toScreen(aim);
    this.dragOffset = { x: circle.x - pt.x, y: circle.y - pt.y };
    this.lastPtr = { x: pt.x, y: pt.y };
    this.requestDraw();
  }

  private onMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    this.movePointer(e.pointerId, e.clientX, e.clientY);
  }

  private movePointer(pointerId: number, clientX: number, clientY: number): void {
    if (!this.pointers.has(pointerId)) return;
    this.pointers.set(pointerId, { x: clientX, y: clientY });
    if (this.pointers.size >= 2 || this.wasMultiTouch) {
      this.wasMultiTouch = true;
      this.sightlineArmed = false;
      window.clearTimeout(this.longPress);
      this.clearPlaceHoldTimer();
      if (this.pointers.size >= 2) {
        const d = this.currentPinch();
        if (this.pinchDist > 0 && d > 0) {
          const factor = d / this.pinchDist;
          const focal = this.pinchFocal();
          this.applyZoom(factor, focal.x, focal.y);
          this.pinchDist = d;
          this.requestDraw();
          if (this.shotAdjust) this.applyAdjustShot();
          if (this.puttAdjust) this.applyAdjustPutt();
          if (this.placeFocus || this.shotAdjust || this.puttAdjust) this.onChange?.();
        }
      }
      return;
    }
    const pt = this.localClient(clientX, clientY);
    if (this.placeHoldTimer && Math.hypot(pt.x - this.placeHoldDown.x, pt.y - this.placeHoldDown.y) > 10) {
      this.clearPlaceHoldTimer();
    }
    if (this.placeHoldFired) return;
    if (this.sightlineArmed && !this.sightlineHold) {
      this.lastPtr = pt;
      const travel = Math.hypot(pt.x - this.sightlineDown.x, pt.y - this.sightlineDown.y);
      if (travel <= 10) return;
      this.engageSightline(pt);
    }
    const dx = pt.x - this.lastPtr.x;
    const dy = pt.y - this.lastPtr.y;
    if (Math.hypot(dx, dy) > 3) {
      this.moved = true;
      if (this.dragging !== "shot" && this.dragging !== "target" && this.dragging !== "putt") {
        window.clearTimeout(this.longPress);
      }
    }
    if ((this.dragging === "pan" || this.view === "edit") && this.moved && this.dragging !== "shot" && !this.sightlineArmed) {
      this.panBy(dx, dy);
      this.lastPtr = pt;
      this.requestDraw();
      this.onView?.();
      if (this.shotAdjust) this.applyAdjustShot();
      if (this.puttAdjust) this.applyAdjustPutt();
      if (this.view === "edit" || this.placeFocus || this.shotAdjust || this.puttAdjust) this.onChange?.();
    } else if (this.dragging === "target") {
      const next = this.sightlineHold
        ? this.fromScreen(pt.x + this.dragOffset.x, pt.y + this.dragOffset.y)
        : this.fromScreen(pt.x + this.dragOffset.x, pt.y - (this.view === "green" ? 0 : 52));
      if (this.view === "green") this.approachTarget = next;
      else this.target = next;
      this.lastPtr = pt;
      this.requestDraw();
      if (this.view === "green" && this.approachTarget) this.onApproachTarget?.(this.approachTarget);
      else this.onChange?.();
    } else if (this.dragging === "player") {
      this.player = this.fromScreen(pt.x, pt.y);
      this.lastPtr = pt;
      this.requestDraw();
      this.onChange?.();
    } else if (this.dragging === "pin") {
      let next = this.fromScreen(pt.x, pt.y);
      if (this.view === "green" && this.hole && !pointInPolygon(next, this.hole.greenPolygon)) {
        next = nearestPointOnPolygon(next, this.hole.greenPolygon);
      }
      this.pin = next;
      this.lastPtr = pt;
      this.requestDraw();
      this.onChange?.();
    } else if (this.dragging === "shot" && this.dragShotId) {
      const travel = Math.hypot(pt.x - this.shotDown.x, pt.y - this.shotDown.y);
      if (!this.dragMoved && travel < 8) return;
      this.dragMoved = true;
      this.moved = true;
      const at = this.fromScreen(pt.x, pt.y);
      const shot = this.holeShots.find((s) => s.id === this.dragShotId);
      if (shot) {
        shot.start = at;
        this.relinkLocalShots();
        this.onShotDrag?.(shot.id, at);
      }
      this.lastPtr = pt;
      this.requestDraw();
    } else if (this.dragging === "putt" && this.dragPutt >= 0) {
      const next = this.fromScreen(pt.x + this.dragOffset.x, pt.y + this.dragOffset.y);
      this.puttMarks[this.dragPutt] = this.clampPutt(next);
      this.lastPtr = pt;
      this.requestDraw();
      this.onChange?.();
    }
  }

  private onUp(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    this.endPointer(e.pointerId, e.clientX, e.clientY);
  }

  private endPointer(pointerId: number, clientX: number, clientY: number): void {
    if (!this.pointers.has(pointerId) && this.pointers.size === 0 && this.dragging === "none" && !this.sightlineArmed) return;
    this.pointers.delete(pointerId);
    window.clearTimeout(this.longPress);
    this.clearPlaceHoldTimer();
    const pt = this.localClient(clientX, clientY);
    if (this.placeHoldFired) {
      this.placeHoldFired = false;
      this.placeHoldWorld = null;
      this.clearGesture();
      this.pinchDist = 0;
      this.sharpenPending = true;
      this.requestDraw();
      return;
    }
    if (this.wasMultiTouch) {
      if (this.shotAdjust) {
        this.applyAdjustShot();
        const shot = this.holeShots.find((s) => s.id === this.selectedShotId);
        if (shot) this.onShotMoved?.(shot.id, shot.start);
      }
      if (this.puttAdjust) {
        this.applyAdjustPutt();
        this.onChange?.();
      }
      this.clearGesture();
      this.pinchDist = 0;
      if (this.pointers.size === 0) {
        window.clearTimeout(this.multiTouchTimer);
        this.multiTouchTimer = window.setTimeout(() => {
          if (this.pointers.size === 0) this.wasMultiTouch = false;
        }, 80);
      }
      this.sharpenPending = true;
      this.requestDraw();
      return;
    }
    const tap = !this.moved && performance.now() - this.downAt < 450;
    if (this.dragging === "shot" && this.dragShotId) {
      const shot = this.holeShots.find((s) => s.id === this.dragShotId);
      if (shot && this.dragMoved) this.onShotMoved?.(shot.id, shot.start);
      else if (shot) this.onShotTap?.(shot.id);
    } else if (this.dragging === "target" && this.view === "green" && this.approachTarget) {
      this.onApproachTarget?.(this.approachTarget);
    } else if (this.dragging === "putt") {
      if (tap && this.onPuttTap && this.dragPutt >= 0) this.onPuttTap(this.dragPutt);
      else this.onChange?.();
    } else if (this.shotAdjust && this.moved && this.hole) {
      this.applyAdjustShot();
      const shot = this.holeShots.find((s) => s.id === this.selectedShotId);
      if (shot) this.onShotMoved?.(shot.id, shot.start);
    } else if (this.puttAdjust && this.moved) {
      this.applyAdjustPutt();
      this.onChange?.();
    } else if (tap && this.puttAdjust) {
      const idx = this.hitPutt(pt);
      if (idx >= 0 && idx !== this.selectedPutt) this.onPuttTap?.(idx);
    } else if (tap && this.hole && this.pin) {
      const world = this.fromScreen(pt.x, pt.y);
      if (this.view === "green") {
        if (this.puttPlace && this.dragging !== "pin") {
          this.onPlacePutt?.(world);
        } else if (this.showApproach && this.dragging !== "pin") {
          this.approachTarget = world;
          this.onApproachTarget?.(world);
        }
      } else if (this.view === "hole" && this.placeMode && !this.placeFocus) {
        this.onPlaceShot?.(world);
      } else if (this.view === "hole" && this.placeFocus) {
        this.onChange?.();
      } else if (this.view === "hole" && this.shotAdjust) {
        const shot = this.hitShot(pt);
        if (shot && shot.id !== this.selectedShotId) this.onShotTap?.(shot.id);
      } else if (this.view === "hole") {
        const shot = this.hitShot(pt);
        if (shot && (this.editShots || this.tapShots)) this.onShotTap?.(shot.id);
        else if (this.scoutTap) {
          this.onHoleTap?.(world, pt);
        } else if (this.greenTapPin && this.hole && pointInPolygon(world, this.hole.greenPolygon)) {
          this.pin = world;
          this.onChange?.();
        } else if (!shot) {
          this.target = world;
          this.onChange?.();
        }
      }
    }
    this.clearGesture();
    this.pinchDist = 0;
    this.sharpenPending = true;
    this.requestDraw();
  }

  private clearGesture(): void {
    this.dragging = "none";
    this.dragShotId = null;
    this.dragMoved = false;
    this.dragPutt = -1;
    this.targetDragOrigin = null;
    this.sightlineHold = false;
    this.sightlineArmed = false;
    this.dragOffset = { x: 0, y: 0 };
  }

  private clearPlaceHoldTimer(): void {
    window.clearTimeout(this.placeHoldTimer);
    this.placeHoldTimer = 0;
  }

  private armPlaceHold(pt: { x: number; y: number }): void {
    this.clearPlaceHoldTimer();
    if (!this.placeHold || this.view !== "hole" || this.placeFocus || this.placeMode) return;
    if (this.moveShotId || this.tracer || this.playbackShots.length || !this.hole || !this.pin) return;
    if (this.hitShot(pt)) return;
    if (this.hit(pt, this.pin, 26)) return;
    if (this.target && this.hit(pt, this.target, 28)) return;
    if (this.demoDrag && this.player && this.hit(pt, this.player, 26)) return;
    if (this.nearSightline(pt)) return;
    this.placeHoldDown = { x: pt.x, y: pt.y };
    this.placeHoldWorld = this.fromScreen(pt.x, pt.y);
    this.placeHoldTimer = window.setTimeout(() => this.firePlaceHold(), 450);
  }

  private firePlaceHold(): void {
    this.placeHoldTimer = 0;
    const at = this.placeHoldWorld;
    if (!at || !this.placeHold || this.pointers.size !== 1 || this.placeFocus || this.placeMode) return;
    const travel = Math.hypot(this.lastPtr.x - this.placeHoldDown.x, this.lastPtr.y - this.placeHoldDown.y);
    if (travel > 10) return;
    this.placeHoldFired = true;
    this.dragging = "none";
    this.moved = true;
    try {
      navigator.vibrate?.(15);
    } catch {
      /* Haptics are optional. */
    }
    this.onPlaceShot?.(at);
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.92 : 1.08;
    const focal = this.localClient(e.clientX, e.clientY);
    this.applyZoom(factor, focal.x, focal.y);
    if (this.shotAdjust) this.applyAdjustShot();
    if (this.puttAdjust) this.applyAdjustPutt();
    if (this.placeFocus || this.shotAdjust || this.puttAdjust) this.onChange?.();
    if (this.shotAdjust) {
      const shot = this.holeShots.find((s) => s.id === this.selectedShotId);
      if (shot) this.onShotMoved?.(shot.id, shot.start);
    }
    this.sharpenPending = true;
    this.requestDraw();
  }

  private hitShot(pt: { x: number; y: number }): Shot | null {
    for (let i = this.holeShots.length - 1; i >= 0; i--) {
      const shot = this.holeShots[i];
      if (shot.putt) continue;
      if (this.hitShotWithin(pt, shot, 38)) return shot;
    }
    return null;
  }

  private hitShotWithin(pt: { x: number; y: number }, shot: Shot, radius: number): boolean {
    const s = this.shotScreen(shot);
    return Math.hypot(pt.x - s.x, pt.y - s.y) <= radius;
  }

  private shotScreen(shot: Shot): { x: number; y: number } {
    return this.toScreen(shot.start);
  }

  private nearSightline(pt: { x: number; y: number }): boolean {
    if (!this.player || !this.pin) return false;
    const aim = this.view === "green" ? this.approachTarget : this.target;
    if (!aim) return false;
    const p = this.toScreen(this.player);
    const t = this.toScreen(aim);
    const g = this.toScreen(this.pin);
    // 28px corridor: solid line below the circle, the segment on to the pin,
    // and the dashed extension past the target on the main map.
    if (distToSegment(pt, p, t) <= 28 || distToSegment(pt, t, g) <= 28) return true;
    if (this.view === "green") return false;
    const end = clipRayToRect(t.x, t.y, t.x - p.x, t.y - p.y, this.width, this.height);
    return Boolean(end && distToSegment(pt, t, end) <= 28);
  }

  private clampPutt(p: LatLng): LatLng {
    if (!this.hole) return p;
    if (pointInPolygon(p, this.hole.greenPolygon)) return p;
    return nearestPointOnPolygon(p, this.hole.greenPolygon);
  }

  private hitPutt(pt: { x: number; y: number }): number {
    for (let i = this.puttMarks.length - 1; i >= 0; i--) {
      if (this.hit(pt, this.puttMarks[i], 22) || this.hitPuttPill(pt, i)) return i;
    }
    return -1;
  }

  private puttFeet(p: LatLng): number {
    if (!this.pin) return 1;
    return Math.max(1, Math.round(yardsBetween(p, this.pin) * 3));
  }

  private puttPillRect(index: number): { x: number; y: number; w: number; h: number } | null {
    const mark = this.puttMarks[index];
    if (!mark) return null;
    const s = this.toScreen(mark);
    const label = `${this.puttFeet(mark)} ft`;
    this.ctx.font = "800 12px -apple-system, sans-serif";
    const w = Math.max(44, this.ctx.measureText(label).width + 16);
    return { x: s.x + 14, y: s.y - 28, w, h: 28 };
  }

  private hitPuttPill(pt: { x: number; y: number }, index: number): boolean {
    const rect = this.puttPillRect(index);
    if (!rect) return false;
    const pad = 12;
    return pt.x >= rect.x - pad && pt.x <= rect.x + rect.w + pad && pt.y >= rect.y - pad && pt.y <= rect.y + rect.h + pad;
  }

  private currentPinch(): number {
    const pts = [...this.pointers.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  private pinchFocal(): { x: number; y: number } {
    const pts = [...this.pointers.values()];
    return this.localClient((pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2);
  }

  private viewCamera() {
    return {
      center: this.center,
      scale: this.scale,
      rotation: this.rotation,
      viewShiftY: this.viewShiftY,
      width: this.width,
      height: this.height,
    };
  }

  private applyZoom(factor: number, focalX: number, focalY: number): void {
    const next = zoomAbout(this.viewCamera(), factor, focalX, focalY, (scale) => this.clampScale(scale));
    this.scale = next.scale;
    this.center = next.center;
  }

  private panBy(dx: number, dy: number): void {
    const rot = this.rotation;
    const mx = (dx * Math.cos(-rot) - dy * Math.sin(-rot)) / this.scale;
    const my = (dx * Math.sin(-rot) + dy * Math.cos(-rot)) / this.scale;
    const c = merc(this.center);
    this.center = unmerc(c.x - mx, c.y - my);
  }

  private localClient(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    const sx = r.width > 0 ? this.width / r.width : 1;
    const sy = r.height > 0 ? this.height / r.height : 1;
    return { x: (clientX - r.left) * sx, y: (clientY - r.top) * sy };
  }

  private hit(pt: { x: number; y: number }, ll: LatLng, r: number): boolean {
    const s = this.toScreen(ll);
    return Math.hypot(pt.x - s.x, pt.y - s.y) <= r;
  }

  private toScreen(p: LatLng): { x: number; y: number } {
    return projectPoint(this.viewCamera(), p);
  }

  private fromScreen(x: number, y: number): LatLng {
    return unprojectPoint(this.viewCamera(), x, y);
  }

  requestDraw(): void {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.draw();
      this.onView?.();
    });
  }

  private draw(): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    if (!w || !h) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, w, h);
    if (this.mode === "vec") {
      ctx.fillStyle = "#17281E";
      ctx.fillRect(0, 0, w, h);
      this.drawVector();
    } else {
      ctx.fillStyle = "#0b1a12";
      ctx.fillRect(0, 0, w, h);
      this.drawSatellite();
      const tracerZoom = this.tracer?.greenZoom ?? 0;
      const holdSharpen = !!this.tracer && tracerZoom > 0 && (tracerZoom < 1 || this.tracerFadePending() || this.tileFadePending);
      if (this.sharpenPending && this.pointers.size === 0 && !holdSharpen && !this.tracer) {
        this.sharpen();
        this.sharpenPending = false;
      }
    }
    this.mapPills = [];
    if (this.tracer) this.drawTracer();
    else if (this.playbackShots.length) this.drawPlayback();
    else if (this.view === "edit") this.drawCrosshair();
    else if (this.view === "green") this.drawGreenOverlay();
    else {
      this.drawPlayOverlay();
      this.drawStrategyOverlay();
    }
    if (this.placeFocus || this.shotAdjust || this.puttAdjust) this.drawCrosshair();
    this.canvas.dataset.placeFocus = this.placeFocus ? "1" : "0";
    this.canvas.dataset.shotAdjust = this.shotAdjust ? "1" : "0";
    this.canvas.dataset.puttAdjust = this.puttAdjust ? "1" : "0";
    const focus = this.focusScreen();
    this.canvas.dataset.crosshair = `${Math.round(focus.x)},${Math.round(focus.y)}`;
    if (this.sightlineHold || this.tracerFadePending() || this.tileFadePending) this.requestDraw();
    evictLru(this.tiles, TILE_CACHE_LIMIT, (evicted) => this.revokeTile(evicted), this.frameTiles);
  }

  private tileZoom(): number {
    const z = Math.round(MERC_Z + Math.log2(Math.max(this.scale, 0.01)));
    return satelliteTileZoom(this.view, z, satelliteProvider.minZoom, MAX_Z);
  }

  private tilePad(): number {
    return this.tracer ? 4 : 1;
  }

  private visibleTileRange(z: number): { x0: number; x1: number; y0: number; y1: number; n: number } {
    const corners = [
      this.fromScreen(0, 0),
      this.fromScreen(this.width, 0),
      this.fromScreen(0, this.height),
      this.fromScreen(this.width, this.height),
    ];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const c of corners) {
      const t = lngLatToTile(c.lng, c.lat, z);
      minX = Math.min(minX, t.x);
      maxX = Math.max(maxX, t.x);
      minY = Math.min(minY, t.y);
      maxY = Math.max(maxY, t.y);
    }
    const pad = this.tilePad();
    return {
      x0: Math.floor(minX) - pad,
      x1: Math.floor(maxX) + pad,
      y0: Math.floor(minY) - pad,
      y1: Math.floor(maxY) + pad,
      n: 2 ** z,
    };
  }

  private tileReady(rec: TileRec): boolean {
    return (rec.status === "ready" || rec.status === "fallback") && !!rec.img;
  }

  private tileFade(rec: TileRec): number {
    if (!rec.readyAt) return 1;
    const alpha = clamp((performance.now() - rec.readyAt) / 180, 0, 1);
    if (alpha < 1) this.tileFadePending = true;
    return alpha;
  }

  private prefetchTracerTiles(): void {
    if (!this.tracer || !this.hole) return;
    const green = this.measureGreenCamera();
    const saved = { center: { ...this.center }, scale: this.scale, viewShiftY: this.viewShiftY };
    const startZ = this.tracerBaseZ || this.tileZoom();
    this.center = { ...green.center };
    this.scale = green.scale;
    this.viewShiftY = green.viewShiftY;
    const destZ = Math.max(startZ, this.tileZoom());
    for (let z = startZ; z <= destZ; z++) {
      const range = this.visibleTileRange(z);
      for (let x = range.x0; x <= range.x1; x++) {
        for (let y = range.y0; y <= range.y1; y++) {
          if (y < 0 || y >= range.n) continue;
          this.ensureTile(z, ((x % range.n) + range.n) % range.n, y);
        }
      }
    }
    this.center = saved.center;
    this.scale = saved.scale;
    this.viewShiftY = saved.viewShiftY;
  }

  private paintTileLevel(z: number, fade: boolean): { missing: number; needed: number; fallback: boolean } {
    const range = this.visibleTileRange(z);
    let missing = 0;
    let needed = 0;
    let fallback = false;
    for (let x = range.x0; x <= range.x1; x++) {
      for (let y = range.y0; y <= range.y1; y++) {
        const tx = ((x % range.n) + range.n) % range.n;
        if (y < 0 || y >= range.n) continue;
        needed++;
        const rec = this.ensureTile(z, tx, y);
        if (this.tileReady(rec) && rec.img) {
          const alpha = fade ? this.tileFade(rec) : 1;
          if (alpha < 1) this.drawParentTile(tx, y, z);
          this.drawTile(rec.img, rec.drawX, rec.drawY, rec.drawZ, alpha);
          if (rec.source === "esri") fallback = true;
        } else {
          this.drawParentTile(tx, y, z);
          missing++;
        }
      }
    }
    return { missing, needed, fallback };
  }

  private drawSatellite(): void {
    this.tileFadePending = false;
    this.frameTiles.clear();
    const z = this.tileZoom();
    const zoom = this.tracer?.greenZoom ?? 0;
    const zooming = !!this.tracer && zoom > 0;
    this.canvas.dataset.zoom = String(z);
    this.canvas.dataset.scale = this.scale.toFixed(2);
    this.canvas.dataset.center = `${this.center.lat},${this.center.lng}`;
    this.canvas.dataset.rotation = this.rotation.toFixed(5);
    this.canvas.dataset.shift = this.viewShiftY.toFixed(2);
    this.canvas.dataset.baseZoom = String(this.tracerBaseZ || z);
    // Keep the hole-view tiles scaled underneath for the whole green zoom.
    // Higher-res tiles paint on top only after they decode, so the canvas never blanks.
    if (zooming && this.tracerBaseZ && this.tracerBaseZ < z) {
      this.paintTileLevel(this.tracerBaseZ, false);
    }
    const painted = this.paintTileLevel(z, true);
    this.canvas.dataset.tileMissing = String(painted.missing);
    this.imageryFallback = painted.fallback;
    if (painted.needed > 0 && painted.missing === painted.needed && !navigator.onLine) {
      this.missCount++;
      if (this.missCount === 2) this.onTileMissOffline?.();
    } else {
      this.missCount = 0;
    }
  }

  private drawTile(img: HTMLImageElement, x: number, y: number, z: number, alpha = 1): void {
    const nw = tileCorner(x, y, z);
    const se = tileCorner(x + 1, y + 1, z);
    const p0 = this.toScreen(nw);
    const p1 = this.toScreen({ lat: nw.lat, lng: se.lng });
    const p3 = this.toScreen({ lat: se.lat, lng: nw.lng });
    if (alpha >= 1) {
      this.drawImageQuad(img, p0, p1, p3);
      return;
    }
    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.drawImageQuad(img, p0, p1, p3);
    this.ctx.restore();
  }

  private drawParentTile(x: number, y: number, z: number): void {
    let pz = z;
    let px = x;
    let py = y;
    while (pz > satelliteProvider.minZoom) {
      pz -= 1;
      px = Math.floor(px / 2);
      py = Math.floor(py / 2);
      const rec = this.ensureTile(pz, px, py);
      if (!this.tileReady(rec) || !rec.img) continue;
      // Draw the nearest ready ancestor so a missing child never blanks to the dark fill.
      this.drawTile(rec.img, rec.drawX, rec.drawY, rec.drawZ);
      return;
    }
  }

  private gradeTile(img: HTMLImageElement): HTMLCanvasElement {
    const cached = this.gradedTiles.get(img);
    if (cached) return cached;
    const canvas = document.createElement("canvas");
    canvas.width = img.width || TILE;
    canvas.height = img.height || TILE;
    const grade = canvas.getContext("2d");
    if (grade) {
      grade.filter = "contrast(1.06) saturate(1.15)";
      grade.drawImage(img, 0, 0, canvas.width, canvas.height);
    }
    this.gradedTiles.set(img, canvas);
    return canvas;
  }

  private drawImageQuad(
    img: HTMLImageElement,
    p0: { x: number; y: number },
    p1: { x: number; y: number },
    p3: { x: number; y: number },
  ): void {
    const ctx = this.ctx;
    const graded = this.gradeTile(img);
    const iw = graded.width || TILE;
    const ih = graded.height || TILE;
    const a = (p1.x - p0.x) / iw;
    const b = (p1.y - p0.y) / iw;
    const c = (p3.x - p0.x) / ih;
    const d = (p3.y - p0.y) / ih;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.setTransform(a * this.dpr, b * this.dpr, c * this.dpr, d * this.dpr, p0.x * this.dpr, p0.y * this.dpr);
    ctx.drawImage(graded, 0, 0, iw, ih);
    ctx.restore();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private ensureTile(z: number, x: number, y: number): TileRec {
    const zoom = Math.min(MAX_Z, z);
    const key = `${zoom}/${x}/${y}`;
    this.frameTiles.add(key);
    const existing = touchLru(this.tiles, key);
    if (existing) {
      this.maybeRetryTile(existing, key, zoom, x, y);
      return existing;
    }
    const rec: TileRec = {
      img: null,
      status: "loading",
      source: "google",
      drawZ: zoom,
      drawX: x,
      drawY: y,
      readyAt: 0,
      startedAt: performance.now(),
      loadGen: 1,
      retries: 0,
    };
    this.tiles.set(key, rec);
    void this.loadTile(zoom, x, y, rec, key);
    return rec;
  }

  /** A tile that stays "loading" never paints again until the map is remounted. Retry it. */
  private maybeRetryTile(rec: TileRec, key: string, z: number, x: number, y: number): void {
    if (rec.status === "ready" || rec.status === "fallback") return;
    if (rec.retries >= 2) return;
    const stale = rec.status === "error" || rec.status === "placeholder" || (rec.status === "loading" && performance.now() - rec.startedAt > 3500);
    if (!stale) return;
    this.restartTile(rec, key, z, x, y);
  }

  private retryIncompleteTiles(): void {
    for (const [key, rec] of this.tiles) {
      if (rec.status === "ready" || rec.status === "fallback") continue;
      rec.retries = 0;
      const [z, x, y] = key.split("/").map(Number);
      this.restartTile(rec, key, z, x, y);
    }
  }

  private restartTile(rec: TileRec, key: string, z: number, x: number, y: number): void {
    rec.retries += 1;
    rec.loadGen += 1;
    rec.status = "loading";
    rec.img = null;
    rec.startedAt = performance.now();
    this.revokeTile(rec);
    void this.loadTile(z, x, y, rec, key);
  }

  private async fetchTileBlob(url: string): Promise<Blob> {
    if ("caches" in window) {
      const cache = await caches.open(TILE_CACHE);
      const hit = await cache.match(url);
      if (hit) return hit.blob();
    }
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) throw new Error("tile");
    const blob = await res.blob();
    if ("caches" in window) {
      const cache = await caches.open(TILE_CACHE);
      void cache.put(url, new Response(blob));
    }
    return blob;
  }

  private revokeTile(rec: TileRec): void {
    if (!rec.objectUrl) return;
    URL.revokeObjectURL(rec.objectUrl);
    rec.objectUrl = undefined;
  }

  private decodeTile(blob: Blob, rec: TileRec, status: TileRec["status"], key: string, gen: number): void {
    const img = new Image();
    this.revokeTile(rec);
    const src = URL.createObjectURL(blob);
    rec.objectUrl = src;
    let settled = false;
    const current = () => this.tiles.get(key) === rec && rec.loadGen === gen;
    const finish = () => {
      if (settled || !current()) {
        if (!current()) URL.revokeObjectURL(src);
        return;
      }
      if (!img.naturalWidth) {
        fail();
        return;
      }
      settled = true;
      rec.img = img;
      rec.status = status;
      rec.readyAt = performance.now();
      this.revokeTile(rec);
      this.sharpenPending = true;
      this.requestDraw();
      this.onImagery?.();
    };
    const fail = () => {
      if (settled || !current()) return;
      settled = true;
      rec.status = "error";
      rec.img = null;
      this.revokeTile(rec);
      this.requestDraw();
    };
    img.onload = () => {
      const decoded = typeof img.decode === "function" ? img.decode() : Promise.resolve();
      void decoded.then(finish).catch(fail);
    };
    img.onerror = fail;
    img.src = src;
    window.setTimeout(() => {
      if (!settled && current() && rec.status === "loading") fail();
    }, 4500);
  }

  private async loadTile(z: number, x: number, y: number, rec: TileRec, key: string): Promise<void> {
    const gen = rec.loadGen;
    const current = () => this.tiles.get(key) === rec && rec.loadGen === gen;
    try {
      const blob = await this.fetchTileBlob(satelliteProvider.tileUrl(z, x, y));
      if (!current()) return;
      if (!isPlaceholderTile(blob.size, satelliteProvider)) {
        rec.source = "google";
        rec.drawZ = z;
        rec.drawX = x;
        rec.drawY = y;
        this.decodeTile(blob, rec, "ready", key, gen);
        return;
      }
    } catch {
      // Fall through to Esri for this tile only.
    }
    try {
      const ez = Math.min(fallbackProvider.maxNativeZoom, z);
      const shift = z - ez;
      const ex = x >> shift;
      const ey = y >> shift;
      const blob = await this.fetchTileBlob(fallbackProvider.tileUrl(ez, ex, ey));
      if (!current()) return;
      if (isPlaceholderTile(blob.size, fallbackProvider)) {
        rec.status = "placeholder";
        this.requestDraw();
        return;
      }
      rec.source = "esri";
      rec.drawZ = ez;
      rec.drawX = ex;
      rec.drawY = ey;
      this.decodeTile(blob, rec, "fallback", key, gen);
    } catch {
      if (!current()) return;
      rec.status = "error";
      this.requestDraw();
    }
  }

  private sharpen(): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w < 8 || h < 8 || w * h > 6_000_000) return;
    const src = ctx.getImageData(0, 0, w, h);
    const dst = ctx.createImageData(w, h);
    const s = src.data;
    const d = dst.data;
    d.set(s);
    const amount = 0.32;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        for (let c = 0; c < 3; c++) {
          const center = s[i + c];
          const blur = (s[i - 4 + c] + s[i + 4 + c] + s[i - w * 4 + c] + s[i + w * 4 + c]) * 0.25;
          const v = center + (center - blur) * amount;
          d[i + c] = v < 0 ? 0 : v > 255 ? 255 : v;
        }
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.putImageData(dst, 0, 0);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private drawVector(): void {
    if (!this.course || !this.hole) return;
    for (const f of this.course.vectorFeatures) {
      if (f.kind === "water" || f.kind === "water_hazard" || f.kind === "lateral_water_hazard") {
        this.fillRings(f.rings, "#1E4D7B");
      }
    }
    for (const w of this.course.waterways) this.strokeLine(w.points, "#1E4D7B", 6);
    for (const f of this.hole.fairways) this.fillPoly(f.polygon, "#244230", "#2F5940");
    for (const f of this.hole.water) this.fillPoly(f.polygon, "#1E4D7B");
    for (const f of this.hole.bunkers) this.fillPoly(f.polygon, "#C7B892");
    this.fillPoly(this.hole.greenPolygon, "#2E6B47", "#C6F932");
  }

  private fillRings(rings: LatLng[][], fill: string): void {
    if (!rings[0]) return;
    this.fillPoly(rings[0], fill);
  }

  private fillPoly(poly: LatLng[], fill: string, stroke?: string): void {
    if (poly.length < 3) return;
    const ctx = this.ctx;
    ctx.beginPath();
    poly.forEach((p, i) => {
      const s = this.toScreen(p);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  private strokeLine(line: LatLng[], color: string, width: number): void {
    if (line.length < 2) return;
    const ctx = this.ctx;
    ctx.beginPath();
    line.forEach((p, i) => {
      const s = this.toScreen(p);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  setStrategyOverlay(overlay: StrategyOverlay | null): void {
    this.strategyOverlay = overlay;
    this.requestDraw();
  }

  setCaddieFocus(on: boolean): void {
    this.caddieFocus = on;
    this.requestDraw();
  }

  private drawStrategyOverlay(): void {
    const overlay = this.strategyOverlay;
    if (!overlay) return;
    const ctx = this.ctx;
    const origin = this.toScreen(overlay.origin);
    const drawCone = (to: LatLng, color: string, dashed: boolean) => {
      const end = this.toScreen(to);
      const dx = end.x - origin.x;
      const dy = end.y - origin.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = (-dy / len) * 34;
      const ny = (dx / len) * 34;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(end.x + nx, end.y + ny);
      ctx.lineTo(end.x - nx, end.y - ny);
      ctx.closePath();
      ctx.fillStyle = dashed ? "rgba(245,183,59,0.16)" : "rgba(198,249,50,0.14)";
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(end.x, end.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.2;
      ctx.shadowColor = dashed ? "rgba(245,183,59,0.8)" : "rgba(198,249,50,0.85)";
      ctx.shadowBlur = 10;
      if (dashed) ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.ellipse(end.x, end.y, 18, 11, 0, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      if (dashed) ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.restore();
    };
    drawCone(overlay.safe, "#C6F932", false);
    drawCone(overlay.attack, "#F5B73B", true);
    const leaveFrom = this.toScreen(overlay.safe);
    const pin = this.toScreen(overlay.pin);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(leaveFrom.x, leaveFrom.y);
    ctx.lineTo(pin.x, pin.y);
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = "rgba(248,250,252,0.7)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    for (const yards of overlay.carryYards) {
      ctx.save();
      ctx.beginPath();
      for (let deg = 0; deg <= 360; deg += 12) {
        const point = destination(overlay.origin, deg, yards / 1.0936133);
        const screen = this.toScreen(point);
        if (deg === 0) ctx.moveTo(screen.x, screen.y);
        else ctx.lineTo(screen.x, screen.y);
      }
      ctx.strokeStyle = "rgba(248,250,252,0.28)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    const carry = Math.round(yardsBetween(overlay.origin, overlay.safe));
    this.drawMapPill(overlay.safe, `${carry} YD CARRY`, "#C6F932", -28);
    this.drawMapPill(overlay.attack, "⚠ NO MISS RIGHT", "#FF5A6E", 22);
    if (overlay.throughYards) {
      const through = destination(overlay.origin, bearingDeg(overlay.origin, overlay.pin), overlay.throughYards / 1.0936133);
      this.drawMapPill(through, `${overlay.throughYards} YD THROUGH`, "#F8FAFC", -8);
    }
    if (overlay.safeClub) {
      const fwy = overlay.safeFwy == null ? "" : ` · ${overlay.safeFwy}% FWY`;
      const leave = overlay.safeLeave == null ? "" : ` · ${Math.round(overlay.safeLeave)} YD IN`;
      this.drawMapPill(overlay.safe, `${overlay.safeClub} · ${carry} YD${fwy}${leave}`, "#C6F932", 28);
    }
    if (overlay.attackClub) {
      const yards = overlay.attackYards == null ? Math.round(yardsBetween(overlay.origin, overlay.attack)) : Math.round(overlay.attackYards);
      const fwy = overlay.attackFwy == null ? "" : ` · ${overlay.attackFwy}% FWY`;
      this.drawMapPill(overlay.attack, `${overlay.attackClub} · ${yards} YD${fwy}`, "#F5B73B", -36);
    }
  }

  private drawMapPill(at: LatLng, label: string, color: string, dy: number, dx = 0): void {
    const ctx = this.ctx;
    const s = this.toScreen(at);
    ctx.save();
    ctx.font = "800 11px 'Barlow Condensed', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const w = Math.max(72, ctx.measureText(label).width + 16);
    const x = Math.min(this.width - w - 8, Math.max(8, s.x - w / 2 + dx));
    let y = Math.min(this.height - 28, Math.max(8, s.y + dy));
    for (let step = 0; step < 8; step++) {
      const hit = this.mapPills.some((pill) => x < pill.x + pill.w + 4 && x + w + 4 > pill.x && y < pill.y + pill.h + 4 && y + 20 + 4 > pill.y);
      if (!hit) break;
      y = Math.min(this.height - 28, y + 24);
    }
    this.mapPills.push({ x, y, w, h: 20 });
    ctx.fillStyle = "rgba(13,15,19,0.94)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    roundRect(ctx, x, y, w, 20, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillText(label, x + w / 2, y + 10);
    ctx.restore();
  }

  private drawPlayOverlay(): void {
    if (!this.player || !this.pin || !this.hole) return;
    if (this.pinMode) this.strokePoly(this.hole.greenPolygon, "rgba(245,248,251,0.55)", 1.5);
    if (this.caddieFocus && this.pin) {
      this.drawSolidLine(this.player, this.pin);
      this.drawArrowHead(this.player, this.pin);
      this.drawCaddieDispersion(this.pin);
    } else if (this.target && !this.strategyOverlay) {
      this.drawSightline(this.player, this.target, this.pin);
      this.drawDistanceArc(this.player, this.target);
      this.drawReticle(this.target, this.dragging === "target");
      this.drawCarryPills();
      this.markAim(this.target);
    } else if (this.target && this.strategyOverlay) {
      this.drawReticle(this.target, this.dragging === "target");
    }
    this.markPin(this.pin);
    this.canvas.dataset.sightline = this.sightlineHold ? "1" : "0";
    this.drawPin(this.pin, false);
    this.drawShotArcs();
    this.drawPlayer(this.player);
    this.drawShotMarkers();
    this.drawDragMeter();
  }

  private drawCaddieDispersion(at: LatLng): void {
    const ctx = this.ctx;
    const center = this.toScreen(at);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, 62, 38, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(198,249,50,0.20)";
    ctx.fill();
    ctx.strokeStyle = "#C6F932";
    ctx.lineWidth = 2.2;
    ctx.shadowColor = "rgba(198,249,50,0.7)";
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (this.hole) {
      for (const bunker of this.hole.bunkers) {
        const near = bunker.polygon.some((point) => yardsBetween(point, at) < 42);
        if (near) this.strokePoly(bunker.polygon, "#FF5A6E", 2);
      }
    }
    ctx.restore();
    this.drawMapPill(at, "CENTER TARGET · GREEN", "#C6F932", -18, 78);
  }

  private relinkLocalShots(): void {
    const swings = this.holeShots.filter((shot) => !shot.putt);
    const putts = this.holeShots.filter((shot) => shot.putt);
    swings.forEach((shot, index) => {
      const next = swings[index + 1];
      if (next) {
        shot.end = { ...next.start };
        shot.distanceYards = yardsBetween(shot.start, next.start);
        return;
      }
      if (putts[0]) {
        shot.end = { ...putts[0].start };
        shot.distanceYards = yardsBetween(shot.start, putts[0].start);
        return;
      }
      if (this.pin) {
        shot.end = { ...this.pin };
        shot.distanceYards = yardsBetween(shot.start, this.pin);
      }
    });
  }

  private drawDragMeter(): void {
    if (this.dragging !== "shot" || !this.dragMoved || !this.dragShotId || !this.pin) return;
    const shot = this.holeShots.find((item) => item.id === this.dragShotId);
    if (!shot) return;
    const yards = yardsBetween(shot.start, this.pin);
    const label = yards < 15 ? `${Math.max(1, Math.round(yards * 3))} ft to pin` : `${formatYards(yards, this.units)} ${unitSuffix(this.units)} to pin`;
    const ctx = this.ctx;
    ctx.font = "800 13px -apple-system, sans-serif";
    const w = ctx.measureText(label).width + 16;
    const h = 26;
    const pad = 6;
    const x = Math.max(pad, Math.min(this.width - w - pad, this.lastPtr.x - w / 2));
    const y = Math.max(pad, Math.min(this.height - h - pad, this.lastPtr.y - 64));
    ctx.fillStyle = "rgba(13,19,26,0.94)";
    ctx.strokeStyle = "rgba(198,249,50,0.8)";
    ctx.lineWidth = 1.4;
    roundRect(ctx, x, y, w, h, 13);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#F5F8FB";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + w / 2, y + h / 2);
    this.canvas.dataset.dragMeter = label;
  }

  private drawGreenOverlay(): void {
    if (!this.hole || !this.pin) return;
    this.strokePoly(this.hole.greenPolygon, "rgba(198,249,50,0.95)", 2.2);
    this.drawApronOutline();
    for (const bunker of this.hole.bunkers) this.strokePoly(bunker.polygon, "rgba(232, 214, 170, 0.72)", 1.25);
    if (this.showApproach && this.approachTarget) {
      const nearGreen = this.player && yardsBetween(this.player, this.hole.greenCenter) <= 170;
      const approachFrom = nearGreen && this.player ? this.player : fairwayApproachPoint(this.hole);
      this.drawPlayerAim(approachFrom, this.approachTarget);
      this.drawSolidLine(this.approachTarget, this.pin);
      this.drawApproachReticle(this.approachTarget);
      this.drawApproachLabel(this.approachTarget);
      this.markAim(this.approachTarget);
    }
    this.markPin(this.pin);
    if (this.puttAdjust) this.drawPuttRings();
    const front = this.toScreen(this.hole.greenFront);
    const back = this.toScreen(this.hole.greenBack);
    const approach = this.toScreen(fairwayApproachPoint(this.hole));
    this.canvas.dataset.greenFront = `${Math.round(front.x)},${Math.round(front.y)}`;
    this.canvas.dataset.greenBack = `${Math.round(back.x)},${Math.round(back.y)}`;
    this.canvas.dataset.approachFrom = `${Math.round(approach.x)},${Math.round(approach.y)}`;
    this.canvas.dataset.approachBearing = fairwayApproachBearing(this.hole).toFixed(1);
    if (this.liveGps && this.player) {
      const ball = this.toScreen(this.player);
      this.canvas.dataset.player = `${Math.round(ball.x)},${Math.round(ball.y)}`;
    } else {
      delete this.canvas.dataset.player;
    }
    this.canvas.dataset.sightline = this.sightlineHold ? "1" : "0";
    const marks = this.puttMarks;
    const puttPts: string[] = [];
    const pillPts: string[] = [];
    for (let i = 0; i < marks.length; i++) {
      const from = marks[i];
      const to = marks[i + 1] ?? this.pin;
      this.drawPuttLine(from, to, i === marks.length - 1);
      const feet = this.puttFeet(from);
      this.drawFeetPill(from, feet, i === marks.length - 1 && feet <= 4, (this.dragging === "putt" && this.dragPutt === i) || this.selectedPutt === i);
      this.drawPuttDot(from, this.selectedPutt === i, i);
      const dot = this.toScreen(from);
      puttPts.push(`${Math.round(dot.x)},${Math.round(dot.y)}`);
      const pill = this.puttPillRect(i);
      if (pill) pillPts.push(`${Math.round(pill.x + pill.w / 2)},${Math.round(pill.y + pill.h / 2)},${feet}`);
    }
    this.canvas.dataset.putts = puttPts.join(";");
    this.canvas.dataset.puttPills = pillPts.join(";");
    if (this.liveGps && this.player) this.drawPlayer(this.player);
    this.drawPin(this.pin, true);
  }

  private drawPuttLine(a: LatLng, b: LatLng, holed: boolean): void {
    const p = this.toScreen(a);
    const q = this.toScreen(b);
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.strokeStyle = holed ? "#F5B73B" : "rgba(245,248,251,0.92)";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private drawPuttDot(p: LatLng, selected = false, index = 0): void {
    const s = this.toScreen(p);
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 11, 0, Math.PI * 2);
    ctx.fillStyle = "#C6F932";
    ctx.fill();
    ctx.strokeStyle = "#F5F8FB";
    ctx.lineWidth = selected ? 2.5 : 2;
    ctx.stroke();
    ctx.font = "800 11px -apple-system, sans-serif";
    ctx.fillStyle = "#04150B";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(index + 1), s.x, s.y + 0.5);
  }

  private drawPuttRings(): void {
    if (!this.pin) return;
    const pin = this.toScreen(this.pin);
    const ctx = this.ctx;
    for (const feet of [3, 6, 10]) {
      const edge = this.toScreen(destination(this.pin, 90, feet / 3));
      const radius = Math.hypot(edge.x - pin.x, edge.y - pin.y);
      if (radius < 6) continue;
      ctx.beginPath();
      ctx.arc(pin.x, pin.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(245,248,251,0.28)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "rgba(245,248,251,0.7)";
      ctx.font = "700 10px -apple-system, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText(`${feet} ft`, pin.x + radius + 3, pin.y - 2);
    }
  }

  private applyAdjustPutt(): void {
    if (!this.puttAdjust || this.selectedPutt < 0 || !this.puttMarks[this.selectedPutt]) return;
    this.puttMarks[this.selectedPutt] = this.clampPutt(this.getCenter());
  }

  private drawFeetPill(p: LatLng, feet: number, _close: boolean, dragging = false): void {
    const s = this.toScreen(p);
    const ctx = this.ctx;
    const label = `${feet} ft`;
    ctx.font = "800 12px -apple-system, sans-serif";
    const w = Math.max(44, ctx.measureText(label).width + 16);
    const x = s.x + 14;
    const y = s.y - 14;
    ctx.fillStyle = "#111822";
    ctx.strokeStyle = dragging ? "#C6F932" : "rgba(255,255,255,0.16)";
    ctx.lineWidth = dragging ? 1.6 : 1;
    roundRect(ctx, x, y - 14, w, 28, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#F5F8FB";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + w / 2, y);
  }

  private applyAdjustShot(): void {
    if (!this.shotAdjust || !this.selectedShotId) return;
    const shot = this.holeShots.find((s) => s.id === this.selectedShotId);
    if (!shot || shot.putt) return;
    const at = this.getCenter();
    shot.start = at;
    shot.end = { ...at };
  }

  private drawCrosshair(): void {
    const ctx = this.ctx;
    const focus = this.focusScreen();
    const x = focus.x;
    const y = focus.y;
    const radius = 7;
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 1;
    const ball = ctx.createRadialGradient(x - 2.2, y - 2.4, 0.8, x, y, radius);
    ball.addColorStop(0, "#FFFFFF");
    ball.addColorStop(0.55, "#F3F6F9");
    ball.addColorStop(1, "#D5DDE6");
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = ball;
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "rgba(12, 18, 24, 0.84)";
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
    ctx.beginPath();
    ctx.arc(x - 2.1, y - 2.3, 1.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(118, 130, 144, 0.5)";
    for (const [dx, dy] of [[1.7, -0.3], [0.3, 1.9], [-1.9, 1.0], [2.1, 1.6], [-0.5, -1.5]] as const) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawShotArcs(): void {
    const swings = this.holeShots.filter((s) => !s.putt);
    let arcs = 0;
    for (const shot of swings) {
      if (shot.distanceYards < 1) continue;
      const yards = Math.max(1, Math.round(shot.distanceYards || yardsBetween(shot.start, shot.end)));
      this.drawShotArc(shot.start, shot.end, yards);
      arcs += 1;
    }
    this.canvas.dataset.shotArcs = String(arcs);
    this.canvas.dataset.shotArcYards = swings
      .filter((s) => s.distanceYards >= 1)
      .map((s) => String(Math.round(s.distanceYards)))
      .join(",");
  }

  private drawShotArc(a: LatLng, b: LatLng, yards: number): void {
    const p = this.toScreen(a);
    const q = this.toScreen(b);
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const bend = Math.min(26, len * 0.14);
    const cx = (p.x + q.x) / 2 - (dy / len) * bend;
    const cy = (p.y + q.y) / 2 + (dx / len) * bend;
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(cx, cy, q.x, q.y);
    ctx.strokeStyle = "rgba(6,12,16,0.55)";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(cx, cy, q.x, q.y);
    ctx.strokeStyle = "rgba(245,248,251,0.95)";
    ctx.lineWidth = 2;
    ctx.stroke();
    const label = `${formatYards(yards, this.units)} ${unitSuffix(this.units)}`;
    ctx.font = "800 11px -apple-system, sans-serif";
    const w = ctx.measureText(label).width + 12;
    const x = cx - w / 2;
    const y = cy - 18;
    ctx.fillStyle = "rgba(17,24,34,0.92)";
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, 18, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#F5F8FB";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, cx, y + 9);
  }

  private drawShotMarkers(): void {
    const marks: string[] = [];
    this.holeShots.forEach((shot, i) => {
      if (shot.putt) return;
      this.drawNode(shot, shot.index || i + 1);
      marks.push(clubMark(shot.club));
    });
    this.canvas.dataset.shotMarks = marks.join(",");
    this.canvas.dataset.shotPts = this.holeShots
      .filter((s) => !s.putt)
      .map((s) => {
        const p = this.shotScreen(s);
        return `${Math.round(p.x)},${Math.round(p.y)}`;
      })
      .join(";");
  }

  private drawSightline(player: LatLng, target: LatLng, pin: LatLng): void {
    this.drawSolidLine(player, target);
    this.drawArrowHead(player, target);
    this.drawDashedLine(target, pin);
  }

  private drawDashedLine(a: LatLng, b: LatLng): void {
    const ctx = this.ctx;
    const p = this.toScreen(a);
    const q = this.toScreen(b);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = "rgba(248,250,252,0.92)";
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  private drawArrowHead(a: LatLng, b: LatLng): void {
    const p = this.toScreen(a);
    const q = this.toScreen(b);
    const ang = Math.atan2(q.y - p.y, q.x - p.x);
    const tipX = p.x + (q.x - p.x) * 0.62;
    const tipY = p.y + (q.y - p.y) * 0.62;
    const len = 16;
    const ctx = this.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX - len * Math.cos(ang - 0.46), tipY - len * Math.sin(ang - 0.46));
    ctx.lineTo(tipX - len * Math.cos(ang + 0.46), tipY - len * Math.sin(ang + 0.46));
    ctx.closePath();
    ctx.fillStyle = "#C6F932";
    ctx.shadowColor = "rgba(198,249,50,0.95)";
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.restore();
  }

  private drawSolidLine(a: LatLng, b: LatLng): void {
    const ctx = this.ctx;
    const p = this.toScreen(a);
    const q = this.toScreen(b);
    const hot = this.sightlineHold;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.strokeStyle = hot ? "rgba(198,249,50,0.55)" : "rgba(6,12,16,0.55)";
    ctx.lineWidth = hot ? 6 : 4.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.strokeStyle = hot ? "#D3FF4D" : "#C6F932";
    ctx.lineWidth = hot ? 3.6 : 3;
    ctx.shadowColor = "rgba(198,249,50,0.9)";
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  private drawDistanceArc(player: LatLng, target: LatLng): void {
    const p = this.toScreen(player);
    const t = this.toScreen(target);
    const ctx = this.ctx;
    const radius = Math.max(28, Math.hypot(t.x - p.x, t.y - p.y));
    const angle = Math.atan2(t.y - p.y, t.x - p.x);
    const start = angle - 0.62;
    const end = angle + 0.62;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, start, end);
    ctx.setLineDash([8, 7]);
    ctx.strokeStyle = "rgba(198,249,50,0.96)";
    ctx.lineWidth = 2.6;
    ctx.shadowColor = "rgba(198,249,50,0.7)";
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.setLineDash([]);
    for (const tick of [start, end]) {
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(tick) * radius, p.y + Math.sin(tick) * radius, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = "#C6F932";
      ctx.fill();
    }
  }

  private drawCarryPills(): void {
    if (!this.player || !this.hole) return;
    const marks = this.hole.bunkers
      .map((bunker) => {
        const lat = bunker.polygon.reduce((sum, point) => sum + point.lat, 0) / Math.max(1, bunker.polygon.length);
        const lng = bunker.polygon.reduce((sum, point) => sum + point.lng, 0) / Math.max(1, bunker.polygon.length);
        return { at: { lat, lng }, yards: Math.round(yardsBetween(this.player!, { lat, lng })) };
      })
      .filter((mark) => mark.yards >= 80 && mark.yards <= 320)
      .sort((a, b) => a.yards - b.yards)
      .slice(0, 2);
    const ctx = this.ctx;
    ctx.font = "800 11px 'Barlow Condensed', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const mark of marks) {
      const s = this.toScreen(mark.at);
      const label = String(mark.yards);
      const w = Math.max(42, ctx.measureText(label).width + 22);
      const x = s.x - w / 2;
      const y = s.y - 30;
      ctx.fillStyle = "rgba(13,15,19,0.94)";
      ctx.strokeStyle = "rgba(198,249,50,0.75)";
      ctx.lineWidth = 1;
      roundRect(ctx, x, y, w, 18, 9);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 9, y + 9, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = "#F8FAFC";
      ctx.fill();
      ctx.fillStyle = "#F8FAFC";
      ctx.fillText(label, s.x + 4, y + 9);
    }
  }

  private drawReticle(target: LatLng, dragging: boolean): void {
    const s = this.toScreen(target);
    const ctx = this.ctx;
    if (dragging || this.sightlineHold) {
      const pulse = this.sightlineHold ? 0.45 + 0.4 * Math.sin(performance.now() / 160) : 0.35;
      ctx.beginPath();
      ctx.arc(s.x, s.y, this.sightlineHold ? 28 : 26, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(198,249,50,${pulse.toFixed(2)})`;
      ctx.lineWidth = this.sightlineHold ? 3 : 2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(s.x, s.y, 16, 0, Math.PI * 2);
    ctx.strokeStyle = "#C6F932";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s.x - 22, s.y);
    ctx.lineTo(s.x - 8, s.y);
    ctx.moveTo(s.x + 8, s.y);
    ctx.lineTo(s.x + 22, s.y);
    ctx.moveTo(s.x, s.y - 22);
    ctx.lineTo(s.x, s.y - 8);
    ctx.moveTo(s.x, s.y + 8);
    ctx.lineTo(s.x, s.y + 22);
    ctx.strokeStyle = "#C6F932";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s.x, s.y, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = "#C6F932";
    ctx.fill();
  }

  private drawPlayer(player: LatLng): void {
    const s = this.toScreen(player);
    this.canvas.dataset.player = `${Math.round(s.x)},${Math.round(s.y)}`;
    const ctx = this.ctx;
    if (this.liveGps && this.gpsAccuracyM > 0) {
      const edge = this.toScreen({ lat: player.lat + this.gpsAccuracyM / 111320, lng: player.lng });
      const radius = Math.max(12, Math.hypot(edge.x - s.x, edge.y - s.y));
      ctx.beginPath();
      ctx.arc(s.x, s.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(198, 249, 50, 0.16)";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(198, 249, 50, 0.7)";
      ctx.stroke();
      this.canvas.dataset.accuracy = String(Math.round(radius));
    }
    ctx.beginPath();
    ctx.arc(s.x, s.y + 1, 11, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(s.x, s.y, 8, 0, Math.PI * 2);
    ctx.fillStyle = "#C6F932";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#F5F8FB";
    ctx.stroke();
  }

  private drawPin(pin: LatLng, draggable: boolean): void {
    const s = this.toScreen(pin);
    const ctx = this.ctx;
    if (draggable) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, 16, 0, Math.PI * 2);
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "rgba(245,248,251,0.8)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.beginPath();
    ctx.arc(s.x, s.y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = "#F5F8FB";
    ctx.fill();
    ctx.save();
    ctx.shadowColor = "rgba(198,249,50,0.9)";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x, s.y - 26);
    ctx.strokeStyle = "#C6F932";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 26);
    ctx.lineTo(s.x + 14, s.y - 20);
    ctx.lineTo(s.x, s.y - 14);
    ctx.closePath();
    ctx.fillStyle = "#C6F932";
    ctx.fill();
    ctx.restore();
  }

  private strokePoly(poly: LatLng[], color: string, width: number): void {
    const ctx = this.ctx;
    ctx.beginPath();
    poly.forEach((p, i) => {
      const s = this.toScreen(p);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
    ctx.closePath();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  private drawTracer(): void {
    const tracer = this.tracer;
    if (!tracer) return;
    this.canvas.dataset.tracerHole = String(tracer.hole);
    this.canvas.dataset.tracerShot = String(tracer.activeIndex);
    this.canvas.dataset.tracerPhase = tracer.phase;
    this.canvas.dataset.tracerT = tracer.t.toFixed(3);
    this.canvas.dataset.tracerLanded = String(tracer.landed);
    this.canvas.dataset.tracerZoom = (tracer.greenZoom ?? 0).toFixed(3);
    const zoom = tracer.greenZoom ?? 0;
    const overlay = zoom >= 1 ? this.tracerFade(this.tracerOverlayBorn) : 0;
    this.canvas.dataset.overlayAlpha = overlay.toFixed(3);
    if (overlay > 0 && this.hole) {
      this.ctx.save();
      this.ctx.globalAlpha = overlay;
      this.strokePoly(this.hole.greenPolygon, "rgba(198,249,50,0.9)", 1.7);
      this.drawApronOutline();
      this.ctx.restore();
    }
    if (this.pin) {
      const pinScreen = this.toScreen(this.pin);
      this.canvas.dataset.pinX = pinScreen.x.toFixed(1);
      this.canvas.dataset.pinY = pinScreen.y.toFixed(1);
      this.drawPin(this.pin, false);
    }
    tracer.shots.forEach((shot, i) => {
      if (tracer.phase !== "overview" && i < tracer.landed) {
        this.ctx.save();
        this.ctx.globalAlpha = i === tracer.landed - 1 ? 0.55 : 0.42;
        this.drawTracerPath(shot, 1, false);
        this.ctx.globalAlpha = 1;
        this.drawTracerMarker(shot.end, shot.putt ? shot.label : String(i + 1), shot.putt);
        this.drawTracerYards(shot);
        this.ctx.restore();
      }
    });
    const active = tracer.shots[tracer.activeIndex];
    if (active) {
      const origin = this.toScreen(active.start);
      this.canvas.dataset.player = `${Math.round(origin.x)},${Math.round(origin.y)}`;
      const landing = this.toScreen(active.end);
      this.canvas.dataset.landing = `${Math.round(landing.x)},${Math.round(landing.y)}`;
    }
    if (active && tracer.phase === "held") this.drawOriginDot(active.start);
    if (active && (tracer.phase === "ready" || tracer.phase === "fly")) {
      if (tracer.phase === "ready") this.drawOriginGlow(active.start);
      this.drawTracerMarker(active.start, active.putt ? active.label : String(tracer.activeIndex + 1), active.putt);
      if (tracer.phase === "fly" && tracer.t > 0) this.drawTracerPath(active, tracer.t, true);
    }
    if (active && tracer.phase === "fly" && tracer.t > 0 && (active.putt || tracer.t >= 1)) {
      this.drawTracerYards(active);
    }
    if (tracer.pulse > 0 && tracer.landed > 0) {
      const landed = tracer.shots[tracer.landed - 1];
      if (landed) this.drawLandingPulse(landed.end, tracer.pulse);
    }
  }

  private tracerLoft(shot: TracerShot): number {
    if (shot.putt) return 0;
    const p = this.toScreen(shot.start);
    const q = this.toScreen(shot.end);
    const span = Math.hypot(q.x - p.x, q.y - p.y);
    const byYards = 10 + Math.min(shot.yards, 280) * 0.16;
    return clamp(Math.max(span * 0.22, byYards), 16, 78);
  }

  private tracerPoint(shot: TracerShot, t: number): { x: number; y: number; gx: number; gy: number } {
    const p = this.toScreen(shot.start);
    const q = this.toScreen(shot.end);
    const gx = p.x + (q.x - p.x) * t;
    const gy = p.y + (q.y - p.y) * t;
    const loft = this.tracerLoft(shot);
    if (loft <= 0) return { x: gx, y: gy, gx, gy };
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    let nx = -dy / len;
    let ny = dx / len;
    if (ny > 0 || (Math.abs(ny) < 0.2 && nx > 0)) {
      nx = -nx;
      ny = -ny;
    }
    const rise = Math.sin(Math.PI * t) * loft;
    return { x: gx + nx * rise, y: gy + ny * rise, gx, gy };
  }

  private drawTracerPath(shot: TracerShot, t: number, flying: boolean): void {
    const ctx = this.ctx;
    const start = this.toScreen(shot.start);
    const ground = this.tracerPoint(shot, t);
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(ground.gx, ground.gy);
    ctx.strokeStyle = shot.putt ? "rgba(245,248,251,0.42)" : "rgba(4,7,10,0.42)";
    ctx.lineWidth = shot.putt ? 1.6 : 4.6;
    ctx.stroke();
    if (!shot.putt) {
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(ground.gx, ground.gy);
      ctx.strokeStyle = "rgba(4,7,10,0.22)";
      ctx.lineWidth = 9;
      ctx.stroke();
    }
    if (!shot.putt) {
      ctx.beginPath();
      ctx.arc(ground.gx, ground.gy, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(8,14,18,0.38)";
      ctx.fill();
    }
    const steps = Math.max(8, Math.round(28 * t));
    ctx.beginPath();
    const first = this.tracerPoint(shot, 0);
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i <= steps; i++) {
      const pt = this.tracerPoint(shot, (t * i) / steps);
      ctx.lineTo(pt.x, pt.y);
    }
    const gold = this.tracer?.tone === "gold" && !shot.putt;
    const gradientOk = [start.x, start.y, ground.gx, ground.gy].every((n) => Number.isFinite(n));
    if (gold && gradientOk) {
      const glow = ctx.createLinearGradient(start.x, start.y, ground.gx, ground.gy);
      glow.addColorStop(0, "rgba(198,249,50,0.55)");
      glow.addColorStop(1, "rgba(245,183,59,0.62)");
      ctx.strokeStyle = glow;
    } else {
      ctx.strokeStyle = "rgba(198,249,50,0.38)";
    }
    ctx.lineWidth = shot.putt ? 4 : 7;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i <= steps; i++) {
      const pt = this.tracerPoint(shot, (t * i) / steps);
      ctx.lineTo(pt.x, pt.y);
    }
    if (gold && gradientOk) {
      const core = ctx.createLinearGradient(start.x, start.y, ground.gx, ground.gy);
      core.addColorStop(0, "#C6F932");
      core.addColorStop(1, "#F5B73B");
      ctx.strokeStyle = core;
    } else {
      ctx.strokeStyle = flying ? "#C6F932" : "rgba(198,249,50,0.92)";
    }
    ctx.lineWidth = shot.putt ? 2.4 : 3.4;
    ctx.shadowColor = "rgba(198,249,50,0.85)";
    ctx.shadowBlur = flying ? 12 : 6;
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (flying) {
      const ball = this.tracerPoint(shot, t);
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, shot.putt ? 4.2 : 5.4, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.shadowColor = "rgba(198,249,50,0.95)";
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, shot.putt ? 4.2 : 5.4, 0, Math.PI * 2);
      ctx.strokeStyle = "#C6F932";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  private drawTracerMarker(at: LatLng, label: string, putt: boolean): void {
    const s = this.toScreen(at);
    const ctx = this.ctx;
    if (putt) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, 8, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.strokeStyle = "#C6F932";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = "#0A0B0D";
      ctx.font = "800 9px 'Barlow Condensed', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, s.x, s.y + 0.5);
      return;
    }
    const n = label.replace(/\D/g, "") || label;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 15, 0, Math.PI * 2);
    ctx.fillStyle = "#C6F932";
    ctx.shadowColor = "rgba(198,249,50,0.85)";
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#0A0B0D";
    ctx.stroke();
    ctx.fillStyle = "#0A0B0D";
    ctx.font = "800 15px 'Barlow Condensed', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(n, s.x, s.y + 0.5);
  }

  private drawTracerYards(shot: TracerShot): void {
    const mid = this.tracerPoint(shot, 0.5);
    const ctx = this.ctx;
    const label = shot.yardsLabel;
    let alpha = 1;
    if (shot.putt) {
      const key = `${shot.label}:${shot.yardsLabel}`;
      if (!this.puttLabelBorn.has(key)) this.puttLabelBorn.set(key, performance.now());
      alpha = this.tracerFade(this.puttLabelBorn.get(key) ?? 0);
      if (alpha <= 0) return;
    }
    const activePutt = Boolean(shot.putt && this.tracer?.shots[this.tracer.activeIndex]?.label === shot.label);
    if (shot.putt && !activePutt) alpha *= 0.38;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = shot.putt ? "800 13px -apple-system, sans-serif" : "800 11px -apple-system, sans-serif";
    const w = ctx.measureText(label).width + (shot.putt ? 14 : 12);
    const h = shot.putt ? 22 : 18;
    let x = mid.x - w / 2;
    let y = mid.y - (shot.putt ? 24 : 20);
    if (shot.putt) {
      const slot = Math.max(0, Number(shot.label.replace(/\D/g, "")) - 1);
      y -= slot * 20;
      x += (slot % 2 === 0 ? -1 : 1) * slot * 16;
    }
    ctx.fillStyle = "rgba(17,24,34,0.92)";
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#F5F8FB";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + w / 2, y + h / 2);
    ctx.restore();
  }

  private drawOriginDot(at: LatLng): void {
    const s = this.toScreen(at);
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 8, 0, Math.PI * 2);
    ctx.fillStyle = "#C6F932";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#F5F8FB";
    ctx.stroke();
  }

  private drawOriginGlow(at: LatLng): void {
    const s = this.toScreen(at);
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 22, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(198, 249, 50, 0.22)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(s.x, s.y, 16, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(198, 249, 50, 0.85)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  private drawLandingPulse(at: LatLng, pulse: number): void {
    const s = this.toScreen(at);
    const ctx = this.ctx;
    const r = 8 + pulse * 18;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(198,249,50,${(1 - pulse) * 0.85})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  private drawPlayback(): void {
    const shots = this.playbackShots.filter((s) => !s.putt);
    const n = shots.length;
    const prog = this.playbackProgress * n;
    shots.forEach((shot, i) => {
      const local = clamp(prog - i, 0, 1);
      if (local <= 0) return;
      this.drawArc(shot.start, shot.end, local, i === 1);
      if (local >= 1) this.drawReplayNode(shot.end, shot.index || i + 1);
      else if (local > 0.08) {
        this.drawReplayNode({
          lat: shot.start.lat + (shot.end.lat - shot.start.lat) * local,
          lng: shot.start.lng + (shot.end.lng - shot.start.lng) * local,
        }, shot.index || i + 1);
      }
    });
    if (this.player) this.drawPlayer(shots[0]?.start ?? this.player);
    if (this.pin) this.drawPin(this.pin, false);
  }

  private drawArc(a: LatLng, b: LatLng, t: number, leak: boolean): void {
    const p = this.toScreen(a);
    const q = this.toScreen(b);
    const mx = (p.x + q.x) / 2;
    const my = (p.y + q.y) / 2;
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const cx = mx - dy * 0.18;
    const cy = my + dx * 0.18;
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    const steps = 24;
    const last = Math.max(1, Math.round(steps * t));
    for (let i = 1; i <= last; i++) {
      const u = i / steps;
      const x = (1 - u) * (1 - u) * p.x + 2 * (1 - u) * u * cx + u * u * q.x;
      const y = (1 - u) * (1 - u) * p.y + 2 * (1 - u) * u * cy + u * u * q.y;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = leak ? "#FF5A6E" : "#C6F932";
    ctx.lineWidth = 3;
    ctx.shadowColor = leak ? "rgba(255,90,110,0.7)" : "rgba(198,249,50,0.85)";
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  private drawReplayNode(at: LatLng, n: number): void {
    const s = this.toScreen(at);
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 11, 0, Math.PI * 2);
    ctx.fillStyle = "#C6F932";
    ctx.fill();
    ctx.fillStyle = "#0A0B0D";
    ctx.font = "800 12px 'Barlow Condensed', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(n), s.x, s.y + 0.5);
  }

  private drawApronOutline(): void {
    if (!this.hole) return;
    for (const fairway of this.hole.fairways) {
      const nearGreen = fairway.polygon.some((p) => {
        if (pointInPolygon(p, this.hole!.greenPolygon)) return true;
        return yardsBetween(p, nearestPointOnPolygon(p, this.hole!.greenPolygon)) <= 18;
      });
      if (nearGreen) this.strokePoly(fairway.polygon, "rgba(167, 243, 208, 0.38)", 1.15);
    }
  }

  private drawPlayerAim(player: LatLng, target: LatLng): void {
    const p = this.toScreen(player);
    const t = this.toScreen(target);
    let x0 = p.x;
    let y0 = p.y;
    const off = p.x < 0 || p.y < 0 || p.x > this.width || p.y > this.height;
    if (off) {
      const edge = clipRayToRect(t.x, t.y, p.x - t.x, p.y - t.y, this.width, this.height);
      if (!edge) return;
      x0 = edge.x;
      y0 = edge.y;
    }
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(t.x, t.y);
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = this.sightlineHold ? "#D3FF4D" : "#C6F932";
    ctx.lineWidth = this.sightlineHold ? 3.2 : 2;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private drawApproachLabel(target: LatLng): void {
    if (!this.player || !this.pin) return;
    const yards = yardsBetween(this.player, target);
    const toPinFt = Math.max(1, Math.round(yardsBetween(target, this.pin) * 3));
    const main = yards < 15 ? `${Math.max(1, Math.round(yards * 3))} ft` : `${formatYards(yards, this.units)} ${unitSuffix(this.units)}`;
    const sub = `${toPinFt} ft to pin`;
    const s = this.toScreen(target);
    const ctx = this.ctx;
    ctx.font = "800 13px -apple-system, sans-serif";
    const w = Math.max(ctx.measureText(main).width, ctx.measureText(sub).width) + 16;
    const x = Math.min(this.width - w - 8, Math.max(8, s.x + 18));
    const y = Math.min(this.height - 52, Math.max(this.frameTop + 8, s.y - 40));
    ctx.fillStyle = "rgba(17,24,34,0.92)";
    ctx.strokeStyle = "rgba(198,249,50,0.7)";
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, 36, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#F5F8FB";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(main, x + 8, y + 13);
    ctx.fillStyle = "#8FA3B8";
    ctx.font = "700 10px -apple-system, sans-serif";
    ctx.fillText(sub, x + 8, y + 25);
  }

  private markAim(target: LatLng): void {
    const s = this.toScreen(target);
    this.canvas.dataset.aim = `${Math.round(s.x)},${Math.round(s.y)}`;
    this.canvas.dataset.aimLl = `${target.lat},${target.lng}`;
  }

  private markPin(pin: LatLng): void {
    const s = this.toScreen(pin);
    this.canvas.dataset.pin = `${Math.round(s.x)},${Math.round(s.y)}`;
    this.canvas.dataset.pinLl = `${pin.lat},${pin.lng}`;
    this.canvas.dataset.targetDrag = this.dragging === "target" ? "1" : "0";
  }

  private drawApproachReticle(target: LatLng): void {
    const s = this.toScreen(target);
    const ctx = this.ctx;
    if (this.dragging === "target" || this.sightlineHold) {
      const pulse = this.sightlineHold ? 0.5 + 0.4 * Math.sin(performance.now() / 160) : 0.4;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 26, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(198,249,50,${pulse.toFixed(2)})`;
      ctx.lineWidth = this.sightlineHold ? 3 : 2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(s.x, s.y, 16, 0, Math.PI * 2);
    ctx.strokeStyle = this.sightlineHold ? "#D3FF4D" : "#C6F932";
    ctx.lineWidth = this.sightlineHold ? 3.2 : 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s.x, s.y, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = "#C6F932";
    ctx.fill();
  }

  private drawNode(shot: Shot, n: number): void {
    const s = this.shotScreen(shot);
    const ctx = this.ctx;
    const label = clubMark(shot.club || String(n));
    const selected = shot.id === this.selectedShotId || shot.id === this.moveShotId;
    ctx.font = "800 12px -apple-system, sans-serif";
    const w = Math.max(30, ctx.measureText(label).width + 14);
    const h = 22;
    if (selected) {
      roundRect(ctx, s.x - w / 2 - 5, s.y - h / 2 - 5, w + 10, h + 10, 12);
      ctx.strokeStyle = "#C6F932";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 1;
    roundRect(ctx, s.x - w / 2, s.y - h / 2, w, h, 11);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.restore();
    roundRect(ctx, s.x - w / 2, s.y - h / 2, w, h, 11);
    ctx.strokeStyle = "#0A0B0D";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#0A0B0D";
    ctx.font = "800 12px -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, s.x, s.y + 0.5);
    const pen = shot.penalty ?? 0;
    if (pen > 0) {
      const bx = s.x + w / 2;
      const by = s.y - 12;
      ctx.beginPath();
      ctx.arc(bx, by, 8, 0, Math.PI * 2);
      ctx.fillStyle = "#FF5A6E";
      ctx.fill();
      ctx.fillStyle = "#0A0B0D";
      ctx.font = "800 9px -apple-system, sans-serif";
      ctx.fillText(`+${pen}`, bx, by + 0.5);
    }
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function lngLatToTile(lng: number, lat: number, z: number): { x: number; y: number } {
  const n = 2 ** z;
  const x = ((lng + 180) / 360) * n;
  const r = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n;
  return { x, y };
}

function tileCorner(x: number, y: number, z: number): LatLng {
  const n = 2 ** z;
  const lng = (x / n) * 360 - 180;
  const m = Math.PI - (2 * Math.PI * y) / n;
  const lat = (180 / Math.PI) * Math.atan(Math.sinh(m));
  return { lat, lng };
}

function bearing(a: LatLng, b: LatLng): number {
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function clamp(n: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, n));
}

function distToSegment(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  if (len === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
