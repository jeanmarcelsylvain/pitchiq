"use client";
import { useAtlas } from "./AtlasProvider";
import { LOCATION_MODES, MAP_METRICS } from "@/lib/analytics";
import { KindTag } from "./ui/primitives";

const sel = "rounded-md border border-paper-line bg-paper-card px-2 py-1 text-xs sm:py-1.5 sm:text-sm focus-ring disabled:opacity-50";

export default function MapControls() {
  const { metric, setMetric, mode, setMode, denom, setDenom } = useAtlas();
  const def = MAP_METRICS.find((m) => m.id === metric)!;
  return (
    <div className="flex shrink-0 items-end gap-x-3 overflow-x-auto border-b border-paper-line bg-paper px-3 py-2 scroll-thin sm:flex-wrap sm:gap-x-4 sm:gap-y-2">
      <div className="min-w-[190px] flex-1">
        <label htmlFor="map-metric" className="mb-0.5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Map metric <KindTag kind={def.kind} /></label>
        <select id="map-metric" value={metric} onChange={(e) => setMetric(e.target.value as typeof metric)} className={`${sel} w-full font-medium`}>
          <optgroup label="Raw production: how many players">
            {MAP_METRICS.filter((m) => m.kind === "raw").map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </optgroup>
          <optgroup label="Talent efficiency: players relative to population">
            {MAP_METRICS.filter((m) => m.kind === "efficiency").map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </optgroup>
          <optgroup label="Analytical model">
            {MAP_METRICS.filter((m) => m.kind === "model").map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </optgroup>
        </select>
      </div>
      <div>
        <label htmlFor="map-mode" className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Locations</label>
        <select id="map-mode" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} className={sel}>
          {LOCATION_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="map-denom" className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Denominator</label>
        <select id="map-denom" value={denom} onChange={(e) => setDenom(e.target.value as typeof denom)} disabled={def.kind !== "efficiency"} className={sel} title={def.kind !== "efficiency" ? "Applies to efficiency metrics" : undefined}>
          <option value="current">2020 population</option>
          <option value="era">Era-averaged (2000/10/20)</option>
        </select>
      </div>
      {mode === "birth" && <p className="hidden w-full sm:block rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-900">Birthplace view is for comparison only. It does not measure development.</p>}
    </div>
  );
}
