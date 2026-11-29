/** Small, dependency-free statistical helpers. All functions are pure. */

export function share(part: number, whole: number): number | null {
  return whole > 0 ? part / whole : null;
}

export function ratePer(count: number, denominator: number | null | undefined, per: number): number | null {
  if (denominator == null || !Number.isFinite(denominator) || denominator <= 0) return null;
  return (count / denominator) * per;
}

/** Competition ranking ("1224"): ties share a rank. Null values are unranked. */
export function rankBy<T>(rows: T[], value: (r: T) => number | null): Map<T, number | null> {
  const sorted = rows.filter((r) => value(r) != null).sort((a, b) => value(b)! - value(a)!);
  const ranks = new Map<T, number | null>();
  let prev: number | null = null, prevRank = 0;
  sorted.forEach((r, i) => {
    const v = value(r)!;
    const rank = prev !== null && v === prev ? prevRank : i + 1;
    ranks.set(r, rank);
    prev = v; prevRank = rank;
  });
  rows.forEach((r) => { if (!ranks.has(r)) ranks.set(r, null); });
  return ranks;
}

/** Share of the total held by the top-n groups. */
export function topNShare(counts: number[], n: number): number | null {
  const total = counts.reduce((a, b) => a + b, 0);
  if (!total) return null;
  const top = [...counts].sort((a, b) => b - a).slice(0, n).reduce((a, b) => a + b, 0);
  return top / total;
}

/** Herfindahl–Hirschman index on shares (0–1). Higher = more concentrated. */
export function hhi(counts: number[]): number | null {
  const total = counts.reduce((a, b) => a + b, 0);
  if (!total) return null;
  return counts.reduce((acc, c) => acc + (c / total) ** 2, 0);
}

export function countBy<T>(items: T[], key: (t: T) => string | null | undefined): Map<string, number> {
  const m = new Map<string, number>();
  for (const it of items) {
    const k = key(it);
    if (k == null) continue;
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}

export function sum(xs: (number | null | undefined)[]): number {
  let s = 0;
  for (const x of xs) if (x != null) s += x;
  return s;
}

export const fmtPct = (x: number | null | undefined, digits = 0) => (x == null ? "—" : `${(x * 100).toFixed(digits)}%`);
export const fmtNum = (x: number | null | undefined) => (x == null ? "—" : x.toLocaleString("en-US"));
export const fmtRate = (x: number | null | undefined, digits = 2) => (x == null ? "—" : x.toFixed(digits));
