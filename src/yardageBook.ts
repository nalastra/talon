import type { LatLng } from "./types";

export type PinKind = "carry" | "layup" | "avoid";
export type SafeMiss = "" | "L" | "R" | "Short" | "Long";
export type FairwayMiss = "L" | "R";
export type GreenMiss = "L" | "R" | "Front" | "Back";

export interface BookPin {
  id: string;
  hole: number;
  kind: PinKind;
  at: LatLng;
  note: string;
}

export interface HolePlan {
  teeTarget: string;
  teeTargetNote: string;
  safeMiss: SafeMiss;
  safeMissFairway: FairwayMiss[];
  safeMissGreen: GreenMiss[];
  safeMissNote: string;
  greenNote: string;
  notes: string;
}

export interface YardageBook {
  id: string;
  courseId: string;
  name: string;
  shared: boolean;
  createdAt: number;
  updatedAt: number;
  pins: BookPin[];
  plans: Record<string, HolePlan>;
}

export interface SharePayload {
  v: 1;
  kind: "talon-yardage-book";
  book: {
    name: string;
    courseId: string;
    pins: BookPin[];
    plans: Record<string, HolePlan>;
  };
}

const BOOKS_KEY = "rangefinder.books";
const START_KEY = "rangefinder.startPrefs";

export const emptyPlan = (): HolePlan => ({
  teeTarget: "",
  teeTargetNote: "",
  safeMiss: "",
  safeMissFairway: [],
  safeMissGreen: [],
  safeMissNote: "",
  greenNote: "",
  notes: "",
});

const FAIRWAY_MISSES: FairwayMiss[] = ["L", "R"];
const GREEN_MISSES: GreenMiss[] = ["L", "R", "Front", "Back"];
const NOTES_MAX = 400;

function cleanMisses<T extends string>(value: unknown, allowed: readonly T[]): T[] {
  if (!Array.isArray(value)) return [];
  const out: T[] = [];
  for (const item of value) {
    if (allowed.includes(item as T) && !out.includes(item as T)) out.push(item as T);
  }
  return out;
}

function mergePlanNotes(...parts: unknown[]): string {
  const out: string[] = [];
  for (const part of parts) {
    const text = String(part ?? "").trim();
    if (!text) continue;
    const lines = new Set(out.flatMap((s) => s.split("\n")).map((s) => s.trim()));
    if (lines.has(text)) continue;
    out.push(text);
  }
  return out.join("\n");
}

/** Keep old single safe-miss and split note fields, and fold their text into Notes. */
export function normalizePlan(plan: Partial<HolePlan> | null | undefined): HolePlan {
  const stored = plan ?? {};
  const fairwaySaved = Array.isArray(stored.safeMissFairway);
  const greenSaved = Array.isArray(stored.safeMissGreen);
  const safeMiss = stored.safeMiss === "L" || stored.safeMiss === "R" || stored.safeMiss === "Short" || stored.safeMiss === "Long" ? stored.safeMiss : "";
  const safeMissFairway = fairwaySaved
    ? cleanMisses(stored.safeMissFairway, FAIRWAY_MISSES)
    : safeMiss === "L" || safeMiss === "R" ? [safeMiss] : [];
  const safeMissGreen = greenSaved
    ? cleanMisses(stored.safeMissGreen, GREEN_MISSES)
    : safeMiss === "Short" ? ["Front" as const] : safeMiss === "Long" ? ["Back" as const] : [];
  return {
    teeTarget: String(stored.teeTarget ?? ""),
    teeTargetNote: String(stored.teeTargetNote ?? ""),
    safeMiss,
    safeMissFairway,
    safeMissGreen,
    safeMissNote: "",
    greenNote: "",
    notes: mergePlanNotes(stored.notes, stored.safeMissNote, stored.greenNote),
  };
}

export function planFor(book: YardageBook | null | undefined, hole: number): HolePlan {
  const stored = book?.plans[String(hole)];
  return stored ? normalizePlan(stored) : emptyPlan();
}

export function pinCount(book: YardageBook): number {
  return book.pins.length;
}

export function holesCovered(book: YardageBook): number {
  const holes = new Set<number>();
  for (const pin of book.pins) holes.add(pin.hole);
  for (const key of Object.keys(book.plans)) {
    const plan = book.plans[key];
    const normalized = plan ? normalizePlan(plan) : null;
    if (normalized && (normalized.teeTarget || normalized.teeTargetNote || normalized.safeMiss || normalized.safeMissFairway.length || normalized.safeMissGreen.length || normalized.notes)) {
      holes.add(Number(key));
    }
  }
  return holes.size || 18;
}

/** Compact chip text. Always keeps a space between the kind and the yardage. */
export function pinChipLabel(kind: PinKind, yards: number | null, note = ""): string {
  const kindLabel = kind === "carry" ? "Carry" : kind === "layup" ? "Layup" : "Avoid";
  const custom = note.trim();
  if (custom && yards == null) return custom;
  if (yards == null) return kindLabel;
  if (kind === "avoid") return `Avoid ${Math.round(yards)}`;
  return `${kindLabel} ${Math.round(yards)}`;
}

export function autoPinLabel(kind: PinKind, yards: number | null): string {
  return pinChipLabel(kind, yards, "");
}

export interface LabelPin {
  id: string;
  x: number;
  y: number;
}

/**
 * Flip labels left or right so nearby pins and the left yardage card never stack.
 * Returns the side the label should sit on.
 */
export function labelSides(
  pins: LabelPin[],
  screenW: number,
  opts?: { cardRight?: number; cardBottom?: number; labelW?: number },
): Record<string, "left" | "right"> {
  const labelW = opts?.labelW ?? 96;
  const cardRight = opts?.cardRight ?? 118;
  const cardBottom = opts?.cardBottom ?? 430;
  const sides: Record<string, "left" | "right"> = {};
  const ordered = [...pins].sort((a, b) => a.y - b.y || a.x - b.x);
  for (const pin of ordered) {
    let side: "left" | "right" = pin.x > screenW - labelW - 16 ? "left" : "right";
    if (pin.x < cardRight + 8 && pin.y < cardBottom) side = "right";
    for (const other of ordered) {
      if (other.id === pin.id) continue;
      const near = Math.hypot(pin.x - other.x, pin.y - other.y) < 78;
      if (!near) continue;
      if (Math.abs(pin.x - other.x) < 1) side = pin.y <= other.y ? "right" : "left";
      else side = pin.x > other.x ? "right" : "left";
    }
    if (side === "right" && pin.x + 14 + labelW > screenW - 8) side = "left";
    if (side === "left" && pin.x - 14 - labelW < 8) side = "right";
    if (pin.y < 165 && side === "right" && pin.x + 14 + labelW > 400) side = "left";
    sides[pin.id] = side;
  }
  return sides;
}

export function uniqueBookName(name: string, existing: YardageBook[], courseId: string): string {
  const base = name.trim() || "Caddie Scout Book";
  const taken = new Set(existing.filter((book) => book.courseId === courseId).map((book) => book.name));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base} (${n})`)) n += 1;
  return `${base} (${n})`;
}

export function createBook(courseId: string, name: string, existing: YardageBook[]): YardageBook {
  const now = Date.now();
  return {
    id: `book-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    courseId,
    name: uniqueBookName(name, existing, courseId),
    shared: false,
    createdAt: now,
    updatedAt: now,
    pins: [],
    plans: {},
  };
}

export function duplicateBook(book: YardageBook, existing: YardageBook[]): YardageBook {
  const copy = createBook(book.courseId, `${book.name} copy`, existing);
  copy.pins = book.pins.map((pin) => ({ ...pin, id: `${pin.id}-c`, at: { ...pin.at } }));
  copy.plans = Object.fromEntries(Object.entries(book.plans).map(([hole, plan]) => [hole, { ...plan }]));
  copy.shared = false;
  return copy;
}

export function booksForCourse(books: YardageBook[], courseId: string): YardageBook[] {
  return books.filter((book) => book.courseId === courseId);
}

/** Drop one book and point the course at the next remaining book, if any. */
export function forgetBook(books: YardageBook[], id: string): { books: YardageBook[]; nextId: string | null; courseId: string | null } {
  const removed = books.find((book) => book.id === id) ?? null;
  const nextBooks = books.filter((book) => book.id !== id);
  const nextId = removed ? (nextBooks.find((book) => book.courseId === removed.courseId)?.id ?? null) : null;
  return { books: nextBooks, nextId, courseId: removed?.courseId ?? null };
}

export function sharePayload(book: YardageBook): SharePayload {
  return {
    v: 1,
    kind: "talon-yardage-book",
    book: {
      name: book.name,
      courseId: book.courseId,
      pins: book.pins.map((pin) => ({ ...pin, at: { ...pin.at } })),
      plans: Object.fromEntries(Object.entries(book.plans).map(([hole, plan]) => [hole, normalizePlan(plan)])),
    },
  };
}

export function encodeShareHash(book: YardageBook): string {
  const json = JSON.stringify(sharePayload(book));
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (const byte of bytes) bin += String.fromCharCode(byte);
  const b64 = btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  return `#yb=${b64}`;
}

const SHARE_TEXT_MAX = 100_000;
const SHARE_PIN_MAX = 200;
const PLAN_TEXT_MAX = 80;

function boundText(value: unknown, max = PLAN_TEXT_MAX): string {
  return String(value ?? "").slice(0, max);
}

function sanitizePlans(plans: unknown): Record<string, HolePlan> {
  const out: Record<string, HolePlan> = {};
  if (!plans || typeof plans !== "object") return out;
  for (const [key, value] of Object.entries(plans as Record<string, Partial<HolePlan>>)) {
    const hole = Number(key);
    if (!Number.isInteger(hole) || hole < 1 || hole > 18 || !value || typeof value !== "object") continue;
    const normalized = normalizePlan({
      ...value,
      teeTarget: boundText(value.teeTarget),
      teeTargetNote: boundText(value.teeTargetNote),
      safeMissNote: boundText(value.safeMissNote),
      greenNote: boundText(value.greenNote),
      notes: boundText(value.notes, NOTES_MAX),
    });
    normalized.notes = normalized.notes.slice(0, NOTES_MAX);
    out[String(hole)] = normalized;
  }
  return out;
}

export function decodeShareText(raw: string): SharePayload | null {
  const text = raw.trim();
  if (!text || text.length > SHARE_TEXT_MAX) return null;
  const hash = text.includes("#yb=") ? text.slice(text.indexOf("#yb=") + 4) : text.startsWith("yb=") ? text.slice(3) : "";
  try {
    const json = hash ? decodeHash(hash) : text;
    if (!json || json.length > SHARE_TEXT_MAX) return null;
    const parsed = JSON.parse(json) as Partial<SharePayload> & { book?: SharePayload["book"]; name?: string; courseId?: string; pins?: BookPin[] };
    const book = parsed.book ?? (parsed.courseId && parsed.pins ? (parsed as unknown as SharePayload["book"]) : null);
    if (!book?.courseId || !Array.isArray(book.pins)) return null;
    return {
      v: 1,
      kind: "talon-yardage-book",
      book: {
        name: boundText(book.name || "Shared Caddie Scout Book", 48),
        courseId: String(book.courseId).slice(0, 64),
        pins: book.pins.filter(validPin).slice(0, SHARE_PIN_MAX).map((pin) => ({
          id: boundText(pin.id || `pin-${Math.random().toString(36).slice(2, 8)}`, 40),
          hole: Number(pin.hole),
          kind: pin.kind === "layup" || pin.kind === "avoid" ? pin.kind : "carry",
          at: { lat: Number(pin.at.lat), lng: Number(pin.at.lng) },
          note: boundText(pin.note || ""),
        })),
        plans: sanitizePlans(book.plans),
      },
    };
  } catch {
    return null;
  }
}

function decodeHash(hash: string): string {
  const padded = hash.replaceAll("-", "+").replaceAll("_", "/") + "===".slice((hash.length + 3) % 4);
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function validPin(pin: BookPin): boolean {
  if (!pin?.at) return false;
  const lat = Number(pin.at.lat);
  const lng = Number(pin.at.lng);
  const hole = Number(pin.hole);
  return Number.isFinite(lat) && Number.isFinite(lng)
    && lat >= -85 && lat <= 85
    && lng >= -180 && lng <= 180
    && Number.isInteger(hole) && hole >= 1 && hole <= 18;
}

/** Import always creates a separate book, keeps that book's own course, and never mutates an existing one. */
export function importSharedBook(raw: string, existing: YardageBook[]): YardageBook | null {
  const payload = decodeShareText(raw);
  if (!payload) return null;
  const targetCourse = payload.book.courseId;
  const now = Date.now();
  const sharedName = payload.book.name.includes("Shared") ? payload.book.name : `${payload.book.name} · Shared`;
  return {
    id: `book-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    courseId: targetCourse,
    name: uniqueBookName(sharedName, existing, targetCourse),
    shared: true,
    createdAt: now,
    updatedAt: now,
    pins: payload.book.pins.map((pin) => ({ ...pin, id: `${pin.id}-${now.toString(36)}`, at: { ...pin.at } })),
    plans: sanitizePlans(payload.book.plans),
  };
}

export function loadBooks(): YardageBook[] {
  try {
    const raw = localStorage.getItem(BOOKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as YardageBook[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((book) => book && book.id && book.courseId).map((book) => ({
      ...book,
      plans: Object.fromEntries(Object.entries(book.plans ?? {}).map(([hole, plan]) => [hole, normalizePlan(plan)])),
    }));
  } catch {
    return [];
  }
}

export function saveBooks(books: YardageBook[]): void {
  try {
    localStorage.setItem(BOOKS_KEY, JSON.stringify(books));
  } catch {
    // Storage failures should not block scouting.
  }
}

export interface CourseStartPref {
  teeId?: string;
  profileId?: string | null;
  bookId?: string | null;
  caddieHud?: boolean;
  caddieTouched?: boolean;
  tournamentLegal?: boolean;
}

export function loadStartPrefs(): Record<string, CourseStartPref> {
  try {
    const raw = localStorage.getItem(START_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, CourseStartPref>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveStartPrefs(prefs: Record<string, CourseStartPref>): void {
  try {
    localStorage.setItem(START_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage failures.
  }
}

export function suggestedCaddieHud(bookCount: number, pref: CourseStartPref | undefined): boolean {
  if (pref?.caddieTouched) return Boolean(pref.caddieHud);
  return bookCount > 0;
}

export function selectedBookId(books: YardageBook[], courseId: string, remembered: string | null | undefined): string | null {
  const courseBooks = booksForCourse(books, courseId);
  if (remembered === null) return null;
  if (remembered && courseBooks.some((book) => book.id === remembered)) return remembered;
  if (courseBooks.length === 1) return courseBooks[0].id;
  return courseBooks[0]?.id ?? null;
}
