import type { StateCreator } from "zustand";
import { clampParam, DEFAULT_PARAMS, PARAM_KEYS } from "@/lib/nail/types";
import { NAIL_IDS, type NailDesign, type NailsSlice, type StudioState } from "./types";

const matches = (a: NailDesign, b: NailDesign) =>
  a.shape === b.shape && PARAM_KEYS.every((key) => a.params[key] === b.params[key]);

export const createNailsSlice: StateCreator<StudioState, [], [], NailsSlice> = (set, get) => {
  /** Commands swap whole snapshots, so revert/redo restore the exact previous objects. */
  function replaceNail(next: NailDesign) {
    set((state) => ({ nails: state.nails.map((nail) => (nail.id === next.id ? next : nail)) }));
  }

  function editNail(previous: NailDesign, next: NailDesign, label: string, mergeKey?: string) {
    get().execute({
      label,
      mergeKey,
      apply: () => replaceNail(next),
      revert: () => replaceNail(previous),
    });
  }

  return {
    nails: NAIL_IDS.map((id): NailDesign => ({ id, shape: "oval", params: { ...DEFAULT_PARAMS }, finish: "glossy" })),
    setShape(id, shape) {
      const nail = get().nails[id];
      if (nail.shape === shape) return;
      editNail(nail, { ...nail, shape }, "Change shape");
    },
    setParam(id, key, value) {
      const nail = get().nails[id];
      const clamped = clampParam(key, value);
      if (nail.params[key] === clamped) return;
      const next = { ...nail, params: { ...nail.params, [key]: clamped } };
      editNail(nail, next, `Change ${key}`, `param:${id}:${key}`);
    },
    setFinish(id, finish) {
      const nail = get().nails[id];
      if (nail.finish === finish) return;
      editNail(nail, { ...nail, finish }, "Change finish");
    },
    setFinishAll(finish) {
      const previous = get().nails;
      if (previous.every((nail) => nail.finish === finish)) return;
      const next = previous.map((nail) => (nail.finish === finish ? nail : { ...nail, finish }));
      get().execute({
        label: "Change finish of all nails",
        apply: () => set({ nails: next }),
        revert: () => set({ nails: previous }),
      });
    },
    applyToAll(sourceId) {
      const previous = get().nails;
      const source = previous[sourceId];
      if (previous.every((nail) => matches(nail, source))) return;
      const next = previous.map((nail) =>
        matches(nail, source) ? nail : { ...nail, shape: source.shape, params: { ...source.params } },
      );
      get().execute({
        label: "Apply to all nails",
        apply: () => set({ nails: next }),
        revert: () => set({ nails: previous }),
      });
    },
  };
};
