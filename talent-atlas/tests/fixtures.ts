import type { Player, DevelopmentClassification, Gender } from "@/lib/types";
import { locationFromCity, foreignLocation } from "@/lib/geography";
import { classifyDevelopment, impactWeight } from "@/lib/classifications";

/** Synthetic TEST-ONLY players (never shipped) for exact arithmetic checks. */
export function fake(id: string, o: { gender?: Gender; cls?: DevelopmentClassification; city?: string | null; country?: string; caps?: number; college?: boolean | null; debut?: number; birth?: number; systems?: Player["systems"] } = {}): Player {
  const loc = o.city ? locationFromCity(o.city)! : foreignLocation(null, o.country ?? "Unknown");
  const cls = o.cls ?? "US Developed";
  const detail = classifyDevelopment(null, []);
  return {
    id, name: id, gender: o.gender ?? "Men", nationalTeam: (o.gender ?? "Men") === "Men" ? "USMNT" : "USWNT",
    seniorCaps: o.caps ?? 1, seniorGoals: 0, capsAsOf: null, firstSeniorCapYear: o.debut ?? 2015, lastSeniorCapYear: null, activeInternational: true,
    position: null, positionGroup: "MF", birthDate: null, birthYear: o.birth ?? 1995, birthCity: null, birthState: null, birthCountry: null, birthLocation: null,
    childhoodLocations: [], primaryDevelopment: loc, primaryDevelopmentCity: loc.city, primaryDevelopmentState: loc.state, primaryDevelopmentCountry: loc.country,
    developmentClassification: cls, developmentClassificationReason: "", classificationDetail: { ...detail, classification: cls },
    estimatedUSDevelopmentYears: null, estimatedForeignDevelopmentYears: null, developmentPeriods: [],
    youthClubs: [], youthLeagues: [], highSchool: null, collegePlayed: o.college ?? null,
    colleges: o.college ? [{ collegeId: "unc", school: "UNC", division: "NCAA D1", conference: null, city: null, state: "NC", latitude: null, longitude: null, startYear: null, endYear: null }] : [],
    professionalAcademies: [], developmentTimeline: [], systems: o.systems ?? [], sources: [], confidence: "High", reviewFlags: [], impactWeight: impactWeight(o.caps ?? 1),
  };
}
