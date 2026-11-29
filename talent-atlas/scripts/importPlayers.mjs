// Pipeline steps 1–11: import → confirm senior cap → attach sources → record stops/systems/colleges
// → geocode (via registry) → development periods. Classification itself (step 11) is computed at
// runtime by lib/classifications.ts so the rule is never duplicated in data.
// Inputs:  data/sources/wikipedia-extract.json, .cache/wikitext/*, scripts/curation/*.mjs
// Outputs: data/players/usmnt.json, data/players/uswnt.json, data/clubs/clubs.json, data/colleges/colleges.json
// Usage:   node scripts/importPlayers.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { PLAYERS } from "./curation/players.mjs";
import { CLUBS, COLLEGES } from "./curation/registry.mjs";

const extract = JSON.parse(readFileSync("data/sources/wikipedia-extract.json", "utf8"));
const cities = JSON.parse(readFileSync("data/geo/cities.json", "utf8"));
const ACCESSED = "2026-11-28";
const US = "United States";

const SYSTEM = {
  DA: "U.S. Soccer Development Academy", MN: "MLS NEXT", EC: "ECNL", GA: "Girls Academy", USYS: "US Youth Soccer",
  NPL: "NPL", AYSO: "AYSO", LR: "Local/Regional", PA: "Professional Academy", FA: "Foreign Academy",
  RES: "U.S. Soccer U-17 Residency", HS: "High School", OT: "Other", UN: "Unknown",
};
const STAGE = { Y: "Youth club", H: "High school", R: "National residency", A: "Professional academy", C: "College", P: "Professional" };
const KIND = { Y: "Youth club", A: "Professional academy", H: "High school", R: "National residency" };

const fail = (m) => { console.error("✗", m); process.exitCode = 1; };

// ---- registries
const clubs = {};
for (const [id, [name, kind, city, notes]] of Object.entries(CLUBS)) {
  const rec = { name, kind: KIND[kind] };
  if (Array.isArray(city)) { rec.city = city[0]; rec.country = city[1]; rec.cityId = null; }
  else { rec.cityId = city; rec.country = US; if (city && !cities[city]) fail(`club ${id}: unknown city ${city}`); }
  if (notes) rec.notes = notes;
  clubs[id] = rec;
}
const colleges = {};
for (const [id, [school, division, conference, cityId]] of Object.entries(COLLEGES)) {
  if (!cities[cityId]) fail(`college ${id}: unknown city ${cityId}`);
  colleges[id] = { school, division, conference, cityId };
}

// ---- helpers
function positionGroup(pos) {
  const p = (pos ?? "").toLowerCase();
  const first = p.split(/[,/;]/)[0];
  const test = (s) => (/goal/.test(s) ? "GK" : /back|defend|centre-back|center-back/.test(s) ? "DF" : /mid/.test(s) ? "MF" : /forward|striker|wing/.test(s) ? "FW" : null);
  return test(first) ?? test(p);
}
function cleanPosition(pos) {
  if (!pos) return null;
  const parts = pos.split(/,\s*/).map((s) => s.replace(/^.*#/, "").replace(/\(association football\)/i, "").trim()).filter(Boolean);
  const seen = []; for (const x of parts) if (!seen.some((y) => y.toLowerCase() === x.toLowerCase())) seen.push(x);
  return seen.map((s, i) => (i === 0 ? s[0].toUpperCase() + s.slice(1) : s.toLowerCase())).join(", ");
}
const yearsOf = (s) => {
  const m = (s ?? "").match(/(\d{4})?\s*[–-]\s*(\d{4})?/);
  if (!m) { const y = (s ?? "").match(/\d{4}/); return y ? [Number(y[0]), Number(y[0])] : [null, null]; }
  return [m[1] ? Number(m[1]) : null, m[2] ? Number(m[2]) : null];
};
function tierFor(url) {
  const h = (() => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } })();
  if (/ussoccer\.com/.test(h)) return [1, "U.S. Soccer"];
  if (/(gostanford|goheels|virginiasports|uwbadgers|gatorzone|gozips|fairfieldstags|gomuhawks|ucfknights|godutchmen|goredfoxes|tarheelblue)/.test(h)) return [3, h];
  if (/(fulhamfc|lafc|lagalaxy|timbers|orlandocitysc|asmonaco|chelseafc|houstondynamo|stokecityfc|bundesliga|dfb\.de)/.test(h)) return [2, h];
  if (/(mlssoccer|nwslsoccer|uslsoccer)/.test(h)) return [4, h];
  if (/fifa\.com|fifadata/.test(h)) return [5, h];
  if (/ncaa\.org/.test(h)) return [6, h];
  if (/(usyouthsoccer|ussda|demosphere|epysa|washingtonyouthsoccer|ayso)/.test(h)) return [9, h];
  return [10, h];
}
function seniorDebutClub(title) {
  const f = `.cache/wikitext/${encodeURIComponent(title)}.json`;
  if (!existsSync(f)) return null;
  const wt = JSON.parse(readFileSync(f, "utf8")).wt;
  const y = wt.match(/\|\s*years1\s*=\s*([^\n|]*)/)?.[1];
  const c = wt.match(/\|\s*clubs1\s*=\s*([^\n]*)/)?.[1];
  if (!c) return null;
  const name = c.replace(/<ref[\s\S]*$/, "").replace(/\{\{[^{}]*\}\}/g, "").replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1").replace(/'''?/g, "").replace(/→/g, "").replace(/\(loan\)/i, "").trim();
  return { name, years: yearsOf(y) };
}

const out = { USMNT: [], USWNT: [] };
const ids = new Set();
for (const c of PLAYERS) {
  const x = extract[c.t];
  if (!x || x.error) { fail(`${c.t}: missing from extraction`); continue; }
  const us = x.national.filter((n) => /^United States$/i.test(n.name.trim()));
  if (!us.length) { fail(`${c.t}: no senior United States national-team row — not eligible`); continue; }
  const caps = us.reduce((a, n) => a + (Number(n.nationalcaps) || 0), 0);
  const goals = us.reduce((a, n) => a + (Number(n.nationalgoals) || 0), 0);
  if (caps < 1) { fail(`${c.t}: fewer than 1 senior cap`); continue; }
  const [firstCap, lastCap] = yearsOf(us[0].years);
  const name = c.name ?? x.pageTitle.replace(/\s*\(.*\)\s*$/, "");
  const id = name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\(.*\)/, "").trim().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
  if (ids.has(id)) fail(`duplicate id ${id}`);
  ids.add(id);

  const timeline = c.stops.map(([stage, ref, sys, start, end, also]) => {
    const s = { stage: STAGE[stage], name: "", country: US, system: stage === "C" ? "Other" : SYSTEM[sys] ?? "Unknown", startYear: start, endYear: end };
    if (stage === "C") {
      const col = colleges[ref]; if (!col) fail(`${c.t}: unknown college ${ref}`);
      Object.assign(s, { name: col?.school ?? ref, collegeId: ref, cityId: col?.cityId });
    } else {
      const cl = clubs[ref]; if (!cl) fail(`${c.t}: unknown club ${ref}`);
      Object.assign(s, { name: cl?.name ?? ref, clubId: ref, country: cl?.country ?? US });
      if (cl?.cityId) s.cityId = cl.cityId; else if (cl?.city) s.city = cl.city;
    }
    if (also) s.alsoSystems = also.map((a) => SYSTEM[a]);
    s.sources = [0];
    return s;
  });
  const pro = seniorDebutClub(c.t);
  if (pro?.name) timeline.push({ stage: "Professional", name: pro.name, country: "Unknown", system: "Other", startYear: pro.years[0], endYear: null, sources: [0] });
  timeline.push({ stage: "Senior national team", name: x.team, country: US, system: "Other", startYear: firstCap, endYear: lastCap, sources: [0] });

  const refs = [...new Set([...x.youth.flatMap((y) => y.refs), ...x.college.flatMap((y) => y.refs), ...(x.earlyLife?.refs ?? []), ...(x.college_section?.refs ?? [])])]
    .filter((u) => /^https?:/.test(u) && !/archive\.org|wikipedia\.org|youtube\.com|books\.google/.test(u)).slice(0, 6);
  const sources = [
    { title: `Wikipedia: ${x.pageTitle} (revision ${x.revid})`, url: x.permalink ?? x.url, publisher: "Wikipedia (discovery source)", accessedDate: ACCESSED, tier: 12 },
    ...refs.map((u) => { const [tier, pub] = tierFor(u); return { title: `Reference cited by the Wikipedia article (not independently re-checked)`, url: u, publisher: pub, accessedDate: ACCESSED, tier }; }),
  ].sort((a, b) => a.tier - b.tier);
  // keep Wikipedia at index 0 so stop.sources [0] stays valid
  const wiki = sources.find((s) => s.tier === 12);
  const ordered = [wiki, ...sources.filter((s) => s !== wiki)];

  const hasInferred = c.periods.some((p) => p[3] === "i");
  const flags = [...(c.flags ?? [])];
  if (hasInferred) flags.push("Some formative seasons are attributed by continuity (born in the U.S., all documented stops in the U.S., no residence abroad documented).");
  const confidence = c.periods.length === 0 ? "Low" : (c.flags?.length || hasInferred) ? "Medium" : "High";

  const birthCountry = (() => {
    const bp = x.birthPlace ?? "";
    if (/U\.?S\.?|United States|US$/.test(bp) || /California|Santa Clarita/.test(bp)) return US;
    const last = bp.split(",").pop().trim();
    return last === "West Germany" ? "Germany" : last || null;
  })();

  const rec = {
    id, name, nationalTeam: x.team,
    position: cleanPosition(x.position), positionGroup: positionGroup(x.position),
    birthDate: x.birthDate, birthCityId: c.birthCity ?? null, birthPlaceText: x.birthPlace, birthCountry,
    seniorCaps: caps, seniorGoals: goals, capsAsOf: x.revTimestamp?.slice(0, 10) ?? null,
    firstSeniorCapYear: firstCap, lastSeniorCapYear: lastCap, activeInternational: lastCap == null,
    primaryDevelopmentCityId: typeof c.primary === "string" ? c.primary : null,
    primaryDevelopmentForeign: Array.isArray(c.primary) ? { city: c.primary[0], country: c.primary[1] } : null,
    primaryDevelopmentState: c.primary && !Array.isArray(c.primary) && typeof c.primary === "object" ? c.primary.state : null,
    developmentPeriods: c.periods.map(([country, startYear, endYear, basis, note]) => ({ country, startYear, endYear, basis: basis === "i" ? "inferred" : "documented", note })),
    timeline,
    collegePlayed: c.college ?? (timeline.some((s) => s.stage === "College") ? true : null),
    classificationNote: c.note,
    classificationOverride: c.override ?? null,
    confidence, reviewFlags: flags, sources: ordered,
  };
  out[x.team].push(rec);
}
writeFileSync("data/players/usmnt.json", JSON.stringify(out.USMNT, null, 1));
writeFileSync("data/players/uswnt.json", JSON.stringify(out.USWNT, null, 1));
writeFileSync("data/clubs/clubs.json", JSON.stringify(clubs, null, 1));
writeFileSync("data/colleges/colleges.json", JSON.stringify(colleges, null, 1));
console.log(`USMNT ${out.USMNT.length}, USWNT ${out.USWNT.length}, clubs ${Object.keys(clubs).length}, colleges ${Object.keys(colleges).length}`);
