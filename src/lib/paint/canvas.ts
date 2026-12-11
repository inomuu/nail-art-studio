/** Canvas creation and the layer pixel registry. Pixels live here, never in the reactive store. */

/** Width and height of every paint canvas, in pixels. */
export const TEXTURE_SIZE = 1024;

export type CanvasFactory = (width: number, height: number) => HTMLCanvasElement;

let factory: CanvasFactory = (width, height) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

/** Tests swap in a headless canvas implementation. */
export function setCanvasFactory(next: CanvasFactory) {
  factory = next;
}

export const createCanvas: CanvasFactory = (width, height) => factory(width, height);

export const context2d = (canvas: HTMLCanvasElement): CanvasRenderingContext2D => canvas.getContext("2d")!;

/** Pixels of each painted layer, by layer id. A layer that was never painted has no canvas. */
export const layerPixels = new Map<string, HTMLCanvasElement>();

export function layerCanvas(layerId: string): HTMLCanvasElement {
  let canvas = layerPixels.get(layerId);
  if (!canvas) {
    canvas = createCanvas(TEXTURE_SIZE, TEXTURE_SIZE);
    layerPixels.set(layerId, canvas);
  }
  return canvas;
}

/**
 * Lets an undoable command remove layers' pixels and bring them back. The canvases are held by the
 * command while removed, so they are freed when it drops out of the history.
 */
export function pixelStash(layerIds: readonly string[]) {
  const held = new Map<string, HTMLCanvasElement>();
  return {
    take() {
      for (const id of layerIds) {
        const canvas = layerPixels.get(id);
        if (canvas) held.set(id, canvas);
        layerPixels.delete(id);
      }
    },
    restore() {
      for (const [id, canvas] of held) layerPixels.set(id, canvas);
      held.clear();
    },
  };
}
