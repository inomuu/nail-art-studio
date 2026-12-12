import { create } from "zustand";
import { createDecorSlice } from "./decorSlice";
import { createHistorySlice } from "./history";
import { createNailsSlice } from "./nailsSlice";
import { createPaintSlice } from "./paintSlice";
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
    ...createPaintSlice(...args),
    ...createDecorSlice(...args),
    ...createHistorySlice(...args),
  }));
}

export const useStudioStore = createStudioStore();
