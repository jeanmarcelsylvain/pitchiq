import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 950: "#0a1428", 900: "#0f1d3a", 800: "#16294f", 700: "#1f3a6b", 600: "#2c4f8c" },
        flag: { red: "#c8102e", redSoft: "#e04a5f", blue: "#3b6fd8", sky: "#8fb3f0" },
        ink: { DEFAULT: "#0f172a", muted: "#475569", faint: "#94a3b8" },
        paper: { DEFAULT: "#f7f8fb", card: "#ffffff", line: "#e3e7ef" },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: { panel: "0 1px 2px rgba(15,23,42,.06), 0 8px 24px rgba(15,23,42,.06)" },
    },
  },
  plugins: [],
} satisfies Config;
