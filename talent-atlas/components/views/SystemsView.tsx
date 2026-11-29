"use client";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Legend as RLegend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAtlas } from "../AtlasProvider";
import { Card } from "../ui/primitives";
import { ViewHeader, SampleNote, axisProps, tooltipProps } from "./common";
import { aggregateColleges, aggregateSystems, teamProfile } from "@/lib/analytics";
import { SYSTEM_ERAS } from "@/lib/classifications";
import { TEAM_COLOR } from "@/lib/palette";
import { fmtPct } from "@/lib/statistics";

const DIVS = ["NCAA D1", "NCAA D2", "NCAA D3", "NAIA", "NJCAA", "Other"];

export default function SystemsView() {
  const { filtered, select, setView } = useAtlas();
  const systems = useMemo(() => aggregateSystems(filtered), [filtered]);
  const decades = [...new Set(systems.flatMap((s) => Object.keys(s.byDecade)))].sort();
  const M = useMemo(() => teamProfile(filtered.filter((p) => p.nationalTeam === "USMNT")), [filtered]);
  const W = useMemo(() => teamProfile(filtered.filter((p) => p.nationalTeam === "USWNT")), [filtered]);
  const colleges = useMemo(() => aggregateColleges(filtered), [filtered]);
  const divData = DIVS.map((d) => ({ name: d, USMNT: M.divisions[d] ?? 0, USWNT: W.divisions[d] ?? 0 }));

  return (
    <div>
      <ViewHeader kicker="Development systems & college soccer" title="Which systems produced senior internationals?">
        Pathway categories <b>overlap</b>: a player who came through an MLS academy in the Development Academy era counts under both “Professional Academy” and “U.S. Soccer Development Academy”. Systems are recorded as they existed at the time — no player is relabelled into a league that did not yet exist.
      </ViewHeader>
      <Card title="Systems in the pathway" subtitle="Share of pool = players with ≥1 stop in the system ÷ filtered players. Senior caps = caps earned by those players.">
        <div className="overflow-x-auto">
          <table className="data">
            <thead><tr><th>System</th><th className="text-right">Men</th><th className="text-right">Women</th><th className="text-right">Players</th><th className="text-right">Share of pool</th><th className="text-right">Senior caps</th>{decades.map((d) => <th key={d} className="text-right">{d} debut</th>)}<th>Existed</th></tr></thead>
            <tbody>{systems.map((s) => (
              <tr key={s.system}>
                <td className="font-medium">{s.system}</td><td className="text-right tabular-nums">{s.men}</td><td className="text-right tabular-nums">{s.women}</td>
                <td className="text-right font-semibold tabular-nums">{s.total}</td><td className="text-right tabular-nums">{fmtPct(s.shareOfPool)}</td><td className="text-right tabular-nums">{s.caps}</td>
                {decades.map((d) => <td key={d} className="text-right tabular-nums text-ink-muted">{s.byDecade[d] ?? "·"}</td>)}
                <td className="text-xs text-ink-muted">{SYSTEM_ERAS[s.system] ? `${SYSTEM_ERAS[s.system]!.from}–${SYSTEM_ERAS[s.system]!.to ?? "present"}` : "—"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] text-ink-faint">“Local/Regional” = documented youth clubs whose league affiliation is not recorded or predates today&apos;s national platforms. Youth stops whose league is undocumented are listed as Unknown and excluded here.</p>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="College participation" subtitle="College Dependence Index = players who played U.S. college soccer ÷ players with known college status.">
          <div className="grid grid-cols-2 gap-3">
            {[["USMNT", M, TEAM_COLOR.USMNT], ["USWNT", W, TEAM_COLOR.USWNT]].map(([l, p, c]) => {
              const prof = p as typeof M;
              return (
                <div key={l as string} className="rounded-lg border border-paper-line p-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold"><span className="h-2 w-2 rounded-full" style={{ background: c as string }} />{l as string}</div>
                  <div className="font-display text-3xl font-semibold tabular-nums">{fmtPct(prof.collegeShare)}</div>
                  <div className="text-[11px] text-ink-muted">played college · D1 {fmtPct(prof.d1Share)}</div>
                  <div className="text-[11px] text-ink-faint">n = {prof.collegeKnown}</div>
                </div>
              );
            })}
          </div>
        </Card>
        <Card className="lg:col-span-2" title="College division (players)" subtitle="Players by the divisions of the programs they played for.">
          <div className="h-52">
            <ResponsiveContainer>
              <BarChart data={divData} margin={{ top: 4, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid stroke="#eef1f6" vertical={false} />
                <XAxis dataKey="name" {...axisProps} /><YAxis {...axisProps} allowDecimals={false} />
                <Tooltip {...tooltipProps} /><RLegend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="USMNT" fill={TEAM_COLOR.USMNT} radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="USWNT" fill={TEAM_COLOR.USWNT} radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-ink-faint">Every college in this Phase 1 sample is NCAA Division I; lower divisions are tracked in the schema and will populate as historical data expands.</p>
        </Card>
      </div>

      <Card className="mt-4" title="College rankings" subtitle="Click a school to see its players on the atlas.">
        <div className="max-h-[50vh] overflow-auto">
          <table className="data">
            <thead><tr><th>#</th><th>School</th><th>Division</th><th>Conference (current)</th><th className="text-right">Men</th><th className="text-right">Women</th><th className="text-right">Total senior internationals</th></tr></thead>
            <tbody>{colleges.map((c, i) => (
              <tr key={c.id} className="cursor-pointer" onClick={() => { select({ kind: "college", id: c.id }); setView("atlas"); }}>
                <td className="tabular-nums text-ink-muted">{i + 1}</td><td className="font-medium">{c.school}</td><td>{c.division}</td><td className="text-xs text-ink-muted">{c.conference ?? "—"}</td>
                <td className="text-right tabular-nums">{c.men}</td><td className="text-right tabular-nums">{c.women}</td><td className="text-right font-semibold tabular-nums">{c.total}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
      <SampleNote />
    </div>
  );
}
