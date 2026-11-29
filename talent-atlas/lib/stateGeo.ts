import { feature } from "topojson-client";
import { geoCentroid } from "d3-geo";
import statesTopo from "us-atlas/states-10m.json";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { STATE_BY_FIPS } from "./geography";

/** U.S. state polygons from the us-atlas package (U.S. Census Bureau cartographic boundary files, 1:10m). */
let cache: FeatureCollection<Geometry, { fips: string; abbr: string; name: string }> | null = null;
export function statesGeoJSON() {
  if (cache) return cache;
  const topo = statesTopo as unknown as Topology<{ states: GeometryCollection<{ name: string }> }>;
  const fc = feature(topo, topo.objects.states) as unknown as FeatureCollection<Geometry, { name: string }>;
  cache = {
    type: "FeatureCollection",
    features: fc.features
      .map((f) => {
        const fips = String(f.id).padStart(2, "0");
        const st = STATE_BY_FIPS.get(fips);
        return st ? ({ type: "Feature", id: Number(fips), geometry: f.geometry, properties: { fips, abbr: st.abbr, name: st.name } } as Feature<Geometry, { fips: string; abbr: string; name: string }>) : null;
      })
      .filter(Boolean) as Feature<Geometry, { fips: string; abbr: string; name: string }>[],
  };
  return cache;
}

const centroids = new Map<string, [number, number]>();
export function stateCentroid(abbr: string): [number, number] | null {
  if (!centroids.size) for (const f of statesGeoJSON().features) centroids.set(f.properties.abbr, geoCentroid(f) as [number, number]);
  return centroids.get(abbr) ?? null;
}
