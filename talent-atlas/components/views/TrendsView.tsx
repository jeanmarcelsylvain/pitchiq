"use client";
import { useMemo, useState } from "react";
import { CartesianGrid, Legend as RLegend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAtlas } from "../AtlasProvider";
import { Card, Segmented } from "../ui/primitives";
import { ViewHeader, SampleNote, axisProps, tooltipProps } from "./common";
import { topStatesByBucket, trends, type TrendAxis } from "@/lib/analytics";
import { TEAM_COLOR } from "@/lib/palette";
import { shortMetro } from "@/lib/geography";

const SERIES = [
  { key: "college", label: "Played college soccer" },
  { key: "proAcademy", label: "U.S. professional academy" },
  { key: "foreign", label: "Foreign developed" },
  { key: "mixed", label: "Mixed development" },
] as const;

export default function TrendsView() {
  const { filtered } = useAtlas();
  const [axis, setAxis] = useState<TrendAxis>("debutDecade");
  const men = useMemo(() => trends(filtered.filter((p) => p.nationalTeam === "USMNT"), axis), [filtered, axis]);
  const women = useMemo(() => trends(filtered.filter((p) => p.nationalTeam === "USWNT"), axis), [filtered, axis]);
  const tops = useMemo(() => topStatesByBucket(filtered, axis), [filtered, axis]);
  const buckets = [...new Set([...men, ...women].map((r) => r.bucket))].sort();

  return (
    <div>
      <ViewHeader kicker="Historical trends" title="How the American pathway has changed">
        Share of each decade&apos;s players with each pathway feature. Small decades swing widely — the n under each point matters.
      </ViewHeader>
      <div className="mb-4"><Segmented ariaLabel="Group by" value={axis} onChange={setAxis} options={[{ id: "debutDecade", label: "Senior debut decade" }, { id: "birthDecade", label: "Birth decade" }]} /></div>
      <div className="grid gap-4 lg:grid-cols-2">
        {SERIES.map((s) => {
          const data = buckets.map((b) => ({ bucket: b, USMNT: pct(men.find((r) => r.bucket === b)?.[s.key]), USWNT: pct(women.find((r) => r.bucket === b)?.[s.key]), nM: men.find((r) => r.bucket === b)?.n ?? 0, nW: women.find((r) => r.bucket === b)?.n ?? 0 }));
          return (
            <Card key={s.key} title={s.label} subtitle="% of that decade's players (per team)">
              <div className="h-52">
                <ResponsiveContainer>
                  <LineChart data={data} margin={{ top: 6, right: 12, left: -14, bottom: 0 }}>
                    <CartesianGrid stroke="#eef1f6" vertical={false} />
                    <XAxis dataKey="bucket" {...axisProps} /><YAxis {...axisProps} unit="%" domain={[0, 100]} />
                    <Tooltip {...tooltipProps} formatter={(v, name, item) => { const pl = (item as { payload?: { nM: number; nW: number } }).payload; return v == null ? ["no players", name] : [`${v}% (n=${name === "USMNT" ? pl?.nM : pl?.nW})`, name]; }} />
                    <RLegend iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
                    <Line type="monotone" dataKey="USMNT" stroke={TEAM_COLOR.USMNT} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: "#fff" }} connectNulls />
                    <Line type="monotone" dataKey="USWNT" stroke={TEAM_COLOR.USWNT} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: "#fff" }} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          );
        })}
      </div>
      <Card className="mt-4" title="Top producing states and metros by decade" subtitle="Raw counts of players with a U.S. primary development location.">
        <table className="data">
          <thead><tr><th>Decade</th><th>Top states</th><th>Top metros</th></tr></thead>
          <tbody>{tops.map((t) => (
            <tr key={t.bucket}><td className="font-medium">{t.bucket}</td><td>{t.states.map((s) => `${s.name} (${s.count})`).join(" · ")}</td><td className="text-ink-muted">{t.metros.map((m) => `${shortMetro(m.name)} (${m.count})`).join(" · ")}</td></tr>
          ))}</tbody>
        </table>
      </Card>
      <SampleNote />
    </div>
  );
}
const pct = (x: number | null | undefined) => (x == null ? null : Math.round(x * 100));
