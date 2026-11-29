import { describe, expect, it } from "vitest";
import { classifyDevelopment, impactWeight, systemEraViolation, US } from "@/lib/classifications";
import { getPlayers } from "@/lib/data";

describe("development classification", () => {
  it("U.S. developed when the whole window is in the U.S.", () => {
    expect(classifyDevelopment(2000, [{ country: US, startYear: 2006, endYear: 2018 }]).classification).toBe("US Developed");
  });
  it("foreign developed for a U.S.-born player raised abroad (birthplace is not an input)", () => {
    const r = classifyDevelopment(2007, [{ country: US, startYear: 2013, endYear: 2016 }, { country: "Netherlands", startYear: 2017, endYear: 2025 }]);
    expect(r.classification).toBe("Foreign Developed");
    expect(r.estimatedUSDevelopmentYears).toBe(4);
    expect(r.estimatedForeignDevelopmentYears).toBe(9);
  });
  it("U.S. developed for a foreign-born child who moved young", () => {
    expect(classifyDevelopment(1990, [{ country: "Mexico", startYear: 1990, endYear: 1996 }, { country: US, startYear: 1997, endYear: 2008 }]).classification).toBe("US Developed");
  });
  it("mixed when the elite phase is abroad after a U.S. childhood", () => {
    // ages 6–13 in U.S., 14–18 abroad → (7 + 1.5) / (7 + 6×1.5) = 8.5 / 16 = 53%
    const r = classifyDevelopment(2000, [{ country: US, startYear: 2006, endYear: 2013 }, { country: "France", startYear: 2014, endYear: 2018 }]);
    expect(r.classification).toBe("Mixed Development");
    expect(r.usShare).toBeCloseTo(8.5 / 16, 5);
  });
  it("unknown when coverage is insufficient", () => {
    expect(classifyDevelopment(2000, [{ country: US, startYear: 2017, endYear: 2018 }]).classification).toBe("Unknown");
    expect(classifyDevelopment(null, [{ country: US, startYear: 2000, endYear: 2010 }]).classification).toBe("Unknown");
    expect(classifyDevelopment(2000, []).classification).toBe("Unknown");
  });
  it("manual override is applied and disclosed", () => {
    const r = classifyDevelopment(2000, [{ country: US, startYear: 2006, endYear: 2018 }], { classification: "Mixed Development", reason: "test" });
    expect(r.classification).toBe("Mixed Development");
    expect(r.computed).toBe("US Developed");
    expect(r.overridden).toBe(true);
  });
  it("real records: known cases classify as documented", () => {
    const by = new Map(getPlayers().map((p) => [p.id, p.developmentClassification]));
    expect(by.get("lily-yohannes")).toBe("Foreign Developed"); // U.S.-born, Ajax-developed
    expect(by.get("sergino-dest")).toBe("Foreign Developed");
    expect(by.get("timothy-weah")).toBe("Mixed Development");
    expect(by.get("tab-ramos")).toBe("US Developed"); // born in Uruguay, moved at 11
    expect(by.get("alexi-lalas")).toBe("Unknown");
  });
});

describe("impact weighting", () => {
  it("bands", () => {
    expect([1, 4, 5, 24, 25, 49, 50, 99, 100, 354].map(impactWeight)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  });
});

describe("historical league classifications", () => {
  it("flags anachronistic systems", () => {
    expect(systemEraViolation("MLS NEXT", 2012, 2015)).toMatch(/did not exist/);
    expect(systemEraViolation("U.S. Soccer Development Academy", 2021, 2022)).toMatch(/ended/);
    expect(systemEraViolation("U.S. Soccer Development Academy", 2010, 2014)).toBeNull();
    expect(systemEraViolation("MLS NEXT", 2020, 2023)).toBeNull();
  });
  it("no real record uses a system outside its era", () => {
    for (const p of getPlayers()) for (const s of p.developmentTimeline) for (const sys of [s.system, ...s.alsoSystems])
      expect(systemEraViolation(sys, s.startYear, s.endYear), `${p.name} ${s.name}`).toBeNull();
  });
});
