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
  testMode: false,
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
      testMode: Boolean(parsed.testMode),
    };
  } catch {
    return defaultSettings();
  }
}

function writeLocal(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Quota or private-mode failures should not break the round.
  }
}

export function saveSettings(s: Settings): void {
  writeLocal(SETTINGS_KEY, JSON.stringify(s));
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
  writeLocal(ROUNDS_KEY, JSON.stringify(rounds));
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
  if (!round) {
    try {
      localStorage.removeItem(ACTIVE_KEY);
    } catch {
      // Ignore storage failures when clearing the active round.
    }
  } else writeLocal(ACTIVE_KEY, JSON.stringify(round));
}

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      return {
        courseId: "reserve-spanos-park",
        teeId: "blue",
        mode: "live",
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
      mode: "live",
      screen: "setup",
      playbackRoundId: null,
      playbackHole: 18,
    };
  }
}

export function savePrefs(p: Prefs): void {
  writeLocal(PREFS_KEY, JSON.stringify(p));
}
