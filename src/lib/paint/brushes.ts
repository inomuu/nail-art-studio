export const BRUSH_IDS = ["normal", "liner", "soft", "glitter", "gradient", "dot", "eraser"] as const;

export type BrushId = (typeof BRUSH_IDS)[number];

/** `size` is the brush diameter in nail-local units (a default nail is 1 wide, 2.2 long). */
export interface BrushSettings {
  size: number;
  opacity: number;
  hardness: number;
  /** Distance between dabs as a fraction of the size. */
  spacing: number;
  /** 0 follows the pointer exactly, 1 trails it the most. */
  smoothness: number;
}

export type BrushSettingKey = keyof BrushSettings;

export const BRUSH_SETTING_KEYS = ["size", "opacity", "hardness", "spacing", "smoothness"] as const;

export const BRUSH_RANGES: Record<BrushSettingKey, { label: string; min: number; max: number; step: number }> = {
  size: { label: "Brush size", min: 0.02, max: 0.6, step: 0.005 },
  opacity: { label: "Opacity", min: 0.05, max: 1, step: 0.01 },
  hardness: { label: "Hardness", min: 0, max: 1, step: 0.01 },
  spacing: { label: "Spacing", min: 0.04, max: 1.5, step: 0.01 },
  smoothness: { label: "Smoothness", min: 0, max: 1, step: 0.01 },
};

export interface BrushDefinition {
  label: string;
  defaults: BrushSettings;
  /** Alpha of one dab inside the stroke; below 1 the stroke builds up where dabs overlap. */
  flow: number;
  /** A press leaves exactly one dab, however far the pointer then moves. */
  single?: boolean;
}

const brush = (
  label: string,
  [size, opacity, hardness, spacing, smoothness]: [number, number, number, number, number],
  extra: Partial<BrushDefinition> = {},
): BrushDefinition => ({ label, defaults: { size, opacity, hardness, spacing, smoothness }, flow: 1, ...extra });

export const BRUSHES: Record<BrushId, BrushDefinition> = {
  normal: brush("Normal", [0.14, 1, 0.85, 0.08, 0.3]),
  liner: brush("Fine liner", [0.035, 1, 1, 0.1, 0.65]),
  soft: brush("Soft", [0.32, 0.85, 0.05, 0.1, 0.3], { flow: 0.22 }),
  glitter: brush("Glitter", [0.28, 1, 0.7, 0.3, 0.2]),
  gradient: brush("Gradient", [0.2, 1, 0.65, 0.06, 0.35]),
  dot: brush("Dotting tool", [0.13, 1, 0.95, 1, 0], { single: true }),
  eraser: brush("Eraser", [0.18, 1, 0.8, 0.08, 0.2]),
};

/** Clamps into BRUSH_RANGES; a non-finite value falls back to `fallback`. */
export function clampBrushSetting(key: BrushSettingKey, value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  const { min, max } = BRUSH_RANGES[key];
  return Math.min(max, Math.max(min, value));
}

export function defaultBrushSettings(): Record<BrushId, BrushSettings> {
  return Object.fromEntries(BRUSH_IDS.map((id) => [id, { ...BRUSHES[id].defaults }])) as Record<BrushId, BrushSettings>;
}

/** `#rgb` or `#rrggbb`, with or without the hash, as lower-case `#rrggbb`; anything else is null. */
export function normalizeHex(value: string): string | null {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if (!match) return null;
  const digits = match[1].length === 3 ? [...match[1]].map((c) => c + c).join("") : match[1];
  return `#${digits.toLowerCase()}`;
}
