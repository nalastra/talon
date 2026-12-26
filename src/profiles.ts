import { DEFAULT_CLUBS, type Club, type SgBenchmark } from "./types";

export interface PlayerProfile {
  id: string;
  name: string;
  clubs: Club[];
  sgBenchmark?: SgBenchmark;
}

const SG_BENCHMARKS: SgBenchmark[] = ["pga", "0", "5", "10", "15", "20"];

export function profileBenchmark(profile: PlayerProfile | null | undefined, fallback: SgBenchmark): SgBenchmark {
  const value = profile?.sgBenchmark;
  return value && SG_BENCHMARKS.includes(value) ? value : fallback;
}

const PROFILES_KEY = "rangefinder.profiles";
const LAST_PROFILE_KEY = "rangefinder.lastProfileId";

export function defaultBag(): Club[] {
  return DEFAULT_CLUBS.map((club) => ({ ...club }));
}

export function loadProfiles(): PlayerProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PlayerProfile[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((profile) => profile && profile.id && profile.name)
      .map((profile) => ({
        id: String(profile.id),
        name: String(profile.name).slice(0, 24),
        clubs: Array.isArray(profile.clubs) && profile.clubs.length ? profile.clubs.map((club) => ({ ...club })) : defaultBag(),
        sgBenchmark: profile.sgBenchmark && SG_BENCHMARKS.includes(profile.sgBenchmark) ? profile.sgBenchmark : undefined,
      }));
  } catch {
    return [];
  }
}

export function saveProfiles(profiles: PlayerProfile[]): void {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
  } catch {
    // Profile storage failures should not block play.
  }
}

export function createProfile(name: string, existing: PlayerProfile[], clubs?: Club[]): PlayerProfile {
  const trimmed = name.trim().slice(0, 24) || "Player";
  const taken = new Set(existing.map((profile) => profile.name.toLowerCase()));
  let label = trimmed;
  let n = 2;
  while (taken.has(label.toLowerCase())) {
    label = `${trimmed} ${n}`;
    n += 1;
  }
  return {
    id: `profile-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: label,
    clubs: (clubs ?? defaultBag()).map((club) => ({ ...club })),
  };
}

export function profileById(profiles: PlayerProfile[], id: string | null | undefined): PlayerProfile | null {
  if (!id || id === "default") return null;
  return profiles.find((profile) => profile.id === id) ?? null;
}

export function bagForProfile(profiles: PlayerProfile[], id: string | null | undefined, fallback: Club[]): Club[] {
  const profile = profileById(profiles, id);
  const bag = profile?.clubs?.length ? profile.clubs : fallback;
  return bag.filter((club) => club.carry > 0);
}

export function carryChart(clubs: Club[]): Club[] {
  return clubs.filter((club) => club.carry > 0);
}

export function visibleBag(clubs: Club[]): Club[] {
  return clubs.filter((club) => club.id !== "pt" && club.carry > 0);
}

export function clubTitle(name: string): string {
  const titles: Record<string, string> = {
    Dr: "Driver",
    "3W": "3 Wood",
    "5W": "5 Wood",
    "4i": "4 Iron",
    "5i": "5 Iron",
    "6i": "6 Iron",
    "7i": "7 Iron",
    "8i": "8 Iron",
    "9i": "9 Iron",
    PW: "Pitching Wedge",
    GW: "Gap Wedge",
    SW: "Sand Wedge",
    LW: "Lob Wedge",
    Pt: "Putter",
  };
  return titles[name] ?? name;
}

/** Place a new club with the longer clubs, ahead of the putter. */
export function insertClubByCarry(clubs: Club[], club: Club): Club[] {
  const bag = visibleBag(clubs);
  const rest = clubs.filter((item) => !bag.some((visible) => visible.id === item.id));
  const index = bag.findIndex((item) => item.carry < club.carry);
  const next = bag.slice();
  next.splice(index < 0 ? next.length : index, 0, club);
  return [...next, ...rest];
}

export function moveClub(clubs: Club[], from: number, to: number): Club[] {
  if (from === to || from < 0 || to < 0 || from >= clubs.length || to >= clubs.length) return clubs;
  const next = clubs.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function roundProfileId(profileId: string | null | undefined): string {
  return profileId && profileId !== "default" ? profileId : "default";
}

export function loadLastProfileId(): string | null {
  try {
    const raw = localStorage.getItem(LAST_PROFILE_KEY);
    if (!raw || raw === "default") return null;
    return raw;
  } catch {
    return null;
  }
}

export function saveLastProfileId(profileId: string | null): void {
  try {
    if (!profileId || profileId === "default") localStorage.removeItem(LAST_PROFILE_KEY);
    else localStorage.setItem(LAST_PROFILE_KEY, profileId);
  } catch {
    // Last-golfer storage failures should not block the menu.
  }
}
