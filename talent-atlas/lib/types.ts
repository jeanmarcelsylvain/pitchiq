// Core domain model for the U.S. National Team Development Atlas.
// Raw (authored) records live in /data; lib/data.ts denormalizes them into `Player`.

export type Gender = "Men" | "Women";
export type NationalTeam = "USMNT" | "USWNT";
export type DevelopmentClassification = "US Developed" | "Mixed Development" | "Foreign Developed" | "Unknown";
export type Confidence = "High" | "Medium" | "Low";
export type DataStatus = "Verified" | "Estimated" | "Incomplete";

export type LeagueSystem =
  | "ECNL"
  | "MLS NEXT"
  | "U.S. Soccer Development Academy"
  | "Girls Academy"
  | "US Youth Soccer"
  | "NPL"
  | "AYSO"
  | "High School"
  | "Local/Regional"
  | "Professional Academy"
  | "Foreign Academy"
  | "U.S. Soccer U-17 Residency"
  | "Other"
  | "Unknown";

export type CollegeDivision = "NCAA D1" | "NCAA D2" | "NCAA D3" | "NAIA" | "NJCAA" | "Other";

export type Stage =
  | "Youth club"
  | "High school"
  | "National residency"
  | "Professional academy"
  | "College"
  | "Professional"
  | "Senior national team";

export interface Source {
  title: string;
  url: string;
  publisher: string;
  accessedDate: string;
  /** Source tier, 1 = U.S. Soccer ... 11 = historical database (see methodology). */
  tier?: number;
}

/** A place a player trained. City-level points reference the geographic registry by id. */
export interface DevelopmentLocation {
  cityId: string | null;
  city: string | null;
  state: string | null;
  country: string;
  metroCbsa: string | null;
  metroName: string | null;
  latitude: number | null;
  longitude: number | null;
}

export interface YouthClub {
  clubId: string;
  club: string;
  city: string | null;
  state: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  startYear: number | null;
  endYear: number | null;
  league: LeagueSystem;
}

export interface College {
  collegeId: string;
  school: string;
  division: CollegeDivision;
  conference: string | null;
  city: string | null;
  state: string | null;
  latitude: number | null;
  longitude: number | null;
  startYear: number | null;
  endYear: number | null;
}

export interface Academy {
  clubId: string;
  name: string;
  country: string;
  city: string | null;
  state: string | null;
  startYear: number | null;
  endYear: number | null;
  league: LeagueSystem;
}

export interface DevelopmentStop {
  stage: Stage;
  name: string;
  clubId?: string;
  collegeId?: string;
  location: DevelopmentLocation;
  system: LeagueSystem;
  alsoSystems: LeagueSystem[];
  startYear: number | null;
  endYear: number | null;
  ageStart: number | null;
  ageEnd: number | null;
  sourceIdx?: number[];
}

/** Country of residence + training during a span of years. Drives the classification. */
export interface DevelopmentPeriod {
  country: string;
  startYear: number;
  endYear: number;
  /** documented = stated in a source; inferred = continuity rule (see methodology). */
  basis?: "documented" | "inferred";
  note?: string;
}

export interface ClassificationResult {
  classification: DevelopmentClassification;
  computed: DevelopmentClassification;
  usShare: number | null;
  coverage: number;
  estimatedUSDevelopmentYears: number | null;
  estimatedForeignDevelopmentYears: number | null;
  overridden: boolean;
  reason: string;
}

export interface Player {
  id: string;
  name: string;
  gender: Gender;
  nationalTeam: NationalTeam;
  seniorCaps: number | null;
  seniorGoals: number | null;
  capsAsOf: string | null;
  firstSeniorCapYear: number | null;
  lastSeniorCapYear: number | null;
  activeInternational: boolean | null;
  position: string | null;
  positionGroup: "GK" | "DF" | "MF" | "FW" | null;
  birthDate: string | null;
  birthYear: number | null;
  birthCity: string | null;
  birthState: string | null;
  birthCountry: string | null;
  birthLocation: DevelopmentLocation | null;
  childhoodLocations: DevelopmentLocation[];
  primaryDevelopment: DevelopmentLocation;
  primaryDevelopmentCity: string | null;
  primaryDevelopmentState: string | null;
  primaryDevelopmentCountry: string | null;
  developmentClassification: DevelopmentClassification;
  developmentClassificationReason: string;
  classificationDetail: ClassificationResult;
  estimatedUSDevelopmentYears: number | null;
  estimatedForeignDevelopmentYears: number | null;
  developmentPeriods: DevelopmentPeriod[];
  youthClubs: YouthClub[];
  youthLeagues: LeagueSystem[];
  highSchool: string | null;
  collegePlayed: boolean | null;
  colleges: College[];
  professionalAcademies: Academy[];
  developmentTimeline: DevelopmentStop[];
  systems: LeagueSystem[];
  sources: Source[];
  confidence: Confidence;
  reviewFlags: string[];
  impactWeight: number;
}

// ---------- Raw authored records (data/players/*.json) ----------

export interface RawStop {
  stage: Stage;
  name: string;
  clubId?: string;
  collegeId?: string;
  cityId?: string;
  /** Free-text foreign city when no registry id exists. */
  city?: string;
  country: string;
  system: LeagueSystem;
  /** e.g. an MLS academy that also played in the Development Academy. */
  alsoSystems?: LeagueSystem[];
  startYear: number | null;
  endYear: number | null;
  sources?: number[];
}

export interface RawPlayer {
  id: string;
  name: string;
  nationalTeam: NationalTeam;
  position: string | null;
  positionGroup: "GK" | "DF" | "MF" | "FW" | null;
  birthDate: string | null;
  birthCityId?: string | null;
  birthPlaceText: string | null;
  birthCountry: string | null;
  seniorCaps: number | null;
  seniorGoals: number | null;
  capsAsOf: string | null;
  firstSeniorCapYear: number | null;
  lastSeniorCapYear: number | null;
  activeInternational: boolean | null;
  primaryDevelopmentCityId: string | null;
  primaryDevelopmentForeign?: { city: string | null; country: string } | null;
  /** Used when only the state of primary development is documented (no city). */
  primaryDevelopmentState?: string | null;
  developmentPeriods: DevelopmentPeriod[];
  timeline: RawStop[];
  highSchool?: string | null;
  collegePlayed: boolean | null;
  classificationNote: string;
  classificationOverride?: { classification: DevelopmentClassification; reason: string; reviewedBy: string; date: string } | null;
  confidence: Confidence;
  reviewFlags?: string[];
  sources: Source[];
}

export interface CityRecord {
  name: string;
  state: string; // USPS abbreviation
  county?: string | null;
  cbsa: string | null;
  lat: number;
  lng: number;
}

export interface ClubRecord {
  name: string;
  kind: "Youth club" | "Professional academy" | "High school" | "National residency";
  cityId?: string | null;
  city?: string | null;
  country: string;
  notes?: string;
}

export interface CollegeRecord {
  school: string;
  division: CollegeDivision;
  conference: string | null;
  cityId: string | null;
}

export interface StateRecord {
  fips: string;
  abbr: string;
  name: string;
  region: "Northeast" | "Midwest" | "South" | "West";
  division: string;
}

export interface PopulationByYear { total: number; under18: number }

export interface StateDenominators {
  abbr: string;
  population: Record<"2000" | "2010" | "2020", PopulationByYear | undefined>;
  participation: { value: number | null; year: number | null; status: DataStatus; note: string } | null;
}
