/** Pure stage math: stand layout, camera framing, nail lift, drag rotation. No React, no three. */
import type { EditorMode, NailId } from "@/store/types";

export type Vec3 = [number, number, number];

export const NAIL_SPACING = 1.7;
/** Widest nail the layout is framed for: max width plus the extra of a flared tip. */
export const NAIL_MAX_SPAN = 1.65;
export const NAIL_MAX_LENGTH = 3.4;

export const PLINTH = {
  width: NAIL_SPACING * 4 + 2,
  depth: 2,
  baseHeight: 0.12,
  bodyHeight: 0.34,
  puckHeight: 0.2,
} as const;
export const PLINTH_TOP = PLINTH.baseHeight + PLINTH.bodyHeight;
export const PUCK_TOP = PLINTH_TOP + PLINTH.puckHeight;
/** Air between a holder and the lowest point of its nail. */
export const NAIL_GAP = 0.16;
/** Radians the top of every nail leans away from the camera. */
export const NAIL_LEAN = 0.16;
/** Where the single-mode nail's centre sits. */
export const SINGLE_CENTER: Vec3 = [0, 2, 0];

export const CAMERA_FOV = 28;
/** Pointer travel (CSS px) up to which a press still counts as a click or tap. */
export const CLICK_SLOP_PX = 6;

export function nailX(id: NailId): number {
  return (id - 2) * NAIL_SPACING;
}

/** Bounds of a nail's geometry relative to its rotation pivot. */
export interface Extents {
  min: Vec3;
  max: Vec3;
}

/** Lowest Y, relative to the pivot, of the bounds after user rotation (spin, then tilt) and lean. */
export function rotatedMinY(extents: Extents, tilt: number, spin: number): number {
  // The lean and the user tilt are both about X, so they add up.
  const about = tilt - NAIL_LEAN;
  let lowest = Infinity;
  for (const x of [extents.min[0], extents.max[0]]) {
    for (const y of [extents.min[1], extents.max[1]]) {
      for (const z of [extents.min[2], extents.max[2]]) {
        const spunZ = -x * Math.sin(spin) + z * Math.cos(spin);
        lowest = Math.min(lowest, y * Math.cos(about) - spunZ * Math.sin(about));
      }
    }
  }
  return lowest;
}

/**
 * Height of a nail's centre on the stand. It rests at one height and is only lifted further when a
 * rotation would make it dip lower than it does at rest.
 */
export function nailCenterY(extents: Extents, tilt: number, spin: number): number {
  const down = Math.max(-rotatedMinY(extents, 0, 0), -rotatedMinY(extents, tilt, spin));
  return PUCK_TOP + NAIL_GAP + down;
}

export interface FrameBox {
  target: Vec3;
  halfWidth: number;
  halfHeight: number;
  /** How far the content reaches from the target towards the camera. */
  halfDepth: number;
  /** Share of the view the box may fill; the rest is breathing room (and space for overlay controls). */
  fillWidth: number;
  fillHeight: number;
  elevation: number;
}

export const FRAME_BOXES: Record<EditorMode, FrameBox> = {
  five: {
    target: [0, 1.95, 0],
    halfWidth: PLINTH.width / 2,
    // Reaches the top of the longest nail (and so, symmetrically, a little below the plinth).
    halfHeight: PUCK_TOP + NAIL_GAP + NAIL_MAX_LENGTH + 0.1 - 1.95,
    halfDepth: PLINTH.depth / 2,
    fillWidth: 0.95,
    fillHeight: 0.84,
    elevation: 0.15,
  },
  single: {
    target: SINGLE_CENTER,
    halfWidth: NAIL_MAX_SPAN / 2,
    // Framed for the longest nail, so a length change is visible instead of re-zooming.
    halfHeight: NAIL_MAX_LENGTH / 2,
    halfDepth: 0.35,
    fillWidth: 0.78,
    fillHeight: 0.76,
    elevation: 0.08,
  },
};

export interface Framing {
  position: Vec3;
  target: Vec3;
  distance: number;
  minDistance: number;
  maxDistance: number;
}

/** Distance at which the box fits a perspective view of the given aspect (width / height). */
export function fitDistance(box: FrameBox, aspect: number, fovDegrees = CAMERA_FOV): number {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const halfTan = Math.tan((fovDegrees * Math.PI) / 360);
  const forHeight = box.halfHeight / (box.fillHeight * halfTan);
  const forWidth = box.halfWidth / (box.fillWidth * halfTan * safeAspect);
  return Math.max(forHeight, forWidth) + box.halfDepth;
}

/** The default camera for a mode at a canvas aspect ratio. */
export function framing(mode: EditorMode, aspect: number): Framing {
  const box = FRAME_BOXES[mode];
  const distance = fitDistance(box, aspect);
  const [x, y, z] = box.target;
  return {
    position: [x, y + Math.sin(box.elevation) * distance, z + Math.cos(box.elevation) * distance],
    target: [x, y, z],
    distance,
    // Never closer than a fully tilted nail reaches.
    minDistance: Math.max(3, distance * (mode === "five" ? 0.3 : 0.4)),
    maxDistance: distance * 1.8,
  };
}

/** Pointer travel to nail rotation: the surface follows the finger. */
export function dragRotation(dx: number, dy: number, width: number, height: number): { spin: number; tilt: number } {
  // One swipe across the short side of the stage turns the nail by three quarters of a turn.
  const perPixel = (1.5 * Math.PI) / Math.max(280, Math.min(width, height));
  return { spin: dx * perPixel, tilt: dy * perPixel };
}

/** FNV-1a over the 32-bit float pattern of every vertex coordinate. */
export function hashPositions(values: ArrayLike<number>): string {
  const float = new Float32Array(1);
  const bits = new Uint32Array(float.buffer);
  let hash = 0x811c9dc5;
  for (let i = 0; i < values.length; i++) {
    float[0] = values[i];
    hash = Math.imul(hash ^ bits[0], 0x01000193);
  }
  return `${values.length}-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}
