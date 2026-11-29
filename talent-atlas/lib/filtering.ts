import type { CollegeDivision, DevelopmentClassification, LeagueSystem, NationalTeam, Player } from "./types";

export type TeamFilter = "All" | NationalTeam;
export type EraPreset = "all" | "1990" | "2000" | "2010" | "2020" | "custom";
export type CollegeFilter = "All" | "Played college" | "No college";

export interface Filters {
  team: TeamFilter;
  development: "All" | DevelopmentClassification;
  positions: string[]; // GK/DF/MF/FW
  era: EraPreset;
  debutFrom: number | null;
  debutTo: number | null;
  birthFrom: number | null;
  birthTo: number | null;
  state: string | null;
  metro: string | null; // CBSA
  city: string | null; // city id
  club: string | null; // club id
  league: LeagueSystem | null;
  college: CollegeFilter;
  collegeDivision: CollegeDivision | null;
  system: LeagueSystem | null;
  minCaps: number;
}

export const DEFAULT_FILTERS: Filters = {
  team: "All", development: "All", positions: [], era: "all", debutFrom: null, debutTo: null,
  birthFrom: null, birthTo: null, state: null, metro: null, city: null, club: null, league: null,
  college: "All", collegeDivision: null, system: null, minCaps: 1,
};

export const MIN_CAP_OPTIONS = [1, 5, 10, 25, 50, 100];

export function debutRange(f: Filters): [number | null, number | null] {
  switch (f.era) {
    case "1990": return [1990, null];
    case "2000": return [2000, null];
    case "2010": return [2010, null];
    case "2020": return [2020, null];
    case "custom": return [f.debutFrom, f.debutTo];
    default: return [null, null];
  }
}

/**
 * Pure filter. Geographic filters (state/metro/city) match the PRIMARY development location,
 * never birthplace. Club/league/system filters match any stop in the pathway.
 */
export function applyFilters(players: Player[], f: Filters): Player[] {
  const [dFrom, dTo] = debutRange(f);
  return players.filter((p) => {
    if (f.team !== "All" && p.nationalTeam !== f.team) return false;
    if (f.development !== "All" && p.developmentClassification !== f.development) return false;
    if (f.positions.length && (!p.positionGroup || !f.positions.includes(p.positionGroup))) return false;
    if (dFrom != null && (p.firstSeniorCapYear == null || p.firstSeniorCapYear < dFrom)) return false;
    if (dTo != null && (p.firstSeniorCapYear == null || p.firstSeniorCapYear > dTo)) return false;
    if (f.birthFrom != null && (p.birthYear == null || p.birthYear < f.birthFrom)) return false;
    if (f.birthTo != null && (p.birthYear == null || p.birthYear > f.birthTo)) return false;
    if (f.state && p.primaryDevelopment.state !== f.state) return false;
    if (f.metro && p.primaryDevelopment.metroCbsa !== f.metro) return false;
    if (f.city && p.primaryDevelopment.cityId !== f.city) return false;
    if (f.club && !p.developmentTimeline.some((s) => s.clubId === f.club)) return false;
    if (f.league && !p.youthLeagues.includes(f.league)) return false;
    if (f.system && !p.systems.includes(f.system)) return false;
    if (f.college === "Played college" && p.collegePlayed !== true) return false;
    if (f.college === "No college" && p.collegePlayed !== false) return false;
    if (f.collegeDivision && !p.colleges.some((c) => c.division === f.collegeDivision)) return false;
    if (f.minCaps > 1 && (p.seniorCaps == null || p.seniorCaps < f.minCaps)) return false;
    return true;
  });
}

export function activeFilterCount(f: Filters): number {
  let n = 0;
  for (const k of Object.keys(DEFAULT_FILTERS) as (keyof Filters)[]) {
    if (JSON.stringify(f[k]) !== JSON.stringify(DEFAULT_FILTERS[k])) n++;
  }
  return n;
}
