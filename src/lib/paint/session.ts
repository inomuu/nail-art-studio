/** One press-drag-release on a nail: reads the brush from the store, draws, and records the result. */
import type { createStudioStore } from "@/store";
import type { NailId } from "@/store/types";
import { setActiveStroke } from "./activeStroke";
import { layerCanvas } from "./canvas";
import type { NailSurface } from "./surface";

export interface PaintSession {
  nailId: NailId;
  moveTo(u: number, v: number): void;
  /** The pointer left the nail. */
  lift(): void;
  /** Finishes the stroke and records it as one undo step. */
  end(): void;
  /** Discards the stroke, leaving no history entry. */
  cancel(): void;
}

/** Null when the nail's active layer is hidden: painting there would show nothing. */
export function startPaintSession(
  store: ReturnType<typeof createStudioStore>,
  nailId: NailId,
  surface: NailSurface,
  random: () => number = Math.random,
): PaintSession | null {
  const { paint, brush, brushSettings, brushColor, gradientColor } = store.getState();
  const { layers, activeLayerId } = paint[nailId];
  if (!layers.find((layer) => layer.id === activeLayerId)?.visible) return null;
  const stroke = surface.beginStroke(layerCanvas(activeLayerId), {
    brush,
    settings: brushSettings[brush],
    color: brushColor,
    gradientColor,
    random,
  });
  let open = true;
  const end = () => {
    if (!open) return;
    open = false;
    setActiveStroke(null);
    const patch = stroke.end();
    if (patch) store.getState().commitStroke(nailId, activeLayerId, patch);
  };
  setActiveStroke(end);
  return {
    nailId,
    moveTo: (u, v) => {
      if (open) stroke.moveTo(u, v);
    },
    lift: () => {
      if (open) stroke.lift();
    },
    end,
    cancel() {
      if (!open) return;
      open = false;
      setActiveStroke(null);
      stroke.cancel();
    },
  };
}
