"use client";

import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { Group, Mesh } from "three";
import { acceleratedRaycast } from "three-mesh-bvh";
import { finishMaterialProps } from "@/lib/material/props";
import { createNailGeometry } from "@/lib/nail/geometry";
import { useStudioStore } from "@/store";
import type { NailId } from "@/store/types";
import { Accessories } from "./Accessories";
import { type Extents, NAIL_LEAN, nailCenterY, nailX, SINGLE_CENTER } from "./layout";
import type { NailRegistry } from "./registry";
import { usePaintTexture } from "./usePaintTexture";
import { useSelectOnClick } from "./useSelectOnClick";

const UNDERSIDE = "#ead2c6";

/**
 * One nail. Hierarchy: anchor (nail centre in the world) > lean > rotator (user spin / tilt) > mesh,
 * with the mesh shifted so the pivot is in the middle of the nail.
 */
export const NailModel = memo(function NailModel({ id, registry }: { id: NailId; registry: NailRegistry }) {
  const nail = useStudioStore((s) => s.nails[id]);
  const single = useStudioStore((s) => s.mode === "single");
  const shown = useStudioStore((s) => s.mode === "five" || s.selectedNailId === id);
  const select = useSelectOnClick(id);

  const { shape, finish } = nail;
  const finishProps = useMemo(() => finishMaterialProps(finish), [finish]);
  const { length, width, curvature, tipShape, thickness } = nail.params;
  const { geometry, extents, depthCenter } = useMemo(() => {
    const created = createNailGeometry(shape, { length, width, curvature, tipShape, thickness });
    created.computeBoundingBox();
    const { min, max } = created.boundingBox!;
    const middle = (min.z + max.z) / 2;
    const bounds: Extents = { min: [min.x, min.y, min.z - middle], max: [max.x, max.y, max.z - middle] };
    return { geometry: created, extents: bounds, depthCenter: middle };
  }, [shape, length, width, curvature, tipShape, thickness]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const paint = usePaintTexture(id, shape, nail.params);

  const anchorRef = useRef<Group>(null);
  const rotatorRef = useRef<Group>(null);
  const meshRef = useRef<Mesh>(null);

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const rotator = rotatorRef.current;
    const mesh = meshRef.current;
    if (!anchor || !rotator || !mesh) return;
    registry.set(id, { anchor, rotator, mesh });
    return () => void registry.delete(id);
  }, [id, registry]);

  // Rotation is applied straight to the objects: dragging must not re-render React.
  useLayoutEffect(() => {
    const pose = () => {
      const anchor = anchorRef.current;
      const rotator = rotatorRef.current;
      if (!anchor || !rotator) return;
      const { spin, tilt } = useStudioStore.getState().rotations[id];
      // Order XYZ: spin about the nail's own long axis first, then tilt about X.
      rotator.rotation.set(tilt, spin, 0, "XYZ");
      if (single) anchor.position.set(...SINGLE_CENTER);
      else anchor.position.set(nailX(id), nailCenterY(extents, tilt, spin), 0);
    };
    pose();
    return useStudioStore.subscribe((state, previous) => {
      if (state.rotations[id] !== previous.rotations[id]) pose();
    });
  }, [id, single, extents]);

  return (
    <group ref={anchorRef} visible={shown}>
      <group rotation-x={-NAIL_LEAN}>
        <group ref={rotatorRef}>
          <mesh
            ref={meshRef}
            geometry={geometry}
            position-z={-depthCenter}
            userData={{ shape }}
            // Uses the bounds tree that painting builds on the geometry.
            raycast={acceleratedRaycast}
            // Hidden objects are still hit by raycasts, so they get no handler.
            onClick={shown ? select : undefined}
          >
            <meshPhysicalMaterial
              // A new finish is a new material: flags such as `transparent` need a recompile.
              key={finish}
              attach="material-0"
              // The polish colour is the base of the paint texture.
              map={paint}
              {...finishProps}
            />
            <meshPhysicalMaterial
              attach="material-1"
              color={UNDERSIDE}
              roughness={0.45}
              clearcoat={0.35}
              clearcoatRoughness={0.25}
            />
            <Accessories nailId={id} shape={shape} params={nail.params} />
          </mesh>
        </group>
      </group>
    </group>
  );
});
