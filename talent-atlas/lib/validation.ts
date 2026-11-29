import type { Player, RawPlayer } from "./types";
import { CITIES, METROS } from "./geography";
import { CLUBS, COLLEGES } from "./data";
import { classifyDevelopment, MIN_COVERAGE, systemEraViolation, US } from "./classifications";

export type Severity = "error" | "warning" | "info";
export interface Issue { check: string; severity: Severity; playerId?: string; entity?: string; message: string }

export const CHECKS = [
  "duplicate-players", "missing-coordinates", "conflicting-hometowns", "conflicting-development-locations",
  "missing-cap-data", "unsupported-classification", "club-without-league", "college-without-division",
  "conflicting-date-ranges", "birthplace-only-classification", "system-era", "unknown-references", "manual-override",
  "missing-sources", "review-flag",
] as const;

const normName = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");

export function validate(raw: RawPlayer[], players: Player[]): Issue[] {
  const issues: Issue[] = [];
  const push = (i: Issue) => issues.push(i);

  // duplicate players: same id, or same normalized name + birth date
  const ids = new Map<string, number>();
  const keys = new Map<string, string>();
  for (const r of raw) {
    ids.set(r.id, (ids.get(r.id) ?? 0) + 1);
    const k = `${normName(r.name)}|${r.birthDate ?? ""}|${r.nationalTeam}`;
    if (keys.has(k)) push({ check: "duplicate-players", severity: "error", playerId: r.id, message: `Duplicate of ${keys.get(k)} (same name, birth date, team).` });
    keys.set(k, r.id);
  }
  for (const [id, n] of ids) if (n > 1) push({ check: "duplicate-players", severity: "error", playerId: id, message: `Player id used ${n} times.` });

  // geographic registry
  for (const [id, c] of Object.entries(CITIES)) {
    if (!Number.isFinite(c.lat) || !Number.isFinite(c.lng) || Math.abs(c.lat) > 90 || Math.abs(c.lng) > 180)
      push({ check: "missing-coordinates", severity: "error", entity: id, message: `City ${id} has invalid coordinates.` });
    if (c.cbsa && !METROS[c.cbsa]) push({ check: "unknown-references", severity: "error", entity: id, message: `City ${id} references unknown CBSA ${c.cbsa}.` });
  }
  for (const [id, c] of Object.entries(CLUBS)) {
    if (c.cityId && !CITIES[c.cityId]) push({ check: "unknown-references", severity: "error", entity: id, message: `Club ${id} references unknown city ${c.cityId}.` });
  }
  for (const [id, c] of Object.entries(COLLEGES)) {
    if (!c.division) push({ check: "college-without-division", severity: "error", entity: id, message: `College ${c.school} has no division.` });
    if (c.cityId && !CITIES[c.cityId]) push({ check: "unknown-references", severity: "error", entity: id, message: `College ${id} references unknown city ${c.cityId}.` });
  }

  for (const r of raw) {
    const P = (check: (typeof CHECKS)[number], severity: Severity, message: string) => push({ check, severity, playerId: r.id, message });
    if (r.seniorCaps == null) P("missing-cap-data", "warning", "Senior caps not recorded.");
    if (r.seniorCaps != null && r.seniorCaps < 1) P("missing-cap-data", "error", "Fewer than one senior cap: player is not eligible.");
    if (r.firstSeniorCapYear == null) P("missing-cap-data", "warning", "First senior cap year not recorded.");
    if (r.firstSeniorCapYear && r.lastSeniorCapYear && r.lastSeniorCapYear < r.firstSeniorCapYear) P("conflicting-date-ranges", "error", "Last cap year precedes first cap year.");
    if (!r.sources?.length) P("missing-sources", "error", "No sources recorded.");
    for (const f of r.reviewFlags ?? []) P("review-flag", "info", f);

    if (r.primaryDevelopmentCityId && !CITIES[r.primaryDevelopmentCityId]) P("unknown-references", "error", `Unknown primary development city ${r.primaryDevelopmentCityId}.`);
    if (r.birthCityId && !CITIES[r.birthCityId]) P("unknown-references", "error", `Unknown birth city ${r.birthCityId}.`);

    const birthYear = r.birthDate ? Number(r.birthDate.slice(0, 4)) : null;
    for (const s of r.timeline) {
      const label = `${s.name} (${s.startYear ?? "?"}–${s.endYear ?? "?"})`;
      if (s.cityId && !CITIES[s.cityId]) P("unknown-references", "error", `Stop ${label} references unknown city ${s.cityId}.`);
      if (s.clubId && !CLUBS[s.clubId]) P("unknown-references", "error", `Stop ${label} references unknown club ${s.clubId}.`);
      if (s.collegeId && !COLLEGES[s.collegeId]) P("unknown-references", "error", `Stop ${label} references unknown college ${s.collegeId}.`);
      if (s.country === US && !s.cityId && s.stage !== "Senior national team" && s.stage !== "Professional") P("missing-coordinates", "warning", `U.S. stop ${label} has no geocoded city.`);
      if ((s.stage === "Youth club" || s.stage === "Professional academy") && !s.system) P("club-without-league", "error", `Club stop ${label} has no league/system.`);
      if ((s.stage === "Youth club") && s.system === "Unknown") P("club-without-league", "info", `Youth stop ${label}: league/system not documented.`);
      if (s.startYear && s.endYear && s.endYear < s.startYear) P("conflicting-date-ranges", "error", `Stop ${label} ends before it starts.`);
      if (birthYear && s.startYear && s.startYear < birthYear) P("conflicting-date-ranges", "error", `Stop ${label} starts before birth.`);
      if (s.stage === "College" && !s.collegeId) P("college-without-division", "warning", `College stop ${label} is not linked to a college record.`);
      const era = systemEraViolation(s.system, s.startYear, s.endYear);
      if (era) P("system-era", "error", `${label}: ${era}`);
    }
    for (const p of r.developmentPeriods) {
      if (p.endYear < p.startYear) P("conflicting-date-ranges", "error", `Development period ${p.country} ${p.startYear}–${p.endYear} is inverted.`);
    }
    // overlapping periods in different countries for more than one year → conflicting development locations
    const per = [...r.developmentPeriods].sort((a, b) => a.startYear - b.startYear);
    for (let i = 1; i < per.length; i++) {
      const overlap = per[i - 1].endYear - per[i].startYear;
      if (per[i - 1].country !== per[i].country && overlap >= 1) P("conflicting-development-locations", "warning", `Periods overlap ${overlap + 1} years: ${per[i - 1].country} ${per[i - 1].startYear}–${per[i - 1].endYear} vs ${per[i].country} ${per[i].startYear}–${per[i].endYear}.`);
    }
    // primary development state must appear among documented youth stops
    if (r.primaryDevelopmentCityId) {
      const st = CITIES[r.primaryDevelopmentCityId]?.state;
      const stopStates = new Set(r.timeline.filter((s) => s.cityId && s.stage !== "College").map((s) => CITIES[s.cityId!]?.state));
      if (st && stopStates.size && !stopStates.has(st)) P("conflicting-hometowns", "warning", `Primary development state ${st} does not match any documented stop.`);
    }

    // classification checks
    const cls = classifyDevelopment(birthYear, r.developmentPeriods, r.classificationOverride);
    if (cls.classification !== "Unknown" && r.developmentPeriods.length === 0) P("unsupported-classification", "error", "Classification without any development periods.");
    if (cls.coverage > 0 && cls.coverage < MIN_COVERAGE && cls.classification !== "Unknown") P("unsupported-classification", "error", "Classified despite low coverage.");
    if (cls.overridden) P("manual-override", "info", `Override: computed ${cls.computed} → ${cls.classification}.`);
    if (cls.classification !== "Unknown" && !r.classificationNote) P("unsupported-classification", "error", "No classification explanation.");
    // birthplace-only: periods that are a single block equal to the birth country spanning the whole window with no timeline evidence
    const devStops = r.timeline.filter((s) => s.stage !== "Professional" && s.stage !== "Senior national team");
    if (cls.classification !== "Unknown" && devStops.length === 0) P("birthplace-only-classification", "error", "Classified with no documented development stops — possible birthplace-based classification.");
    if (r.birthCountry && cls.classification === "US Developed" && r.birthCountry !== US) P("birthplace-only-classification", "info", `Born in ${r.birthCountry} but classified U.S. Developed — confirm periods are evidence-based (expected for childhood movers).`);
    if (r.birthCountry === US && cls.classification === "Foreign Developed") P("birthplace-only-classification", "info", "Born in the U.S. but Foreign Developed — confirm (expected for players who moved abroad young).");
    // periods must be supported by stops in the same country
    for (const p of r.developmentPeriods) {
      if (!devStops.some((s) => s.country === p.country)) P("unsupported-classification", "warning", `Development period in ${p.country} has no documented club/school stop in that country.`);
    }
  }
  void players;
  return issues;
}

export function summarize(issues: Issue[]) {
  const by = new Map<string, { error: number; warning: number; info: number }>();
  for (const c of CHECKS) by.set(c, { error: 0, warning: 0, info: 0 });
  for (const i of issues) by.get(i.check)![i.severity]++;
  return by;
}
