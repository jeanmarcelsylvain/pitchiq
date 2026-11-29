import type { DevelopmentClassification, DevelopmentLocation, LeagueSystem, Player, CollegeDivision } from "./types";
import { US } from "./classifications";
import { METROS, STATES, STATE_BY_ABBR, regionOf, REGIONS } from "./geography";
import { countBy, hhi, rankBy, ratePer, share, sum, topNShare } from "./statistics";
import { DENOMINATORS, type DenominatorMethod, censusYearForPlayer, CENSUS_YEARS } from "./denominators";
import { CLUBS, COLLEGES } from "./data";

// ---------------------------------------------------------------- location modes

export type LocationMode = "primary" | "all" | "youth" | "academy" | "college" | "birth";
export const LOCATION_MODES: { id: LocationMode; label: string; description: string }[] = [
  { id: "primary", label: "Primary development location", description: "Where the player was primarily developed (default). Never birthplace." },
  { id: "all", label: "All development stops", description: "Every documented youth, academy, high-school and college location." },
  { id: "youth", label: "Youth clubs", description: "Youth club, high-school and national-residency locations." },
  { id: "academy", label: "Professional academies", description: "U.S. professional (MLS / pro club) academy locations." },
  { id: "college", label: "College locations", description: "Campus location of each college program played for." },
  { id: "birth", label: "Birthplaces", description: "Birthplace only — shown for comparison; not a development measure." },
];

const DEV_STAGES = new Set(["Youth club", "High school", "National residency", "Professional academy", "College"]);

/** Unique locations (by city) of a player for a mode. Includes non-U.S. locations; callers filter. */
export function locationsFor(p: Player, mode: LocationMode): DevelopmentLocation[] {
  let locs: DevelopmentLocation[];
  switch (mode) {
    case "primary": locs = [p.primaryDevelopment]; break;
    case "birth": locs = p.birthLocation ? [p.birthLocation] : []; break;
    case "all": locs = p.developmentTimeline.filter((s) => DEV_STAGES.has(s.stage)).map((s) => s.location); break;
    case "youth": locs = p.developmentTimeline.filter((s) => s.stage === "Youth club" || s.stage === "High school" || s.stage === "National residency").map((s) => s.location); break;
    case "academy": locs = p.developmentTimeline.filter((s) => s.stage === "Professional academy").map((s) => s.location); break;
    case "college": locs = p.developmentTimeline.filter((s) => s.stage === "College").map((s) => s.location); break;
  }
  const seen = new Set<string>();
  return locs.filter((l) => {
    const k = l.cityId ?? `${l.city}|${l.country}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export const isMappableUS = (l: DevelopmentLocation) => l.country === US && l.latitude != null && l.longitude != null;

// ---------------------------------------------------------------- state aggregation

export type MapMetric =
  | "total" | "men" | "women" | "usDeveloped" | "mixed"
  | "perMillion" | "perYouth" | "perParticipant" | "impact";

export const MAP_METRICS: { id: MapMetric; label: string; kind: "raw" | "efficiency" | "model"; legend: string }[] = [
  { id: "total", label: "Total players", kind: "raw", legend: "Senior internationals developed (count)" },
  { id: "men", label: "USMNT players", kind: "raw", legend: "USMNT senior internationals developed (count)" },
  { id: "women", label: "USWNT players", kind: "raw", legend: "USWNT senior internationals developed (count)" },
  { id: "usDeveloped", label: "U.S.-developed players", kind: "raw", legend: "Players classified U.S. Developed (count)" },
  { id: "mixed", label: "Mixed-development players", kind: "raw", legend: "Players classified Mixed Development (count)" },
  { id: "perMillion", label: "Players per 1M residents", kind: "efficiency", legend: "Players per 1M residents" },
  { id: "perYouth", label: "Players per 100K youth residents", kind: "efficiency", legend: "Players per 100K residents under 18" },
  { id: "perParticipant", label: "Players per 100K youth soccer participants", kind: "efficiency", legend: "Players per 100K youth soccer participants" },
  { id: "impact", label: "Impact-weighted talent", kind: "model", legend: "Impact-weighted players (analytical model: 1–4 caps=1 … 100+=5)" },
];

export interface StateStats {
  abbr: string;
  name: string;
  region: string;
  total: number;
  men: number;
  women: number;
  usDeveloped: number;
  mixed: number;
  foreign: number;
  unknown: number;
  impact: number;
  caps: number;
  shareOfPool: number | null;
  population: number | null;
  youthPopulation: number | null;
  participants: number | null;
  participantStatus: string;
  perMillion: number | null;
  perYouth: number | null;
  perParticipant: number | null;
  capsPerPlayer: number | null;
  rawRank: number | null;
  perMillionRank: number | null;
  perYouthRank: number | null;
  perParticipantRank: number | null;
  topMetro: { cbsa: string; name: string; count: number } | null;
  topClubs: { id: string; name: string; count: number }[];
  topColleges: { id: string; name: string; count: number }[];
  playerIds: string[];
}

export interface DenominatorContext {
  method: DenominatorMethod;
  /** Census-year weights actually used (era method) — exposed so the UI can print them. */
  weights: Record<string, number>;
  label: string;
}

export function denominatorContext(players: Player[], method: DenominatorMethod): DenominatorContext {
  if (method === "current") return { method, weights: { "2020": 1 }, label: "2020 Census-based population (April 1, 2020 estimates base)" };
  const c = countBy(players, (p) => String(censusYearForPlayer(p)));
  const n = sum([...c.values()]);
  const weights: Record<string, number> = {};
  for (const y of CENSUS_YEARS) weights[y] = n ? (c.get(y) ?? 0) / n : y === "2020" ? 1 : 0;
  const parts = CENSUS_YEARS.filter((y) => weights[y] > 0).map((y) => `${Math.round(weights[y] * 100)}% ${y}`);
  return { method, weights, label: `Era-averaged population (${parts.join(" / ")}, weighted by when filtered players were age ~12)` };
}

export function denominatorFor(abbr: string, ctx: DenominatorContext, field: "total" | "under18"): number | null {
  const d = DENOMINATORS.states[abbr];
  if (!d) return null;
  let v = 0;
  for (const [y, w] of Object.entries(ctx.weights)) {
    if (!w) continue;
    const pop = d.population[y as "2000" | "2010" | "2020"];
    if (!pop) return null;
    v += w * pop[field];
  }
  return v;
}

export function aggregateStates(players: Player[], mode: LocationMode, method: DenominatorMethod = "current"): StateStats[] {
  const ctx = denominatorContext(players, method);
  const byState = new Map<string, Player[]>();
  for (const p of players) {
    const states = new Set(locationsFor(p, mode).filter((l) => l.country === US && l.state).map((l) => l.state!));
    for (const s of states) {
      if (!byState.has(s)) byState.set(s, []);
      byState.get(s)!.push(p);
    }
  }
  const pool = players.length;
  const rows: StateStats[] = STATES.map((st) => {
    const ps = byState.get(st.abbr) ?? [];
    const cls = (c: DevelopmentClassification) => ps.filter((p) => p.developmentClassification === c).length;
    const pop = denominatorFor(st.abbr, ctx, "total");
    const youth = denominatorFor(st.abbr, ctx, "under18");
    const part = DENOMINATORS.states[st.abbr]?.participation ?? null;
    const metros = countBy(ps, (p) => p.primaryDevelopment.state === st.abbr ? p.primaryDevelopment.metroCbsa : null);
    const topM = [...metros.entries()].sort((a, b) => b[1] - a[1])[0];
    const clubCounts = new Map<string, number>();
    const collegeCounts = new Map<string, number>();
    for (const p of ps) {
      for (const id of new Set(p.developmentTimeline.filter((s) => s.clubId && s.location.state === st.abbr && s.stage !== "Professional").map((s) => s.clubId!)))
        clubCounts.set(id, (clubCounts.get(id) ?? 0) + 1);
      for (const id of new Set(p.colleges.map((c) => c.collegeId))) collegeCounts.set(id, (collegeCounts.get(id) ?? 0) + 1);
    }
    const top = (m: Map<string, number>, name: (id: string) => string) =>
      [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3).map(([id, count]) => ({ id, name: name(id), count }));
    const caps = sum(ps.map((p) => p.seniorCaps));
    return {
      abbr: st.abbr, name: st.name, region: st.region,
      total: ps.length,
      men: ps.filter((p) => p.gender === "Men").length,
      women: ps.filter((p) => p.gender === "Women").length,
      usDeveloped: cls("US Developed"), mixed: cls("Mixed Development"), foreign: cls("Foreign Developed"), unknown: cls("Unknown"),
      impact: sum(ps.map((p) => p.impactWeight)),
      caps,
      shareOfPool: share(ps.length, pool),
      population: pop, youthPopulation: youth,
      participants: part?.value ?? null,
      participantStatus: part?.status ?? "Incomplete",
      perMillion: ps.length ? ratePer(ps.length, pop, 1_000_000) : pop ? 0 : null,
      perYouth: ps.length ? ratePer(ps.length, youth, 100_000) : youth ? 0 : null,
      perParticipant: part?.value ? ratePer(ps.length, part.value, 100_000) : null,
      capsPerPlayer: ps.length ? caps / ps.length : null,
      rawRank: null, perMillionRank: null, perYouthRank: null, perParticipantRank: null,
      topMetro: topM ? { cbsa: topM[0], name: METROS[topM[0]]?.name ?? topM[0], count: topM[1] } : null,
      topClubs: top(clubCounts, (id) => CLUBS[id]?.name ?? id),
      topColleges: top(collegeCounts, (id) => COLLEGES[id]?.school ?? id),
      playerIds: ps.map((p) => p.id),
    };
  });
  const withPlayers = rows.filter((r) => r.total > 0);
  const raw = rankBy(withPlayers, (r) => r.total);
  const pm = rankBy(withPlayers, (r) => r.perMillion);
  const py = rankBy(withPlayers, (r) => r.perYouth);
  const pp = rankBy(withPlayers, (r) => r.perParticipant);
  for (const r of withPlayers) {
    r.rawRank = raw.get(r) ?? null;
    r.perMillionRank = pm.get(r) ?? null;
    r.perYouthRank = py.get(r) ?? null;
    r.perParticipantRank = pp.get(r) ?? null;
  }
  return rows;
}

export function metricValue(s: StateStats, m: MapMetric): number | null {
  switch (m) {
    case "total": return s.total;
    case "men": return s.men;
    case "women": return s.women;
    case "usDeveloped": return s.usDeveloped;
    case "mixed": return s.mixed;
    case "perMillion": return s.perMillion;
    case "perYouth": return s.perYouth;
    case "perParticipant": return s.perParticipant;
    case "impact": return s.impact;
  }
}

// ---------------------------------------------------------------- metros & cities

export interface PlaceStats {
  id: string;
  name: string;
  state: string | null;
  metro: string | null;
  men: number;
  women: number;
  total: number;
  usDeveloped: number;
  impact: number;
  caps: number;
  population: number | null;
  perMillion: number | null;
  lat: number | null;
  lng: number | null;
  playerIds: string[];
}

export function aggregateMetros(players: Player[], mode: LocationMode = "primary"): PlaceStats[] {
  const groups = new Map<string, { players: Player[]; lat: number[]; lng: number[] }>();
  for (const p of players) {
    for (const l of locationsFor(p, mode)) {
      if (!l.metroCbsa || !isMappableUS(l)) continue;
      const g = groups.get(l.metroCbsa) ?? { players: [], lat: [], lng: [] };
      if (!g.players.includes(p)) g.players.push(p);
      g.lat.push(l.latitude!); g.lng.push(l.longitude!);
      groups.set(l.metroCbsa, g);
    }
  }
  return [...groups.entries()].map(([cbsa, g]) => {
    const pop = METROS[cbsa]?.population2020 ?? null;
    const name = METROS[cbsa]?.name ?? cbsa;
    return {
      id: cbsa, name, state: name.split(", ")[1]?.split("-")[0] ?? null, metro: name,
      ...counts(g.players),
      population: pop, perMillion: ratePer(g.players.length, pop, 1_000_000),
      lat: avg(g.lat), lng: avg(g.lng), playerIds: g.players.map((p) => p.id),
    };
  }).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

export function aggregateCities(players: Player[], mode: LocationMode = "primary"): PlaceStats[] {
  const groups = new Map<string, { players: Player[]; loc: DevelopmentLocation }>();
  for (const p of players) {
    for (const l of locationsFor(p, mode)) {
      if (!l.cityId || !isMappableUS(l)) continue;
      const g = groups.get(l.cityId) ?? { players: [], loc: l };
      if (!g.players.includes(p)) g.players.push(p);
      groups.set(l.cityId, g);
    }
  }
  return [...groups.entries()].map(([id, g]) => ({
    id, name: `${g.loc.city}, ${g.loc.state}`, state: g.loc.state, metro: g.loc.metroName,
    ...counts(g.players), population: null, perMillion: null,
    lat: g.loc.latitude, lng: g.loc.longitude, playerIds: g.players.map((p) => p.id),
  })).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

function counts(ps: Player[]) {
  return {
    men: ps.filter((p) => p.gender === "Men").length,
    women: ps.filter((p) => p.gender === "Women").length,
    total: ps.length,
    usDeveloped: ps.filter((p) => p.developmentClassification === "US Developed").length,
    impact: sum(ps.map((p) => p.impactWeight)),
    caps: sum(ps.map((p) => p.seniorCaps)),
  };
}
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

// ---------------------------------------------------------------- clubs & colleges

export interface ClubStats {
  id: string;
  name: string;
  kind: string;
  city: string | null;
  state: string | null;
  country: string;
  metro: string | null;
  men: number;
  women: number;
  total: number;
  systems: LeagueSystem[];
  yearsFrom: number | null;
  yearsTo: number | null;
  caps: number;
  playerIds: string[];
}

export function aggregateClubs(players: Player[]): ClubStats[] {
  const m = new Map<string, { ps: Set<Player>; systems: Set<LeagueSystem>; years: number[]; loc: DevelopmentLocation; name: string }>();
  for (const p of players) {
    for (const s of p.developmentTimeline) {
      if (!s.clubId || s.stage === "Professional" || s.stage === "Senior national team" || s.stage === "College") continue;
      const g = m.get(s.clubId) ?? { ps: new Set(), systems: new Set(), years: [], loc: s.location, name: CLUBS[s.clubId]?.name ?? s.name };
      g.ps.add(p);
      if (s.system !== "Unknown") g.systems.add(s.system);
      if (s.startYear) g.years.push(s.startYear);
      if (s.endYear) g.years.push(s.endYear);
      m.set(s.clubId, g);
    }
  }
  return [...m.entries()].map(([id, g]) => {
    const ps = [...g.ps];
    return {
      id, name: g.name, kind: CLUBS[id]?.kind ?? "Youth club",
      city: g.loc.city, state: g.loc.state, country: g.loc.country, metro: g.loc.metroName,
      men: ps.filter((p) => p.gender === "Men").length, women: ps.filter((p) => p.gender === "Women").length, total: ps.length,
      systems: [...g.systems],
      yearsFrom: g.years.length ? Math.min(...g.years) : null, yearsTo: g.years.length ? Math.max(...g.years) : null,
      caps: sum(ps.map((p) => p.seniorCaps)), playerIds: ps.map((p) => p.id),
    };
  }).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

export interface CollegeStats {
  id: string; school: string; division: CollegeDivision; conference: string | null;
  city: string | null; state: string | null; men: number; women: number; total: number; caps: number; playerIds: string[];
}

export function aggregateColleges(players: Player[]): CollegeStats[] {
  const m = new Map<string, Set<Player>>();
  for (const p of players) for (const c of p.colleges) {
    if (!m.has(c.collegeId)) m.set(c.collegeId, new Set());
    m.get(c.collegeId)!.add(p);
  }
  return [...m.entries()].map(([id, set]) => {
    const ps = [...set];
    const rec = COLLEGES[id];
    const loc = ps[0].colleges.find((c) => c.collegeId === id)!;
    return {
      id, school: rec?.school ?? id, division: rec?.division ?? "Other", conference: rec?.conference ?? null,
      city: loc.city, state: loc.state,
      men: ps.filter((p) => p.gender === "Men").length, women: ps.filter((p) => p.gender === "Women").length, total: ps.length,
      caps: sum(ps.map((p) => p.seniorCaps)), playerIds: ps.map((p) => p.id),
    };
  }).sort((a, b) => b.total - a.total || a.school.localeCompare(b.school));
}

// ---------------------------------------------------------------- development systems

export const SYSTEM_ORDER: LeagueSystem[] = [
  "MLS NEXT", "U.S. Soccer Development Academy", "ECNL", "Girls Academy", "US Youth Soccer", "NPL", "AYSO",
  "U.S. Soccer U-17 Residency", "High School", "Local/Regional", "Professional Academy", "Foreign Academy", "Other",
];

export interface SystemStats { system: LeagueSystem; men: number; women: number; total: number; shareOfPool: number | null; caps: number; byDecade: Record<string, number>; playerIds: string[] }

export function aggregateSystems(players: Player[]): SystemStats[] {
  return SYSTEM_ORDER.map((system) => {
    const ps = players.filter((p) => p.systems.includes(system));
    const byDecade: Record<string, number> = {};
    for (const p of ps) {
      const d = decadeOf(p.firstSeniorCapYear);
      if (d) byDecade[d] = (byDecade[d] ?? 0) + 1;
    }
    return {
      system, total: ps.length, men: ps.filter((p) => p.gender === "Men").length, women: ps.filter((p) => p.gender === "Women").length,
      shareOfPool: share(ps.length, players.length), caps: sum(ps.map((p) => p.seniorCaps)), byDecade, playerIds: ps.map((p) => p.id),
    };
  }).filter((s) => s.total > 0);
}

export const decadeOf = (y: number | null | undefined) => (y == null ? null : `${Math.floor(y / 10) * 10}s`);

// ---------------------------------------------------------------- team profile / comparison

export interface TeamProfile {
  n: number;
  classification: Record<DevelopmentClassification, number>;
  classificationShare: Record<DevelopmentClassification, number | null>;
  impactByClassification: Record<DevelopmentClassification, number>;
  capsByClassification: Record<DevelopmentClassification, number>;
  collegeKnown: number;
  collegeShare: number | null;
  d1Share: number | null;
  divisions: Record<string, number>;
  proAcademyShare: number | null;
  foreignAcademyShare: number | null;
  systems: { system: LeagueSystem; count: number; share: number | null }[];
  regions: { region: string; count: number; share: number | null }[];
  top5States: number | null;
  top10States: number | null;
  top5Metros: number | null;
  top10Metros: number | null;
  stateHHI: number | null;
  statesRepresented: number;
  metrosRepresented: number;
  usMapped: number;
}

export function teamProfile(players: Player[]): TeamProfile {
  const n = players.length;
  const cls = (c: DevelopmentClassification) => players.filter((p) => p.developmentClassification === c);
  const C: DevelopmentClassification[] = ["US Developed", "Mixed Development", "Foreign Developed", "Unknown"];
  const classification = Object.fromEntries(C.map((c) => [c, cls(c).length])) as Record<DevelopmentClassification, number>;
  const known = players.filter((p) => p.collegePlayed != null);
  const college = known.filter((p) => p.collegePlayed);
  const divisions: Record<string, number> = {};
  for (const p of college) for (const d of new Set(p.colleges.map((c) => c.division))) divisions[d] = (divisions[d] ?? 0) + 1;
  const usPrimary = players.filter((p) => p.primaryDevelopment.country === US && p.primaryDevelopment.state);
  const stateCounts = [...countBy(usPrimary, (p) => p.primaryDevelopment.state).values()];
  const metroCounts = [...countBy(usPrimary, (p) => p.primaryDevelopment.metroCbsa).values()];
  // Concentration denominators: players with a mapped U.S. primary development location.
  const usN = usPrimary.length;
  const topShare = (cs: number[], k: number) => (usN ? [...cs].sort((a, b) => b - a).slice(0, k).reduce((a, b) => a + b, 0) / usN : null);
  return {
    n, classification,
    classificationShare: Object.fromEntries(C.map((c) => [c, share(classification[c], n)])) as Record<DevelopmentClassification, number | null>,
    impactByClassification: Object.fromEntries(C.map((c) => [c, sum(cls(c).map((p) => p.impactWeight))])) as Record<DevelopmentClassification, number>,
    capsByClassification: Object.fromEntries(C.map((c) => [c, sum(cls(c).map((p) => p.seniorCaps))])) as Record<DevelopmentClassification, number>,
    collegeKnown: known.length,
    collegeShare: share(college.length, known.length),
    d1Share: share(college.filter((p) => p.colleges.some((c) => c.division === "NCAA D1")).length, known.length),
    divisions,
    proAcademyShare: share(players.filter((p) => p.systems.includes("Professional Academy")).length, n),
    foreignAcademyShare: share(players.filter((p) => p.systems.includes("Foreign Academy")).length, n),
    systems: SYSTEM_ORDER.map((s) => {
      const count = players.filter((p) => p.systems.includes(s)).length;
      return { system: s, count, share: share(count, n) };
    }).filter((s) => s.count > 0),
    regions: REGIONS.map((r) => {
      const count = usPrimary.filter((p) => regionOf(p.primaryDevelopment.state) === r).length;
      return { region: r, count, share: share(count, usN) };
    }),
    top5States: topShare(stateCounts, 5), top10States: topShare(stateCounts, 10),
    top5Metros: topShare(metroCounts, 5), top10Metros: topShare(metroCounts, 10),
    stateHHI: hhi(stateCounts),
    statesRepresented: stateCounts.length, metrosRepresented: metroCounts.length,
    usMapped: usN,
  };
}

// ---------------------------------------------------------------- regions

export interface RegionStats { region: string; total: number; men: number; women: number; population: number | null; youth: number | null; perMillion: number | null; perYouth: number | null }

export function aggregateRegions(states: StateStats[]): RegionStats[] {
  return REGIONS.map((region) => {
    const rs = states.filter((s) => s.region === region);
    const total = sum(rs.map((s) => s.total));
    const popOk = rs.every((s) => s.population != null);
    const population = popOk ? sum(rs.map((s) => s.population)) : null;
    const youth = rs.every((s) => s.youthPopulation != null) ? sum(rs.map((s) => s.youthPopulation)) : null;
    return {
      region, total, men: sum(rs.map((s) => s.men)), women: sum(rs.map((s) => s.women)),
      population, youth, perMillion: ratePer(total, population, 1_000_000), perYouth: ratePer(total, youth, 100_000),
    };
  });
}

// ---------------------------------------------------------------- KPIs

export interface Kpis {
  total: number; men: number; women: number;
  usShare: number | null; mixedShare: number | null; foreignShare: number | null; unknownShare: number | null;
  collegeShare: number | null;
  topRawState: StateStats | null;
  topEfficiencyState: StateStats | null;
  topMetro: PlaceStats | null;
  topClub: ClubStats | null;
  topCollege: CollegeStats | null;
}

/** Minimum players for a state to be eligible for the "Top efficiency" KPI (small-number guard). */
export const EFFICIENCY_MIN_PLAYERS = 2;

export function kpis(players: Player[], states: StateStats[]): Kpis {
  const n = players.length;
  const c = (k: DevelopmentClassification) => share(players.filter((p) => p.developmentClassification === k).length, n);
  const known = players.filter((p) => p.collegePlayed != null);
  const rawSorted = [...states].filter((s) => s.total > 0).sort((a, b) => b.total - a.total);
  const effSorted = [...states].filter((s) => s.total >= EFFICIENCY_MIN_PLAYERS && s.perMillion != null).sort((a, b) => b.perMillion! - a.perMillion!);
  const usClubs = aggregateClubs(players).filter((x) => x.country === US);
  return {
    total: n, men: players.filter((p) => p.gender === "Men").length, women: players.filter((p) => p.gender === "Women").length,
    usShare: c("US Developed"), mixedShare: c("Mixed Development"), foreignShare: c("Foreign Developed"), unknownShare: c("Unknown"),
    collegeShare: share(known.filter((p) => p.collegePlayed).length, known.length),
    topRawState: rawSorted[0] ?? null,
    topEfficiencyState: effSorted[0] ?? null,
    topMetro: aggregateMetros(players)[0] ?? null,
    topClub: usClubs[0] ?? null,
    topCollege: aggregateColleges(players)[0] ?? null,
  };
}

// ---------------------------------------------------------------- foreign development countries

export interface CountryStats { country: string; total: number; men: number; women: number; foreign: number; mixed: number; playerIds: string[] }

/** Non-U.S. development countries for Foreign Developed (primary) and Mixed (any foreign period ≥ 1 formative year). */
export function aggregateForeignCountries(players: Player[]): CountryStats[] {
  const m = new Map<string, Set<Player>>();
  const add = (c: string, p: Player) => { if (!m.has(c)) m.set(c, new Set()); m.get(c)!.add(p); };
  for (const p of players) {
    if (p.developmentClassification === "Foreign Developed") add(p.primaryDevelopment.country, p);
    else if (p.developmentClassification === "Mixed Development") {
      for (const per of p.developmentPeriods) if (per.country !== US) add(per.country, p);
    }
  }
  return [...m.entries()].map(([country, set]) => {
    const ps = [...set];
    return {
      country, total: ps.length,
      men: ps.filter((p) => p.gender === "Men").length, women: ps.filter((p) => p.gender === "Women").length,
      foreign: ps.filter((p) => p.developmentClassification === "Foreign Developed").length,
      mixed: ps.filter((p) => p.developmentClassification === "Mixed Development").length,
      playerIds: ps.map((p) => p.id),
    };
  }).sort((a, b) => b.total - a.total);
}

// ---------------------------------------------------------------- trends

export type TrendAxis = "debutDecade" | "birthDecade";
export interface TrendRow {
  bucket: string; n: number; men: number; women: number;
  college: number | null; proAcademy: number | null; foreign: number | null; mixed: number | null; usDev: number | null;
}

export function trends(players: Player[], axis: TrendAxis): TrendRow[] {
  const key = (p: Player) => decadeOf(axis === "debutDecade" ? p.firstSeniorCapYear : p.birthYear);
  const groups = new Map<string, Player[]>();
  for (const p of players) {
    const k = key(p);
    if (!k) continue;
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  return [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([bucket, ps]) => {
    const known = ps.filter((p) => p.collegePlayed != null);
    const cls = (c: DevelopmentClassification) => share(ps.filter((p) => p.developmentClassification === c).length, ps.length);
    return {
      bucket, n: ps.length, men: ps.filter((p) => p.gender === "Men").length, women: ps.filter((p) => p.gender === "Women").length,
      college: share(known.filter((p) => p.collegePlayed).length, known.length),
      proAcademy: share(ps.filter((p) => p.systems.includes("Professional Academy")).length, ps.length),
      foreign: cls("Foreign Developed"), mixed: cls("Mixed Development"), usDev: cls("US Developed"),
    };
  });
}

export function topStatesByBucket(players: Player[], axis: TrendAxis, k = 3) {
  const groups = new Map<string, Player[]>();
  for (const p of players) {
    const b = decadeOf(axis === "debutDecade" ? p.firstSeniorCapYear : p.birthYear);
    if (!b || p.primaryDevelopment.country !== US) continue;
    groups.set(b, [...(groups.get(b) ?? []), p]);
  }
  return [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([bucket, ps]) => ({
    bucket,
    states: [...countBy(ps, (p) => p.primaryDevelopment.state).entries()].sort((a, b) => b[1] - a[1]).slice(0, k)
      .map(([abbr, count]) => ({ abbr, name: STATE_BY_ABBR.get(abbr)?.name ?? abbr, count })),
    metros: [...countBy(ps, (p) => p.primaryDevelopment.metroCbsa).entries()].sort((a, b) => b[1] - a[1]).slice(0, k)
      .map(([cbsa, count]) => ({ cbsa, name: METROS[cbsa]?.name ?? cbsa, count })),
  }));
}

// ---------------------------------------------------------------- pipeline (Sankey)

export interface Pipeline { nodes: { name: string }[]; links: { source: number; target: number; value: number }[]; included: number; excluded: number }

/** Region → primary youth system → finishing pathway → team. Players lacking a documented stage are excluded, never imputed. */
export function pipeline(players: Player[]): Pipeline {
  const nodes: string[] = [];
  const idx = (n: string) => { let i = nodes.indexOf(n); if (i < 0) { nodes.push(n); i = nodes.length - 1; } return i; };
  const links = new Map<string, number>();
  const add = (a: string, b: string) => { const k = `${idx(a)}→${idx(b)}`; links.set(k, (links.get(k) ?? 0) + 1); };
  let included = 0, excluded = 0;
  for (const p of players) {
    const region = p.primaryDevelopment.country === US ? regionOf(p.primaryDevelopment.state) : "Outside U.S.";
    const youth = p.developmentTimeline.find((s) => s.stage === "Youth club" || s.stage === "National residency" || s.stage === "Professional academy");
    if (!region || !youth || youth.system === "Unknown") { excluded++; continue; }
    const finish = p.collegePlayed ? "U.S. college" : p.systems.includes("Professional Academy") ? "U.S. pro academy" : p.systems.includes("Foreign Academy") ? "Foreign academy" : p.collegePlayed === false ? "Direct to pro" : null;
    if (!finish) { excluded++; continue; }
    included++;
    add(`${region}`, `Youth: ${youth.system}`);
    add(`Youth: ${youth.system}`, finish);
    add(finish, p.nationalTeam);
  }
  return {
    nodes: nodes.map((name) => ({ name })),
    links: [...links.entries()].map(([k, value]) => { const [s, t] = k.split("→").map(Number); return { source: s, target: t, value }; }),
    included, excluded,
  };
}
