import type { StateCreator } from "zustand";
import { clampBrushSetting, defaultBrushSettings, normalizeHex } from "@/lib/paint/brushes";
import type { StudioState, ToolsSlice } from "./types";

export const createToolsSlice: StateCreator<StudioState, [], [], ToolsSlice> = (set, get) => ({
  activeTab: "shapes",
  panelCollapsed: false,
  brush: "normal",
  brushSettings: defaultBrushSettings(),
  brushColor: "#b8325a",
  gradientColor: "#ffe3a8",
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
  setGradientColor(value) {
    const gradientColor = normalizeHex(value);
    if (gradientColor) set({ gradientColor });
  },
});
