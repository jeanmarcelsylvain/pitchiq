"use client";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Legend as RLegend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAtlas } from "../AtlasProvider";
import { Card, KindTag } from "../ui/primitives";
import { ViewHeader, SampleNote, axisProps, tooltipProps } from "./common";
import { aggregateStates, teamProfile, type TeamProfile } from "@/lib/analytics";
import { CLASSIFICATIONS, CLASSIFICATION_LABEL } from "@/lib/classifications";
import { DEV_COLOR, TEAM_COLOR } from "@/lib/palette";
import { fmtPct, fmtRate } from "@/lib/statistics";

export default function CompareView() {
  const { filtered, denom, mode } = useAtlas();
  const men = useMemo(() => filtered.filter((p) => p.nationalTeam === "USMNT"), [filtered]);
  const women = useMemo(() => filtered.filter((p) => p.nationalTeam === "USWNT"), [filtered]);
  const M = useMemo(() => teamProfile(men), [men]);
  const W = useMemo(() => teamProfile(women), [women]);
  const sM = useMemo(() => aggregateStates(men, mode, denom), [men, mode, denom]);
  const sW = useMemo(() => aggregateStates(women, mode, denom), [women, mode, denom]);

  const devData = CLASSIFICATIONS.map((c) => ({ name: CLASSIFICATION_LABEL[c].replace(" / Insufficient Evidence", ""), USMNT: pct(M.classificationShare[c]), USWNT: pct(W.classificationShare[c]), c }));
  const topStates = [...new Set([...sM, ...sW].filter((s) => s.total > 0).sort((a, b) => b.total - a.total).map((s) => s.abbr))].slice(0, 12);
  const prodData = topStates.map((a) => ({ name: a, USMNT: sM.find((s) => s.abbr === a)!.total, USWNT: sW.find((s) => s.abbr === a)!.total }));
  const effStates = [...new Set([...sM, ...sW].filter((s) => s.total >= 2).sort((a, b) => (b.perMillion ?? 0) - (a.perMillion ?? 0)).map((s) => s.abbr))].slice(0, 12);
  const effData = effStates.map((a) => ({ name: a, USMNT: round(sM.find((s) => s.abbr === a)!.perMillion), USWNT: round(sW.find((s) => s.abbr === a)!.perMillion) }));
  const systems = [...new Set([...M.systems, ...W.systems].map((s) => s.system))].map((s) => ({ name: s, USMNT: pct(M.systems.find((x) => x.system === s)?.share ?? 0), USWNT: pct(W.systems.find((x) => x.system === s)?.share ?? 0) }));
  const regions = M.regions.map((r, i) => ({ name: r.region, USMNT: pct(r.share), USWNT: pct(W.regions[i].share) }));

  return (
    <div>
      <ViewHeader kicker="USMNT vs USWNT" title="Two different development pathways">
        Side-by-side profile of the filtered men&apos;s and women&apos;s player pools. Each percentage uses that team&apos;s filtered players as its denominator (college percentages use players whose college status is known).
      </ViewHeader>
      <div className="grid gap-4 md:grid-cols-2">
        <TeamCard label="USMNT" p={M} color={TEAM_COLOR.USMNT} />
        <TeamCard label="USWNT" p={W} color={TEAM_COLOR.USWNT} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Development classification (% of team)" subtitle="Share of each team's filtered players.">
          <Chart data={devData} unit="%" />
        </Card>
        <Card title="Development systems in the pathway (% of team)" subtitle="Categories overlap: a player can appear in several systems.">
          <Chart data={systems} unit="%" layout="vertical" height={Math.max(220, systems.length * 34)} />
        </Card>
        <Card title={<span className="flex items-center gap-2">Raw production by state <KindTag kind="raw" /></span>} subtitle="Top states by combined count.">
          <Chart data={prodData} />
        </Card>
        <Card title={<span className="flex items-center gap-2">Efficiency by state <KindTag kind="efficiency" /></span>} subtitle="Players per 1M residents, states with ≥2 players in the combined pool.">
          <Chart data={effData} />
        </Card>
        <Card title="Regional distribution (% of U.S.-mapped players)" subtitle="Census regions of primary development location.">
          <Chart data={regions} unit="%" />
        </Card>
        <Card title="Geographic concentration" subtitle="Share of players with a U.S. primary location coming from the top-N states/metros. HHI: 0 = dispersed, 1 = one state.">
          <table className="data">
            <thead><tr><th>Measure</th><th className="text-right">USMNT</th><th className="text-right">USWNT</th></tr></thead>
            <tbody>
              {([["Top 5 states", "top5States"], ["Top 10 states", "top10States"], ["Top 5 metros", "top5Metros"], ["Top 10 metros", "top10Metros"]] as const).map(([l, k]) => (
                <tr key={k}><td>{l}</td><td className="text-right tabular-nums">{fmtPct(M[k])}</td><td className="text-right tabular-nums">{fmtPct(W[k])}</td></tr>
              ))}
              <tr><td>States represented</td><td className="text-right tabular-nums">{M.statesRepresented}</td><td className="text-right tabular-nums">{W.statesRepresented}</td></tr>
              <tr><td>Metros represented</td><td className="text-right tabular-nums">{M.metrosRepresented}</td><td className="text-right tabular-nums">{W.metrosRepresented}</td></tr>
              <tr><td>State HHI</td><td className="text-right tabular-nums">{fmtRate(M.stateHHI, 3)}</td><td className="text-right tabular-nums">{fmtRate(W.stateHHI, 3)}</td></tr>
            </tbody>
          </table>
          <p className="mt-2 text-[11px] text-ink-faint">Concentration statistics depend heavily on sample size; with a curated Phase 1 sample they describe this sample, not every senior international.</p>
        </Card>
      </div>
      <SampleNote />
    </div>
  );
}

const pct = (x: number | null) => (x == null ? 0 : Math.round(x * 1000) / 10);
const round = (x: number | null) => (x == null ? 0 : Math.round(x * 100) / 100);

function TeamCard({ label, p, color }: { label: string; p: TeamProfile; color: string }) {
  const tiles: [string, string][] = [
    ["Players", String(p.n)],
    ["U.S.-developed", fmtPct(p.classificationShare["US Developed"])],
    ["Mixed", fmtPct(p.classificationShare["Mixed Development"])],
    ["Foreign-developed", fmtPct(p.classificationShare["Foreign Developed"])],
    ["Played college", fmtPct(p.collegeShare)],
    ["NCAA D1", fmtPct(p.d1Share)],
    ["Pro academy (U.S.)", fmtPct(p.proAcademyShare)],
    ["Foreign academy", fmtPct(p.foreignAcademyShare)],
  ];
  return (
    <Card title={<span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />{label}</span>} subtitle={`College denominator: ${p.collegeKnown} players with known college status`}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map(([l, v]) => (
          <div key={l}><div className="text-[10px] font-semibold uppercase tracking-wider text-ink-faint">{l}</div><div className="font-display text-xl font-semibold tabular-nums">{v}</div></div>
        ))}
      </div>
      <div className="mt-3 flex h-2.5 overflow-hidden rounded-full" aria-hidden>
        {CLASSIFICATIONS.map((c) => <div key={c} style={{ width: `${(p.classificationShare[c] ?? 0) * 100}%`, background: DEV_COLOR[c] }} className="border-r-2 border-white last:border-r-0" />)}
      </div>
    </Card>
  );
}

function Chart({ data, unit = "", layout = "horizontal", height = 240 }: { data: Record<string, unknown>[]; unit?: string; layout?: "horizontal" | "vertical"; height?: number }) {
  const vertical = layout === "vertical";
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        <BarChart data={data} layout={layout} barGap={2} margin={{ top: 4, right: 12, left: vertical ? 8 : -12, bottom: 0 }}>
          <CartesianGrid stroke="#eef1f6" vertical={vertical} horizontal={!vertical} />
          {vertical ? <><XAxis type="number" {...axisProps} unit={unit} /><YAxis type="category" dataKey="name" {...axisProps} width={150} /></> : <><XAxis dataKey="name" {...axisProps} interval={0} /><YAxis {...axisProps} unit={unit} allowDecimals={unit !== ""} /></>}
          <Tooltip {...tooltipProps} formatter={(v: number) => `${v}${unit}`} />
          <RLegend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="USMNT" fill={TEAM_COLOR.USMNT} radius={vertical ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={22} />
          <Bar dataKey="USWNT" fill={TEAM_COLOR.USWNT} radius={vertical ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
