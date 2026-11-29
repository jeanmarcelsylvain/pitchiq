import popJson from "@/data/population/state-population.json";
import partJson from "@/data/soccer-participation/state-participation.json";
import { STATES } from "./geography";
import type { DataStatus, Player, PopulationByYear, StateDenominators } from "./types";

export type DenominatorMethod = "current" | "era";
export const CENSUS_YEARS = ["2000", "2010", "2020"] as const;

type PopFile = { meta: DatasetMeta; states: Record<string, Partial<Record<"2000" | "2010" | "2020", PopulationByYear>> & { name: string }> };
type PartFile = { meta: DatasetMeta; states: Record<string, { value: number; year: number; status: DataStatus; note: string }> };

export interface DatasetMeta {
  id: string;
  title: string;
  publisher: string | null;
  years: number[];
  methodology: string;
  limitations: string;
  urls: string[];
  accessedDate: string | null;
  status: string;
}

const pop = popJson as unknown as PopFile;
const part = partJson as unknown as PartFile;

export const POPULATION_META = pop.meta;
export const PARTICIPATION_META = part.meta;

export const DENOMINATORS: { states: Record<string, StateDenominators> } = {
  states: Object.fromEntries(STATES.map((s) => {
    const p = pop.states[s.fips];
    const pp = part.states[s.abbr];
    return [s.abbr, {
      abbr: s.abbr,
      population: { "2000": p?.["2000"], "2010": p?.["2010"], "2020": p?.["2020"] },
      participation: pp ? { value: pp.value, year: pp.year, status: pp.status, note: pp.note } : null,
    }];
  })),
};

/**
 * The census year closest to when the player was ~12 (the midpoint of the formative window).
 * Players who were 12 before 2000 use 2000 — the earliest census loaded — which is a stated limitation.
 */
export function censusYearForPlayer(p: Player): "2000" | "2010" | "2020" {
  const y = p.birthYear != null ? p.birthYear + 12 : p.firstSeniorCapYear != null ? p.firstSeniorCapYear - 8 : 2020;
  if (y < 2005) return "2000";
  if (y < 2015) return "2010";
  return "2020";
}

export const participationAvailable = () => Object.keys(part.states).length > 0;
