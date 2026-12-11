"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { Euler, Quaternion, Vector3 } from "three";
import type { StudioProbe } from "@/lib/testHooks";
import { useStudioStore } from "@/store";
import type { NailId } from "@/store/types";
import { hashPositions } from "./layout";
import type { NailRegistry } from "./registry";

/** Publishes `window.__nailStudio`, answered from the mounted three objects. */
export function ProbePublisher({ registry }: { registry: NailRegistry }) {
  const get = useThree((s) => s.get);

  useEffect(() => {
    const handle = (nailId: number) => registry.get(nailId as NailId);
    const probe: StudioProbe = {
      geometrySignature(nailId) {
        const position = handle(nailId)?.mesh.geometry.getAttribute("position");
        return position ? hashPositions(position.array) : null;
      },
      nailScreenPoint(nailId) {
        const nail = handle(nailId);
        if (!nail || !nail.anchor.visible) return null;
        const { camera, gl } = get();
        camera.updateMatrixWorld();
        nail.rotator.updateWorldMatrix(true, false);
        const point = nail.rotator.getWorldPosition(new Vector3()).project(camera);
        if (point.z < -1 || point.z > 1) return null;
        const rect = gl.domElement.getBoundingClientRect();
        return {
          x: rect.left + ((point.x + 1) / 2) * rect.width,
          y: rect.top + ((1 - point.y) / 2) * rect.height,
        };
      },
      cameraPosition() {
        const { x, y, z } = get().camera.position;
        return [x, y, z];
      },
      nailRotation(nailId) {
        const nail = handle(nailId);
        if (!nail) return null;
        nail.rotator.updateWorldMatrix(true, false);
        const world = new Euler().setFromQuaternion(nail.rotator.getWorldQuaternion(new Quaternion()), "XYZ");
        return [world.x, world.y, world.z];
      },
      shapeOf(nailId) {
        return handle(nailId)?.mesh.userData.shape ?? useStudioStore.getState().nails[nailId].shape;
      },
    };
    window.__nailStudio = probe;
    return () => {
      if (window.__nailStudio === probe) delete window.__nailStudio;
    };
  }, [get, registry]);

  return null;
}
