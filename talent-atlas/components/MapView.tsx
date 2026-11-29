"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import maplibregl, { type GeoJSONSource, type MapGeoJSONFeature, type StyleSpecification } from "maplibre-gl";
import { feature } from "topojson-client";
import landTopo from "world-atlas/land-110m.json";
import type { Topology } from "topojson-specification";
import type { FeatureCollection, Point } from "geojson";
import { useAtlas } from "./AtlasProvider";
import { statesGeoJSON } from "@/lib/stateGeo";
import { aggregateMetros, isMappableUS, locationsFor, MAP_METRICS, metricValue } from "@/lib/analytics";
import { colorFor, makeBins } from "@/lib/scales";
import { drawMarker, iconId } from "@/lib/markers";
import { CLASSIFICATIONS, CLASSIFICATION_LABEL } from "@/lib/classifications";
import { fmtRate } from "@/lib/statistics";
import type { Player } from "@/lib/types";

export const ZOOM_METRO = 4.6;
export const ZOOM_PLAYERS = 6.4;
const US_BOUNDS: [[number, number], [number, number]] = [[-125.5, 24], [-66.5, 49.8]];

const landGeo = () => {
  const t = landTopo as unknown as Topology;
  return feature(t, t.objects.land as never) as unknown as FeatureCollection;
};

function baseStyle(): StyleSpecification | string {
  const url = process.env.NEXT_PUBLIC_MAP_STYLE_URL;
  if (url) return url;
  return {
    version: 8,
    sources: { land: { type: "geojson", data: landGeo() } },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": "#dfe6ef" } },
      { id: "land", type: "fill", source: "land", paint: { "fill-color": "#f4f6f9" } },
    ],
  };
}

/** Fan out players that share a city so each marker stays clickable (deterministic golden-angle spiral). */
function spread(lng: number, lat: number, i: number): [number, number] {
  if (i === 0) return [lng, lat];
  const a = i * 2.39996;
  const r = 0.0042 * Math.sqrt(i);
  return [lng + (r * Math.cos(a)) / Math.cos((lat * Math.PI) / 180), lat + r * Math.sin(a)];
}

function playerPoints(players: Player[], mode: Parameters<typeof locationsFor>[1]): FeatureCollection<Point> {
  const seen = new Map<string, number>();
  const features: FeatureCollection<Point>["features"] = [];
  for (const p of players) {
    for (const l of locationsFor(p, mode)) {
      if (!isMappableUS(l)) continue;
      const k = l.cityId!;
      const i = seen.get(k) ?? 0;
      seen.set(k, i + 1);
      features.push({
        type: "Feature",
        geometry: { type: "Point", coordinates: spread(l.longitude!, l.latitude!, i) },
        properties: { id: p.id, icon: iconId(p.gender, p.developmentClassification), team: p.nationalTeam, city: l.city, state: l.state },
      });
    }
  }
  return { type: "FeatureCollection", features };
}

export default function MapView() {
  const { filtered, byId, states, metric, mode, select, selection, fly } = useAtlas();
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const labels = useRef<Map<string, maplibregl.Marker>>(new Map());
  const popup = useRef<maplibregl.Popup | null>(null);
  const hoverState = useRef<number | null>(null);
  const handlers = useRef({ select, byId, states, metric });
  handlers.current = { select, byId, states, metric };

  const metricDef = MAP_METRICS.find((m) => m.id === metric)!;
  const bins = useMemo(() => makeBins(states.map((s) => metricValue(s, metric)), metricDef.kind, metricDef.kind !== "efficiency"), [states, metric, metricDef.kind]);
  const statesFc = useMemo(() => {
    const byAbbr = new Map(states.map((s) => [s.abbr, s]));
    const base = statesGeoJSON();
    return {
      ...base,
      features: base.features.map((f) => {
        const s = byAbbr.get(f.properties.abbr)!;
        const v = s ? metricValue(s, metric) : null;
        return { ...f, properties: { ...f.properties, value: v, color: colorFor(v, bins), total: s?.total ?? 0, small: metricDef.kind === "efficiency" && (s?.total ?? 0) > 0 && (s?.total ?? 0) < 3 } };
      }),
    };
  }, [states, metric, bins, metricDef.kind]);
  const metroFc = useMemo<FeatureCollection<Point>>(() => ({
    type: "FeatureCollection",
    features: aggregateMetros(filtered, mode).filter((m) => m.lng != null).map((m) => ({
      type: "Feature", geometry: { type: "Point", coordinates: [m.lng!, m.lat!] },
      properties: { id: m.id, name: m.name, total: m.total, men: m.men, women: m.women },
    })),
  }), [filtered, mode]);
  const pointsFc = useMemo(() => playerPoints(filtered, mode), [filtered, mode]);

  // ---- init
  useEffect(() => {
    if (!el.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: el.current, style: baseStyle(), bounds: US_BOUNDS, fitBoundsOptions: { padding: { top: 24, bottom: 24, right: 24, left: 24 } },
      minZoom: 2, maxZoom: 14, attributionControl: { compact: true, customAttribution: "Boundaries: U.S. Census Bureau via us-atlas · Natural Earth" },
      dragRotate: false, pitchWithRotate: false,
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    mapRef.current = map;
    // Keep the canvas in sync with layout changes; refit the U.S. until the user moves the map.
    let userMoved = false;
    map.on("dragstart", () => (userMoved = true));
    map.on("zoomstart", (e) => { if ((e as { originalEvent?: unknown }).originalEvent) userMoved = true; });
    const ro = new ResizeObserver(() => { map.resize(); if (!userMoved) map.fitBounds(US_BOUNDS, { padding: { top: 16, right: 16, left: 16, bottom: el.current!.clientHeight > 520 && el.current!.clientWidth > 640 ? 170 : 16 }, duration: 0 }); });
    ro.observe(el.current);
    popup.current = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 12, maxWidth: "300px" });

    map.on("load", () => {
      for (const g of ["Men", "Women"] as const) for (const c of CLASSIFICATIONS) map.addImage(iconId(g, c), drawMarker(g, c), { pixelRatio: 2 });
      map.addSource("states", { type: "geojson", data: statesGeoJSON() });
      map.addLayer({ id: "states-fill", type: "fill", source: "states", paint: { "fill-color": ["coalesce", ["get", "color"], "#e9edf3"], "fill-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0.92, 9, 0.45] } });
      map.addLayer({ id: "states-line", type: "line", source: "states", paint: { "line-color": "#ffffff", "line-width": ["interpolate", ["linear"], ["zoom"], 3, 0.8, 8, 1.6] } });
      map.addLayer({ id: "states-small", type: "line", source: "states", filter: ["==", ["get", "small"], true], paint: { "line-color": "#7c0d22", "line-width": 1.2, "line-dasharray": [2, 2] } });
      map.addLayer({ id: "states-hover", type: "line", source: "states", paint: { "line-color": "#0f1d3a", "line-width": ["case", ["boolean", ["feature-state", "hover"], false], 2.2, 0] } });
      map.addLayer({ id: "states-selected", type: "line", source: "states", filter: ["==", ["get", "abbr"], ""], paint: { "line-color": "#c8102e", "line-width": 2.4 } });

      map.addSource("metros", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "metro-bubbles", type: "circle", source: "metros", minzoom: ZOOM_METRO, maxzoom: ZOOM_PLAYERS,
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["sqrt", ["get", "total"]], 1, 9, 4, 22],
          "circle-color": "rgba(15,29,58,.82)", "circle-stroke-color": "#fff", "circle-stroke-width": 1.5,
        },
      });

      map.addSource("players", { type: "geojson", data: { type: "FeatureCollection", features: [] }, cluster: true, clusterMaxZoom: 10, clusterRadius: 38 });
      map.addLayer({
        id: "clusters", type: "circle", source: "players", minzoom: ZOOM_PLAYERS, filter: ["has", "point_count"],
        paint: { "circle-color": "#16294f", "circle-opacity": 0.88, "circle-radius": ["interpolate", ["linear"], ["get", "point_count"], 2, 12, 10, 20, 40, 28], "circle-stroke-color": "#fff", "circle-stroke-width": 2 },
      });
      map.addLayer({
        id: "player-points", type: "symbol", source: "players", minzoom: ZOOM_PLAYERS, filter: ["!", ["has", "point_count"]],
        layout: { "icon-image": ["get", "icon"], "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.8, 12, 1.15], "icon-allow-overlap": true, "icon-ignore-placement": true },
      });
      setReady(true);
    });

    // ---- interactions
    const showPopup = (lngLat: maplibregl.LngLatLike, html: string) => popup.current!.setLngLat(lngLat).setHTML(html).addTo(map);
    map.on("mousemove", "states-fill", (e) => {
      const f = e.features?.[0] as MapGeoJSONFeature | undefined;
      if (!f) return;
      if (hoverState.current != null && hoverState.current !== f.id) map.setFeatureState({ source: "states", id: hoverState.current }, { hover: false });
      hoverState.current = f.id as number;
      map.setFeatureState({ source: "states", id: f.id as number }, { hover: true });
      if (map.getZoom() >= ZOOM_PLAYERS && map.queryRenderedFeatures(e.point, { layers: ["player-points", "clusters"] }).length) return;
      const { states: ss, metric: m } = handlers.current;
      const s = ss.find((x) => x.abbr === f.properties.abbr);
      if (!s) return;
      const def = MAP_METRICS.find((x) => x.id === m)!;
      const v = metricValue(s, m);
      const vs = v == null ? "No verified denominator" : def.kind === "efficiency" ? fmtRate(v) : String(v);
      showPopup(e.lngLat, `<div class="px-3 py-2 text-xs"><div class="font-semibold text-sm text-slate-900">${s.name}</div><div class="mt-0.5 text-slate-500">${def.legend}</div><div class="mt-1 text-base font-semibold text-slate-900 tabular-nums">${vs}</div><div class="mt-1 text-slate-500">${s.total} player${s.total === 1 ? "" : "s"} · raw rank ${s.rawRank ?? "—"} · per-1M rank ${s.perMillionRank ?? "—"}</div><div class="mt-1 text-[10px] text-slate-400">Click for full state profile</div></div>`);
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "states-fill", () => {
      if (hoverState.current != null) map.setFeatureState({ source: "states", id: hoverState.current }, { hover: false });
      hoverState.current = null;
      popup.current?.remove();
      map.getCanvas().style.cursor = "";
    });
    map.on("click", "states-fill", (e) => {
      if (map.queryRenderedFeatures(e.point, { layers: ["player-points", "clusters", "metro-bubbles"] }).length) return;
      const abbr = e.features?.[0]?.properties?.abbr;
      if (abbr) handlers.current.select({ kind: "state", id: abbr });
    });
    map.on("mouseenter", "metro-bubbles", (e) => {
      const p = e.features?.[0]?.properties;
      if (!p) return;
      map.getCanvas().style.cursor = "pointer";
      showPopup(e.lngLat, `<div class="px-3 py-2 text-xs"><div class="font-semibold text-sm text-slate-900">${p.name}</div><div class="mt-1 text-slate-600">${p.total} players · ${p.men} USMNT · ${p.women} USWNT</div><div class="mt-1 text-[10px] text-slate-400">Click to zoom into the metro</div></div>`);
    });
    map.on("mouseleave", "metro-bubbles", () => { popup.current?.remove(); map.getCanvas().style.cursor = ""; });
    map.on("click", "metro-bubbles", (e) => {
      const f = e.features?.[0];
      if (!f) return;
      handlers.current.select({ kind: "metro", id: f.properties.id });
      map.easeTo({ center: (f.geometry as Point).coordinates as [number, number], zoom: ZOOM_PLAYERS + 1.2 });
    });
    map.on("click", "clusters", async (e) => {
      const f = e.features?.[0];
      if (!f) return;
      const src = map.getSource("players") as GeoJSONSource;
      const cid = f.properties.cluster_id;
      const zoom = await src.getClusterExpansionZoom(cid);
      if (zoom <= 10.5 && map.getZoom() < 10.5) map.easeTo({ center: (f.geometry as Point).coordinates as [number, number], zoom: zoom + 0.2 });
      else {
        const leaves = await src.getClusterLeaves(cid, 200, 0);
        handlers.current.select({ kind: "list", title: `${leaves.length} players at this location`, ids: [...new Set(leaves.map((l) => l.properties!.id as string))] });
      }
    });
    map.on("mouseenter", "clusters", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "clusters", () => (map.getCanvas().style.cursor = ""));
    map.on("mouseenter", "player-points", (e) => {
      const f = e.features?.[0];
      const p = f && handlers.current.byId.get(f.properties.id);
      if (!p) return;
      map.getCanvas().style.cursor = "pointer";
      const usClub = p.youthClubs.find((y) => y.country === "United States") ?? p.youthClubs[0];
      const clubName = usClub?.club ?? p.professionalAcademies[0]?.name ?? null;
      const league = p.youthLeagues.find((l) => l !== "Unknown" && l !== "Local/Regional") ?? p.youthLeagues[0] ?? (p.professionalAcademies[0]?.league);
      showPopup((f.geometry as Point).coordinates as [number, number], `<div class="px-3 py-2.5 text-xs leading-relaxed">
        <div class="flex items-center gap-2"><span class="rounded px-1.5 py-0.5 text-[10px] font-bold text-white ${p.nationalTeam === "USMNT" ? "bg-[#0f1d3a]" : "bg-[#c8102e]"}">${p.nationalTeam}</span><span class="font-semibold text-sm text-slate-900">${p.name}</span></div>
        <div class="mt-1 text-slate-600">${p.position ?? "—"} · ${p.seniorCaps ?? "?"} senior caps</div>
        <div class="text-slate-600">Developed: ${p.primaryDevelopment.city ?? "—"}${p.primaryDevelopment.state ? `, ${p.primaryDevelopment.state}` : ""}</div>
        <div class="text-slate-600">Youth club: ${clubName ?? "Not documented"}${league ? ` (${league})` : ""}</div>
        <div class="text-slate-600">College: ${p.colleges.map((c) => c.school).join(", ") || (p.collegePlayed === false ? "None" : "Unknown")}</div>
        <div class="mt-1 font-medium text-slate-800">${CLASSIFICATION_LABEL[p.developmentClassification]}</div>
        <div class="text-[10px] text-slate-400">Shown at: ${f.properties.city}, ${f.properties.state}</div></div>`);
    });
    map.on("mouseleave", "player-points", () => { popup.current?.remove(); map.getCanvas().style.cursor = ""; });
    map.on("click", "player-points", (e) => {
      const id = e.features?.[0]?.properties?.id;
      if (id) handlers.current.select({ kind: "player", id });
    });

    // HTML count labels for clusters and metro bubbles (no glyph server required)
    const syncLabels = () => {
      const want = new Map<string, { lngLat: [number, number]; text: string }>();
      const z = map.getZoom();
      const layers = z >= ZOOM_PLAYERS ? ["clusters"] : z >= ZOOM_METRO ? ["metro-bubbles"] : [];
      if (layers.length && map.getLayer(layers[0])) {
        for (const f of map.queryRenderedFeatures({ layers })) {
          const isC = f.layer.id === "clusters";
          const key = isC ? `c${f.properties.cluster_id}` : `m${f.properties.id}`;
          want.set(key, { lngLat: (f.geometry as Point).coordinates as [number, number], text: String(isC ? f.properties.point_count : f.properties.total) });
        }
      }
      for (const [k, m] of labels.current) if (!want.has(k)) { m.remove(); labels.current.delete(k); }
      for (const [k, v] of want) {
        const existing = labels.current.get(k);
        if (existing) { existing.setLngLat(v.lngLat); existing.getElement().textContent = v.text; continue; }
        const d = document.createElement("div");
        d.className = "cluster-label"; d.textContent = v.text; d.setAttribute("aria-hidden", "true");
        labels.current.set(k, new maplibregl.Marker({ element: d }).setLngLat(v.lngLat).addTo(map));
      }
    };
    map.on("idle", syncLabels);
    map.on("moveend", syncLabels);

    return () => { ro.disconnect(); map.remove(); mapRef.current = null; };
  }, []);

  // ---- data updates
  useEffect(() => { if (ready) (mapRef.current!.getSource("states") as GeoJSONSource).setData(statesFc as never); }, [ready, statesFc]);
  useEffect(() => { if (ready) (mapRef.current!.getSource("metros") as GeoJSONSource).setData(metroFc); }, [ready, metroFc]);
  useEffect(() => { if (ready) (mapRef.current!.getSource("players") as GeoJSONSource).setData(pointsFc); }, [ready, pointsFc]);
  useEffect(() => {
    if (!ready) return;
    mapRef.current!.setFilter("states-selected", ["==", ["get", "abbr"], selection?.kind === "state" ? selection.id : ""]);
  }, [ready, selection]);
  useEffect(() => { if (ready && fly) mapRef.current!.flyTo({ center: [fly.lng, fly.lat], zoom: fly.zoom, speed: 1.6 }); }, [ready, fly]);

  return (
    <div className="absolute inset-0">
      <div ref={el} className="h-full w-full" role="region" aria-label={`Map of the United States showing ${metricDef.legend}`} />
      <ZoomHint />
    </div>
  );
  function ZoomHint() {
    return (
      <div className="pointer-events-none absolute right-3 top-3 hidden rounded-full bg-navy-950/80 px-3 py-1 text-[11px] text-white xl:block">
        Zoom: states → metros → clusters → players
      </div>
    );
  }
}
