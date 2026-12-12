export const ACCESSORY_IDS = ["rhinestone", "pearl", "crystal", "charm", "flower", "bow", "jewelry"] as const;
export type AccessoryId = (typeof ACCESSORY_IDS)[number];

export const ACCESSORY_LABELS: Record<AccessoryId, string> = {
  rhinestone: "Rhinestone",
  pearl: "Pearl",
  crystal: "Crystal",
  charm: "Metallic charm",
  flower: "3D flower",
  bow: "Tiny bow",
  jewelry: "Jewelry piece",
};

/** Default colours so a fresh card previews like the real thing. */
export const ACCESSORY_PREVIEW_COLORS: Record<AccessoryId, string> = {
  rhinestone: "#e8f1ff",
  pearl: "#fbf4ee",
  crystal: "#c9b6f2",
  charm: "#d9ae45",
  flower: "#f4a6b8",
  bow: "#f08cb7",
  jewelry: "#d9ae45",
};

/** An accessory attached to a nail's surface by UV. `size` scales it, `rotation` is radians about the normal. */
export interface Accessory {
  id: string;
  type: AccessoryId;
  u: number;
  v: number;
  size: number;
  rotation: number;
  /** `#rrggbb`. */
  color: string;
}

export const SIZE_RANGE = { min: 0.4, max: 2.6, step: 0.05 } as const;
export const ROTATION_RANGE = { min: -Math.PI, max: Math.PI, step: 0.05 } as const;
export const DEFAULT_ACCESSORY_SIZE = 1;

export const clampSize = (size: number): number =>
  Number.isFinite(size) ? Math.min(SIZE_RANGE.max, Math.max(SIZE_RANGE.min, size)) : DEFAULT_ACCESSORY_SIZE;

/** Wraps into (-PI, PI]; a non-finite angle is 0. */
export function normalizeAngle(angle: number): number {
  if (!Number.isFinite(angle)) return 0;
  if (angle > -Math.PI && angle <= Math.PI) return angle;
  const wrapped = ((((angle + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
  return wrapped === -Math.PI ? Math.PI : wrapped;
}

export const clampUnit = (value: number): number => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0.5);

export const isAccessoryId = (value: unknown): value is AccessoryId =>
  typeof value === "string" && (ACCESSORY_IDS as readonly string[]).includes(value);
