"use client";
import { useMemo, type ReactNode } from "react";
import { useAtlas } from "./AtlasProvider";
import { ClassBadge, DevGlyph, KindTag, Stat, TeamBadge } from "./ui/primitives";
import { aggregateCities, aggregateClubs, aggregateColleges, aggregateMetros, aggregateForeignCountries, denominatorContext, EFFICIENCY_MIN_PLAYERS } from "@/lib/analytics";
import { fmtNum, fmtPct, fmtRate } from "@/lib/statistics";
import { CITIES, METROS, shortMetro } from "@/lib/geography";
import { CLASSIFICATION_LABEL, ELITE_WEIGHT } from "@/lib/classifications";
import type { Player } from "@/lib/types";
import { CLUBS, COLLEGES } from "@/lib/data";

export default function DetailPanel() {
  const { selection } = useAtlas();
  if (!selection) return <Overview />;
  switch (selection.kind) {
    case "player": return <PlayerPanel id={selection.id} />;
    case "state": return <StatePanel abbr={selection.id} />;
    case "metro": return <PlacePanel kind="metro" id={selection.id} />;
    case "city": return <PlacePanel kind="city" id={selection.id} />;
    case "club": return <ClubPanel id={selection.id} />;
    case "college": return <CollegePanel id={selection.id} />;
    case "country": return <CountryPanel country={selection.id} />;
    case "list": return <Shell title={selection.title} kicker="Players"><PlayerList ids={selection.ids} /></Shell>;
  }
}

function Shell({ title, kicker, children, right }: { title: ReactNode; kicker: string; children: ReactNode; right?: ReactNode }) {
  const { select } = useAtlas();
  return (
    <div>
      <div className="sticky top-0 z-10 border-b border-paper-line bg-paper-card/95 px-5 py-3 backdrop-blur">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-flag-red">{kicker}</div>
            <h2 className="font-display text-lg font-semibold leading-tight tracking-tight">{title}</h2>
          </div>
          <div className="flex items-center gap-2">{right}<button onClick={() => select(null)} className="rounded-md px-2 py-1 text-xs text-ink-muted hover:bg-paper" aria-label="Close details">✕</button></div>
        </div>
      </div>
      <div className="space-y-5 px-5 py-4">{children}</div>
    </div>
  );
}

function Section({ title, children, hint }: { title: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{title}</h3>
      {children}
      {hint && <p className="mt-1.5 text-[11px] text-ink-faint">{hint}</p>}
    </section>
  );
}

export function PlayerList({ ids }: { ids: string[] }) {
  const { byId, select } = useAtlas();
  const ps = ids.map((id) => byId.get(id)!).filter(Boolean).sort((a, b) => (b.seniorCaps ?? 0) - (a.seniorCaps ?? 0));
  if (!ps.length) return <p className="text-sm text-ink-muted">No players match the current filters.</p>;
  return (
    <ul className="divide-y divide-paper-line rounded-lg border border-paper-line">
      {ps.map((p) => (
        <li key={p.id}>
          <button onClick={() => select({ kind: "player", id: p.id })} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50">
            <DevGlyph c={p.developmentClassification} gender={p.gender} size={14} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{p.name}</span>
              <span className="block truncate text-xs text-ink-muted">{p.nationalTeam} · {p.position ?? "—"} · {p.primaryDevelopment.city ?? p.primaryDevelopment.state ?? p.primaryDevelopment.country}</span>
            </span>
            <span className="text-right text-xs tabular-nums text-ink-muted"><b className="text-ink">{p.seniorCaps ?? "?"}</b> caps</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

// ------------------------------------------------------------- overview (no selection)
function Overview() {
  const { states, filtered, select, denom } = useAtlas();
  const byRaw = [...states].filter((s) => s.total > 0).sort((a, b) => b.total - a.total).slice(0, 8);
  const byEff = [...states].filter((s) => s.total >= EFFICIENCY_MIN_PLAYERS && s.perMillion != null).sort((a, b) => b.perMillion! - a.perMillion!).slice(0, 8);
  const ctx = denominatorContext(filtered, denom);
  const maxR = byRaw[0]?.total ?? 1, maxE = byEff[0]?.perMillion ?? 1;
  return (
    <div className="space-y-5 px-5 py-4">
      <div>
        <div className="text-[10px] font-semibold uppercase tracking-wider text-flag-red">National view</div>
        <h2 className="font-display text-lg font-semibold tracking-tight">Volume is not efficiency</h2>
        <p className="mt-1 text-sm text-ink-muted">Large states lead on raw totals. Per-capita rates can tell a different story. Select a state, metro or player for detail.</p>
      </div>
      <Section title="Raw production · total players">
        <ol className="space-y-1.5">
          {byRaw.map((s, i) => (
            <li key={s.abbr}><button onClick={() => select({ kind: "state", id: s.abbr })} className="grid w-full grid-cols-[18px_1fr_auto] items-center gap-2 text-left text-sm hover:text-flag-blue">
              <span className="text-xs tabular-nums text-ink-faint">{i + 1}</span>
              <span><span className="block">{s.name}</span><span className="mt-0.5 block h-1.5 rounded-full bg-[#2c5db3]" style={{ width: `${(s.total / maxR) * 100}%` }} /></span>
              <span className="tabular-nums font-semibold">{s.total}</span>
            </button></li>
          ))}
        </ol>
      </Section>
      <Section title="Talent efficiency · players per 1M residents" hint={`States with at least ${EFFICIENCY_MIN_PLAYERS} players. ${ctx.label}.`}>
        <ol className="space-y-1.5">
          {byEff.map((s, i) => (
            <li key={s.abbr}><button onClick={() => select({ kind: "state", id: s.abbr })} className="grid w-full grid-cols-[18px_1fr_auto] items-center gap-2 text-left text-sm hover:text-flag-blue">
              <span className="text-xs tabular-nums text-ink-faint">{i + 1}</span>
              <span><span className="block">{s.name} <span className="text-xs text-ink-faint">({s.total})</span></span><span className="mt-0.5 block h-1.5 rounded-full bg-[#c11d39]" style={{ width: `${(s.perMillion! / maxE) * 100}%` }} /></span>
              <span className="tabular-nums font-semibold">{fmtRate(s.perMillion)}</span>
            </button></li>
          ))}
        </ol>
      </Section>
      <p className="rounded-lg bg-paper p-3 text-[11px] leading-relaxed text-ink-muted">
        Development pathways are reconstructed from publicly available information. Historical youth club, academy, league, participation, and location records may be incomplete. This Phase 1 dataset is a curated sample of {filtered.length} filtered players, not the full population of senior internationals.
      </p>
    </div>
  );
}

// ------------------------------------------------------------- player
function PlayerPanel({ id }: { id: string }) {
  const { byId, select, flyTo } = useAtlas();
  const p = byId.get(id);
  if (!p) return null;
  const d = p.classificationDetail;
  return (
    <Shell kicker="Player profile" title={p.name} right={<TeamBadge team={p.nationalTeam} />}>
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Senior caps" value={p.seniorCaps ?? "—"} hint={p.capsAsOf ? `as of ${p.capsAsOf}` : undefined} />
        <Stat label="Goals" value={p.seniorGoals ?? "—"} />
        <Stat label="First cap" value={p.firstSeniorCapYear ?? "—"} hint={p.activeInternational ? "active" : p.lastSeniorCapYear ? `last ${p.lastSeniorCapYear}` : undefined} />
      </div>
      <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-1.5 text-sm">
        <dt className="text-ink-muted">Position</dt><dd>{p.position ?? "Unknown / Not verified"}</dd>
        <dt className="text-ink-muted">Born</dt><dd>{p.birthDate ?? "Unknown"} · {[p.birthCity, p.birthState].filter(Boolean).join(", ") || "Unknown / Not verified"}{p.birthCountry && p.birthCountry !== "United States" ? ` (${p.birthCountry})` : ""}</dd>
        <dt className="text-ink-muted">Developed</dt>
        <dd>
          {p.primaryDevelopment.country === "Unknown" ? <span className="text-ink-muted">Unknown / Not verified</span> : (
            <button className="text-left hover:text-flag-blue" onClick={() => { if (p.primaryDevelopment.longitude != null) flyTo(p.primaryDevelopment.longitude, p.primaryDevelopment.latitude!, 9); }}>
              {[p.primaryDevelopment.city, p.primaryDevelopment.state].filter(Boolean).join(", ")}{p.primaryDevelopment.country !== "United States" ? `${p.primaryDevelopment.city ? ", " : ""}${p.primaryDevelopment.country}` : ""}
              {p.primaryDevelopment.metroName && <span className="block text-xs text-ink-muted">{p.primaryDevelopment.metroName} metro</span>}
            </button>
          )}
        </dd>
      </dl>

      <Section title="Development classification">
        <div className="rounded-lg border border-paper-line p-3">
          <div className="flex flex-wrap items-center gap-2"><ClassBadge c={p.developmentClassification} /><span className="text-xs text-ink-muted">Confidence: <b className="text-ink">{p.confidence}</b></span></div>
          <p className="mt-2 text-sm leading-relaxed">{p.developmentClassificationReason}</p>
          <p className="mt-2 text-xs leading-relaxed text-ink-muted">{d.reason}</p>
          {d.usShare != null && (
            <div className="mt-2">
              <div className="flex h-2 overflow-hidden rounded-full bg-paper" aria-label={`Weighted U.S. share ${Math.round(d.usShare * 100)}%`}>
                <div className="bg-navy-700" style={{ width: `${d.usShare * 100}%` }} />
                <div className="bg-flag-red" style={{ width: `${(1 - d.usShare) * 100}%` }} />
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-ink-faint"><span>U.S. {p.estimatedUSDevelopmentYears} seasons</span><span>2/3 threshold · ages 13–18 ×{ELITE_WEIGHT}</span><span>Abroad {p.estimatedForeignDevelopmentYears}</span></div>
            </div>
          )}
        </div>
        {p.developmentPeriods.length > 0 && (
          <ul className="mt-2 space-y-1 text-xs">
            {p.developmentPeriods.map((per, i) => (
              <li key={i} className="flex gap-2"><span className="w-20 shrink-0 tabular-nums text-ink-muted">{per.startYear}–{per.endYear}</span><span><b>{per.country}</b> — {per.note}{per.basis === "inferred" && <span className="ml-1 rounded bg-amber-50 px-1 text-[10px] text-amber-800">inferred</span>}</span></li>
            ))}
          </ul>
        )}
        {p.reviewFlags.length > 0 && (
          <ul className="mt-2 space-y-1">
            {p.reviewFlags.map((f, i) => <li key={i} className="rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-amber-900">⚑ Review: {f}</li>)}
          </ul>
        )}
      </Section>

      <Section title="Development timeline">
        <ol className="relative ml-2 border-l-2 border-paper-line">
          {p.developmentTimeline.map((s, i) => (
            <li key={i} className="relative pb-3 pl-4">
              <span className={`absolute -left-[7px] top-1 h-3 w-3 rounded-full border-2 border-white ${s.stage === "Senior national team" ? "bg-flag-red" : s.location.country === "United States" ? "bg-navy-700" : s.stage === "Professional" ? "bg-slate-400" : "bg-flag-blue"}`} />
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-faint">{s.stage}{(s.startYear || s.endYear) ? ` · ${s.startYear ?? "?"}–${s.endYear ?? (s.stage === "Senior national team" ? "" : "?")}` : ""}{s.ageStart != null && s.stage !== "Senior national team" ? ` · age ${s.ageStart}${s.ageEnd != null && s.ageEnd !== s.ageStart ? `–${s.ageEnd}` : ""}` : ""}</div>
              <button
                className="text-left text-sm font-medium hover:text-flag-blue"
                onClick={() => s.clubId ? select({ kind: "club", id: s.clubId }) : s.collegeId ? select({ kind: "college", id: s.collegeId }) : undefined}
              >{s.name}</button>
              <div className="text-xs text-ink-muted">
                {s.stage === "Professional" ? "First senior club" : [s.location.city, s.location.state, s.location.country !== "United States" ? s.location.country : null].filter(Boolean).join(", ") || "Location not documented"}
                {s.stage !== "Professional" && s.stage !== "Senior national team" && s.stage !== "College" && <> · {[s.system, ...s.alsoSystems].join(" + ")}</>}
                {s.collegeId && <> · {COLLEGES[s.collegeId]?.division}</>}
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Sources">
        <ul className="space-y-1.5 text-xs">
          {p.sources.map((s, i) => (
            <li key={i} className="flex gap-2">
              <span className="w-5 shrink-0 text-ink-faint">[{i}]</span>
              <span className="min-w-0"><a href={s.url} target="_blank" rel="noreferrer noopener" className="break-words font-medium text-flag-blue hover:underline">{s.publisher}</a><span className="block text-ink-muted">{s.title} · accessed {s.accessedDate}</span></span>
            </li>
          ))}
        </ul>
      </Section>
    </Shell>
  );
}

// ------------------------------------------------------------- state
function StatePanel({ abbr }: { abbr: string }) {
  const { states, filtered, denom, select } = useAtlas();
  const s = states.find((x) => x.abbr === abbr);
  const ctx = denominatorContext(filtered, denom);
  if (!s) return null;
  const eff = states.filter((x) => x.total > 0).length;
  return (
    <Shell kicker={`State · ${s.region}`} title={s.name}>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3">
          <KindTag kind="raw" />
          <div className="mt-1 font-display text-2xl font-semibold tabular-nums">{s.total}</div>
          <div className="text-xs text-ink-muted">players developed</div>
          <div className="mt-1 text-xs"><b>Rank {s.rawRank ?? "—"}</b> of {eff} · {fmtPct(s.shareOfPool, 1)} of pool</div>
        </div>
        <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-3">
          <KindTag kind="efficiency" />
          <div className="mt-1 font-display text-2xl font-semibold tabular-nums">{fmtRate(s.perMillion)}</div>
          <div className="text-xs text-ink-muted">per 1M residents</div>
          <div className="mt-1 text-xs"><b>Rank {s.perMillionRank ?? "—"}</b> of {eff}{s.total > 0 && s.total < 3 ? " · small n" : ""}</div>
        </div>
      </div>
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-sm">
        <dt className="text-ink-muted">USMNT / USWNT</dt><dd className="tabular-nums">{s.men} / {s.women}</dd>
        <dt className="text-ink-muted">U.S. / mixed / foreign / unknown</dt><dd className="tabular-nums">{s.usDeveloped} / {s.mixed} / {s.foreign} / {s.unknown}</dd>
        <dt className="text-ink-muted">Population</dt><dd className="tabular-nums">{fmtNum(s.population == null ? null : Math.round(s.population))}</dd>
        <dt className="text-ink-muted">Population under 18</dt><dd className="tabular-nums">{fmtNum(s.youthPopulation == null ? null : Math.round(s.youthPopulation))}</dd>
        <dt className="text-ink-muted">Youth soccer participants</dt><dd className="text-right text-xs text-ink-muted">{s.participants == null ? `Not available (${s.participantStatus})` : fmtNum(s.participants)}</dd>
        <dt className="text-ink-muted">Players per 1M residents</dt><dd className="tabular-nums">{fmtRate(s.perMillion)} <span className="text-xs text-ink-faint">#{s.perMillionRank ?? "—"}</span></dd>
        <dt className="text-ink-muted">Players per 100K youth</dt><dd className="tabular-nums">{fmtRate(s.perYouth, 3)} <span className="text-xs text-ink-faint">#{s.perYouthRank ?? "—"}</span></dd>
        <dt className="text-ink-muted">Per 100K soccer participants</dt><dd className="text-xs text-ink-muted">{s.perParticipant == null ? "No verified denominator" : fmtRate(s.perParticipant)}</dd>
        <dt className="text-ink-muted">Senior caps produced</dt><dd className="tabular-nums">{s.caps} <span className="text-xs text-ink-faint">({fmtRate(s.capsPerPlayer, 1)}/player)</span></dd>
        <dt className="text-ink-muted">Impact-weighted</dt><dd className="tabular-nums">{s.impact}</dd>
      </dl>
      <p className="text-[11px] text-ink-faint">Denominator: {ctx.label}.</p>
      {s.topMetro && <Section title="Top development metro"><button className="text-sm hover:text-flag-blue" onClick={() => select({ kind: "metro", id: s.topMetro!.cbsa })}>{s.topMetro.name} <span className="text-ink-muted">({s.topMetro.count})</span></button></Section>}
      {s.topClubs.length > 0 && <Section title="Top youth clubs & academies"><ul className="space-y-0.5 text-sm">{s.topClubs.map((c) => <li key={c.id}><button className="hover:text-flag-blue" onClick={() => select({ kind: "club", id: c.id })}>{c.name}</button> <span className="text-ink-muted">({c.count})</span></li>)}</ul></Section>}
      {s.topColleges.length > 0 && <Section title="Top colleges (of players developed here)"><ul className="space-y-0.5 text-sm">{s.topColleges.map((c) => <li key={c.id}><button className="hover:text-flag-blue" onClick={() => select({ kind: "college", id: c.id })}>{c.name}</button> <span className="text-ink-muted">({c.count})</span></li>)}</ul></Section>}
      <Section title="Players"><PlayerList ids={s.playerIds} /></Section>
    </Shell>
  );
}

// ------------------------------------------------------------- metro / city
function PlacePanel({ kind, id }: { kind: "metro" | "city"; id: string }) {
  const { filtered, mode } = useAtlas();
  const rows = useMemo(() => (kind === "metro" ? aggregateMetros(filtered, mode) : aggregateCities(filtered, mode)), [filtered, mode, kind]);
  const r = rows.find((x) => x.id === id);
  const title = kind === "metro" ? METROS[id]?.name ?? id : CITIES[id] ? `${CITIES[id].name}, ${CITIES[id].state}` : id;
  return (
    <Shell kicker={kind === "metro" ? "Metro area (CBSA)" : "City"} title={title}>
      {!r ? <p className="text-sm text-ink-muted">No filtered players at this location.</p> : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Stat label="Players" value={r.total} />
            <Stat label="USMNT" value={r.men} />
            <Stat label="USWNT" value={r.women} />
          </div>
          {kind === "metro" && <p className="text-sm"><KindTag kind="efficiency" /> <b className="tabular-nums">{fmtRate(r.perMillion)}</b> players per 1M residents <span className="text-xs text-ink-faint">(2020 metro population {fmtNum(r.population)})</span></p>}
          {kind === "city" && r.metro && <p className="text-sm text-ink-muted">Part of the {shortMetro(r.metro)} metro ({r.metro}).</p>}
          <Section title="Players"><PlayerList ids={r.playerIds} /></Section>
        </>
      )}
    </Shell>
  );
}

// ------------------------------------------------------------- club / college / country
function ClubPanel({ id }: { id: string }) {
  const { filtered } = useAtlas();
  const c = useMemo(() => aggregateClubs(filtered).find((x) => x.id === id), [filtered, id]);
  const rec = CLUBS[id];
  return (
    <Shell kicker={rec?.kind ?? "Club"} title={rec?.name ?? id}>
      <p className="text-sm text-ink-muted">{rec?.cityId ? `${CITIES[rec.cityId].name}, ${CITIES[rec.cityId].state}` : rec?.city ? `${rec.city}, ${rec.country}` : "Location not documented"}{rec?.notes ? ` — ${rec.notes}` : ""}</p>
      {!c ? <p className="text-sm text-ink-muted">No filtered players.</p> : (
        <>
          <div className="grid grid-cols-3 gap-3"><Stat label="Players" value={c.total} /><Stat label="Men" value={c.men} /><Stat label="Women" value={c.women} /></div>
          <dl className="grid grid-cols-[130px_1fr] gap-y-1 text-sm">
            <dt className="text-ink-muted">Systems (as played)</dt><dd>{c.systems.join(", ") || "Not documented"}</dd>
            <dt className="text-ink-muted">Years represented</dt><dd className="tabular-nums">{c.yearsFrom ?? "?"}–{c.yearsTo ?? "?"}</dd>
            <dt className="text-ink-muted">Senior caps</dt><dd className="tabular-nums">{c.caps}</dd>
          </dl>
          <Section title="Players"><PlayerList ids={c.playerIds} /></Section>
        </>
      )}
    </Shell>
  );
}

function CollegePanel({ id }: { id: string }) {
  const { filtered } = useAtlas();
  const c = useMemo(() => aggregateColleges(filtered).find((x) => x.id === id), [filtered, id]);
  const rec = COLLEGES[id];
  return (
    <Shell kicker={`College · ${rec?.division ?? ""}`} title={rec?.school ?? id}>
      <p className="text-sm text-ink-muted">{rec?.conference ? `${rec.conference} (current conference)` : "Conference not recorded"} · {rec?.cityId ? `${CITIES[rec.cityId].name}, ${CITIES[rec.cityId].state}` : ""}</p>
      {!c ? <p className="text-sm text-ink-muted">No filtered players.</p> : (
        <>
          <div className="grid grid-cols-3 gap-3"><Stat label="Players" value={c.total} /><Stat label="Men" value={c.men} /><Stat label="Women" value={c.women} /></div>
          <Section title="Players"><PlayerList ids={c.playerIds} /></Section>
        </>
      )}
    </Shell>
  );
}

function CountryPanel({ country }: { country: string }) {
  const { filtered } = useAtlas();
  const c = useMemo(() => aggregateForeignCountries(filtered).find((x) => x.country === country), [filtered, country]);
  return (
    <Shell kicker="Development country" title={country}>
      {!c ? <p className="text-sm text-ink-muted">No filtered players.</p> : (
        <>
          <div className="grid grid-cols-3 gap-3"><Stat label="Players" value={c.total} /><Stat label="Foreign dev." value={c.foreign} /><Stat label="Mixed" value={c.mixed} /></div>
          <Section title="Players"><PlayerList ids={c.playerIds} /></Section>
        </>
      )}
    </Shell>
  );
}

export type { Player };
void CLASSIFICATION_LABEL;
