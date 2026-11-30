import { create } from "zustand";
import { createHistorySlice } from "./history";
import { createNailsSlice } from "./nailsSlice";
import { createSceneSlice } from "./sceneSlice";
import { createToolsSlice } from "./toolsSlice";
import type { StudioState } from "./types";

export * from "./types";

/** A fresh, independent store: usable as a React hook or through getState/subscribe. */
export function createStudioStore() {
  return create<StudioState>()((...args) => ({
    ...createSceneSlice(...args),
    ...createNailsSlice(...args),
    ...createToolsSlice(...args),
    ...createHistorySlice(...args),
  }));
}

export const useStudioStore = createStudioStore();
