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
  /** Fingerprint of a nail's paint texture. */
  paintSignature(nailId: number): string;
  /** Colour [r, g, b] of a nail's paint texture at a UV. */
  paintColorAt(nailId: number, u: number, v: number): [number, number, number];
  /** How many times a nail's paint texture has been recomposited for upload. */
  textureUploads(nailId: number): number;
  /** Look of the polished top surface of a mounted nail, or null if it is not mounted. */
  finishOf(nailId: number): { roughness: number; metalness: number; opacity: number; iridescence: number; sparkle: boolean } | null;
  /** The accessories mounted on a nail: id, type, centre in page pixels (null if not shown) and the world direction they face. */
  accessories(nailId: number): { id: string; type: string; screen: { x: number; y: number } | null; facing: [number, number, number] }[];
  /** The paintable nail surface under a page point, or null. */
  surfaceAt(x: number, y: number): { nailId: number; u: number; v: number } | null;
}

declare global {
  interface Window {
    __nailStudio?: StudioProbe;
  }
}
