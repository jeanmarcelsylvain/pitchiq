"use client";
import { useMemo, useRef, useState } from "react";
import { useAtlas } from "./AtlasProvider";
import { buildSearchIndex, search, type SearchItem } from "@/lib/search";
import { CITIES, METROS, STATE_BY_ABBR } from "@/lib/geography";
import { CLUBS, COLLEGES } from "@/lib/data";
import { aggregateMetros } from "@/lib/analytics";
import { stateCentroid } from "@/lib/stateGeo";

const KIND_LABEL: Record<SearchItem["kind"], string> = { player: "Player", club: "Club", academy: "Academy", city: "City", state: "State", metro: "Metro", college: "College" };

export default function Search() {
  const { all, select, flyTo, setView } = useAtlas();
  const index = useMemo(() => buildSearchIndex(all), [all]);
  const metros = useMemo(() => aggregateMetros(all), [all]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const results = useMemo(() => search(index, q), [index, q]);
  const ref = useRef<HTMLInputElement>(null);

  function go(it: SearchItem) {
    setView("atlas");
    setOpen(false);
    setQ("");
    ref.current?.blur();
    switch (it.kind) {
      case "player": {
        const p = all.find((x) => x.id === it.id);
        if (p?.primaryDevelopment.longitude != null) flyTo(p.primaryDevelopment.longitude, p.primaryDevelopment.latitude!, 8);
        select({ kind: "player", id: it.id });
        break;
      }
      case "state": {
        const c = stateCentroid(it.id);
        if (c) flyTo(c[0], c[1], 5);
        select({ kind: "state", id: it.id });
        break;
      }
      case "city": {
        const c = CITIES[it.id];
        if (c) flyTo(c.lng, c.lat, 9);
        select({ kind: "city", id: it.id });
        break;
      }
      case "metro": {
        const m = metros.find((x) => x.id === it.id);
        if (m?.lng != null) flyTo(m.lng, m.lat!, 7.5);
        select({ kind: "metro", id: it.id });
        break;
      }
      case "club": case "academy": {
        const c = CLUBS[it.id];
        const city = c?.cityId ? CITIES[c.cityId] : null;
        if (city) flyTo(city.lng, city.lat, 9);
        select({ kind: "club", id: it.id });
        break;
      }
      case "college": {
        const c = COLLEGES[it.id];
        const city = c?.cityId ? CITIES[c.cityId] : null;
        if (city) flyTo(city.lng, city.lat, 9);
        select({ kind: "college", id: it.id });
        break;
      }
    }
  }
  void STATE_BY_ABBR; void METROS;

  return (
    <div className="relative">
      <label htmlFor="global-search" className="sr-only">Search players, clubs, cities, states, metros, colleges</label>
      <input
        ref={ref}
        id="global-search"
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === "Enter" && results[active]) go(results[active]);
          if (e.key === "Escape") setOpen(false);
        }}
        placeholder="Search players, clubs, cities, metros, colleges…"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="search-results"
        className="w-full rounded-lg border border-white/10 bg-white/10 px-3 py-1.5 text-sm text-white placeholder:text-slate-400 focus:border-flag-sky focus:bg-white/15 focus:outline-none"
      />
      {open && results.length > 0 && (
        <ul id="search-results" role="listbox" className="absolute right-0 top-full z-50 mt-1 max-h-96 w-full overflow-y-auto rounded-lg border border-paper-line bg-paper-card py-1 text-ink shadow-panel">
          {results.map((r, i) => (
            <li key={`${r.kind}-${r.id}`} role="option" aria-selected={i === active}>
              <button onMouseDown={(e) => e.preventDefault()} onClick={() => go(r)} onMouseEnter={() => setActive(i)} className={`flex w-full items-center gap-3 px-3 py-2 text-left ${i === active ? "bg-slate-100" : ""}`}>
                <span className="w-16 shrink-0 text-[10px] font-semibold uppercase tracking-wider text-ink-faint">{KIND_LABEL[r.kind]}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{r.label}</span>
                  <span className="block truncate text-xs text-ink-muted">{r.sub}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
