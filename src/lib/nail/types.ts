export const SHAPE_IDS = [
  "square",
  "squoval",
  "round",
  "oval",
  "almond",
  "coffin",
  "stiletto",
  "flare",
  "mountain",
] as const;

export type ShapeId = (typeof SHAPE_IDS)[number];

export const SHAPE_LABELS: Record<ShapeId, string> = {
  square: "Square",
  squoval: "Squoval",
  round: "Round",
  oval: "Oval",
  almond: "Almond",
  coffin: "Coffin / Ballerina",
  stiletto: "Stiletto",
  flare: "Flare",
  mountain: "Mountain Peak",
};

/** Nail-local units. `tipShape` is 0..1: 0 = softer / blunter tip, 1 = sharper / crisper tip. */
export interface NailParams {
  length: number;
  width: number;
  curvature: number;
  tipShape: number;
  thickness: number;
}

export type ParamKey = keyof NailParams;

export const PARAM_KEYS = ["length", "width", "curvature", "tipShape", "thickness"] as const;

export const PARAM_RANGES: Record<ParamKey, { label: string; min: number; max: number; step: number }> = {
  length: { label: "Length", min: 1.4, max: 3.4, step: 0.05 },
  width: { label: "Width", min: 0.75, max: 1.35, step: 0.01 },
  curvature: { label: "Curvature", min: 0, max: 1, step: 0.01 },
  tipShape: { label: "Tip shape", min: 0, max: 1, step: 0.01 },
  thickness: { label: "Thickness", min: 0.04, max: 0.18, step: 0.005 },
};

export const DEFAULT_PARAMS: NailParams = {
  length: 2.2,
  width: 1,
  curvature: 0.5,
  tipShape: 0.5,
  thickness: 0.09,
};

/** Clamps into PARAM_RANGES; a non-finite value falls back to the default. */
export function clampParam(key: ParamKey, value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_PARAMS[key];
  const { min, max } = PARAM_RANGES[key];
  return Math.min(max, Math.max(min, value));
}
