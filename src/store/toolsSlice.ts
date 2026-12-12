import type { StateCreator } from "zustand";
import { clampBrushSetting, defaultBrushSettings, normalizeHex } from "@/lib/paint/brushes";
import { loadFavorites, saveFavorites } from "@/lib/color/favorites";
import { FAVORITE_LIMIT, RECENT_LIMIT, type StudioState, type ToolsSlice } from "./types";

export const createToolsSlice: StateCreator<StudioState, [], [], ToolsSlice> = (set, get) => ({
  activeTab: "shapes",
  panelCollapsed: false,
  brush: "normal",
  brushSettings: defaultBrushSettings(),
  brushColor: "#b8325a",
  gradientColor: "#ffe3a8",
  recentColors: [],
  favoriteColors: loadFavorites(),
  setActiveTab: (activeTab) => set({ activeTab }),
  setPanelCollapsed: (panelCollapsed) => set({ panelCollapsed }),
  setBrush: (brush) => set({ brush }),
  setBrushSetting(key, value) {
    const { brush, brushSettings } = get();
    const current = brushSettings[brush];
    const next = clampBrushSetting(key, value, current[key]);
    if (next !== current[key]) set({ brushSettings: { ...brushSettings, [brush]: { ...current, [key]: next } } });
  },
  setBrushColor(value) {
    const brushColor = normalizeHex(value);
    if (brushColor) set({ brushColor });
  },
  chooseColor(value) {
    const color = normalizeHex(value);
    if (!color) return;
    get().setBrushColor(color);
    get().rememberColor(color);
  },
  rememberColor(value) {
    const color = normalizeHex(value);
    if (!color || get().recentColors[0] === color) return;
    set({ recentColors: [color, ...get().recentColors.filter((item) => item !== color)].slice(0, RECENT_LIMIT) });
  },
  toggleFavorite(value) {
    const color = normalizeHex(value);
    if (!color) return;
    const { favoriteColors } = get();
    const next = favoriteColors.includes(color)
      ? favoriteColors.filter((item) => item !== color)
      : [...favoriteColors, color].slice(-FAVORITE_LIMIT);
    set({ favoriteColors: next });
    saveFavorites(next);
  },
  setGradientColor(value) {
    const gradientColor = normalizeHex(value);
    if (gradientColor) set({ gradientColor });
  },
});
