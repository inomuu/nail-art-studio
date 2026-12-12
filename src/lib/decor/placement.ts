import { Quaternion, Vector3 } from "three";
import { nailSurfaceAt } from "@/lib/nail/geometry";
import type { NailParams, ShapeId } from "@/lib/nail/types";
import type { Accessory } from "./accessories";

export interface AccessoryPose {
  position: [number, number, number];
  /** x, y, z, w. */
  quaternion: [number, number, number, number];
  scale: number;
  /** The surface normal the accessory stands on. */
  normal: [number, number, number];
}

const UP = new Vector3(0, 0, 1);

/**
 * Where an accessory sits on its nail now: its UV is looked up on the current surface, so the pose
 * follows every edit of shape or parameters. The accessory's +Z is turned onto the surface normal and
 * then spun about it by `rotation`.
 */
export function accessoryPose(shape: ShapeId, params: NailParams, accessory: Pick<Accessory, "u" | "v" | "size" | "rotation">): AccessoryPose {
  const { position, normal } = nailSurfaceAt(shape, params, accessory.u, accessory.v);
  const aim = new Quaternion().setFromUnitVectors(UP, new Vector3(...normal));
  const spin = new Quaternion().setFromAxisAngle(UP, accessory.rotation);
  const { x, y, z, w } = aim.multiply(spin);
  return { position, quaternion: [x, y, z, w], scale: accessory.size, normal };
}
