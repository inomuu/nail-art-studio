/** Draws one dab of a brush. The context is already scaled so that 1 unit is 1 nail-local unit. */
import { BRUSHES, type BrushId, type BrushSettings } from "./brushes";
import type { Dab } from "./stroke";

export interface DabStyle {
  brush: BrushId;
  settings: BrushSettings;
  color: string;
  /** The far end of the gradient brush's ramp. */
  gradientColor: string;
  random: () => number;
}

/** Path length over which the gradient brush goes from one colour to the other. */
export const GRADIENT_RAMP = 0.9;

type Rgb = [number, number, number];

const rgb = (hex: string): Rgb => {
  const value = parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
};

export function mixHex(a: string, b: string, t: number): string {
  const from = rgb(a);
  const to = rgb(b);
  return `#${from.map((c, i) => Math.round(c + (to[i] - c) * t).toString(16).padStart(2, "0")).join("")}`;
}

/** Ramps there and back, so a long stroke never jumps from one end colour to the other. */
export function gradientColorAt(distance: number, from: string, to: string): string {
  const phase = (distance / GRADIENT_RAMP) % 2;
  return mixHex(from, to, phase <= 1 ? phase : 2 - phase);
}

/** A round tip: solid out to `hardness` of the radius, then fading to nothing at the edge. */
function roundTip(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, hardness: number, color: string) {
  if (hardness >= 0.99) {
    ctx.fillStyle = color;
  } else {
    const [r, g, b] = rgb(color);
    const fill = ctx.createRadialGradient(x, y, radius * hardness, x, y, radius);
    fill.addColorStop(0, `rgba(${r},${g},${b},1)`);
    fill.addColorStop(0.5, `rgba(${r},${g},${b},0.5)`);
    fill.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = fill;
  }
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

/** Sparse diamond flakes of several tints scattered over the tip; hardness keeps the rim bright. */
function sparkles(ctx: CanvasRenderingContext2D, dab: Dab, radius: number, style: DabStyle) {
  const { color, random, settings } = style;
  const tints = [color, color, mixHex(color, "#ffffff", 0.6), "#ffffff", mixHex(color, "#ffd27a", 0.7), mixHex(color, "#8fd4ff", 0.7)];
  for (let i = 0; i < 11; i++) {
    const angle = random() * Math.PI * 2;
    const reach = Math.sqrt(random());
    const x = dab.x + Math.cos(angle) * reach * radius;
    const y = dab.y + Math.sin(angle) * reach * radius;
    const size = Math.max(0.006, radius * (0.05 + 0.11 * random()));
    const fade = reach <= settings.hardness ? 1 : 1 - (reach - settings.hardness) / (1 - settings.hardness + 1e-6);
    ctx.globalAlpha = Math.max(0.15, fade);
    ctx.fillStyle = tints[Math.floor(random() * tints.length)];
    ctx.beginPath();
    ctx.moveTo(x, y - size * 1.3);
    ctx.lineTo(x + size, y);
    ctx.lineTo(x, y + size * 1.3);
    ctx.lineTo(x - size, y);
    ctx.fill();
  }
}

export function drawDab(ctx: CanvasRenderingContext2D, dab: Dab, style: DabStyle) {
  const { brush, settings } = style;
  const radius = settings.size / 2;
  if (brush === "glitter") {
    sparkles(ctx, dab, radius, style);
  } else {
    const color = brush === "gradient" ? gradientColorAt(dab.distance, style.color, style.gradientColor) : style.color;
    ctx.globalAlpha = BRUSHES[brush].flow;
    // The eraser only uses the dab's alpha.
    roundTip(ctx, dab.x, dab.y, radius, settings.hardness, color);
  }
  ctx.globalAlpha = 1;
}
