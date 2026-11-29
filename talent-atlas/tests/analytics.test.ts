import { describe, expect, it } from "vitest";
import { fake } from "./fixtures";
import { aggregateMetros, aggregateStates, denominatorFor, denominatorContext, kpis, teamProfile } from "@/lib/analytics";
import { applyFilters, DEFAULT_FILTERS } from "@/lib/filtering";
import { DENOMINATORS } from "@/lib/denominators";
import { rankBy, ratePer, topNShare } from "@/lib/statistics";

const ps = [
  fake("a", { city: "marietta-ga" }),
  fake("b", { city: "atlanta-ga", gender: "Women", caps: 120 }),
  fake("c", { city: "los-angeles-ca", cls: "Mixed Development", college: true }),
  fake("d", { country: "Germany", cls: "Foreign Developed", college: false }),
  fake("e", { city: "frisco-tx", gender: "Women", cls: "Unknown", college: true }),
];

describe("state & metro totals", () => {
  const states = aggregateStates(ps, "primary");
  const get = (a: string) => states.find((s) => s.abbr === a)!;
  it("counts by primary development state", () => {
    expect(get("GA").total).toBe(2);
    expect(get("CA").total).toBe(1);
    expect(get("TX").total).toBe(1);
    expect(states.reduce((a, s) => a + s.total, 0)).toBe(4); // foreign-developed player is not on a state
  });
  it("splits by team and classification", () => {
    expect(get("GA").men).toBe(1);
    expect(get("GA").women).toBe(1);
    expect(get("CA").mixed).toBe(1);
  });
  it("share of pool uses all filtered players as denominator", () => {
    expect(get("GA").shareOfPool).toBeCloseTo(2 / 5);
  });
  it("metro keeps exact cities but rolls them into the CBSA", () => {
    const atl = aggregateMetros(ps).find((m) => m.id === "12060")!;
    expect(atl.total).toBe(2);
    expect(atl.name).toMatch(/Atlanta/);
  });
  it("raw rank ties share a rank", () => {
    expect(get("GA").rawRank).toBe(1);
    expect(get("CA").rawRank).toBe(2);
    expect(get("TX").rawRank).toBe(2);
  });
});

describe("efficiency metrics", () => {
  const states = aggregateStates(ps, "primary");
  const ga = states.find((s) => s.abbr === "GA")!;
  const pop = DENOMINATORS.states.GA.population["2020"]!;
  it("players per 1M residents", () => expect(ga.perMillion).toBeCloseTo((2 / pop.total) * 1e6, 8));
  it("players per 100K youth residents", () => expect(ga.perYouth).toBeCloseTo((2 / pop.under18) * 1e5, 8));
  it("participation efficiency is null without a verified denominator", () => expect(ga.perParticipant).toBeNull());
  it("ratePer guards bad denominators", () => {
    expect(ratePer(1, 0, 1e6)).toBeNull();
    expect(ratePer(1, null, 1e6)).toBeNull();
    expect(ratePer(3, 1_500_000, 1e6)).toBeCloseTo(2);
  });
  it("era-averaged denominator weights are identical across states and sum to 1", () => {
    const ctx = denominatorContext([fake("x", { birth: 1985 }), fake("y", { birth: 1995 }), fake("z", { birth: 2005 })], "era");
    expect(Object.values(ctx.weights).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    const ca = DENOMINATORS.states.CA.population;
    expect(denominatorFor("CA", ctx, "total")).toBeCloseTo((ca["2000"]!.total + ca["2010"]!.total + ca["2020"]!.total) / 3);
  });
  it("denominators are loaded for all 50 states + DC", () => {
    expect(Object.values(DENOMINATORS.states).filter((d) => d.population["2020"]).length).toBe(51);
  });
});

describe("percentages use the filtered denominator", () => {
  it("team profile shares", () => {
    const t = teamProfile(ps);
    expect(t.classificationShare["US Developed"]).toBeCloseTo(2 / 5);
    expect(t.classificationShare["Mixed Development"]).toBeCloseTo(1 / 5);
    expect(t.classificationShare["Foreign Developed"]).toBeCloseTo(1 / 5);
    expect(t.collegeShare).toBeCloseTo(2 / 3); // only players with known college status
  });
  it("gender filtering changes the denominator", () => {
    const women = applyFilters(ps, { ...DEFAULT_FILTERS, team: "USWNT" });
    expect(women.map((p) => p.id)).toEqual(["b", "e"]);
    const k = kpis(women, aggregateStates(women, "primary"));
    expect(k.usShare).toBeCloseTo(1 / 2);
    expect(k.total).toBe(2);
  });
  it("min caps and development filters", () => {
    expect(applyFilters(ps, { ...DEFAULT_FILTERS, minCaps: 100 }).map((p) => p.id)).toEqual(["b"]);
    expect(applyFilters(ps, { ...DEFAULT_FILTERS, development: "Foreign Developed" }).map((p) => p.id)).toEqual(["d"]);
    expect(applyFilters(ps, { ...DEFAULT_FILTERS, metro: "12060" })).toHaveLength(2);
  });
});

describe("statistics", () => {
  it("topNShare", () => expect(topNShare([5, 3, 1, 1], 2)).toBeCloseTo(0.8));
  it("rankBy nulls are unranked", () => {
    const rows = [{ v: 2 }, { v: null }, { v: 5 }];
    const r = rankBy(rows, (x) => x.v);
    expect(r.get(rows[2])).toBe(1);
    expect(r.get(rows[1])).toBeNull();
  });
});
