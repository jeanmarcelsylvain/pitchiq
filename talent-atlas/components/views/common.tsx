"use client";
import type { ReactNode } from "react";
import { useAtlas } from "../AtlasProvider";
import { AXIS_TEXT, GRID } from "@/lib/palette";

export function ViewHeader({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-5">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-flag-red">{kicker}</div>
      <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">{title}</h1>
      {children && <div className="mt-1 max-w-3xl text-sm text-ink-muted">{children}</div>}
    </div>
  );
}

export const axisProps = { stroke: GRID, tick: { fill: AXIS_TEXT, fontSize: 11 }, tickLine: false } as const;
export const tooltipProps = {
  cursor: { fill: "rgba(15,23,42,.04)" },
  contentStyle: { borderRadius: 10, border: "1px solid #e3e7ef", boxShadow: "0 8px 24px rgba(15,23,42,.12)", fontSize: 12, padding: "8px 10px" },
  labelStyle: { fontWeight: 600, color: "#0f172a", marginBottom: 4 },
} as const;

export function SampleNote() {
  const { filtered, all } = useAtlas();
  return (
    <p className="mt-6 rounded-lg border border-paper-line bg-paper-card p-3 text-xs text-ink-muted">
      Phase 1 sample: {filtered.length} of {all.length} curated senior internationals shown (filters apply). Percentages use the filtered players as the denominator unless a different denominator is named. Development pathways are reconstructed from publicly available information and may be incomplete.
    </p>
  );
}

export function SortableTh<K extends string>({ k, label, sort, setSort, align = "left", title }: { k: K; label: ReactNode; sort: { key: K; dir: 1 | -1 }; setSort: (s: { key: K; dir: 1 | -1 }) => void; align?: "left" | "right"; title?: string }) {
  const active = sort.key === k;
  return (
    <th title={title} className={align === "right" ? "text-right" : ""} aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
      <button onClick={() => setSort({ key: k, dir: active ? (sort.dir === 1 ? -1 : 1) : -1 })} className="inline-flex items-center gap-1 uppercase hover:text-ink">
        {label}<span className="text-[9px]">{active ? (sort.dir === 1 ? "▲" : "▼") : ""}</span>
      </button>
    </th>
  );
}

export function sortRows<T>(rows: T[], get: (r: T) => number | string | null, dir: 1 | -1) {
  return [...rows].sort((a, b) => {
    const x = get(a), y = get(b);
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    return (x < y ? -1 : x > y ? 1 : 0) * dir;
  });
}
