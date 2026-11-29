# Pathways: U.S. National Team Development Atlas

An interactive map and analytics app showing where senior **USMNT** and **USWNT** players were actually *developed*. It classifies players by the soccer system that formed them, never by birthplace or citizenship. It keeps **raw production** ("how many players?") strictly separate from **talent efficiency** ("how many relative to population?").

This folder is a standalone Next.js app inside the `pitchiq` repository.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # vitest: classification, totals, efficiency, filters, search, CSV
npm run validate     # data validation report (exits non-zero on errors)
npm run build        # static export to ./out (no server needed)
```

No API keys are required. The map is drawn with MapLibre GL from bundled U.S. Census state boundaries (`us-atlas`) and Natural Earth land. If you want a vector basemap underneath, set `NEXT_PUBLIC_MAP_STYLE_URL` (see `.env.example`).

## What is in Phase 1

- **83 real senior internationals** (41 USMNT, 42 USWNT), debut years 1985–2024. This is a curated sample spanning eras, positions and all four development classifications. It is not yet every capped player.
- Atlas: a state choropleth that switches to metro bubbles, then clusters, then individual player markers as you zoom. Marker shape encodes gender and fill/border encodes development, so meaning never depends on color alone.
- Map metrics: total, USMNT, USWNT, U.S.-developed, mixed, players per 1M residents, per 100K youth residents, per 100K youth soccer participants, and impact-weighted.
- Map location modes: primary development (default), all stops, youth clubs, pro academies, colleges, birthplaces.
- Views: separate Production and Efficiency rankings (states, regions, metros, cities, clubs, colleges), Men vs Women, Where Developed? (with a world map), Systems & Colleges, Trends, a Sankey pipeline, a player table with CSV export, About the Data, and a live Data Quality report.

## Data provenance

| Data | Source | Status |
|---|---|---|
| Player facts (caps, goals, debut, youth clubs, colleges, early life) | English Wikipedia; the exact revision ID for each player is stored in `data/sources/wikipedia-extract.json` | Extracted by script; caps copied programmatically |
| Development pathways | `scripts/curation/players.mjs`, curated only from that extraction | Conflicts are flagged, not resolved |
| State population and under-18 population (2000, 2010, 2020) | U.S. Census Bureau Population Estimates flat files | Verified |
| Metro (CBSA) population, 2020 | U.S. Census Bureau | Verified |
| Youth soccer participation by state | None loaded | **Incomplete**: the metric shows "No verified denominator" |

Wikipedia is used as a *discovery* source. The references Wikipedia cites (ussoccer.com, clubs, colleges, media) are attached to each player and labelled "not independently re-checked".

## Pipeline

```bash
NODE_USE_ENV_PROXY=1 node scripts/fetchCensus.mjs          # denominators -> data/population, data/metros
NODE_USE_ENV_PROXY=1 node scripts/fetchWikipediaFacts.mjs  # player facts -> data/sources (cached in .cache/)
node scripts/importPlayers.mjs                             # curation + facts -> data/players, data/clubs, data/colleges
npm run validate
```

`NODE_USE_ENV_PROXY=1` is only needed behind an HTTP proxy. The classification is computed at runtime in `lib/classifications.ts` and is never stored in the data files.

## Layout

```
data/        players, clubs, colleges, geo (cities -> CBSA), metros, population, soccer-participation, sources, states
scripts/     fetchCensus, fetchWikipediaFacts, importPlayers, validatePlayers, curation/
lib/         types, classifications, analytics, filtering, denominators, geography, statistics, search, validation, csv
components/  AtlasProvider, MapView, Legend, MapControls, FilterPanel, KpiStrip, DetailPanel, Search, views/*
tests/       vitest suites
```

## Next phases

2. Expand to all senior internationals. Add each player's curated pathway in `scripts/curation/players.mjs` and rerun the importer.
3. Add a documented state-level youth-soccer participation dataset to `data/soccer-participation/state-participation.json`. The UI picks it up automatically, including its status label.
4. Re-check cited references against primary sources, add a lightweight reviewer workflow for `classificationOverride`, and build deeper club analytics.
