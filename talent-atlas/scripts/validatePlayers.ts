// Pipeline step 13: validation. Exits non-zero on any error-severity issue.
// Usage: npm run validate
import { RAW_PLAYERS, getPlayers } from "../lib/data";
import { validate, summarize } from "../lib/validation";

const issues = validate(RAW_PLAYERS, getPlayers());
const table = summarize(issues);
console.log("check".padEnd(36), "error  warn  info");
for (const [check, c] of table) console.log(check.padEnd(36), String(c.error).padStart(5), String(c.warning).padStart(5), String(c.info).padStart(5));
const errors = issues.filter((i) => i.severity === "error");
const verbose = process.argv.includes("--verbose");
for (const i of issues) if (i.severity !== "info" || verbose) console.log(`[${i.severity}] ${i.check} ${i.playerId ?? i.entity ?? ""}: ${i.message}`);
const players = getPlayers();
const by = (c: string) => players.filter((p) => p.developmentClassification === c).length;
console.log(`\n${players.length} players · US ${by("US Developed")} · Mixed ${by("Mixed Development")} · Foreign ${by("Foreign Developed")} · Unknown ${by("Unknown")}`);
if (errors.length) { console.error(`\n${errors.length} error(s)`); process.exit(1); }
console.log("\nValidation passed (no errors).");
