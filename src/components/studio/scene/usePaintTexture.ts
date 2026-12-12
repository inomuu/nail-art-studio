import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { outline } from "@/lib/nail/outline";
import type { NailParams, ShapeId } from "@/lib/nail/types";
import { layerPixels } from "@/lib/paint/canvas";
import { type CompositeLayer, type NailSurface, surfaceFor } from "@/lib/paint/surface";
import { useStudioStore } from "@/store";
import type { NailId } from "@/store/types";

function refresh(surface: NailSurface, texture: CanvasTexture, layers: CompositeLayer[]) {
  if (surface.render(layers)) texture.needsUpdate = true;
}

/** The nail's colour map. It is recomposited and uploaded at most once per frame, outside React. */
export function usePaintTexture(id: NailId, shape: ShapeId, params: NailParams): CanvasTexture {
  const surface = useMemo(() => surfaceFor(id), [id]);
  const texture = useMemo(() => {
    const created = new CanvasTexture(surface.composite);
    created.colorSpace = SRGBColorSpace;
    created.anisotropy = 8;
    return created;
  }, [surface]);
  useEffect(() => () => texture.dispose(), [texture]);

  useLayoutEffect(() => surface.setOutline(outline(shape, params)), [surface, shape, params]);

  useLayoutEffect(() => {
    surface.invalidate();
    return useStudioStore.subscribe((state, previous) => {
      if (state.paint[id] !== previous.paint[id]) surface.invalidate();
    });
  }, [id, surface]);

  useFrame(() => {
    const layers = useStudioStore
      .getState()
      .paint[id].layers.map(({ id: layerId, visible, opacity }) => ({
        canvas: layerPixels.get(layerId),
        visible,
        opacity,
      }));
    refresh(surface, texture, layers);
  });

  return texture;
}
