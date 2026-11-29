"use client";
import { useMemo, useState } from "react";
import { useAtlas } from "../AtlasProvider";
import { Card, KindTag, Segmented } from "../ui/primitives";
import { ViewHeader, SampleNote, SortableTh, sortRows } from "./common";
import { aggregateCities, aggregateClubs, aggregateColleges, aggregateMetros, aggregateRegions, denominatorContext, type StateStats } from "@/lib/analytics";
import { fmtNum, fmtPct, fmtRate } from "@/lib/statistics";
import { shortMetro } from "@/lib/geography";
import { PARTICIPATION_META } from "@/lib/denominators";

type Tab = "states" | "metros" | "cities" | "clubs" | "colleges" | "regions";

export default function RankingsView() {
  const [tab, setTab] = useState<Tab>("states");
  const [mode, setMode] = useState<"production" | "efficiency">("production");
  return (
    <div>
      <ViewHeader kicker="Rankings" title="Production and efficiency, ranked separately">
        Raw production answers “where do the most national-team players come from?” Talent efficiency answers “which places produce players at the highest rate relative to their population?” They are never combined into one ranking.
      </ViewHeader>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented ariaLabel="Ranking table" value={tab} onChange={setTab} options={[{ id: "states", label: "States" }, { id: "regions", label: "Regions" }, { id: "metros", label: "Metros" }, { id: "cities", label: "Cities" }, { id: "clubs", label: "Clubs & academies" }, { id: "colleges", label: "Colleges" }]} />
        {tab === "states" && <Segmented ariaLabel="Measurement" value={mode} onChange={setMode} options={[{ id: "production", label: "Production" }, { id: "efficiency", label: "Efficiency" }]} />}
      </div>
      {tab === "states" && (mode === "production" ? <StateProduction /> : <StateEfficiency />)}
      {tab === "regions" && <Regions />}
      {tab === "metros" && <Metros />}
      {tab === "cities" && <Cities />}
      {tab === "clubs" && <Clubs />}
      {tab === "colleges" && <Colleges />}
      <SampleNote />
    </div>
  );
}

function useGo() {
  const { select, setView } = useAtlas();
  return (s: Parameters<typeof select>[0]) => { select(s); setView("atlas"); };
}

function StateProduction() {
  const { states } = useAtlas();
  const go = useGo();
  type K = "rawRank" | "name" | "total" | "men" | "women" | "usDeveloped" | "mixed" | "foreign" | "shareOfPool" | "caps";
  const [sort, setSort] = useState<{ key: K; dir: 1 | -1 }>({ key: "total", dir: -1 });
  const rows = sortRows(states.filter((s) => s.total > 0), (r) => r[sort.key] as number | string | null, sort.dir);
  return (
    <Card title={<span className="flex items-center gap-2">Raw production ranking <KindTag kind="raw" /></span>} subtitle="Counts of senior internationals by state of primary development. Share = state total ÷ all filtered players (including those developed abroad).">
      <div className="max-h-[65vh] overflow-auto">
        <table className="data">
          <thead><tr>
            <SortableTh k="rawRank" label="Rank" sort={sort} setSort={setSort} />
            <SortableTh k="name" label="State" sort={sort} setSort={setSort} />
            <SortableTh k="total" label="Total" sort={sort} setSort={setSort} align="right" />
            <SortableTh k="men" label="USMNT" sort={sort} setSort={setSort} align="right" />
            <SortableTh k="women" label="USWNT" sort={sort} setSort={setSort} align="right" />
            <SortableTh k="usDeveloped" label="U.S.-dev." sort={sort} setSort={setSort} align="right" />
            <SortableTh k="mixed" label="Mixed" sort={sort} setSort={setSort} align="right" />
            <SortableTh k="foreign" label="Foreign" sort={sort} setSort={setSort} align="right" />
            <SortableTh k="shareOfPool" label="Share of pool" sort={sort} setSort={setSort} align="right" />
            <SortableTh k="caps" label="Caps produced" sort={sort} setSort={setSort} align="right" />
          </tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.abbr} className="cursor-pointer" onClick={() => go({ kind: "state", id: s.abbr })}>
                <td className="tabular-nums text-ink-muted">{s.rawRank}</td><td className="font-medium">{s.name}</td>
                <td className="text-right font-semibold tabular-nums">{s.total}</td><td className="text-right tabular-nums">{s.men}</td><td className="text-right tabular-nums">{s.women}</td>
                <td className="text-right tabular-nums">{s.usDeveloped}</td><td className="text-right tabular-nums">{s.mixed}</td><td className="text-right tabular-nums">{s.foreign}</td>
                <td className="text-right tabular-nums">{fmtPct(s.shareOfPool, 1)}</td><td className="text-right tabular-nums">{s.caps}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function StateEfficiency() {
  const { states, filtered, denom, setDenom } = useAtlas();
  const go = useGo();
  const ctx = denominatorContext(filtered, denom);
  type K = "perMillionRank" | "name" | "total" | "population" | "youthPopulation" | "participants" | "perMillion" | "perYouth" | "perParticipant";
  const [sort, setSort] = useState<{ key: K; dir: 1 | -1 }>({ key: "perMillion", dir: -1 });
  const rows = sortRows(states.filter((s) => s.total > 0), (r: StateStats) => r[sort.key] as number | string | null, sort.dir);
  return (
    <Card
      title={<span className="flex items-center gap-2">Talent efficiency ranking <KindTag kind="efficiency" /></span>}
      subtitle={<>Players per 1M residents = players ÷ population × 1,000,000. Per 100K youth = players ÷ residents under 18 × 100,000. Denominator: {ctx.label}. Rows marked † rest on fewer than 3 players and are statistically unstable.</>}
      right={<Segmented size="sm" ariaLabel="Denominator" value={denom} onChange={setDenom} options={[{ id: "current", label: "2020" }, { id: "era", label: "Era-averaged" }]} />}
    >
      <div className="max-h-[65vh] overflow-auto">
        <table className="data">
          <thead><tr>
            <SortableTh k="perMillionRank" label="Rank" sort={sort} setSort={setSort} title="Rank by players per 1M residents" />
            <SortableTh k="name" label="State" sort={sort} setSort={setSort} />
            <SortableTh k="total" label="Players" sort={sort} setSort={setSort} align="right" />
            <SortableTh k="population" label="Population" sort={sort} setSort={setSort} align="right" />
            <SortableTh k="youthPopulation" label="Under 18" sort={sort} setSort={setSort} align="right" />
            <SortableTh k="participants" label="Soccer participants" sort={sort} setSort={setSort} align="right" />
            <SortableTh k="perMillion" label="Per 1M" sort={sort} setSort={setSort} align="right" />
            <SortableTh k="perYouth" label="Per 100K youth" sort={sort} setSort={setSort} align="right" />
            <SortableTh k="perParticipant" label="Per 100K participants" sort={sort} setSort={setSort} align="right" />
          </tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.abbr} className="cursor-pointer" onClick={() => go({ kind: "state", id: s.abbr })}>
                <td className="tabular-nums text-ink-muted">{s.perMillionRank}</td>
                <td className="font-medium">{s.name}{s.total < 3 && <span className="ml-1 text-flag-red" title="Fewer than 3 players">†</span>}</td>
                <td className="text-right tabular-nums">{s.total}</td>
                <td className="text-right tabular-nums">{fmtNum(s.population == null ? null : Math.round(s.population))}</td>
                <td className="text-right tabular-nums">{fmtNum(s.youthPopulation == null ? null : Math.round(s.youthPopulation))}</td>
                <td className="text-right text-xs text-ink-faint">{s.participants == null ? "n/a" : fmtNum(s.participants)}</td>
                <td className="text-right font-semibold tabular-nums">{fmtRate(s.perMillion)}</td>
                <td className="text-right tabular-nums">{fmtRate(s.perYouth, 3)}</td>
                <td className="text-right text-xs text-ink-faint">{s.perParticipant == null ? "n/a" : fmtRate(s.perParticipant)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-ink-muted"><b>Soccer participants:</b> {PARTICIPATION_META.status} — {PARTICIPATION_META.limitations}</p>
    </Card>
  );
}

function Regions() {
  const { states } = useAtlas();
  const rows = aggregateRegions(states);
  return (
    <Card title="Regional talent yield (U.S. Census regions)" subtitle="Raw production and population-adjusted efficiency shown side by side.">
      <table className="data">
        <thead><tr><th>Region</th><th className="text-right">Players <KindTag kind="raw" /></th><th className="text-right">USMNT</th><th className="text-right">USWNT</th><th className="text-right">Population</th><th className="text-right">Per 1M <KindTag kind="efficiency" /></th><th className="text-right">Per 100K youth</th><th className="text-right">Per 100K participants</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.region}><td className="font-medium">{r.region}</td><td className="text-right font-semibold tabular-nums">{r.total}</td><td className="text-right tabular-nums">{r.men}</td><td className="text-right tabular-nums">{r.women}</td><td className="text-right tabular-nums">{fmtNum(r.population == null ? null : Math.round(r.population))}</td><td className="text-right font-semibold tabular-nums">{fmtRate(r.perMillion)}</td><td className="text-right tabular-nums">{fmtRate(r.perYouth, 3)}</td><td className="text-right text-xs text-ink-faint">n/a</td></tr>
        ))}</tbody>
      </table>
    </Card>
  );
}

function Metros() {
  const { filtered, mode } = useAtlas();
  const go = useGo();
  const base = useMemo(() => aggregateMetros(filtered, mode), [filtered, mode]);
  type K = "name" | "total" | "men" | "women" | "perMillion" | "population" | "caps";
  const [sort, setSort] = useState<{ key: K; dir: 1 | -1 }>({ key: "total", dir: -1 });
  const rows = sortRows(base, (r) => r[sort.key] as number | string | null, sort.dir);
  return (
    <Card title="Metro areas (Core-Based Statistical Areas)" subtitle="Youth ecosystems cross municipal lines, so cities roll up to Census metros; exact cities remain in the Cities tab. Per-capita uses 2020 metro population. Youth-soccer-adjusted metro rates are not computed (no verified denominator).">
      <div className="max-h-[65vh] overflow-auto"><table className="data">
        <thead><tr><th>#</th><SortableTh k="name" label="Metro" sort={sort} setSort={setSort} /><SortableTh k="total" label="Players" sort={sort} setSort={setSort} align="right" /><SortableTh k="men" label="USMNT" sort={sort} setSort={setSort} align="right" /><SortableTh k="women" label="USWNT" sort={sort} setSort={setSort} align="right" /><SortableTh k="population" label="Population" sort={sort} setSort={setSort} align="right" /><SortableTh k="perMillion" label="Per 1M" sort={sort} setSort={setSort} align="right" /><SortableTh k="caps" label="Caps" sort={sort} setSort={setSort} align="right" /></tr></thead>
        <tbody>{rows.map((m, i) => (
          <tr key={m.id} className="cursor-pointer" onClick={() => go({ kind: "metro", id: m.id })}><td className="text-ink-muted tabular-nums">{i + 1}</td><td className="font-medium">{shortMetro(m.name)}<div className="text-[11px] font-normal text-ink-faint">{m.name}</div></td><td className="text-right font-semibold tabular-nums">{m.total}</td><td className="text-right tabular-nums">{m.men}</td><td className="text-right tabular-nums">{m.women}</td><td className="text-right tabular-nums">{fmtNum(m.population)}</td><td className="text-right tabular-nums">{fmtRate(m.perMillion)}{m.total < 3 && <span className="text-flag-red">†</span>}</td><td className="text-right tabular-nums">{m.caps}</td></tr>
        ))}</tbody>
      </table></div>
    </Card>
  );
}

function Cities() {
  const { filtered, mode } = useAtlas();
  const go = useGo();
  const rows = useMemo(() => aggregateCities(filtered, mode), [filtered, mode]);
  return (
    <Card title="Exact cities" subtitle="The city recorded for each development location — e.g. Marietta stays Marietta while also counting toward the Atlanta metro.">
      <div className="max-h-[65vh] overflow-auto"><table className="data">
        <thead><tr><th>#</th><th>City</th><th>Metro</th><th className="text-right">Players</th><th className="text-right">USMNT</th><th className="text-right">USWNT</th><th className="text-right">Caps</th></tr></thead>
        <tbody>{rows.map((c, i) => (
          <tr key={c.id} className="cursor-pointer" onClick={() => go({ kind: "city", id: c.id })}><td className="text-ink-muted tabular-nums">{i + 1}</td><td className="font-medium">{c.name}</td><td className="text-xs text-ink-muted">{shortMetro(c.metro) ?? "Non-metro"}</td><td className="text-right font-semibold tabular-nums">{c.total}</td><td className="text-right tabular-nums">{c.men}</td><td className="text-right tabular-nums">{c.women}</td><td className="text-right tabular-nums">{c.caps}</td></tr>
        ))}</tbody>
      </table></div>
    </Card>
  );
}

function Clubs() {
  const { filtered } = useAtlas();
  const go = useGo();
  const [scope, setScope] = useState<"us" | "all">("us");
  const rows = useMemo(() => aggregateClubs(filtered).filter((c) => c.kind !== "High school" && (scope === "all" || c.country === "United States")), [filtered, scope]);
  return (
    <Card title="Development clubs & academies" subtitle="Systems are recorded as they existed at the time (e.g. a 2012 MLS academy is a Development Academy club, not MLS NEXT). Players can appear for several clubs."
      right={<Segmented size="sm" ariaLabel="Scope" value={scope} onChange={setScope} options={[{ id: "us", label: "U.S." }, { id: "all", label: "All" }]} />}>
      <div className="max-h-[65vh] overflow-auto"><table className="data">
        <thead><tr><th>#</th><th>Club</th><th>City</th><th>State</th><th>Metro</th><th className="text-right">Men</th><th className="text-right">Women</th><th className="text-right">Total</th><th>Development system</th><th>Years represented</th></tr></thead>
        <tbody>{rows.map((c, i) => (
          <tr key={c.id} className="cursor-pointer" onClick={() => go({ kind: "club", id: c.id })}><td className="text-ink-muted tabular-nums">{i + 1}</td><td className="font-medium">{c.name}<div className="text-[11px] font-normal text-ink-faint">{c.kind}</div></td><td>{c.city ?? "—"}</td><td>{c.state ?? (c.country !== "United States" ? c.country : "—")}</td><td className="text-xs text-ink-muted">{shortMetro(c.metro) ?? "—"}</td><td className="text-right tabular-nums">{c.men}</td><td className="text-right tabular-nums">{c.women}</td><td className="text-right font-semibold tabular-nums">{c.total}</td><td className="text-xs">{c.systems.join(", ") || "Not documented"}</td><td className="tabular-nums text-xs">{c.yearsFrom ?? "?"}–{c.yearsTo ?? "?"}</td></tr>
        ))}</tbody>
      </table></div>
    </Card>
  );
}

function Colleges() {
  const { filtered } = useAtlas();
  const go = useGo();
  const rows = useMemo(() => aggregateColleges(filtered), [filtered]);
  return (
    <Card title="College programs" subtitle="Senior internationals who played for each program. Conference shown is the current affiliation.">
      <div className="max-h-[65vh] overflow-auto"><table className="data">
        <thead><tr><th>#</th><th>School</th><th>Division</th><th>Conference</th><th className="text-right">Men</th><th className="text-right">Women</th><th className="text-right">Total</th><th className="text-right">Caps</th></tr></thead>
        <tbody>{rows.map((c, i) => (
          <tr key={c.id} className="cursor-pointer" onClick={() => go({ kind: "college", id: c.id })}><td className="text-ink-muted tabular-nums">{i + 1}</td><td className="font-medium">{c.school}</td><td>{c.division}</td><td className="text-xs text-ink-muted">{c.conference ?? "—"}</td><td className="text-right tabular-nums">{c.men}</td><td className="text-right tabular-nums">{c.women}</td><td className="text-right font-semibold tabular-nums">{c.total}</td><td className="text-right tabular-nums">{c.caps}</td></tr>
        ))}</tbody>
      </table></div>
    </Card>
  );
}
