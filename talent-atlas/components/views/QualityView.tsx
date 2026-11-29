"use client";
import { useMemo, useState } from "react";
import { useAtlas } from "../AtlasProvider";
import { Card, Segmented } from "../ui/primitives";
import { ViewHeader } from "./common";
import { RAW_PLAYERS } from "@/lib/data";
import { summarize, validate, type Severity } from "@/lib/validation";

export default function QualityView() {
  const { all, byId, select } = useAtlas();
  const issues = useMemo(() => validate(RAW_PLAYERS, all), [all]);
  const table = summarize(issues);
  const [sev, setSev] = useState<"all" | Severity>("all");
  const shown = issues.filter((i) => sev === "all" || i.severity === sev);
  const errors = issues.filter((i) => i.severity === "error").length;
  return (
    <div>
      <ViewHeader kicker="Data quality" title="Validation report">
        The same checks run in CI (<code>npm run validate</code>) and here, live, on the published data. Errors block publishing; warnings and review flags are surfaced rather than silently resolved.
      </ViewHeader>
      <div className={`mb-4 rounded-lg border p-3 text-sm ${errors ? "border-rose-300 bg-rose-50 text-rose-900" : "border-emerald-300 bg-emerald-50 text-emerald-900"}`}>
        {errors ? `✕ ${errors} blocking error(s)` : "✓ No blocking errors."} {issues.filter((i) => i.severity === "warning").length} warnings · {issues.filter((i) => i.severity === "info").length} informational / review items.
      </div>
      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <Card title="Checks">
          <table className="data"><thead><tr><th>Check</th><th className="text-right">Err</th><th className="text-right">Warn</th><th className="text-right">Info</th></tr></thead>
            <tbody>{[...table].map(([c, n]) => <tr key={c}><td className="text-xs">{c}</td><td className="text-right tabular-nums">{n.error || "·"}</td><td className="text-right tabular-nums">{n.warning || "·"}</td><td className="text-right tabular-nums">{n.info || "·"}</td></tr>)}</tbody>
          </table>
        </Card>
        <Card title="Issues" right={<Segmented size="sm" ariaLabel="Severity" value={sev} onChange={setSev} options={[{ id: "all", label: "All" }, { id: "error", label: "Errors" }, { id: "warning", label: "Warnings" }, { id: "info", label: "Info" }]} />}>
          <ul className="max-h-[65vh] divide-y divide-paper-line overflow-auto text-sm">
            {shown.map((i, k) => (
              <li key={k} className="flex gap-3 py-2">
                <span className={`mt-0.5 h-fit rounded px-1.5 text-[10px] font-bold uppercase ${i.severity === "error" ? "bg-rose-100 text-rose-800" : i.severity === "warning" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}`}>{i.severity}</span>
                <span className="min-w-0">
                  <span className="text-[11px] text-ink-faint">{i.check}</span>
                  {i.playerId && <button onClick={() => select({ kind: "player", id: i.playerId! })} className="ml-2 text-[11px] font-semibold text-flag-blue hover:underline">{byId.get(i.playerId)?.name ?? i.playerId}</button>}
                  <span className="block">{i.message}</span>
                </span>
              </li>
            ))}
            {!shown.length && <li className="py-6 text-center text-ink-muted">Nothing to show.</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}
