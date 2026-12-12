import type { StateCreator } from "zustand";
import { finishActiveStroke } from "@/lib/paint/activeStroke";
import { context2d, layerCanvas, layerPixels, pixelStash } from "@/lib/paint/canvas";
import type { StrokePatch } from "@/lib/paint/surface";
import { MAX_LAYERS, NAIL_IDS, type LayerMeta, type NailId, type NailPaint, type PaintSlice, type StudioState } from "./types";

let layerSerial = 0;

function newLayer(existing: readonly LayerMeta[]): LayerMeta {
  const used = existing.map((layer) => Number(/^Layer (\d+)$/.exec(layer.name)?.[1] ?? 0));
  layerSerial += 1;
  return { id: `layer-${layerSerial}`, name: `Layer ${Math.max(0, ...used) + 1}`, visible: true, opacity: 1 };
}

function blankPaint(): NailPaint {
  const layer = newLayer([]);
  return { layers: [layer], activeLayerId: layer.id, revision: 0 };
}

type Layers = Pick<NailPaint, "layers" | "activeLayerId">;

const isBlank = ({ layers }: Layers) => layers.length === 1 && !layerPixels.has(layers[0].id);

export const createPaintSlice: StateCreator<StudioState, [], [], PaintSlice> = (set, get) => {
  /** Writes a nail's layers and bumps its revision, which tells the 3D view to recomposite. */
  function write(id: NailId, change: Partial<Layers>) {
    set((state) => ({
      paint: { ...state.paint, [id]: { ...state.paint[id], ...change, revision: state.paint[id].revision + 1 } },
    }));
  }

  const snapshot = (id: NailId): Layers => {
    const { layers, activeLayerId } = get().paint[id];
    return { layers, activeLayerId };
  };

  function editLayers(id: NailId, next: Layers, label: string, mergeKey?: string) {
    const previous = snapshot(id);
    get().execute({ label, mergeKey, apply: () => write(id, next), revert: () => write(id, previous) });
  }

  function updateLayer(id: NailId, layerId: string, change: Partial<LayerMeta>, label: string, mergeKey?: string) {
    finishActiveStroke();
    const current = snapshot(id);
    const layer = current.layers.find((item) => item.id === layerId);
    if (!layer || Object.entries(change).every(([key, value]) => layer[key as keyof LayerMeta] === value)) return;
    const layers = current.layers.map((item) => (item === layer ? { ...item, ...change } : item));
    editLayers(id, { ...current, layers }, label, mergeKey);
  }

  /** Replaces each listed nail's layers with one empty layer and removes its accessories, as a single history entry. */
  function clear(ids: readonly NailId[], label: string) {
    finishActiveStroke();
    const targets = ids.filter((id) => !isBlank(get().paint[id]) || get().decorations[id].length > 0);
    if (!targets.length) return;
    const edits = targets.map((id) => {
      const previous = snapshot(id);
      const { layers, activeLayerId } = blankPaint();
      const accessories = get().decorations[id];
      return {
        id,
        previous,
        accessories,
        next: { layers, activeLayerId },
        stash: pixelStash(previous.layers.map((l) => l.id)),
      };
    });
    get().execute({
      label,
      apply() {
        for (const { id, next, stash } of edits) {
          stash.take();
          write(id, next);
        }
        set((state) => ({
          decorations: { ...state.decorations, ...Object.fromEntries(edits.map(({ id }) => [id, []])) },
          selectedDecoration: edits.some(({ id }) => id === state.selectedDecoration?.nailId) ? null : state.selectedDecoration,
        }));
      },
      revert() {
        for (const { id, previous, stash } of edits) {
          stash.restore();
          write(id, previous);
        }
        set((state) => ({
          decorations: { ...state.decorations, ...Object.fromEntries(edits.map(({ id, accessories }) => [id, accessories])) },
        }));
      },
    });
  }

  return {
    paint: Object.fromEntries(NAIL_IDS.map((id) => [id, blankPaint()])) as Record<NailId, NailPaint>,

    addLayer(id) {
      finishActiveStroke();
      const { layers, activeLayerId } = snapshot(id);
      if (layers.length >= MAX_LAYERS) return;
      const added = newLayer(layers);
      const above = layers.findIndex((layer) => layer.id === activeLayerId) + 1;
      const previous = { layers, activeLayerId };
      const next = { layers: [...layers.slice(0, above), added, ...layers.slice(above)], activeLayerId: added.id };
      const stash = pixelStash([added.id]);
      get().execute({
        label: "Add layer",
        apply() {
          stash.restore();
          write(id, next);
        },
        revert() {
          stash.take();
          write(id, previous);
        },
      });
    },

    selectLayer(id, layerId) {
      finishActiveStroke();
      const { layers, activeLayerId } = get().paint[id];
      if (layerId !== activeLayerId && layers.some((layer) => layer.id === layerId)) {
        write(id, { activeLayerId: layerId });
      }
    },

    moveLayer(id, layerId, delta) {
      finishActiveStroke();
      const current = snapshot(id);
      const from = current.layers.findIndex((layer) => layer.id === layerId);
      const to = from + delta;
      if (from < 0 || to < 0 || to >= current.layers.length) return;
      const layers = [...current.layers];
      [layers[from], layers[to]] = [layers[to], layers[from]];
      editLayers(id, { ...current, layers }, "Reorder layers");
    },

    removeLayer(id, layerId) {
      finishActiveStroke();
      const previous = snapshot(id);
      const index = previous.layers.findIndex((layer) => layer.id === layerId);
      if (index < 0 || previous.layers.length === 1) return;
      const layers = previous.layers.filter((layer) => layer.id !== layerId);
      const activeLayerId =
        previous.activeLayerId === layerId ? layers[Math.max(0, index - 1)].id : previous.activeLayerId;
      const stash = pixelStash([layerId]);
      get().execute({
        label: "Delete layer",
        apply() {
          stash.take();
          write(id, { layers, activeLayerId });
        },
        revert() {
          stash.restore();
          write(id, previous);
        },
      });
    },

    setLayerVisible: (id, layerId, visible) =>
      updateLayer(id, layerId, { visible }, visible ? "Show layer" : "Hide layer"),

    setLayerOpacity(id, layerId, opacity) {
      if (!Number.isFinite(opacity)) return;
      const clamped = Math.min(1, Math.max(0, opacity));
      updateLayer(id, layerId, { opacity: clamped }, "Layer opacity", `layer-opacity:${layerId}`);
    },

    commitStroke(id, layerId, { rect, before, after }: StrokePatch) {
      const put = (pixels: ImageData) => {
        context2d(layerCanvas(layerId)).putImageData(pixels, rect.x, rect.y);
        write(id, {});
      };
      get().execute({ label: "Brush stroke", apply: () => put(after), revert: () => put(before) });
    },

    clearNail: (id) => clear([id], "Clear nail"),
    clearAll: () => clear(NAIL_IDS, "Clear all nails"),
  };
};
