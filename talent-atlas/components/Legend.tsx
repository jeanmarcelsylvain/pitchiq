"use client";
import { useMemo, useState } from "react";
import { useAtlas } from "./AtlasProvider";
import { LOCATION_MODES, MAP_METRICS, metricValue, denominatorContext } from "@/lib/analytics";
import { binLabels, makeBins } from "@/lib/scales";
import { NO_DATA, ZERO } from "@/lib/palette";
import { CLASSIFICATIONS, CLASSIFICATION_LABEL } from "@/lib/classifications";
import { DevGlyph, KindTag } from "./ui/primitives";
import { PARTICIPATION_META, POPULATION_META } from "@/lib/denominators";
import { fmtRate } from "@/lib/statistics";

export default function Legend() {
  const { states, metric, mode, denom, filtered } = useAtlas();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => typeof window !== "undefined" && window.innerWidth < 640);
  const def = MAP_METRICS.find((m) => m.id === metric)!;
  const vals = states.map((s) => metricValue(s, metric));
  const bins = useMemo(() => makeBins(vals, def.kind, def.kind !== "efficiency"), [vals, def.kind]);
  const pos = vals.filter((v): v is number => v != null && v > 0);
  const fmt = (n: number) => (def.kind === "efficiency" ? fmtRate(n) : String(Math.round(n)));
  const rows = pos.length ? binLabels(bins, fmt, Math.min(...pos), Math.max(...pos), def.kind !== "efficiency") : [];
  const ctx = denominatorContext(filtered, denom);
  const modeDef = LOCATION_MODES.find((m) => m.id === mode)!;

  return (
    <div className="absolute bottom-3 left-3 z-10 w-[min(290px,calc(100%-24px))] max-h-[calc(100%-24px)] overflow-y-auto scroll-thin rounded-xl border border-paper-line bg-paper-card/95 shadow-panel backdrop-blur">
      <div className="px-3 py-2">
        <div className="flex items-center justify-between gap-2"><KindTag kind={def.kind} /><button onClick={() => setCollapsed((c) => !c)} aria-expanded={!collapsed} className="text-[10px] font-semibold uppercase tracking-wider text-ink-faint hover:text-ink">Legend {collapsed ? "▴" : "▾"}</button></div>
        <div className="mt-1 text-sm font-semibold leading-snug text-ink">{def.legend}</div>
        <div className="text-[11px] text-ink-muted">by state · {modeDef.label.toLowerCase()}</div>
      </div>
        {!collapsed && <div className="space-y-3 border-t border-paper-line px-3 py-2.5 text-xs">
          {metric === "perParticipant" && !pos.length ? (
            <p className="rounded bg-slate-100 p-2 text-[11px] text-ink-muted">
              <b className="text-ink">No verified denominator.</b> {PARTICIPATION_META.status}: no consistently defined state-level youth soccer participation counts are loaded, so this metric is not computed (see About the Data).
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-x-3 gap-y-1">
              {rows.map((r) => (
                <li key={r.label} className="flex items-center gap-2"><span className="h-3 w-5 rounded-sm" style={{ background: r.color }} /><span className="tabular-nums">{r.label}</span></li>
              ))}
              <li className="flex items-center gap-2"><span className="h-3 w-5 rounded-sm border border-paper-line" style={{ background: ZERO }} />0</li>
              {def.kind === "efficiency" && <li className="col-span-2 flex items-center gap-2"><span className="h-3 w-5 rounded-sm border-2 border-dashed border-[#7c0d22]" />Fewer than 3 players — rate unstable</li>}
              {vals.some((v) => v == null) && <li className="flex items-center gap-2"><span className="h-3 w-5 rounded-sm" style={{ background: NO_DATA }} />No denominator</li>}
            </ul>
          )}
          {def.kind === "efficiency" && (
            <p className="text-[11px] leading-snug text-ink-muted">
              Denominator: {metric === "perParticipant" ? "registered youth soccer participants" : metric === "perYouth" ? "residents under 18" : "total residents"} — {ctx.label}. Source: {POPULATION_META.publisher}. Descriptive only; not causal.
            </p>
          )}
          {def.kind === "model" && <p className="text-[11px] text-ink-muted">Weights: 1–4 caps = 1 · 5–24 = 2 · 25–49 = 3 · 50–99 = 4 · 100+ = 5. Not an official evaluation.</p>}
          <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="text-[11px] font-semibold text-flag-blue hover:underline">{open ? "Hide marker key" : "Show marker key (players, clusters)"}</button>
          {open && <>
          <div>
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-faint">Player markers (zoomed in)</div>
            <div className="grid grid-cols-2 gap-x-2 gap-y-1">
              <span className="flex items-center gap-1.5"><DevGlyph c="US Developed" gender="Men" size={13} />Men (diamond)</span>
              <span className="flex items-center gap-1.5"><DevGlyph c="US Developed" gender="Women" size={13} />Women (circle)</span>
              {CLASSIFICATIONS.map((c) => <span key={c} className="flex items-center gap-1.5"><DevGlyph c={c} size={13} />{CLASSIFICATION_LABEL[c].replace(" / Insufficient Evidence", "")}</span>)}
            </div>
            <p className="mt-1.5 text-[11px] text-ink-muted">Solid = U.S. · half-filled = mixed · hollow red ring = foreign · dashed = unknown.</p>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-ink-muted">
            <span className="grid h-5 w-5 place-items-center rounded-full bg-navy-800 text-[9px] font-bold text-white ring-2 ring-white">4</span>
            Navy bubbles = metro totals or clusters; click to zoom in.
          </div>
          </>}
        </div>}
    </div>
  );
}
