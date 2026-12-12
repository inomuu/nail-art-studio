import type { StateCreator } from "zustand";
import { type Accessory, clampSize, clampUnit, DEFAULT_ACCESSORY_SIZE, normalizeAngle } from "@/lib/decor/accessories";
import { normalizeHex } from "@/lib/paint/brushes";
import { NAIL_IDS, type DecorSlice, type NailId, type StudioState } from "./types";

let serial = 0;
const nextId = () => `decor-${++serial}`;

export const createDecorSlice: StateCreator<StudioState, [], [], DecorSlice> = (set, get) => {
  /** Writes one nail's list; a selection that no longer exists is dropped. */
  function write(nailId: NailId, list: readonly Accessory[]) {
    set((state) => {
      const selected = state.selectedDecoration;
      const gone = selected?.nailId === nailId && !list.some((item) => item.id === selected.id);
      return { decorations: { ...state.decorations, [nailId]: list }, ...(gone ? { selectedDecoration: null } : {}) };
    });
  }

  function edit(nailId: NailId, next: readonly Accessory[], label: string, mergeKey?: string) {
    const previous = get().decorations[nailId];
    get().execute({ label, mergeKey, apply: () => write(nailId, next), revert: () => write(nailId, previous) });
  }

  /** Applies `change` to one accessory; nothing happens (no history entry) if it changes nothing. */
  function update(nailId: NailId, id: string, change: Partial<Accessory>, label: string, mergeKey?: string) {
    const list = get().decorations[nailId];
    const found = list.find((item) => item.id === id);
    if (!found || (Object.keys(change) as (keyof Accessory)[]).every((key) => found[key] === change[key])) return;
    edit(nailId, list.map((item) => (item === found ? { ...item, ...change } : item)), label, mergeKey);
  }

  return {
    decorations: Object.fromEntries(NAIL_IDS.map((id) => [id, []])) as unknown as Record<NailId, readonly Accessory[]>,
    selectedDecoration: null,
    armedAccessory: null,
    armAccessory: (armedAccessory) => set({ armedAccessory }),
    selectDecoration: (selectedDecoration) => set({ selectedDecoration }),

    addDecoration(nailId, type, u, v) {
      const accessory: Accessory = {
        id: nextId(),
        type,
        u: clampUnit(u),
        v: clampUnit(v),
        size: DEFAULT_ACCESSORY_SIZE,
        rotation: 0,
        color: get().brushColor,
      };
      const previous = get().decorations[nailId];
      const next = [...previous, accessory];
      get().execute({
        label: "Add accessory",
        apply() {
          write(nailId, next);
          set({ selectedDecoration: { nailId, id: accessory.id } });
        },
        revert: () => write(nailId, previous),
      });
      return accessory.id;
    },

    moveDecoration: (nailId, id, u, v) =>
      update(nailId, id, { u: clampUnit(u), v: clampUnit(v) }, "Move accessory", `decor-move:${id}`),
    resizeDecoration: (nailId, id, size) => update(nailId, id, { size: clampSize(size) }, "Resize accessory", `decor-size:${id}`),
    rotateDecoration: (nailId, id, rotation) =>
      update(nailId, id, { rotation: normalizeAngle(rotation) }, "Rotate accessory", `decor-rotate:${id}`),
    recolorDecoration(nailId, id, value) {
      const color = normalizeHex(value);
      if (color) update(nailId, id, { color }, "Recolour accessory", `decor-color:${id}`);
    },

    duplicateDecoration(nailId, id) {
      const previous = get().decorations[nailId];
      const source = previous.find((item) => item.id === id);
      if (!source) return null;
      const copy: Accessory = {
        ...source,
        id: nextId(),
        u: clampUnit(source.u + (source.u < 0.6 ? 0.1 : -0.1)),
        v: clampUnit(source.v + (source.v < 0.5 ? 0.07 : -0.07)),
      };
      const next = [...previous, copy];
      get().execute({
        label: "Duplicate accessory",
        apply() {
          write(nailId, next);
          set({ selectedDecoration: { nailId, id: copy.id } });
        },
        revert: () => write(nailId, previous),
      });
      return copy.id;
    },

    deleteDecoration(nailId, id) {
      const previous = get().decorations[nailId];
      if (previous.some((item) => item.id === id)) edit(nailId, previous.filter((item) => item.id !== id), "Delete accessory");
    },
  };
};
