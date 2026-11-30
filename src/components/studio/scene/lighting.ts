import type { LightingId } from "@/store/types";

export interface LightingPreset {
  hemisphere: { sky: string; ground: string; intensity: number };
  key: { color: string; intensity: number };
  fill: { color: string; intensity: number };
  /** Locally rendered reflection studio: wall colour, softbox tint and softbox strength multiplier. */
  environment: { surround: string; tint: string; strength: number };
}

export const LIGHTING: Record<LightingId, LightingPreset> = {
  soft: {
    hemisphere: { sky: "#fffdf9", ground: "#e6dccd", intensity: 0.55 },
    key: { color: "#fff6ec", intensity: 1 },
    fill: { color: "#e8f0f7", intensity: 0.4 },
    environment: { surround: "#a79e93", tint: "#fffdf9", strength: 1 },
  },
  bright: {
    hemisphere: { sky: "#ffffff", ground: "#eee7dc", intensity: 0.75 },
    key: { color: "#fffdf9", intensity: 1.45 },
    fill: { color: "#f2f6fa", intensity: 0.6 },
    environment: { surround: "#bdb6ad", tint: "#ffffff", strength: 1.25 },
  },
  warm: {
    hemisphere: { sky: "#fff3e2", ground: "#e3d0b8", intensity: 0.55 },
    key: { color: "#ffdcb0", intensity: 1.15 },
    fill: { color: "#ffeedc", intensity: 0.4 },
    environment: { surround: "#a89785", tint: "#ffe7cb", strength: 1 },
  },
  cool: {
    hemisphere: { sky: "#eef5ff", ground: "#d8dde4", intensity: 0.55 },
    key: { color: "#d9e8ff", intensity: 1.1 },
    fill: { color: "#cfdff2", intensity: 0.45 },
    environment: { surround: "#969ea8", tint: "#e2eeff", strength: 1 },
  },
};
