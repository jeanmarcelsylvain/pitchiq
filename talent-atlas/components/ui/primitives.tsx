"use client";
import type { ReactNode } from "react";
import type { DevelopmentClassification } from "@/lib/types";
import { CLASSIFICATION_LABEL } from "@/lib/classifications";
import { DEV_COLOR } from "@/lib/palette";

export function Card({ title, subtitle, children, right, className = "" }: { title?: ReactNode; subtitle?: ReactNode; children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-paper-line bg-paper-card shadow-panel ${className}`}>
      {(title || right) && (
        <header className="flex items-start justify-between gap-3 border-b border-paper-line px-4 py-3">
          <div>
            {title && <h3 className="font-display text-[15px] font-semibold tracking-tight text-ink">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>}
          </div>
          {right}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Segmented<T extends string>({ value, onChange, options, size = "md", ariaLabel }: { value: T; onChange: (v: T) => void; options: { id: T; label: ReactNode }[]; size?: "sm" | "md"; ariaLabel?: string }) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="inline-flex rounded-lg border border-paper-line bg-paper p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-md font-medium transition ${size === "sm" ? "px-2 py-1 text-xs" : "px-3 py-1.5 text-sm"} ${value === o.id ? "bg-navy-900 text-white shadow" : "text-ink-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function DevGlyph({ c, size = 12, gender }: { c: DevelopmentClassification; size?: number; gender?: "Men" | "Women" }) {
  const col = DEV_COLOR[c];
  const s = size;
  const shape = gender === "Men"
    ? <rect x={s * 0.18} y={s * 0.18} width={s * 0.64} height={s * 0.64} transform={`rotate(45 ${s / 2} ${s / 2})`} />
    : <circle cx={s / 2} cy={s / 2} r={s * 0.4} />;
  const fill = c === "US Developed" ? col : c === "Mixed Development" ? `url(#half-${s})` : "#fff";
  const dash = c === "Unknown" ? "2 1.5" : undefined;
  return (
    <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} aria-hidden className="inline-block shrink-0">
      <defs>
        <linearGradient id={`half-${s}`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="50%" stopColor={DEV_COLOR["Mixed Development"]} />
          <stop offset="50%" stopColor="#fff" />
        </linearGradient>
      </defs>
      <g fill={fill} stroke={col} strokeWidth={c === "Foreign Developed" ? 2 : 1.4} strokeDasharray={dash}>{shape}</g>
    </svg>
  );
}

export function ClassBadge({ c, small }: { c: DevelopmentClassification; small?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 ${small ? "py-0 text-[11px]" : "py-0.5 text-xs"} font-medium`} style={{ borderColor: DEV_COLOR[c] + "55", color: c === "Unknown" ? "#475569" : DEV_COLOR[c] }}>
      <DevGlyph c={c} size={small ? 9 : 11} />
      {CLASSIFICATION_LABEL[c]}
    </span>
  );
}

export function TeamBadge({ team }: { team: "USMNT" | "USWNT" }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold tracking-wide ${team === "USMNT" ? "bg-navy-900 text-white" : "bg-flag-red text-white"}`}>
      <span aria-hidden>{team === "USMNT" ? "◆" : "●"}</span>{team}
    </span>
  );
}

export function KindTag({ kind }: { kind: "raw" | "efficiency" | "model" }) {
  const map = {
    raw: ["Raw production", "bg-blue-50 text-blue-800 border-blue-200"],
    efficiency: ["Talent efficiency", "bg-rose-50 text-rose-800 border-rose-200"],
    model: ["Analytical model", "bg-slate-100 text-slate-700 border-slate-300"],
  } as const;
  const [label, cls] = map[kind];
  return <span className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${cls}`}>{label}</span>;
}

export function Stat({ label, value, hint }: { label: ReactNode; value: ReactNode; hint?: ReactNode }) {
  return (
    <div>
      <div className="text-[11px] font-medium uppercase tracking-wider text-ink-faint">{label}</div>
      <div className="font-display text-lg font-semibold tabular-nums text-ink">{value}</div>
      {hint && <div className="text-[11px] text-ink-muted">{hint}</div>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-paper-line p-6 text-center text-sm text-ink-muted">{children}</div>;
}

export function Bar({ value, max, color = "#1f3a6b" }: { value: number; max: number; color?: string }) {
  return (
    <div className="h-1.5 w-full rounded-full bg-paper">
      <div className="h-1.5 rounded-full" style={{ width: `${max ? (value / max) * 100 : 0}%`, background: color }} />
    </div>
  );
}
