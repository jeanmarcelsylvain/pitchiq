import type { Player } from "./types";
import { CITIES, METROS, STATES, shortMetro } from "./geography";
import { CLUBS, COLLEGES } from "./data";

export type SearchKind = "player" | "club" | "academy" | "city" | "state" | "metro" | "college";
export interface SearchItem { kind: SearchKind; id: string; label: string; sub: string; terms: string }

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Builds a flat, pre-normalized index once. Only entities that appear in the data are indexed. */
export function buildSearchIndex(players: Player[]): SearchItem[] {
  const items: SearchItem[] = [];
  const usedCities = new Set<string>(), usedMetros = new Set<string>(), usedStates = new Set<string>();
  const usedClubs = new Set<string>(), usedColleges = new Set<string>();
  for (const p of players) {
    items.push({ kind: "player", id: p.id, label: p.name, sub: `${p.nationalTeam} · ${p.position ?? "—"} · ${p.primaryDevelopment.city ?? p.primaryDevelopment.country}`, terms: norm(p.name) });
    for (const s of p.developmentTimeline) {
      if (s.location.cityId) usedCities.add(s.location.cityId);
      if (s.location.metroCbsa) usedMetros.add(s.location.metroCbsa);
      if (s.location.state) usedStates.add(s.location.state);
      if (s.clubId) usedClubs.add(s.clubId);
      if (s.collegeId) usedColleges.add(s.collegeId);
    }
    if (p.primaryDevelopment.cityId) usedCities.add(p.primaryDevelopment.cityId);
    if (p.primaryDevelopment.metroCbsa) usedMetros.add(p.primaryDevelopment.metroCbsa);
    if (p.primaryDevelopment.state) usedStates.add(p.primaryDevelopment.state);
  }
  for (const s of STATES) if (usedStates.has(s.abbr)) items.push({ kind: "state", id: s.abbr, label: s.name, sub: `State · ${s.region}`, terms: norm(`${s.name} ${s.abbr}`) });
  for (const id of usedCities) { const c = CITIES[id]; if (c) items.push({ kind: "city", id, label: `${c.name}, ${c.state}`, sub: `City · ${shortMetro(METROS[c.cbsa ?? ""]?.name ?? null) ?? "non-metro"}`, terms: norm(`${c.name} ${c.state}`) }); }
  for (const id of usedMetros) { const m = METROS[id]; if (m) items.push({ kind: "metro", id, label: m.name, sub: "Metro area (CBSA)", terms: norm(m.name) }); }
  for (const id of usedClubs) { const c = CLUBS[id]; if (c && c.kind !== "High school") items.push({ kind: c.kind === "Professional academy" ? "academy" : "club", id, label: c.name, sub: `${c.kind} · ${c.city ?? (c.cityId ? CITIES[c.cityId]?.name : "") ?? ""} ${c.country === "United States" ? "" : `· ${c.country}`}`.trim(), terms: norm(c.name) }); }
  for (const id of usedColleges) { const c = COLLEGES[id]; if (c) items.push({ kind: "college", id, label: c.school, sub: `College · ${c.division}${c.conference ? ` · ${c.conference}` : ""}`, terms: norm(c.school) }); }
  return items;
}

const KIND_ORDER: SearchKind[] = ["player", "state", "metro", "city", "club", "academy", "college"];

export function search(index: SearchItem[], q: string, limit = 12): SearchItem[] {
  const n = norm(q.trim());
  if (!n) return [];
  const tokens = n.split(/\s+/);
  const scored: { it: SearchItem; s: number }[] = [];
  for (const it of index) {
    if (!tokens.every((t) => it.terms.includes(t))) continue;
    const s = (it.terms.startsWith(n) ? 0 : it.terms.split(/\s+/).some((w) => w.startsWith(tokens[0])) ? 1 : 2) * 10 + KIND_ORDER.indexOf(it.kind);
    scored.push({ it, s });
  }
  return scored.sort((a, b) => a.s - b.s || a.it.label.localeCompare(b.it.label)).slice(0, limit).map((x) => x.it);
}
