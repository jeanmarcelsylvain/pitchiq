"use client";
import { useState } from "react";
import { useAtlas } from "../AtlasProvider";
import { Card, ClassBadge, TeamBadge } from "../ui/primitives";
import { ViewHeader, SampleNote, SortableTh, sortRows } from "./common";
import { playersToCsv } from "@/lib/csv";
import { downloadCsv } from "../FilterPanel";
import type { Player } from "@/lib/types";

type K = "name" | "nationalTeam" | "seniorCaps" | "firstSeniorCapYear" | "dev" | "class" | "college" | "confidence";
const get = (p: Player, k: K): string | number | null => {
  switch (k) {
    case "dev": return `${p.primaryDevelopment.state ?? "~"}${p.primaryDevelopment.city ?? p.primaryDevelopment.country}`;
    case "class": return p.developmentClassification;
    case "college": return p.colleges.map((c) => c.school).join(", ") || (p.collegePlayed === false ? "~None" : null);
    default: return p[k] as string | number | null;
  }
};

export default function PlayersView() {
  const { filtered, select } = useAtlas();
  const [sort, setSort] = useState<{ key: K; dir: 1 | -1 }>({ key: "seniorCaps", dir: -1 });
  const rows = sortRows(filtered, (p) => get(p, sort.key), sort.dir);
  return (
    <div>
      <ViewHeader kicker="Player database" title={`${filtered.length} senior internationals`}>
        Every row is a player with at least one official senior cap. Click a row for the full profile, timeline and sources.
      </ViewHeader>
      <Card title="Players" right={<button onClick={() => downloadCsv(`pathways-players-${filtered.length}.csv`, playersToCsv(filtered))} className="rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800">Download CSV</button>}>
        <div className="max-h-[70vh] overflow-auto">
          <table className="data">
            <thead><tr>
              <SortableTh k="name" label="Player" sort={sort} setSort={setSort} />
              <SortableTh k="nationalTeam" label="Team" sort={sort} setSort={setSort} />
              <SortableTh k="seniorCaps" label="Caps" sort={sort} setSort={setSort} align="right" />
              <SortableTh k="firstSeniorCapYear" label="Debut" sort={sort} setSort={setSort} align="right" />
              <SortableTh k="dev" label="Primary development" sort={sort} setSort={setSort} />
              <SortableTh k="class" label="Classification" sort={sort} setSort={setSort} />
              <SortableTh k="college" label="College" sort={sort} setSort={setSort} />
              <SortableTh k="confidence" label="Confidence" sort={sort} setSort={setSort} />
            </tr></thead>
            <tbody>{rows.map((p) => (
              <tr key={p.id} className="cursor-pointer" onClick={() => select({ kind: "player", id: p.id })}>
                <td className="font-medium">{p.name}<div className="text-[11px] font-normal text-ink-faint">{p.position}</div></td>
                <td><TeamBadge team={p.nationalTeam} /></td>
                <td className="text-right tabular-nums">{p.seniorCaps ?? "—"}</td>
                <td className="text-right tabular-nums">{p.firstSeniorCapYear ?? "—"}</td>
                <td>{p.primaryDevelopment.country === "Unknown" ? <span className="text-ink-faint">Unknown / Not verified</span> : [p.primaryDevelopment.city, p.primaryDevelopment.state, p.primaryDevelopment.country !== "United States" ? p.primaryDevelopment.country : null].filter(Boolean).join(", ")}</td>
                <td><ClassBadge c={p.developmentClassification} small /></td>
                <td className="text-xs">{p.colleges.map((c) => c.school).join(", ") || (p.collegePlayed === false ? "None" : "Unknown")}</td>
                <td className="text-xs">{p.confidence}{p.reviewFlags.length > 0 && <span className="ml-1 text-amber-700" title={p.reviewFlags.join("\n")}>⚑</span>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
      <SampleNote />
    </div>
  );
}
