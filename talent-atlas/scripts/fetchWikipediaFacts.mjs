// Pulls infobox facts + early-life text for each player from English Wikipedia (raw wikitext).
// Wikipedia is a DISCOVERY source: each record keeps the exact revision read (permalink) and the
// reference URLs Wikipedia cites for each youth/college row, so claims can be traced to stronger sources.
// Raw wikitext is cached in .cache/wikitext so re-parsing never re-hits the API.
// Output: data/sources/wikipedia-extract.json
// Usage: NODE_USE_ENV_PROXY=1 node scripts/fetchWikipediaFacts.mjs
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";

const titles = JSON.parse(readFileSync("scripts/playerTitles.json", "utf8"));
const UA = { "User-Agent": "us-talent-atlas-research/0.1 (data pipeline)" };
const CACHE = ".cache/wikitext";
mkdirSync(CACHE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function raw(title, depth = 0) {
  const file = `${CACHE}/${encodeURIComponent(title)}.json`;
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  for (let attempt = 0; attempt < 8; attempt++) {
    await sleep(700 + attempt * 8000);
    const res = await fetch(`https://en.wikipedia.org/w/index.php?title=${encodeURIComponent(title)}&action=raw`, { headers: UA });
    if (res.status === 404) return { missing: true };
    if (!res.ok) { process.stdout.write("r"); continue; }
    const wt = await res.text();
    const redirect = wt.match(/^#REDIRECT\s*\[\[([^\]]+)\]\]/i);
    if (redirect && depth < 2) return raw(redirect[1].replace(/ /g, "_"), depth + 1);
    const out = { title: title.replace(/_/g, " "), lastModified: res.headers.get("last-modified"), wt };
    writeFileSync(file, JSON.stringify(out));
    return out;
  }
  return { missing: true, rateLimited: true };
}

/** Batched revision-id lookup (one API call per 50 titles) so each record can cite a permalink. */
async function revids(titlesList) {
  const out = {};
  for (let i = 0; i < titlesList.length; i += 50) {
    const batch = titlesList.slice(i, i + 50);
    for (let attempt = 0; attempt < 8; attempt++) {
      await sleep(2000 + attempt * 15000);
      const t = await (await fetch(`https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=ids|timestamp&format=json&formatversion=2&titles=${encodeURIComponent(batch.join("|"))}`, { headers: UA })).text();
      try {
        const j = JSON.parse(t);
        const norm = Object.fromEntries((j.query.normalized ?? []).map((n) => [n.to, n.from]));
        for (const pg of j.query.pages) if (pg.revisions) out[pg.title] = { revid: pg.revisions[0].revid, timestamp: pg.revisions[0].timestamp };
        break;
      } catch { process.stdout.write("R"); }
    }
  }
  return out;
}

const refUrls = (s) => [...(s ?? "").matchAll(/\|\s*url\s*=\s*([^\s|}]+)/g)].map((m) => m[1]);
const strip = (s) => (s ?? "")
  .replace(/<ref[^>]*\/>/g, "").replace(/<ref[\s\S]*?<\/ref>/g, "")
  .replace(/<!--[\s\S]*?-->/g, "")
  .replace(/\{\{(?:nowrap|small|nobr)\|([^{}]*)\}\}/gi, "$1")
  .replace(/\{\{(?:hlist|flatlist)\|([^{}]*)\}\}/gi, (_, x) => x.split("|").join(", "))
  .replace(/\{\{[^{}]*\}\}/g, "")
  .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1")
  .replace(/'''?/g, "").replace(/<br\s*\/?>/g, "; ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

function infobox(wt) {
  const start = wt.search(/\{\{\s*Infobox (football biography|soccer)/i);
  if (start < 0) return {};
  let depth = 0, i = start;
  for (; i < wt.length; i++) {
    if (wt.startsWith("{{", i)) { depth++; i++; } else if (wt.startsWith("}}", i)) { depth--; i++; if (!depth) break; }
  }
  const body = wt.slice(start + 2, i - 1);
  const fields = {}; let d = 0, cur = ""; const parts = [];
  for (let j = 0; j < body.length; j++) {
    if (body.startsWith("{{", j) || body.startsWith("[[", j)) d++;
    if (body.startsWith("}}", j) || body.startsWith("]]", j)) d--;
    if (body.startsWith("<ref", j)) d += 100; if (body.startsWith("</ref>", j) || (body.startsWith("/>", j) && d >= 100)) d -= 100;
    if (body[j] === "|" && d === 0) { parts.push(cur); cur = ""; } else cur += body[j];
  }
  parts.push(cur);
  for (const p of parts.slice(1)) {
    const k = p.indexOf("=");
    if (k > 0) fields[p.slice(0, k).trim().replace(/_/g, "")] = p.slice(k + 1).trim();
  }
  return fields;
}
function series(f, yearKey, nameKey, extra = []) {
  const out = [];
  for (let n = 1; n < 25; n++) {
    if (!(`${nameKey}${n}` in f)) continue;
    const row = { years: strip(f[`${yearKey}${n}`]), name: strip(f[`${nameKey}${n}`]), refs: refUrls(f[`${nameKey}${n}`] + (f[`${yearKey}${n}`] ?? "")) };
    for (const e of extra) row[e] = strip(f[`${e}${n}`]);
    out.push(row);
  }
  return out;
}
function section(wt, re) {
  const m = wt.match(new RegExp(`\\n==+\\s*(?:${re})[^=\\n]*==+([\\s\\S]*?)(?=\\n==[^=])`, "i"));
  return m ? { text: strip(m[1]).slice(0, 2500), refs: refUrls(m[1]).slice(0, 12) } : null;
}

const out = {};
for (const [team, list] of Object.entries(titles)) {
  for (const title of list) {
    const r = await raw(title);
    if (r.missing) { out[title] = { error: "missing" }; console.log("\nmissing", title); continue; }
    const f = infobox(r.wt);
    out[title] = {
      team, pageTitle: r.title, lastModified: r.lastModified ?? null,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(r.title.replace(/ /g, "_"))}`,
      birthDate: (f.birthdate || "").match(/\|\s*(\d{4})\s*\|\s*(\d{1,2})\s*\|\s*(\d{1,2})/)?.slice(1).map((x) => x.padStart(2, "0")).join("-") ?? null,
      birthPlace: strip(f.birthplace) || null,
      position: strip(f.position) || null,
      youth: series(f, "youthyears", "youthclubs"),
      college: series(f, "collegeyears", "college", ["collegecaps"]),
      national: series(f, "nationalyears", "nationalteam", ["nationalcaps", "nationalgoals"]),
      ntupdate: strip(f.ntupdate) || null,
      earlyLife: section(r.wt, "Early life|Early years|Personal life and early|Youth career|Youth and college|Early career|Youth"),
      college_section: section(r.wt, "College|Collegiate|Amateur"),
      international: section(r.wt, "International career|International"),
    };
    process.stdout.write(".");
  }
}
const revs = await revids(Object.values(out).filter((o) => o.pageTitle).map((o) => o.pageTitle));
for (const o of Object.values(out)) {
  const r = o.pageTitle && revs[o.pageTitle];
  if (r) { o.revid = r.revid; o.revTimestamp = r.timestamp; o.permalink = `https://en.wikipedia.org/w/index.php?title=${encodeURIComponent(o.pageTitle.replace(/ /g, "_"))}&oldid=${r.revid}`; }
}
writeFileSync("data/sources/wikipedia-extract.json", JSON.stringify(out, null, 1));
console.log("\nwrote", Object.keys(out).length);
