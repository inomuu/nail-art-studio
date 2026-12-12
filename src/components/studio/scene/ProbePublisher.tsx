"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { Euler, type MeshPhysicalMaterial, Quaternion, Vector3 } from "three";
import { context2d, createCanvas } from "@/lib/paint/canvas";
import { surfaceFor } from "@/lib/paint/surface";
import type { StudioProbe } from "@/lib/testHooks";
import { useStudioStore } from "@/store";
import type { NailId } from "@/store/types";
import { hashPositions } from "./layout";
import { pickNail } from "./pickNail";
import type { NailRegistry } from "./registry";

/** Reads an area of a nail's paint texture, scaled to size x size, without touching the texture. */
function readTexture(nailId: number, size: number, x = 0, y = 0, span?: number): Uint8ClampedArray {
  const { composite } = surfaceFor(nailId);
  const copy = context2d(createCanvas(size, size));
  const width = span ?? composite.width;
  copy.drawImage(composite, x, y, width, width, 0, 0, size, size);
  return copy.getImageData(0, 0, size, size).data;
}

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
      paintSignature: (nailId) => hashPositions(readTexture(nailId, 128)),
      paintColorAt(nailId, u, v) {
        const { width, height } = surfaceFor(nailId).composite;
        const [red, green, blue] = readTexture(nailId, 1, Math.floor(u * (width - 1)), Math.floor((1 - v) * (height - 1)), 1);
        return [red, green, blue];
      },
      textureUploads: (nailId) => surfaceFor(nailId).uploads,
      finishOf(nailId) {
        const material = (handle(nailId)?.mesh.material as MeshPhysicalMaterial[] | undefined)?.[0];
        if (!material) return null;
        const { roughness, metalness, opacity, iridescence, bumpMap } = material;
        return { roughness, metalness, opacity, iridescence, sparkle: bumpMap !== null };
      },
      accessories(nailId) {
        const nail = handle(nailId);
        if (!nail) return [];
        const { camera, gl } = get();
        camera.updateMatrixWorld();
        nail.mesh.updateWorldMatrix(true, true);
        const rect = gl.domElement.getBoundingClientRect();
        return nail.mesh.children
          .filter((child) => child.userData.decorId !== undefined)
          .map((child) => {
            const point = child.getWorldPosition(new Vector3()).project(camera);
            const shown = nail.anchor.visible && point.z >= -1 && point.z <= 1;
            const facing = new Vector3(0, 0, 1).transformDirection(child.matrixWorld);
            return {
              id: child.userData.decorId as string,
              type: String(child.children[0]?.userData.accessory ?? ""),
              screen: shown ? { x: rect.left + ((point.x + 1) / 2) * rect.width, y: rect.top + ((1 - point.y) / 2) * rect.height } : null,
              facing: [facing.x, facing.y, facing.z] as [number, number, number],
            };
          });
      },
      surfaceAt(x, y) {
        const { camera, gl } = get();
        const hit = pickNail(registry, camera, gl.domElement, x, y);
        return hit && { nailId: hit.id, u: hit.u, v: hit.v };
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
