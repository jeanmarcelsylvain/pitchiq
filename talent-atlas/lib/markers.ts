import type { DevelopmentClassification, Gender } from "./types";
import { DEV_COLOR } from "./palette";

export const iconId = (g: Gender, c: DevelopmentClassification) => `pm-${g}-${c.replace(/\W+/g, "")}`;

/**
 * Draws accessible marker glyphs (shape = gender, fill pattern + border = development):
 *   Men = diamond, Women = circle.
 *   U.S. Developed = solid navy · Mixed = half-filled blue · Foreign = hollow with thick red ring · Unknown = dashed grey.
 */
export function drawMarker(g: Gender, c: DevelopmentClassification, px = 22, ratio = 2): ImageData {
  const s = px * ratio;
  const cv = document.createElement("canvas");
  cv.width = s; cv.height = s;
  const ctx = cv.getContext("2d")!;
  const col = DEV_COLOR[c];
  const path = () => {
    ctx.beginPath();
    if (g === "Men") {
      const m = s * 0.12;
      ctx.moveTo(s / 2, m); ctx.lineTo(s - m, s / 2); ctx.lineTo(s / 2, s - m); ctx.lineTo(m, s / 2); ctx.closePath();
    } else ctx.arc(s / 2, s / 2, s * 0.36, 0, Math.PI * 2);
  };
  // white halo for contrast on any choropleth
  path(); ctx.lineWidth = 5 * ratio; ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.stroke();
  path();
  if (c === "US Developed") { ctx.fillStyle = col; ctx.fill(); }
  else if (c === "Mixed Development") {
    ctx.fillStyle = "#fff"; ctx.fill();
    ctx.save(); path(); ctx.clip(); ctx.fillStyle = col; ctx.fillRect(0, 0, s / 2, s); ctx.restore();
  } else { ctx.fillStyle = "#fff"; ctx.fill(); }
  path();
  ctx.lineWidth = (c === "Foreign Developed" ? 3 : 1.6) * ratio;
  ctx.strokeStyle = col;
  if (c === "Unknown") ctx.setLineDash([3 * ratio, 2 * ratio]);
  ctx.stroke();
  return ctx.getImageData(0, 0, s, s);
}
