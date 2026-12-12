import { type Camera, type Mesh, Raycaster, Vector2 } from "three";
import { MeshBVH, type MeshBVHOptions } from "three-mesh-bvh";
import type { NailId } from "@/store/types";
import type { NailRegistry } from "./registry";

export interface NailHit {
  id: NailId;
  u: number;
  v: number;
}

const raycaster = new Raycaster();
raycaster.firstHitOnly = true;
const pointer = new Vector2();

/** A nail has tens of thousands of triangles and a stroke casts many rays, so each mesh gets a BVH. */
function ensureBoundsTree(mesh: Mesh) {
  // `indirect` leaves the index buffer, and so the material groups, untouched. (Missing from the types.)
  mesh.geometry.boundsTree ??= new MeshBVH(mesh.geometry, { indirect: true } as MeshBVHOptions);
}

/**
 * The paintable surface under a screen point: the nearest visible nail's top or edge (not its
 * underside). `only` restricts the test to one nail.
 */
export function pickNail(
  registry: NailRegistry,
  camera: Camera,
  element: Element,
  clientX: number,
  clientY: number,
  only?: NailId,
): NailHit | null {
  const rect = element.getBoundingClientRect();
  if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
  pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2);
  camera.updateMatrixWorld();
  raycaster.setFromCamera(pointer, camera);

  let best: (NailHit & { distance: number; paintable: boolean }) | null = null;
  for (const [id, { anchor, mesh }] of registry) {
    if (!anchor.visible || (only !== undefined && id !== only)) continue;
    mesh.updateWorldMatrix(true, false);
    ensureBoundsTree(mesh);
    const [hit] = raycaster.intersectObject(mesh, false);
    if (!hit?.uv || (best && hit.distance >= best.distance)) continue;
    // Group 0 is the top surface and the edge; the rest is the unpainted underside.
    const paintable = (hit.faceIndex ?? 0) * 3 < mesh.geometry.groups[0].count;
    best = { id, u: hit.uv.x, v: hit.uv.y, distance: hit.distance, paintable };
  }
  return best?.paintable ? { id: best.id, u: best.u, v: best.v } : null;
}
