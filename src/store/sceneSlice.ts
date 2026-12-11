import type { StateCreator } from "zustand";
import type { NailId, NailRotation, SceneSlice, StudioState } from "./types";

const MAX_TILT = Math.PI / 2;

const restRotation = (): NailRotation => ({ spin: 0, tilt: 0 });

const finiteOrZero = (value: number) => (Number.isFinite(value) ? value : 0);

/** View state only: nothing here goes through history. */
export const createSceneSlice: StateCreator<StudioState, [], [], SceneSlice> = (set, get) => {
  function setRotation(id: NailId, next: NailRotation) {
    const { rotations } = get();
    const current = rotations[id];
    if (current.spin === next.spin && current.tilt === next.tilt) return;
    set({ rotations: { ...rotations, [id]: next } });
  }

  return {
    mode: "five",
    selectedNailId: 2,
    background: "ivory",
    lighting: "soft",
    rotateMode: false,
    rotations: { 0: restRotation(), 1: restRotation(), 2: restRotation(), 3: restRotation(), 4: restRotation() },
    cameraResetToken: 0,
    setMode: (mode) => set({ mode }),
    selectNail: (selectedNailId) => set({ selectedNailId }),
    setBackground: (background) => set({ background }),
    setLighting: (lighting) => set({ lighting }),
    setRotateMode: (rotateMode) => set({ rotateMode }),
    rotateNail(id, deltaSpin, deltaTilt) {
      const { spin, tilt } = get().rotations[id];
      setRotation(id, {
        spin: spin + finiteOrZero(deltaSpin),
        tilt: Math.min(MAX_TILT, Math.max(-MAX_TILT, tilt + finiteOrZero(deltaTilt))),
      });
    },
    resetNailRotation: (id) => setRotation(id, restRotation()),
    requestCameraReset: () => set((state) => ({ cameraResetToken: state.cameraResetToken + 1 })),
  };
};
