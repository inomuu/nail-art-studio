import type { ShapeId } from "@/lib/nail/types";

/** Read-only probe of the live 3D scene, published on `window` for end-to-end tests. */
export interface StudioProbe {
  /** Fingerprint of the vertex data of the mounted mesh of a nail, or null if it is not mounted. */
  geometrySignature(nailId: number): string | null;
  /** Centre of a nail in CSS pixels relative to the page viewport, or null if it is not shown. */
  nailScreenPoint(nailId: number): { x: number; y: number } | null;
  /** Camera world position. */
  cameraPosition(): [number, number, number];
  /** Applied world-space rotation of a nail's user rotation group [x, y, z] radians. */
  nailRotation(nailId: number): [number, number, number] | null;
  shapeOf(nailId: number): ShapeId;
}

declare global {
  interface Window {
    __nailStudio?: StudioProbe;
  }
}
