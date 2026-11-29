import { describe, expect, it } from "vitest";
import { getPlayers, RAW_PLAYERS } from "@/lib/data";
import { validate } from "@/lib/validation";
import { buildSearchIndex, search } from "@/lib/search";
import { playersToCsv } from "@/lib/csv";

const players = getPlayers();

describe("dataset integrity", () => {
  it("every player has at least one senior cap and sources", () => {
    for (const p of players) {
      expect(p.seniorCaps, p.name).toBeGreaterThanOrEqual(1);
      expect(p.sources.length, p.name).toBeGreaterThan(0);
    }
  });
  it("no duplicate players", () => {
    const ids = players.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const keys = players.map((p) => `${p.name.toLowerCase()}|${p.birthDate}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("validator reports no blocking errors on published data", () => {
    const errors = validate(RAW_PLAYERS, players).filter((i) => i.severity === "error");
    expect(errors).toEqual([]);
  });
  it("validator catches a duplicate and an anachronistic system", () => {
    const bad = structuredClone(RAW_PLAYERS.slice(0, 1));
    bad.push({ ...bad[0] });
    bad[0].timeline.push({ stage: "Youth club", name: "X", country: "United States", system: "MLS NEXT", startYear: 2010, endYear: 2012 });
    const checks = new Set(validate(bad, []).filter((i) => i.severity === "error").map((i) => i.check));
    expect(checks.has("duplicate-players")).toBe(true);
    expect(checks.has("system-era")).toBe(true);
  });
  it("both teams are represented", () => {
    expect(players.some((p) => p.nationalTeam === "USMNT")).toBe(true);
    expect(players.some((p) => p.nationalTeam === "USWNT")).toBe(true);
  });
  it("primary development location is not simply birthplace", () => {
    const differ = players.filter((p) => p.birthLocation && p.primaryDevelopment.cityId && p.birthLocation.cityId !== p.primaryDevelopment.cityId);
    expect(differ.length).toBeGreaterThan(5);
  });
});

describe("search", () => {
  const idx = buildSearchIndex(players);
  it("finds players, accent-insensitive", () => {
    expect(search(idx, "pulisic")[0].id).toBe("christian-pulisic");
    expect(search(idx, "sergino")[0].label).toBe("Sergiño Dest");
  });
  it("finds cities, metros, states, clubs, colleges", () => {
    expect(search(idx, "marietta").some((r) => r.kind === "city")).toBe(true);
    expect(search(idx, "atlanta").some((r) => r.kind === "metro")).toBe(true);
    expect(search(idx, "georgia").some((r) => r.kind === "state")).toBe(true);
    expect(search(idx, "scott gallagher").some((r) => r.kind === "club")).toBe(true);
    expect(search(idx, "stanford").some((r) => r.kind === "college")).toBe(true);
    expect(search(idx, "ajax").some((r) => r.kind === "academy")).toBe(true);
  });
});

describe("csv export", () => {
  it("one row per player and escapes commas", () => {
    const csv = playersToCsv(players.slice(0, 3));
    const lines = csv.split("\n");
    expect(lines.length).toBe(4);
    expect(lines[0].startsWith("id,name,team")).toBe(true);
    expect(csv).toContain('"');
  });
});
