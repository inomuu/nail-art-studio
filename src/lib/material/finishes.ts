export const FINISH_IDS = [
  "glossy",
  "matte",
  "jelly",
  "transparent",
  "pearl",
  "metallic",
  "chrome",
  "holographic",
  "glitter",
] as const;
export type FinishId = (typeof FINISH_IDS)[number];

export const FINISH_LABELS: Record<FinishId, string> = {
  glossy: "Glossy",
  matte: "Matte",
  jelly: "Jelly",
  transparent: "Transparent",
  pearl: "Pearl",
  metallic: "Metallic",
  chrome: "Chrome",
  holographic: "Holographic",
  glitter: "Glitter",
};

/** The `MeshPhysicalMaterial` parameters of the polished top surface. */
export interface FinishPreset {
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  /** Surface opacity below 1 lets the nail underneath and the background show through. */
  opacity: number;
  iridescence: number;
  iridescenceIOR: number;
  iridescenceThicknessRange: [number, number];
  sheen: number;
  sheenColor: string;
  sheenRoughness: number;
  envMapIntensity: number;
  ior: number;
  /** Sparkle: strength of the bump map made of tiny facets. 0 = none. */
  sparkle: number;
}

const BASE: FinishPreset = {
  roughness: 0.24,
  metalness: 0,
  clearcoat: 1,
  clearcoatRoughness: 0.05,
  opacity: 1,
  iridescence: 0,
  iridescenceIOR: 1.3,
  iridescenceThicknessRange: [100, 400],
  sheen: 0,
  sheenColor: "#ffffff",
  sheenRoughness: 0.5,
  envMapIntensity: 1,
  ior: 1.5,
  sparkle: 0,
};

const finish = (patch: Partial<FinishPreset>): FinishPreset => ({ ...BASE, ...patch });

export const FINISHES: Record<FinishId, FinishPreset> = {
  glossy: finish({}),
  matte: finish({ roughness: 0.92, clearcoat: 0, clearcoatRoughness: 0.6, envMapIntensity: 0.35 }),
  jelly: finish({ roughness: 0.06, opacity: 0.8, ior: 1.45, clearcoatRoughness: 0.02, sheen: 0.6, sheenColor: "#ffffff", sheenRoughness: 0.2 }),
  transparent: finish({ roughness: 0.04, opacity: 0.32, clearcoatRoughness: 0.02, envMapIntensity: 1.3 }),
  pearl: finish({
    roughness: 0.3,
    iridescence: 0.7,
    iridescenceIOR: 1.6,
    iridescenceThicknessRange: [150, 500],
    sheen: 1,
    sheenColor: "#fff3f8",
    sheenRoughness: 0.35,
  }),
  metallic: finish({ roughness: 0.32, metalness: 0.85, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 1.2 }),
  chrome: finish({ roughness: 0.03, metalness: 1, clearcoat: 0.2, clearcoatRoughness: 0.02, envMapIntensity: 1.9 }),
  holographic: finish({
    roughness: 0.14,
    metalness: 0.45,
    iridescence: 1,
    iridescenceIOR: 2,
    iridescenceThicknessRange: [200, 900],
    envMapIntensity: 1.5,
  }),
  glitter: finish({ roughness: 0.38, metalness: 0.5, clearcoat: 0.8, clearcoatRoughness: 0.12, sparkle: 1, envMapIntensity: 1.4 }),
};

export const isFinishId = (value: unknown): value is FinishId =>
  typeof value === "string" && (FINISH_IDS as readonly string[]).includes(value);
