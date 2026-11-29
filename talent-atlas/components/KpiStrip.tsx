"use client";
import { useMemo, type ReactNode } from "react";
import { useAtlas } from "./AtlasProvider";
import { kpis, EFFICIENCY_MIN_PLAYERS } from "@/lib/analytics";
import { fmtPct, fmtRate } from "@/lib/statistics";
import { shortMetro } from "@/lib/geography";

function K({ label, value, sub, onClick, accent }: { label: string; value: ReactNode; sub?: ReactNode; onClick?: () => void; accent?: string }) {
  const El = onClick ? "button" : "div";
  return (
    <El onClick={onClick} className={`min-w-[118px] shrink-0 border-r border-paper-line px-3.5 py-2 text-left last:border-r-0 ${onClick ? "hover:bg-slate-50" : ""}`}>
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-faint">
        {accent && <span className="h-1.5 w-1.5 rounded-full" style={{ background: accent }} />}{label}
      </div>
      <div className="truncate font-display text-[17px] font-semibold tabular-nums leading-tight text-ink">{value}</div>
      {sub && <div className="truncate text-[11px] text-ink-muted">{sub}</div>}
    </El>
  );
}

export default function KpiStrip() {
  const { filtered, states, select, setView } = useAtlas();
  const k = useMemo(() => kpis(filtered, states), [filtered, states]);
  return (
    <div className="flex shrink-0 overflow-x-auto border-b border-paper-line bg-paper-card scroll-thin" role="region" aria-label="Summary statistics">
      <K label="Senior internationals" value={k.total} sub="matching filters" />
      <K label="USMNT" value={k.men} accent="#0f1d3a" />
      <K label="USWNT" value={k.women} accent="#c8102e" />
      <K label="U.S. developed" value={fmtPct(k.usShare)} accent="#2a5298" sub="of filtered players" />
      <K label="Mixed" value={fmtPct(k.mixedShare)} accent="#6f9ff0" />
      <K label="Foreign developed" value={fmtPct(k.foreignShare)} accent="#c8102e" />
      <K label="Played college" value={fmtPct(k.collegeShare)} sub="of players with known status" />
      <K label="Top state · volume" value={k.topRawState?.name ?? "—"} sub={k.topRawState ? `${k.topRawState.total} players` : undefined} onClick={k.topRawState ? () => { setView("atlas"); select({ kind: "state", id: k.topRawState!.abbr }); } : undefined} />
      <K label="Top state · efficiency" value={k.topEfficiencyState?.name ?? "—"} sub={k.topEfficiencyState ? `${fmtRate(k.topEfficiencyState.perMillion)} per 1M (min ${EFFICIENCY_MIN_PLAYERS})` : undefined} onClick={k.topEfficiencyState ? () => { setView("atlas"); select({ kind: "state", id: k.topEfficiencyState!.abbr }); } : undefined} />
      <K label="Top metro" value={shortMetro(k.topMetro?.name ?? null) ?? "—"} sub={k.topMetro ? `${k.topMetro.total} players` : undefined} onClick={k.topMetro ? () => { setView("atlas"); select({ kind: "metro", id: k.topMetro!.id }); } : undefined} />
      <K label="Top U.S. youth club" value={k.topClub?.name ?? "—"} sub={k.topClub ? `${k.topClub.total} players` : undefined} onClick={k.topClub ? () => { setView("atlas"); select({ kind: "club", id: k.topClub!.id }); } : undefined} />
      <K label="Top college" value={k.topCollege?.school ?? "—"} sub={k.topCollege ? `${k.topCollege.total} players` : undefined} onClick={k.topCollege ? () => { setView("atlas"); select({ kind: "college", id: k.topCollege!.id }); } : undefined} />
    </div>
  );
}
