import type { StateCreator } from "zustand";
import type { StudioState, ToolsSlice } from "./types";

export const createToolsSlice: StateCreator<StudioState, [], [], ToolsSlice> = (set) => ({
  activeTab: "shapes",
  panelCollapsed: false,
  setActiveTab: (activeTab) => set({ activeTab }),
  setPanelCollapsed: (panelCollapsed) => set({ panelCollapsed }),
});
