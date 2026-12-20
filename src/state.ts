import {
  DEFAULT_CLUBS,
  type Round,
  type RoundMode,
  type Screen,
  type Settings,
  type SgBenchmark,
  type Units,
  type MapMode,
} from "./types";

const SETTINGS_KEY = "rangefinder.settings";
const ROUNDS_KEY = "rangefinder.rounds";
const ACTIVE_KEY = "rangefinder.activeRound";
const PREFS_KEY = "rangefinder.prefs";

export interface Prefs {
  courseId: string;
  teeId: string;
  mode: RoundMode;
  screen: Screen;
  playbackRoundId: string | null;
  playbackHole: number;
}

export const defaultSettings = (): Settings => ({
  tournamentMode: false,
  sgBenchmark: "10",
  units: "yards",
  clubs: DEFAULT_CLUBS.map((c) => ({ ...c })),
  mapMode: "sat",
  playsLike: true,
});

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultSettings();
    const parsed = JSON.parse(raw) as Partial<Settings>;
    const base = defaultSettings();
    return {
      tournamentMode: Boolean(parsed.tournamentMode),
      sgBenchmark: (parsed.sgBenchmark as SgBenchmark) ?? base.sgBenchmark,
      units: (parsed.units as Units) ?? base.units,
      clubs: parsed.clubs?.length ? parsed.clubs : base.clubs,
      mapMode: (parsed.mapMode as MapMode) ?? "sat",
      playsLike: parsed.playsLike !== false,
    };
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(s: Settings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

export function loadRounds(): Round[] {
  try {
    const raw = localStorage.getItem(ROUNDS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Round[];
  } catch {
    return [];
  }
}

export function saveRounds(rounds: Round[]): void {
  localStorage.setItem(ROUNDS_KEY, JSON.stringify(rounds));
}

export function loadActiveRound(): Round | null {
  try {
    const raw = localStorage.getItem(ACTIVE_KEY);
    return raw ? (JSON.parse(raw) as Round) : null;
  } catch {
    return null;
  }
}

export function saveActiveRound(round: Round | null): void {
  if (!round) localStorage.removeItem(ACTIVE_KEY);
  else localStorage.setItem(ACTIVE_KEY, JSON.stringify(round));
}

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      return {
        courseId: "reserve-spanos-park",
        teeId: "blue",
        mode: "demo",
        screen: "setup",
        playbackRoundId: null,
        playbackHole: 18,
      };
    }
    return JSON.parse(raw) as Prefs;
  } catch {
    return {
      courseId: "reserve-spanos-park",
      teeId: "blue",
      mode: "demo",
      screen: "setup",
      playbackRoundId: null,
      playbackHole: 18,
    };
  }
}

export function savePrefs(p: Prefs): void {
  localStorage.setItem(PREFS_KEY, JSON.stringify(p));
}
