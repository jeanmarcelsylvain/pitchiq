import { RAMPS, NO_DATA, ZERO } from "./palette";

export interface Bins { breaks: number[]; colors: string[]; kind: "raw" | "efficiency" | "model" }

/**
 * Class breaks from the distinct positive values (quantiles), at most 6 classes.
 * Zero gets its own color; null (no denominator) is "no data". Integer metrics get integer breaks.
 */
export function makeBins(values: (number | null)[], kind: Bins["kind"], integer: boolean): Bins {
  const pos = [...new Set(values.filter((v): v is number => v != null && v > 0))].sort((a, b) => a - b);
  const ramp = RAMPS[kind];
  if (!pos.length) return { breaks: [], colors: [], kind };
  const k = Math.min(ramp.length, pos.length);
  const breaks: number[] = [];
  for (let i = 1; i < k; i++) {
    const q = pos[Math.floor((i / k) * pos.length)];
    breaks.push(integer ? Math.round(q) : q);
  }
  const uniq = [...new Set(breaks)].filter((b) => b > pos[0]);
  const colors = ramp.slice(ramp.length - (uniq.length + 1));
  return { breaks: uniq, colors, kind };
}

export function colorFor(v: number | null, bins: Bins): string {
  if (v == null) return NO_DATA;
  if (v === 0) return ZERO;
  let i = 0;
  while (i < bins.breaks.length && v >= bins.breaks[i]) i++;
  return bins.colors[i] ?? NO_DATA;
}

/** Human-readable legend rows. */
export function binLabels(bins: Bins, fmt: (n: number) => string, min: number, max: number, integer = false): { color: string; label: string }[] {
  if (!bins.colors.length) return [];
  const edges = [min, ...bins.breaks, max];
  return bins.colors.map((c, i) => {
    const last = i === bins.colors.length - 1;
    const lo = edges[i];
    if (integer) {
      const hi = last ? edges[i + 1] : edges[i + 1] - 1;
      return { color: c, label: hi <= lo ? fmt(lo) : `${fmt(lo)}–${fmt(hi)}` };
    }
    const hi = edges[i + 1];
    return { color: c, label: last ? `${fmt(lo)}${lo === hi ? "" : `–${fmt(hi)}`}` : `${fmt(lo)} to <${fmt(hi)}` };
  });
}
