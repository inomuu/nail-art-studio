import { type Camera, type Object3D, Raycaster, Vector2 } from "three";
import type { NailId } from "@/store/types";
import type { NailRegistry } from "./registry";

export interface AccessoryHit {
  nailId: NailId;
  id: string;
  distance: number;
}

const raycaster = new Raycaster();
const pointer = new Vector2();

/** The nearest placed accessory under a screen point, on any shown nail. */
export function pickAccessory(
  registry: NailRegistry,
  camera: Camera,
  element: Element,
  clientX: number,
  clientY: number,
): AccessoryHit | null {
  const rect = element.getBoundingClientRect();
  if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
  pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2);
  camera.updateMatrixWorld();
  raycaster.setFromCamera(pointer, camera);

  let best: AccessoryHit | null = null;
  for (const [nailId, { anchor, mesh }] of registry) {
    if (!anchor.visible) continue;
    mesh.updateWorldMatrix(true, true);
    const roots = mesh.children.filter((child) => child.userData.decorId !== undefined);
    const [hit] = raycaster.intersectObjects(roots, true);
    if (!hit || (best && hit.distance >= best.distance)) continue;
    let root: Object3D | null = hit.object;
    while (root && root.userData.decorId === undefined) root = root.parent;
    if (root) best = { nailId, id: root.userData.decorId as string, distance: hit.distance };
  }
  return best;
}
