"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getPlayers } from "@/lib/data";
import { applyFilters, DEFAULT_FILTERS, type Filters } from "@/lib/filtering";
import { aggregateStates, type LocationMode, type MapMetric, type StateStats } from "@/lib/analytics";
import type { DenominatorMethod } from "@/lib/denominators";
import type { Player } from "@/lib/types";

export type Selection =
  | { kind: "player"; id: string }
  | { kind: "state"; id: string }
  | { kind: "metro"; id: string }
  | { kind: "city"; id: string }
  | { kind: "club"; id: string }
  | { kind: "college"; id: string }
  | { kind: "country"; id: string }
  | { kind: "list"; title: string; ids: string[] }
  | null;

export type View = "atlas" | "rankings" | "compare" | "origins" | "systems" | "trends" | "pipeline" | "players" | "methodology" | "quality";
export const VIEWS: { id: View; label: string }[] = [
  { id: "atlas", label: "Atlas" },
  { id: "rankings", label: "Rankings" },
  { id: "compare", label: "Men vs Women" },
  { id: "origins", label: "Where Developed?" },
  { id: "systems", label: "Systems & Colleges" },
  { id: "trends", label: "Trends" },
  { id: "pipeline", label: "Pipeline" },
  { id: "players", label: "Players" },
  { id: "methodology", label: "About the Data" },
  { id: "quality", label: "Data Quality" },
];

export interface FlyTarget { lng: number; lat: number; zoom: number; nonce: number }

interface Ctx {
  all: Player[];
  byId: Map<string, Player>;
  filters: Filters;
  setFilters: (f: Filters | ((f: Filters) => Filters)) => void;
  filtered: Player[];
  states: StateStats[];
  metric: MapMetric;
  setMetric: (m: MapMetric) => void;
  mode: LocationMode;
  setMode: (m: LocationMode) => void;
  denom: DenominatorMethod;
  setDenom: (d: DenominatorMethod) => void;
  selection: Selection;
  select: (s: Selection) => void;
  view: View;
  setView: (v: View) => void;
  fly: FlyTarget | null;
  flyTo: (lng: number, lat: number, zoom: number) => void;
}

const AtlasCtx = createContext<Ctx | null>(null);

export function AtlasProvider({ children }: { children: ReactNode }) {
  const all = useMemo(() => getPlayers(), []);
  const byId = useMemo(() => new Map(all.map((p) => [p.id, p])), [all]);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [metric, setMetric] = useState<MapMetric>("total");
  const [mode, setMode] = useState<LocationMode>("primary");
  const [denom, setDenom] = useState<DenominatorMethod>("current");
  const [selection, select] = useState<Selection>(null);
  const [view, setViewState] = useState<View>("atlas");
  const [fly, setFly] = useState<FlyTarget | null>(null);

  useEffect(() => {
    const fromHash = () => {
      const h = window.location.hash.replace("#", "") as View;
      if (VIEWS.some((v) => v.id === h)) setViewState(h);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);
  const setView = useCallback((v: View) => {
    setViewState(v);
    if (typeof window !== "undefined") history.replaceState(null, "", `#${v}`);
  }, []);

  const filtered = useMemo(() => applyFilters(all, filters), [all, filters]);
  const states = useMemo(() => aggregateStates(filtered, mode, denom), [filtered, mode, denom]);
  const flyTo = useCallback((lng: number, lat: number, zoom: number) => setFly({ lng, lat, zoom, nonce: Date.now() }), []);

  const value: Ctx = { all, byId, filters, setFilters, filtered, states, metric, setMetric, mode, setMode, denom, setDenom, selection, select, view, setView, fly, flyTo };
  return <AtlasCtx.Provider value={value}>{children}</AtlasCtx.Provider>;
}

export function useAtlas() {
  const c = useContext(AtlasCtx);
  if (!c) throw new Error("useAtlas outside provider");
  return c;
}
