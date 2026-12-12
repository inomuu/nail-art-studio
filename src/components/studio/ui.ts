/** Pure helpers of the editor shell. No React, no DOM access. */
import { outline, outlineBounds } from "@/lib/nail/outline";
import type { NailParams, ShapeId } from "@/lib/nail/types";
import type { BackgroundId, LightingId, NailId, TabId } from "@/store/types";

export const LIGHTING_LABELS: Record<LightingId, string> = {
  soft: "Soft studio",
  bright: "Bright beauty",
  warm: "Warm",
  cool: "Cool",
};

export const NAIL_NAMES: Record<NailId, string> = {
  0: "Thumb",
  1: "Index",
  2: "Middle",
  3: "Ring",
  4: "Little",
};

export const TAB_LABELS: Record<TabId, string> = {
  shapes: "Nail Shapes",
  colors: "Colors",
  brushes: "Brushes",
  patterns: "Patterns",
  decorations: "Decorations",
  textures: "Textures",
  materials: "Materials",
};

/** With these tool tabs open, a drag that starts on a nail paints it. */
export const isPaintTab = (tab: TabId): boolean => tab === "brushes" || tab === "colors";

const CHECKER = "repeating-conic-gradient(#e9e4da 0% 25%, #fffdf9 0% 50%) 0 0 / 20px 20px";

/** CSS backgrounds painted behind the transparent 3D canvas. */
export const BACKGROUNDS: Record<BackgroundId, { label: string; css: string }> = {
  white: { label: "White studio", css: "radial-gradient(120% 90% at 50% 30%, #ffffff 0%, #f3f3f1 100%)" },
  ivory: { label: "Warm ivory", css: "radial-gradient(120% 90% at 50% 30%, #fffdf9 0%, #f1e9dc 100%)" },
  pink: { label: "Pastel pink", css: "radial-gradient(120% 90% at 50% 30%, #fdf3f3 0%, #f3dcde 100%)" },
  blue: { label: "Pastel blue", css: "radial-gradient(120% 90% at 50% 30%, #f4f8fc 0%, #d9e6f2 100%)" },
  lavender: { label: "Lavender", css: "radial-gradient(120% 90% at 50% 30%, #f7f4fb 0%, #e2daef 100%)" },
  gradient: { label: "Minimal gradient", css: "linear-gradient(165deg, #fdf8f1 0%, #eef0f4 52%, #dce8f3 100%)" },
  transparent: { label: "Transparent", css: CHECKER },
};

/** Narrower windows (CSS px) are laid out for a phone. */
export const PHONE_MAX_WIDTH = 640;

/** Narrow windows, plus touch screens with a short side (a phone held sideways). */
export function isPhoneViewport(width: number, height: number, coarsePointer: boolean): boolean {
  return width < PHONE_MAX_WIDTH || (coarsePointer && Math.min(width, height) < 600);
}

export interface KeyChord {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

/** Ctrl/Cmd+Z undoes, Shift+Ctrl/Cmd+Z redoes. */
export function historyShortcut(chord: KeyChord): "undo" | "redo" | null {
  if (!(chord.ctrlKey || chord.metaKey) || chord.altKey || chord.key.toLowerCase() !== "z") return null;
  return chord.shiftKey ? "redo" : "undo";
}

const NON_TEXT_INPUTS = new Set(["button", "checkbox", "color", "radio", "range", "reset", "submit"]);

/** True where the browser's own text undo must win over the studio history. */
export function isTextEntry(tagName: string, inputType: string | undefined, contentEditable: boolean): boolean {
  if (contentEditable || tagName === "TEXTAREA") return true;
  return tagName === "INPUT" && !NON_TEXT_INPUTS.has(inputType ?? "text");
}

/** SVG path of a shape's real outline, free edge up, with its viewBox. */
export function outlinePath(shape: ShapeId, params: NailParams): { d: string; viewBox: string } {
  const points = outline(shape, params);
  const { minX, maxX, minY, maxY } = outlineBounds(points);
  const pad = 0.08;
  const round = (value: number) => Number(value.toFixed(3));
  const d = points.map(([x, y], i) => `${i ? "L" : "M"}${round(x)} ${round(maxY - y)}`).join("");
  const box = [minX - pad, -pad, maxX - minX + 2 * pad, maxY - minY + 2 * pad].map(round);
  return { d: `${d}Z`, viewBox: box.join(" ") };
}
