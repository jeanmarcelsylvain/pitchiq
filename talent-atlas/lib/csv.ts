import type { Player } from "./types";
import { CLASSIFICATION_LABEL } from "./classifications";

const esc = (v: unknown) => {
  if (v == null) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const CSV_COLUMNS: [string, (p: Player) => unknown][] = [
  ["id", (p) => p.id],
  ["name", (p) => p.name],
  ["team", (p) => p.nationalTeam],
  ["position", (p) => p.position],
  ["senior_caps", (p) => p.seniorCaps],
  ["senior_goals", (p) => p.seniorGoals],
  ["caps_as_of", (p) => p.capsAsOf],
  ["first_senior_cap_year", (p) => p.firstSeniorCapYear],
  ["birth_date", (p) => p.birthDate],
  ["birthplace", (p) => [p.birthCity, p.birthState, p.birthCountry].filter(Boolean).join(", ")],
  ["primary_dev_city", (p) => p.primaryDevelopment.city],
  ["primary_dev_state", (p) => p.primaryDevelopment.state],
  ["primary_dev_country", (p) => p.primaryDevelopment.country],
  ["primary_dev_metro", (p) => p.primaryDevelopment.metroName],
  ["classification", (p) => CLASSIFICATION_LABEL[p.developmentClassification]],
  ["us_share_weighted", (p) => (p.classificationDetail.usShare == null ? "" : p.classificationDetail.usShare.toFixed(3))],
  ["est_us_dev_years", (p) => p.estimatedUSDevelopmentYears],
  ["est_foreign_dev_years", (p) => p.estimatedForeignDevelopmentYears],
  ["classification_explanation", (p) => p.developmentClassificationReason],
  ["youth_clubs", (p) => p.youthClubs.map((y) => `${y.club} (${y.startYear ?? "?"}–${y.endYear ?? "?"}; ${y.league})`).join(" | ")],
  ["pro_academies", (p) => p.professionalAcademies.map((a) => `${a.name} (${a.country})`).join(" | ")],
  ["college_played", (p) => p.collegePlayed],
  ["colleges", (p) => p.colleges.map((c) => `${c.school} (${c.division})`).join(" | ")],
  ["systems", (p) => p.systems.join(" | ")],
  ["impact_weight", (p) => p.impactWeight],
  ["confidence", (p) => p.confidence],
  ["review_flags", (p) => p.reviewFlags.join(" | ")],
  ["sources", (p) => p.sources.map((s) => s.url).join(" | ")],
];

export function playersToCsv(players: Player[]): string {
  const head = CSV_COLUMNS.map(([h]) => h).join(",");
  return [head, ...players.map((p) => CSV_COLUMNS.map(([, f]) => esc(f(p))).join(","))].join("\n");
}
