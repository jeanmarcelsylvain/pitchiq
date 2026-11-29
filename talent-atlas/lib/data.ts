import usmnt from "@/data/players/usmnt.json";
import uswnt from "@/data/players/uswnt.json";
import clubsJson from "@/data/clubs/clubs.json";
import collegesJson from "@/data/colleges/colleges.json";
import type {
  Academy, ClubRecord, College, CollegeRecord, DevelopmentLocation, DevelopmentStop, LeagueSystem, Player, RawPlayer, YouthClub,
} from "./types";
import { classifyDevelopment, impactWeight, US } from "./classifications";
import { CITIES, foreignLocation, locationFromCity } from "./geography";

export const CLUBS = clubsJson as unknown as Record<string, ClubRecord>;
export const COLLEGES = collegesJson as unknown as Record<string, CollegeRecord>;
export const RAW_PLAYERS: RawPlayer[] = [...(usmnt as unknown as RawPlayer[]), ...(uswnt as unknown as RawPlayer[])];

const YOUTH_STAGES = new Set(["Youth club", "High school", "National residency"]);

function stopLocation(s: { cityId?: string; city?: string; country: string }): DevelopmentLocation {
  return (s.cityId && locationFromCity(s.cityId)) || foreignLocation(s.city ?? null, s.country);
}

export function buildPlayer(r: RawPlayer): Player {
  const birthYear = r.birthDate ? Number(r.birthDate.slice(0, 4)) : null;
  const age = (y: number | null) => (y != null && birthYear != null ? y - birthYear : null);
  const cls = classifyDevelopment(birthYear, r.developmentPeriods, r.classificationOverride);

  const timeline: DevelopmentStop[] = r.timeline.map((s) => ({
    stage: s.stage, name: s.name, clubId: s.clubId, collegeId: s.collegeId,
    location: stopLocation(s), system: s.system, alsoSystems: s.alsoSystems ?? [],
    startYear: s.startYear, endYear: s.endYear, ageStart: age(s.startYear), ageEnd: age(s.endYear),
    sourceIdx: s.sources,
  }));

  const youthClubs: YouthClub[] = timeline
    .filter((s) => s.stage === "Youth club" && s.clubId)
    .map((s) => ({
      clubId: s.clubId!, club: s.name, city: s.location.city, state: s.location.state, country: s.location.country,
      latitude: s.location.latitude, longitude: s.location.longitude, startYear: s.startYear, endYear: s.endYear, league: s.system,
    }));

  const academies: Academy[] = timeline
    .filter((s) => s.stage === "Professional academy" && s.clubId)
    .map((s) => ({
      clubId: s.clubId!, name: s.name, country: s.location.country, city: s.location.city, state: s.location.state,
      startYear: s.startYear, endYear: s.endYear, league: s.system,
    }));

  const colleges: College[] = timeline
    .filter((s) => s.stage === "College" && s.collegeId)
    .map((s) => {
      const c = COLLEGES[s.collegeId!];
      return {
        collegeId: s.collegeId!, school: c?.school ?? s.name, division: c?.division ?? "Other", conference: c?.conference ?? null,
        city: s.location.city, state: s.location.state, latitude: s.location.latitude, longitude: s.location.longitude,
        startYear: s.startYear, endYear: s.endYear,
      };
    });

  const primary: DevelopmentLocation = r.primaryDevelopmentCityId
    ? locationFromCity(r.primaryDevelopmentCityId)!
    : r.primaryDevelopmentState
      ? { ...foreignLocation(null, US), state: r.primaryDevelopmentState }
      : foreignLocation(r.primaryDevelopmentForeign?.city ?? null, r.primaryDevelopmentForeign?.country ?? "Unknown");

  const childhood: DevelopmentLocation[] = [];
  const seen = new Set<string>();
  for (const s of timeline) {
    if (!YOUTH_STAGES.has(s.stage) && s.stage !== "Professional academy") continue;
    const k = s.location.cityId ?? `${s.location.city}|${s.location.country}`;
    if (!seen.has(k)) { seen.add(k); childhood.push(s.location); }
  }

  // Pathway systems (overlapping by design). College and pro stops are tracked separately.
  const systems = [...new Set(timeline
    .filter((s) => s.stage !== "Professional" && s.stage !== "Senior national team" && s.stage !== "College")
    .flatMap((s) => [s.system, ...s.alsoSystems]))]
    .filter((x) => x !== "Unknown" && x !== "Other") as LeagueSystem[];

  const birthLocation = r.birthCityId ? locationFromCity(r.birthCityId) : null;
  return {
    id: r.id, name: r.name,
    gender: r.nationalTeam === "USMNT" ? "Men" : "Women",
    nationalTeam: r.nationalTeam,
    seniorCaps: r.seniorCaps, seniorGoals: r.seniorGoals, capsAsOf: r.capsAsOf,
    firstSeniorCapYear: r.firstSeniorCapYear, lastSeniorCapYear: r.lastSeniorCapYear,
    activeInternational: r.activeInternational,
    position: r.position, positionGroup: r.positionGroup,
    birthDate: r.birthDate, birthYear,
    birthCity: birthLocation?.city ?? r.birthPlaceText, birthState: birthLocation?.state ?? null, birthCountry: r.birthCountry,
    birthLocation,
    childhoodLocations: childhood,
    primaryDevelopment: primary,
    primaryDevelopmentCity: primary.city, primaryDevelopmentState: primary.state, primaryDevelopmentCountry: primary.country,
    developmentClassification: cls.classification,
    developmentClassificationReason: r.classificationNote,
    classificationDetail: cls,
    estimatedUSDevelopmentYears: cls.estimatedUSDevelopmentYears,
    estimatedForeignDevelopmentYears: cls.estimatedForeignDevelopmentYears,
    developmentPeriods: r.developmentPeriods,
    youthClubs,
    youthLeagues: [...new Set(youthClubs.map((y) => y.league))],
    highSchool: r.highSchool ?? timeline.find((s) => s.stage === "High school")?.name ?? null,
    collegePlayed: r.collegePlayed,
    colleges,
    professionalAcademies: academies,
    developmentTimeline: timeline,
    systems,
    sources: r.sources,
    confidence: r.confidence,
    reviewFlags: r.reviewFlags ?? [],
    impactWeight: impactWeight(r.seniorCaps),
  };
}

let cache: Player[] | null = null;
export function getPlayers(): Player[] {
  if (!cache) cache = RAW_PLAYERS.map(buildPlayer).sort((a, b) => a.name.localeCompare(b.name));
  return cache;
}

export { CITIES, US };
