import statesJson from "@/data/states/states.json";
import citiesJson from "@/data/geo/cities.json";
import metroPop from "@/data/metros/metro-population.json";
import type { CityRecord, DevelopmentLocation, StateRecord } from "./types";
import { US } from "./classifications";

export const STATES = statesJson as StateRecord[];
export const STATE_BY_ABBR = new Map(STATES.map((s) => [s.abbr, s]));
export const STATE_BY_FIPS = new Map(STATES.map((s) => [s.fips, s]));
export const CITIES = citiesJson as unknown as Record<string, CityRecord>;
export const METROS = (metroPop as { metros: Record<string, { name: string; population2020: number }> }).metros;

export function metroName(cbsa: string | null | undefined): string | null {
  if (!cbsa) return null;
  return METROS[cbsa]?.name ?? null;
}

/** Short metro label: "Atlanta-Sandy Springs-Roswell, GA" -> "Atlanta, GA". */
export function shortMetro(name: string | null): string | null {
  if (!name) return null;
  const [cities, states] = name.split(", ");
  return `${cities.split("-")[0]}${states ? `, ${states.split("-")[0]}` : ""}`;
}

export function locationFromCity(cityId: string | null | undefined): DevelopmentLocation | null {
  if (!cityId) return null;
  const c = CITIES[cityId];
  if (!c) return null;
  return {
    cityId, city: c.name, state: c.state, country: US, metroCbsa: c.cbsa, metroName: metroName(c.cbsa),
    latitude: c.lat, longitude: c.lng,
  };
}

export function foreignLocation(city: string | null, country: string): DevelopmentLocation {
  return { cityId: null, city, state: null, country, metroCbsa: null, metroName: null, latitude: null, longitude: null };
}

export function regionOf(stateAbbr: string | null | undefined) {
  return stateAbbr ? STATE_BY_ABBR.get(stateAbbr)?.region ?? null : null;
}

export const REGIONS = ["Northeast", "Midwest", "South", "West"] as const;
