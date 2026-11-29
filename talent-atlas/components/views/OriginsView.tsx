"use client";
import { useMemo, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import countriesTopo from "world-atlas/countries-110m.json";
import type { Topology } from "topojson-specification";
import type { FeatureCollection, Geometry } from "geojson";
import { Bar, BarChart, CartesianGrid, Legend as RLegend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAtlas } from "../AtlasProvider";
import { Card, Segmented } from "../ui/primitives";
import { ViewHeader, SampleNote, axisProps, tooltipProps } from "./common";
import { aggregateForeignCountries, decadeOf, teamProfile } from "@/lib/analytics";
import { CLASSIFICATIONS, CLASSIFICATION_LABEL } from "@/lib/classifications";
import { DEV_COLOR, RAMPS } from "@/lib/palette";
import { fmtPct } from "@/lib/statistics";
import type { DevelopmentClassification, Player } from "@/lib/types";
import { PlayerList } from "../DetailPanel";

/** Development countries use home nations (e.g. England); the world basemap uses sovereign states. */
const TO_MAP: Record<string, string> = { England: "United Kingdom", Scotland: "United Kingdom", Wales: "United Kingdom", "Northern Ireland": "United Kingdom" };

export default function OriginsView() {
  const { filtered } = useAtlas();
  const [metric, setMetric] = useState<"count" | "caps" | "impact">("count");
  const teams = (["USMNT", "USWNT"] as const).map((t) => ({ t, ps: filtered.filter((p) => p.nationalTeam === t) }));
  return (
    <div>
      <ViewHeader kicker="Domestic vs foreign development" title="Where were U.S. internationals developed?">
        Classified by the soccer system that formed the player — not birthplace, citizenship or ancestry. See About the Data for the classification rule.
      </ViewHeader>
      <div className="grid gap-4 lg:grid-cols-2">
        {teams.map(({ t, ps }) => <TeamOrigins key={t} team={t} players={ps} />)}
      </div>
      <Card className="mt-4" title="Trend by decade of senior debut" subtitle="Counts by classification; switch to senior caps or impact-weighted totals to weight by contribution."
        right={<Segmented size="sm" ariaLabel="Weight" value={metric} onChange={setMetric} options={[{ id: "count", label: "Players" }, { id: "caps", label: "Caps" }, { id: "impact", label: "Impact" }]} />}>
        <div className="grid gap-4 lg:grid-cols-2">
          {teams.map(({ t, ps }) => <DecadeChart key={t} title={t} players={ps} metric={metric} />)}
        </div>
      </Card>
      <WorldMap players={filtered} />
      <SampleNote />
    </div>
  );
}

function TeamOrigins({ team, players }: { team: string; players: Player[] }) {
  const p = useMemo(() => teamProfile(players), [players]);
  const totalCaps = Object.values(p.capsByClassification).reduce((a, b) => a + b, 0);
  const totalImpact = Object.values(p.impactByClassification).reduce((a, b) => a + b, 0);
  return (
    <Card title={team} subtitle={`${p.n} filtered players`}>
      <div className="mb-3 flex h-3 overflow-hidden rounded-full" role="img" aria-label={CLASSIFICATIONS.map((c) => `${CLASSIFICATION_LABEL[c]} ${fmtPct(p.classificationShare[c])}`).join(", ")}>
        {CLASSIFICATIONS.map((c) => <div key={c} style={{ width: `${(p.classificationShare[c] ?? 0) * 100}%`, background: DEV_COLOR[c] }} className="border-r-2 border-white last:border-r-0" />)}
      </div>
      <table className="data">
        <thead><tr><th>Classification</th><th className="text-right">Players</th><th className="text-right">%</th><th className="text-right">Senior caps</th><th className="text-right">% caps</th><th className="text-right">Impact-wtd</th></tr></thead>
        <tbody>{CLASSIFICATIONS.map((c) => (
          <tr key={c}><td><span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ background: DEV_COLOR[c] }} />{CLASSIFICATION_LABEL[c]}</td>
            <td className="text-right tabular-nums">{p.classification[c]}</td><td className="text-right font-semibold tabular-nums">{fmtPct(p.classificationShare[c])}</td>
            <td className="text-right tabular-nums">{p.capsByClassification[c]}</td><td className="text-right tabular-nums">{fmtPct(totalCaps ? p.capsByClassification[c] / totalCaps : null)}</td>
            <td className="text-right tabular-nums">{p.impactByClassification[c]} <span className="text-[10px] text-ink-faint">({fmtPct(totalImpact ? p.impactByClassification[c] / totalImpact : null)})</span></td></tr>
        ))}</tbody>
      </table>
    </Card>
  );
}

function DecadeChart({ title, players, metric }: { title: string; players: Player[]; metric: "count" | "caps" | "impact" }) {
  const data = useMemo(() => {
    const m = new Map<string, Record<string, number | string>>();
    for (const p of players) {
      const d = decadeOf(p.firstSeniorCapYear);
      if (!d) continue;
      const row = m.get(d) ?? { decade: d };
      const w = metric === "count" ? 1 : metric === "caps" ? p.seniorCaps ?? 0 : p.impactWeight;
      row[p.developmentClassification] = ((row[p.developmentClassification] as number) ?? 0) + w;
      m.set(d, row);
    }
    return [...m.values()].sort((a, b) => String(a.decade).localeCompare(String(b.decade)));
  }, [players, metric]);
  return (
    <div>
      <div className="mb-1 text-sm font-semibold">{title}</div>
      <div className="h-56">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 4, right: 8, left: -14, bottom: 0 }}>
            <CartesianGrid stroke="#eef1f6" vertical={false} />
            <XAxis dataKey="decade" {...axisProps} /><YAxis {...axisProps} allowDecimals={false} />
            <Tooltip {...tooltipProps} />
            <RLegend iconType="square" wrapperStyle={{ fontSize: 11 }} formatter={(v: string) => CLASSIFICATION_LABEL[v as DevelopmentClassification]?.replace(" / Insufficient Evidence", "") ?? v} />
            {CLASSIFICATIONS.map((c, i) => <Bar key={c} dataKey={c} stackId="a" fill={DEV_COLOR[c]} stroke="#fff" strokeWidth={1.5} radius={i === CLASSIFICATIONS.length - 1 ? [4, 4, 0, 0] : 0} maxBarSize={40} />)}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function WorldMap({ players }: { players: Player[] }) {
  const countries = useMemo(() => aggregateForeignCountries(players), [players]);
  const [sel, setSel] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const geo = useMemo(() => {
    const t = countriesTopo as unknown as Topology;
    return (feature(t, t.objects.countries as never) as unknown as FeatureCollection<Geometry, { name: string }>).features.filter((f) => f.properties.name !== "Antarctica");
  }, []);
  const byMapName = new Map<string, { total: number; names: string[] }>();
  for (const c of countries) {
    const k = TO_MAP[c.country] ?? c.country;
    const e = byMapName.get(k) ?? { total: 0, names: [] };
    e.total += c.total; e.names.push(c.country);
    byMapName.set(k, e);
  }
  const max = Math.max(1, ...[...byMapName.values()].map((v) => v.total));
  const ramp = RAMPS.efficiency;
  const W = 960, H = 470;
  const proj = geoNaturalEarth1().fitSize([W, H], { type: "FeatureCollection", features: geo } as never);
  const path = geoPath(proj);
  const selected = countries.find((c) => c.country === sel);

  return (
    <Card className="mt-4" title="Foreign development countries" subtitle="Primary development country of foreign-developed players, plus every non-U.S. country in which mixed-development players spent formative seasons. Click a country to list its players. Home nations (e.g. England) are drawn on the United Kingdom.">
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="World map of foreign development countries">
            <rect width={W} height={H} fill="#eef3f8" rx={12} />
            {geo.map((f, i) => {
              const v = byMapName.get(f.properties.name);
              const fill = f.properties.name === "United States of America" ? "#dfe6ef" : v ? ramp[Math.min(ramp.length - 1, 1 + Math.floor(((v.total - 1) / Math.max(1, max - 1)) * (ramp.length - 2)))] : "#f8fafc";
              const isSel = v && v.names.includes(sel ?? "");
              return (
                <path key={i} d={path(f) ?? undefined} fill={fill} stroke={isSel ? "#0f1d3a" : "#cbd5e1"} strokeWidth={isSel ? 1.6 : 0.5}
                  className={v ? "cursor-pointer" : undefined}
                  onMouseEnter={() => v && setHover(`${f.properties.name}: ${v.total} player${v.total === 1 ? "" : "s"} (${v.names.join(", ")})`)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => v && setSel(v.names[0])}>
                  <title>{v ? `${f.properties.name}: ${v.total}` : f.properties.name}</title>
                </path>
              );
            })}
          </svg>
          {hover && <div className="pointer-events-none absolute left-3 top-3 rounded-lg bg-navy-950/90 px-3 py-1.5 text-xs text-white">{hover}</div>}
        </div>
        <div>
          <table className="data">
            <thead><tr><th>Country</th><th className="text-right">Foreign</th><th className="text-right">Mixed</th><th className="text-right">M / W</th></tr></thead>
            <tbody>{countries.map((c) => (
              <tr key={c.country} className={`cursor-pointer ${sel === c.country ? "bg-slate-100" : ""}`} onClick={() => setSel(c.country)}>
                <td className="font-medium">{c.country}</td><td className="text-right tabular-nums">{c.foreign}</td><td className="text-right tabular-nums">{c.mixed}</td><td className="text-right tabular-nums text-ink-muted">{c.men}/{c.women}</td>
              </tr>
            ))}</tbody>
          </table>
          {selected && <div className="mt-3"><div className="mb-1 text-sm font-semibold">{selected.country}</div><PlayerList ids={selected.playerIds} /></div>}
        </div>
      </div>
    </Card>
  );
}
