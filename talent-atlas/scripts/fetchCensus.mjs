// Reproducible denominator import from U.S. Census Bureau public flat files (no API key).
// Usage: node scripts/fetchCensus.mjs
// Produces:
//   data/population/state-population.json  (total + under-18 for 2000, 2010, 2020 by state)
//   data/metros/metro-population.json      (total population, 2020 base, for every Metropolitan Statistical Area)
import { writeFileSync } from "node:fs";

const BASE = "https://www2.census.gov/programs-surveys/popest/datasets";
const FILES = {
  intercensal: `${BASE}/2000-2010/intercensal/state/st-est00int-agesex.csv`,
  v2023: `${BASE}/2020-2023/state/asrh/sc-est2023-alldata6.csv`,
  cbsa: `${BASE}/2020-2023/metro/totals/cbsa-est2023-alldata.csv`,
};
const accessed = new Date().toISOString().slice(0, 10);

async function csv(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  const text = await res.text();
  const lines = text.trim().split(/\r?\n/);
  const header = splitCsv(lines[0]);
  return lines.slice(1).map((l) => {
    const cells = splitCsv(l);
    return Object.fromEntries(header.map((h, i) => [h, cells[i]]));
  });
}
function splitCsv(line) {
  const out = []; let cur = ""; let q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === "," && !q) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

const states = {};
const slot = (fips, name, year) => {
  states[fips] ??= { name };
  states[fips][year] ??= { total: 0, under18: 0 };
  return states[fips][year];
};

// 2000 (April 1 2000 estimates base) and 2010 (Census 2010 count), single year of age, SEX=0 = both sexes
for (const r of await csv(FILES.intercensal)) {
  if (r.SEX !== "0" || r.STATE === "0" || r.STATE === "00") continue;
  const age = Number(r.AGE);
  if (!Number.isFinite(age) || age > 85) continue; // 85 = 85+, 999 = total row if present
  const fips = r.STATE.padStart(2, "0");
  for (const [year, col] of [["2000", "ESTIMATESBASE2000"], ["2010", "CENSUS2010POP"]]) {
    const s = slot(fips, r.NAME, year);
    const v = Number(r[col]);
    s.total += v;
    if (age < 18) s.under18 += v;
  }
}

// 2020 (April 1 2020 estimates base, Vintage 2023), SEX=0, ORIGIN=0, sum the six race-alone-or-combination-exclusive groups
for (const r of await csv(FILES.v2023)) {
  if (r.SUMLEV !== "040" || r.SEX !== "0" || r.ORIGIN !== "0") continue;
  const age = Number(r.AGE);
  const s = slot(r.STATE.padStart(2, "0"), r.NAME, "2020");
  const v = Number(r.ESTIMATESBASE2020);
  s.total += v;
  if (age < 18) s.under18 += v;
}

writeFileSync("data/population/state-population.json", JSON.stringify({
  meta: {
    id: "census-state-population",
    title: "State resident population and population under 18",
    publisher: "U.S. Census Bureau, Population Estimates Program",
    years: [2000, 2010, 2020],
    methodology: "2000: April 1, 2000 estimates base (st-est00int-agesex). 2010: Census 2010 count (CENSUS2010POP column, st-est00int-agesex). 2020: April 1, 2020 estimates base (sc-est2023-alldata6, ESTIMATESBASE2020). Under-18 = sum of single years of age 0-17, both sexes.",
    limitations: "Estimates bases are derived from, but not identical to, decennial census counts. Puerto Rico is not included.",
    urls: [FILES.intercensal, FILES.v2023],
    accessedDate: accessed,
    status: "Verified",
  },
  states,
}, null, 1));

const metros = {};
for (const r of await csv(FILES.cbsa)) {
  if (r.LSAD !== "Metropolitan Statistical Area") continue;
  metros[r.CBSA] = { name: r.NAME, population2020: Number(r.ESTIMATESBASE2020) };
}
writeFileSync("data/metros/metro-population.json", JSON.stringify({
  meta: {
    id: "census-cbsa-population",
    title: "Metropolitan Statistical Area population (2020 base)",
    publisher: "U.S. Census Bureau, Population Estimates Program",
    years: [2020],
    methodology: "ESTIMATESBASE2020 for rows with LSAD = Metropolitan Statistical Area, July 2023 CBSA delineations.",
    limitations: "Uses current (2023) metro delineations for all eras; under-18 metro population not included in this file.",
    urls: [FILES.cbsa],
    accessedDate: accessed,
    status: "Verified",
  },
  metros,
}, null, 1));
console.log(`states: ${Object.keys(states).length}, metros: ${Object.keys(metros).length}`);
