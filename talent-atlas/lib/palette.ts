import type { DevelopmentClassification } from "./types";

export const DEV_COLOR: Record<DevelopmentClassification, string> = {
  "US Developed": "#2a5298",
  "Mixed Development": "#6f9ff0",
  "Foreign Developed": "#c8102e",
  Unknown: "#94a3b8",
};

/** Sequential ramps: blues = raw production, reds = efficiency rates, slate = modelled impact. */
export const RAMPS = {
  raw: ["#eef3fb", "#cddcf3", "#9dbbe8", "#5f8fd6", "#2c5db3", "#16346f"],
  efficiency: ["#fdf0f1", "#f8cfd5", "#ef9aa6", "#df5b6f", "#c11d39", "#7c0d22"],
  model: ["#f1f3f7", "#d5dbe6", "#a9b4c8", "#7a89a6", "#4d5d7e", "#273450"],
} as const;

export const NO_DATA = "#e9edf3";
export const ZERO = "#f8fafc";

/** Team series colors for charts (validated: lightness band, chroma, CVD ΔE ≥ 25 against each other). */
export const TEAM_COLOR = { USMNT: "#2a5298", USWNT: "#c8102e" } as const;
export const GRID = "#e3e7ef";
export const AXIS_TEXT = "#64748b";
