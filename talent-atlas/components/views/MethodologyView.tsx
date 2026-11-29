"use client";
import type { ReactNode } from "react";
import { Card } from "../ui/primitives";
import { ViewHeader } from "./common";
import { POPULATION_META, PARTICIPATION_META } from "@/lib/denominators";
import metroPop from "@/data/metros/metro-population.json";
import { ELITE_WEIGHT, FOREIGN_THRESHOLD, MIN_COVERAGE, SYSTEM_ERAS, US_THRESHOLD } from "@/lib/classifications";
import { useAtlas } from "../AtlasProvider";

const H = ({ children }: { children: ReactNode }) => <h3 className="mb-1.5 mt-4 font-display text-[15px] font-semibold first:mt-0">{children}</h3>;
const P = ({ children }: { children: ReactNode }) => <p className="mb-2 text-sm leading-relaxed text-ink-muted">{children}</p>;

export default function MethodologyView() {
  const { all } = useAtlas();
  const metroMeta = (metroPop as { meta: typeof POPULATION_META }).meta;
  const datasets = [
    { name: "Player development records", source: "English Wikipedia articles (exact revision recorded per player) used as a discovery source; each record lists the references Wikipedia cites (U.S. Soccer, clubs, colleges, media).", year: "Revisions dated Oct–Nov 2026", method: "Infobox youth/college/national-team rows and early-life text extracted by scripts/fetchWikipediaFacts.mjs; pathways curated in scripts/curation/players.mjs; caps copied programmatically, never retyped.", limits: "Cited references were not independently re-read for this release and are labelled as such. Wikipedia caps are 'as of' the revision date.", accessed: "2026-11-28", status: "Verified against source revision" },
    { name: POPULATION_META.title, source: `${POPULATION_META.publisher} — ${POPULATION_META.urls.join(", ")}`, year: POPULATION_META.years.join(", "), method: POPULATION_META.methodology, limits: POPULATION_META.limitations, accessed: POPULATION_META.accessedDate ?? "—", status: POPULATION_META.status },
    { name: metroMeta.title, source: `${metroMeta.publisher} — ${metroMeta.urls.join(", ")}`, year: metroMeta.years.join(", "), method: metroMeta.methodology, limits: metroMeta.limitations, accessed: metroMeta.accessedDate ?? "—", status: metroMeta.status },
    { name: PARTICIPATION_META.title, source: "Not loaded", year: "—", method: PARTICIPATION_META.methodology, limits: PARTICIPATION_META.limitations, accessed: "—", status: PARTICIPATION_META.status },
    { name: "State boundaries", source: "us-atlas 3.0.1 (U.S. Census Bureau cartographic boundary files, 1:10,000,000)", year: "2017 vintage boundaries", method: "TopoJSON converted to GeoJSON in the browser.", limits: "Generalized boundaries for display only.", accessed: "Bundled", status: "Verified" },
    { name: "World boundaries", source: "world-atlas 2.0.2 (Natural Earth 1:110m)", year: "Natural Earth v4", method: "Used for the foreign-development map.", limits: "Home nations (England, Scotland…) are drawn on the United Kingdom.", accessed: "Bundled", status: "Verified" },
    { name: "City coordinates & metro assignment", source: "Project geographic registry (data/geo/cities.json); metro codes are 2023 OMB CBSAs checked against the Census metro file", year: "2023 delineations", method: "Approximate city centroids; every city keeps its exact name while rolling up to a metro.", limits: "Coordinates are approximate (~1 km); rural towns have no metro.", accessed: "2026-11-28", status: "Estimated (coordinates)" },
  ];

  return (
    <div>
      <ViewHeader kicker="About the data" title="Methodology, sources and limitations">
        Development pathways are reconstructed from publicly available information. Historical youth club, academy, league, participation, and location records may be incomplete.
      </ViewHeader>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Who is included">
          <P>Only players with at least one official senior international cap for the USMNT or USWNT. Youth-national-team-only players are excluded; the importer refuses any record without a senior United States national-team row.</P>
          <P>This Phase 1 release is a <b>curated sample of {all.length} real players</b> chosen to span eras (1985–2024 debuts), positions and development types. It is not yet the full population of senior internationals, so totals and rankings describe the sample. Later phases expand historical coverage.</P>
          <P>When something cannot be verified the app says <b>“Unknown / Not verified”</b> rather than guessing.</P>
        </Card>

        <Card title="Development classification">
          <P>Classification measures which soccer system <b>developed</b> the player. Birthplace, citizenship, ancestry and race are never inputs.</P>
          <ol className="mb-2 list-decimal space-y-1 pl-5 text-sm text-ink-muted">
            <li>Formative window: the 13 seasons in which the player turns 6 through 18.</li>
            <li>Each season is assigned to the country where the player lived and trained, from documented development periods.</li>
            <li>Seasons at ages 13–18 — the elite-development phase of academies, elite leagues and residency — weigh ×{ELITE_WEIGHT}; ages 6–12 weigh ×1.</li>
            <li>If documented seasons cover less than {Math.round(MIN_COVERAGE * 100)}% of the weighted window → <b>Unknown / Insufficient Evidence</b>.</li>
            <li>Weighted U.S. share ≥ {Math.round(US_THRESHOLD * 100)}% → <b>U.S. Developed</b>; ≤ {Math.round(FOREIGN_THRESHOLD * 100)}% → <b>Foreign Developed</b>; otherwise <b>Mixed Development</b>.</li>
          </ol>
          <P><b>Continuity rule.</b> When a player was born in the U.S., all documented stops are in the U.S., and no source mentions residence abroad, the undocumented early seasons are attributed to the U.S. Those periods are labelled <i>inferred</i>, the player is capped at Medium confidence, and the rule needs at least one documented pre-college stop. With none (e.g. Alexi Lalas, Tierna Davidson in this sample), the player stays Unknown.</P>
          <P>Moves stated as “at age N” begin in birth year + N. A reviewer can override a computed result; the override, reason and computed value are all shown, and the validator lists every override.</P>
        </Card>

        <Card title="Raw production vs talent efficiency">
          <P><b>Raw production</b> counts players by place of primary development: “where do the most national-team players come from?”</P>
          <P><b>Talent efficiency</b> divides by the underlying population: players per 1M residents (÷ total population × 1,000,000), players per 100K youth residents (÷ population under 18 × 100,000), and players per 100K youth soccer participants when a verified participation count exists. These are separate metrics with separate rankings and labels, and they are never blended.</P>
          <P><b>Denominator years.</b> The default uses the April 1, 2020 population base. The era-averaged option weights the 2000, 2010 and 2020 Census figures by when the filtered players were about 12. The weights are the same for every state, so states remain comparable. Players who were 12 before 2000 use 2000 figures, the earliest loaded.</P>
          <P>Rates based on fewer than 3 players are marked as unstable, and the “top efficiency” KPI requires at least 2 players. Efficiency metrics are <b>descriptive, not causal</b>.</P>
        </Card>

        <Card title="Locations and geography">
          <P><b>Primary development location</b> is the U.S. community where the player lived for most formative seasons, which is the base of their youth development. It is not birthplace, and not the address of one club. For mixed players it is the location with the larger weighted share.</P>
          <P>Exact city, state, metro (2023 CBSA), latitude and longitude are stored separately, so Marietta remains Marietta while also counting toward the Atlanta metro. A location documented only at state level (e.g. “raised in southern California”) counts toward the state but is not plotted as a point.</P>
          <P>Map modes: primary development (default), all development stops, youth clubs, professional academies, colleges, birthplaces (comparison only).</P>
        </Card>

        <Card title="Development systems">
          <P>Systems are recorded as they existed at the time and validated against these eras:</P>
          <ul className="mb-2 space-y-0.5 text-sm text-ink-muted">
            {Object.entries(SYSTEM_ERAS).map(([k, v]) => <li key={k}><b className="text-ink">{k}</b>: {v!.from}–{v!.to ?? "present"} — {v!.note}</li>)}
          </ul>
          <P>A player who came through an MLS academy in 2012 is a Development Academy player, not an MLS NEXT product. Categories overlap, so one player can count in several systems.</P>
        </Card>

        <Card title="Impact weighting (analytical model)">
          <P>Raw player count is always the default. The optional impact-weighted measure gives 1–4 caps = 1, 5–24 = 2, 25–49 = 3, 50–99 = 4, 100+ = 5. It separates places that produce several one-cap players from places that produce long-term contributors. It is an analytical model, not an official evaluation.</P>
          <P><b>Not computed:</b> Elite Retention Score. No trustworthy denominator of documented elite youth players per club exists, so no rate is shown.</P>
        </Card>
      </div>

      <Card className="mt-4" title="Datasets">
        <div className="overflow-x-auto">
          <table className="data">
            <thead><tr><th>Dataset</th><th>Source</th><th>Year</th><th>Methodology</th><th>Limitations</th><th>Accessed</th><th>Status</th></tr></thead>
            <tbody>{datasets.map((d) => (
              <tr key={d.name}><td className="font-medium">{d.name}</td><td className="max-w-[260px] break-words text-xs">{d.source}</td><td className="text-xs">{d.year}</td><td className="max-w-[300px] text-xs text-ink-muted">{d.method}</td><td className="max-w-[300px] text-xs text-ink-muted">{d.limits}</td><td className="text-xs">{d.accessed}</td>
                <td><span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${d.status.startsWith("Verified") ? "bg-emerald-50 text-emerald-800" : d.status.startsWith("Estimated") ? "bg-amber-50 text-amber-800" : "bg-rose-50 text-rose-800"}`}>{d.status}</span></td></tr>
            ))}</tbody>
          </table>
        </div>
      </Card>

      <Card className="mt-4" title="Source hierarchy">
        <P>Preferred order: U.S. Soccer → official club biographies → official college athletics biographies → MLS/NWSL/pro-league profiles → FIFA → NCAA → ECNL → MLS NEXT → Development Academy archives → reputable media → historical databases. Wikipedia is a discovery source. Every player profile lists its sources with the publisher and access date. When sources conflict (e.g. Weston McKennie’s years in Germany), the record is flagged for review rather than silently resolved.</P>
      </Card>

      <Card className="mt-4" title="Analytical limitations">
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
          <li>A senior national-team cap is an extremely high bar; this does not measure every professional or elite player.</li>
          <li>Development location does not equal birthplace.</li>
          <li>Players can take part in several development systems; system counts overlap.</li>
          <li>Historical youth league structures changed over time (Development Academy 2007–2020, MLS NEXT 2020–).</li>
          <li>Participation estimates use different methods across organizations; no state-level participation denominator is loaded yet.</li>
          <li>Population size strongly drives raw totals, so raw production must not be read as talent-development efficiency.</li>
          <li>Efficiency metrics are also affected by children moving between states.</li>
          <li>Correlation does not prove that a development system caused a player’s success.</li>
          <li>This Phase 1 sample is curated, so concentration and share statistics describe the sample.</li>
        </ul>
      </Card>

      <Card className="mt-4" title="Reproducible pipeline">
        <ol className="list-decimal space-y-0.5 pl-5 text-sm text-ink-muted">
          <li>Import player and confirm senior cap: <code>scripts/fetchWikipediaFacts.mjs</code>, <code>scripts/importPlayers.mjs</code> (rejects players without a senior U.S. row)</li>
          <li>Gather development sources, youth clubs, systems, colleges and foreign academy history: <code>scripts/curation/*.mjs</code></li>
          <li>Geocode via the registry: <code>data/geo/cities.json</code></li>
          <li>Determine U.S. and foreign development years, then classify: <code>lib/classifications.ts</code> (computed at runtime, never stored)</li>
          <li>Flag uncertain records for manual review: <code>reviewFlags</code>, <code>classificationOverride</code></li>
          <li>Validate: <code>npm run validate</code></li>
          <li>Calculate production and efficiency metrics: <code>lib/analytics.ts</code>, with denominators from <code>scripts/fetchCensus.mjs</code></li>
          <li>Test and publish: <code>npm test</code>, <code>npm run build</code> (static export)</li>
        </ol>
      </Card>
    </div>
  );
}
