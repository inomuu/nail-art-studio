import type { Group, Mesh } from "three";
import type { NailId } from "@/store/types";

/** The mounted three objects of one nail, read by the test probe. */
export interface NailHandle {
  anchor: Group;
  rotator: Group;
  mesh: Mesh;
}

export type NailRegistry = Map<NailId, NailHandle>;
