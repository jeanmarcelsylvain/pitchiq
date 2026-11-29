import type { ClassificationResult, DevelopmentClassification, DevelopmentPeriod, LeagueSystem } from "./types";

/**
 * Development classification methodology (see /methodology in the app).
 *
 * 1. Formative window = the calendar years in which the player turns 6 through 18 (13 seasons).
 * 2. Each season is assigned to the country where the player lived AND trained, from documented
 *    development periods. Birthplace is never an input.
 * 3. Seasons at ages 13–18 (the elite-development phase: academies, elite leagues, residency)
 *    carry weight 1.5; ages 6–12 carry weight 1.0.
 * 4. If documented seasons cover < 50% of the weighted window → "Unknown".
 * 5. U.S. share of documented weight ≥ 2/3 → "US Developed"; ≤ 1/3 → "Foreign Developed";
 *    otherwise "Mixed Development".
 * 6. A reviewer may override the computed result; the override, reviewer, and reason are stored
 *    and shown in the UI, and the validator reports every override.
 */
export const FORMATIVE_START_AGE = 6;
export const FORMATIVE_END_AGE = 18;
export const ELITE_PHASE_START_AGE = 13;
export const ELITE_WEIGHT = 1.5;
export const MIN_COVERAGE = 0.5;
export const US_THRESHOLD = 2 / 3;
export const FOREIGN_THRESHOLD = 1 / 3;

export const US = "United States";

export function seasonWeight(age: number): number {
  return age >= ELITE_PHASE_START_AGE ? ELITE_WEIGHT : 1;
}

/** Country for a given calendar year; later-starting periods win when periods overlap (a move mid-year). */
export function countryForYear(periods: DevelopmentPeriod[], year: number): string | null {
  let best: DevelopmentPeriod | null = null;
  for (const p of periods) {
    if (year >= p.startYear && year <= p.endYear && (!best || p.startYear >= best.startYear)) best = p;
  }
  return best?.country ?? null;
}

export function classifyDevelopment(
  birthYear: number | null,
  periods: DevelopmentPeriod[],
  override?: { classification: DevelopmentClassification; reason: string } | null,
): ClassificationResult {
  if (birthYear == null || periods.length === 0) {
    const base: ClassificationResult = {
      classification: "Unknown", computed: "Unknown", usShare: null, coverage: 0,
      estimatedUSDevelopmentYears: null, estimatedForeignDevelopmentYears: null, overridden: false,
      reason: birthYear == null ? "Birth year unknown, so the formative window cannot be placed." : "No documented development periods.",
    };
    return applyOverride(base, override);
  }
  let total = 0, known = 0, us = 0, usYears = 0, foreignYears = 0;
  const foreignCountries = new Set<string>();
  for (let age = FORMATIVE_START_AGE; age <= FORMATIVE_END_AGE; age++) {
    const w = seasonWeight(age);
    total += w;
    const c = countryForYear(periods, birthYear + age);
    if (!c) continue;
    known += w;
    if (c === US) { us += w; usYears++; } else { foreignYears++; foreignCountries.add(c); }
  }
  const coverage = known / total;
  const usShare = known > 0 ? us / known : null;
  let computed: DevelopmentClassification;
  if (coverage < MIN_COVERAGE || usShare == null) computed = "Unknown";
  else if (usShare >= US_THRESHOLD) computed = "US Developed";
  else if (usShare <= FOREIGN_THRESHOLD) computed = "Foreign Developed";
  else computed = "Mixed Development";

  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const abroad = foreignCountries.size ? ` (${[...foreignCountries].join(", ")})` : "";
  const reason = computed === "Unknown"
    ? `Documented seasons cover only ${pct(coverage)} of the age 6–18 window (minimum ${pct(MIN_COVERAGE)}).`
    : `${usYears} of 13 formative seasons in the U.S., ${foreignYears} abroad${abroad}; weighted U.S. share ${pct(usShare!)} with ages 13–18 weighted ×${ELITE_WEIGHT}. Coverage ${pct(coverage)}.`;

  return applyOverride({
    classification: computed, computed, usShare, coverage,
    estimatedUSDevelopmentYears: usYears, estimatedForeignDevelopmentYears: foreignYears,
    overridden: false, reason,
  }, override);
}

function applyOverride(r: ClassificationResult, o?: { classification: DevelopmentClassification; reason: string } | null): ClassificationResult {
  if (!o || o.classification === r.computed) return r;
  return { ...r, classification: o.classification, overridden: true, reason: `${r.reason} Manual review override: ${o.reason}` };
}

/** Impact weighting — an analytical model, not an official evaluation. */
export function impactWeight(caps: number | null): number {
  if (caps == null || caps < 1) return 1;
  if (caps >= 100) return 5;
  if (caps >= 50) return 4;
  if (caps >= 25) return 3;
  if (caps >= 5) return 2;
  return 1;
}

/** Years each youth system existed under that name. Used to stop anachronistic labels. */
export const SYSTEM_ERAS: Partial<Record<LeagueSystem, { from: number; to: number | null; note: string }>> = {
  "MLS NEXT": { from: 2020, to: null, note: "Launched 2020 after the Development Academy closed." },
  "U.S. Soccer Development Academy": { from: 2007, to: 2020, note: "Boys DA 2007–2020; girls DA 2017–2020." },
  "Girls Academy": { from: 2020, to: null, note: "Formed 2020 from former girls DA clubs." },
  ECNL: { from: 2009, to: null, note: "ECNL Girls 2009; ECNL Boys 2017." },
  NPL: { from: 2010, to: null, note: "US Club Soccer NPL launched 2010." },
  "U.S. Soccer U-17 Residency": { from: 1999, to: 2017, note: "Bradenton, Florida residency program 1999–2017." },
};

export function systemEraViolation(system: LeagueSystem, start: number | null, end: number | null): string | null {
  const era = SYSTEM_ERAS[system];
  if (!era) return null;
  const s = start ?? end;
  const e = end ?? start;
  if (s == null || e == null) return null;
  if (e < era.from) return `${system} did not exist before ${era.from} (stop ${s}–${e}).`;
  if (era.to != null && s > era.to) return `${system} ended in ${era.to} (stop ${s}–${e}).`;
  return null;
}

export const CLASSIFICATIONS: DevelopmentClassification[] = ["US Developed", "Mixed Development", "Foreign Developed", "Unknown"];
export const CLASSIFICATION_LABEL: Record<DevelopmentClassification, string> = {
  "US Developed": "U.S. Developed",
  "Mixed Development": "Mixed Development",
  "Foreign Developed": "Foreign Developed",
  Unknown: "Unknown / Insufficient Evidence",
};
