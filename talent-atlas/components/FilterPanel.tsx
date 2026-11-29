"use client";
import { useMemo, type ReactNode } from "react";
import { useAtlas } from "./AtlasProvider";
import { Segmented } from "./ui/primitives";
import { activeFilterCount, DEFAULT_FILTERS, MIN_CAP_OPTIONS, type EraPreset, type Filters } from "@/lib/filtering";
import { CLASSIFICATIONS, CLASSIFICATION_LABEL } from "@/lib/classifications";
import { STATES, METROS, CITIES, shortMetro } from "@/lib/geography";
import { CLUBS } from "@/lib/data";
import { SYSTEM_ORDER, MAP_METRICS } from "@/lib/analytics";
import type { CollegeDivision, LeagueSystem } from "@/lib/types";
import { playersToCsv } from "@/lib/csv";

const ERAS: { id: EraPreset; label: string }[] = [
  { id: "all", label: "All" }, { id: "1990", label: "1990+" }, { id: "2000", label: "2000+" },
  { id: "2010", label: "2010+" }, { id: "2020", label: "2020+" }, { id: "custom", label: "Custom" },
];
const DIVISIONS: CollegeDivision[] = ["NCAA D1", "NCAA D2", "NCAA D3", "NAIA", "NJCAA", "Other"];

function Field({ label, children, htmlFor }: { label: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{label}</label>
      {children}
    </div>
  );
}
const selectCls = "w-full rounded-md border border-paper-line bg-paper-card px-2 py-1.5 text-sm focus-ring";

export function downloadCsv(name: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function FilterPanel({ onCollapse }: { onCollapse?: () => void }) {
  const { all, filters, setFilters, filtered, metric, setMetric } = useAtlas();
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setFilters((f) => ({ ...f, [k]: v }));
  const n = activeFilterCount(filters);

  const opts = useMemo(() => {
    const states = new Set<string>(), metros = new Set<string>(), cities = new Set<string>(), clubs = new Set<string>(), leagues = new Set<LeagueSystem>();
    for (const p of all) {
      if (p.primaryDevelopment.state) states.add(p.primaryDevelopment.state);
      if (p.primaryDevelopment.metroCbsa) metros.add(p.primaryDevelopment.metroCbsa);
      if (p.primaryDevelopment.cityId) cities.add(p.primaryDevelopment.cityId);
      for (const s of p.developmentTimeline) if (s.clubId && s.stage !== "High school") clubs.add(s.clubId);
      for (const l of p.youthLeagues) leagues.add(l);
    }
    return {
      states: STATES.filter((s) => states.has(s.abbr)),
      metros: [...metros].map((id) => ({ id, name: shortMetro(METROS[id]?.name ?? id)! })).sort((a, b) => a.name.localeCompare(b.name)),
      cities: [...cities].map((id) => ({ id, name: `${CITIES[id].name}, ${CITIES[id].state}` })).sort((a, b) => a.name.localeCompare(b.name)),
      clubs: [...clubs].map((id) => ({ id, name: CLUBS[id]?.name ?? id })).sort((a, b) => a.name.localeCompare(b.name)),
      leagues: SYSTEM_ORDER.filter((s) => leagues.has(s)),
      birthYears: [Math.min(...all.map((p) => p.birthYear ?? 9999)), Math.max(...all.map((p) => p.birthYear ?? 0))],
      debutYears: [Math.min(...all.map((p) => p.firstSeniorCapYear ?? 9999)), Math.max(...all.map((p) => p.firstSeniorCapYear ?? 0))],
    };
  }, [all]);

  return (
    <div className="space-y-5 p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-sm font-semibold">Filters {n > 0 && <span className="ml-1 rounded-full bg-flag-red px-1.5 py-0.5 text-[10px] text-white">{n}</span>}</h2>
        <div className="flex gap-2">
          {n > 0 && <button onClick={() => setFilters(DEFAULT_FILTERS)} className="text-xs font-medium text-flag-blue hover:underline">Reset</button>}
          {onCollapse && <button onClick={onCollapse} className="text-xs text-ink-muted hover:text-ink" aria-label="Collapse filters">Hide</button>}
        </div>
      </div>
      <p className="-mt-3 text-xs text-ink-muted"><b className="text-ink">{filtered.length}</b> of {all.length} senior internationals match.</p>

      <Field label="Team">
        <Segmented ariaLabel="Team" value={filters.team} onChange={(v) => set("team", v)} options={[{ id: "All", label: "All" }, { id: "USMNT", label: "USMNT" }, { id: "USWNT", label: "USWNT" }]} />
      </Field>

      <Field label="Development classification" htmlFor="f-dev">
        <select id="f-dev" className={selectCls} value={filters.development} onChange={(e) => set("development", e.target.value as Filters["development"])}>
          <option value="All">All classifications</option>
          {CLASSIFICATIONS.map((c) => <option key={c} value={c}>{CLASSIFICATION_LABEL[c]}</option>)}
        </select>
      </Field>

      <Field label="Map metric" htmlFor="f-metric">
        <select id="f-metric" className={selectCls} value={metric} onChange={(e) => setMetric(e.target.value as typeof metric)}>
          <optgroup label="Raw production">{MAP_METRICS.filter((m) => m.kind === "raw").map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</optgroup>
          <optgroup label="Talent efficiency">{MAP_METRICS.filter((m) => m.kind === "efficiency").map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</optgroup>
          <optgroup label="Analytical model">{MAP_METRICS.filter((m) => m.kind === "model").map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</optgroup>
        </select>
      </Field>

      <Field label="First senior cap (debut year)">
        <div className="flex flex-wrap gap-1">
          {ERAS.map((e) => (
            <button key={e.id} onClick={() => set("era", e.id)} aria-pressed={filters.era === e.id} className={`rounded-md border px-2 py-1 text-xs font-medium ${filters.era === e.id ? "border-navy-900 bg-navy-900 text-white" : "border-paper-line text-ink-muted hover:text-ink"}`}>{e.label}</button>
          ))}
        </div>
        {filters.era === "custom" && (
          <div className="flex items-center gap-2 pt-1">
            <input aria-label="Debut from" type="number" min={opts.debutYears[0]} max={opts.debutYears[1]} placeholder={String(opts.debutYears[0])} value={filters.debutFrom ?? ""} onChange={(e) => set("debutFrom", e.target.value ? Number(e.target.value) : null)} className={selectCls} />
            <span className="text-xs text-ink-faint">to</span>
            <input aria-label="Debut to" type="number" min={opts.debutYears[0]} max={opts.debutYears[1]} placeholder={String(opts.debutYears[1])} value={filters.debutTo ?? ""} onChange={(e) => set("debutTo", e.target.value ? Number(e.target.value) : null)} className={selectCls} />
          </div>
        )}
      </Field>

      <Field label="Birth year">
        <div className="flex items-center gap-2">
          <input aria-label="Born from" type="number" placeholder={String(opts.birthYears[0])} value={filters.birthFrom ?? ""} onChange={(e) => set("birthFrom", e.target.value ? Number(e.target.value) : null)} className={selectCls} />
          <span className="text-xs text-ink-faint">to</span>
          <input aria-label="Born to" type="number" placeholder={String(opts.birthYears[1])} value={filters.birthTo ?? ""} onChange={(e) => set("birthTo", e.target.value ? Number(e.target.value) : null)} className={selectCls} />
        </div>
      </Field>

      <Field label="Minimum senior caps">
        <div className="flex flex-wrap gap-1">
          {MIN_CAP_OPTIONS.map((c) => (
            <button key={c} onClick={() => set("minCaps", c)} aria-pressed={filters.minCaps === c} className={`rounded-md border px-2 py-1 text-xs font-medium tabular-nums ${filters.minCaps === c ? "border-navy-900 bg-navy-900 text-white" : "border-paper-line text-ink-muted hover:text-ink"}`}>{c}+</button>
          ))}
        </div>
      </Field>

      <Field label="Position">
        <div className="flex flex-wrap gap-1">
          {(["GK", "DF", "MF", "FW"] as const).map((g) => {
            const on = filters.positions.includes(g);
            return <button key={g} aria-pressed={on} onClick={() => set("positions", on ? filters.positions.filter((x) => x !== g) : [...filters.positions, g])} className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${on ? "border-navy-900 bg-navy-900 text-white" : "border-paper-line text-ink-muted hover:text-ink"}`}>{g}</button>;
          })}
        </div>
      </Field>

      <fieldset className="space-y-3 rounded-lg border border-paper-line p-3">
        <legend className="px-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Primary development location</legend>
        <select aria-label="State" className={selectCls} value={filters.state ?? ""} onChange={(e) => set("state", e.target.value || null)}>
          <option value="">Any state</option>
          {opts.states.map((s) => <option key={s.abbr} value={s.abbr}>{s.name}</option>)}
        </select>
        <select aria-label="Metro" className={selectCls} value={filters.metro ?? ""} onChange={(e) => set("metro", e.target.value || null)}>
          <option value="">Any metro</option>
          {opts.metros.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <select aria-label="City" className={selectCls} value={filters.city ?? ""} onChange={(e) => set("city", e.target.value || null)}>
          <option value="">Any city</option>
          {opts.cities.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </fieldset>

      <fieldset className="space-y-3 rounded-lg border border-paper-line p-3">
        <legend className="px-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Pathway</legend>
        <select aria-label="Youth club or academy" className={selectCls} value={filters.club ?? ""} onChange={(e) => set("club", e.target.value || null)}>
          <option value="">Any youth club / academy</option>
          {opts.clubs.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <select aria-label="Youth league" className={selectCls} value={filters.league ?? ""} onChange={(e) => set("league", (e.target.value || null) as LeagueSystem | null)}>
          <option value="">Any youth-club league</option>
          {opts.leagues.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <select aria-label="Development system" className={selectCls} value={filters.system ?? ""} onChange={(e) => set("system", (e.target.value || null) as LeagueSystem | null)}>
          <option value="">Any development system</option>
          {SYSTEM_ORDER.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <Segmented size="sm" ariaLabel="College" value={filters.college} onChange={(v) => set("college", v)} options={[{ id: "All", label: "Any" }, { id: "Played college", label: "College" }, { id: "No college", label: "No college" }]} />
        <select aria-label="College division" className={selectCls} value={filters.collegeDivision ?? ""} onChange={(e) => set("collegeDivision", (e.target.value || null) as CollegeDivision | null)}>
          <option value="">Any college division</option>
          {DIVISIONS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </fieldset>

      <button onClick={() => downloadCsv(`pathways-players-${filtered.length}.csv`, playersToCsv(filtered))} className="w-full rounded-lg border border-navy-900 px-3 py-2 text-sm font-semibold text-navy-900 hover:bg-navy-900 hover:text-white">
        Export {filtered.length} filtered players (CSV)
      </button>
    </div>
  );
}
