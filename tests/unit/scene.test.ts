import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import {
  CAMERA_FOV,
  dragRotation,
  type Extents,
  FRAME_BOXES,
  framing,
  hashPositions,
  NAIL_GAP,
  NAIL_LEAN,
  NAIL_MAX_LENGTH,
  NAIL_MAX_SPAN,
  NAIL_SPACING,
  nailCenterY,
  nailX,
  PLINTH,
  PUCK_TOP,
  rotatedMinY,
} from "@/components/studio/scene/layout";
import { LIGHTING } from "@/components/studio/scene/lighting";
import { PARAM_RANGES } from "@/lib/nail/types";
import { type EditorMode, NAIL_IDS } from "@/store/types";

describe("stand layout", () => {
  it("places five nails symmetrically without overlap at the widest size", () => {
    const xs = NAIL_IDS.map(nailX);
    expect(xs[2]).toBe(0);
    expect(xs[0]).toBeCloseTo(-xs[4]);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeCloseTo(NAIL_SPACING);
    expect(NAIL_SPACING).toBeGreaterThan(NAIL_MAX_SPAN);
    expect(NAIL_MAX_SPAN).toBeGreaterThan(PARAM_RANGES.width.max);
    expect(NAIL_MAX_LENGTH).toBe(PARAM_RANGES.length.max);
    expect(PLINTH.width / 2).toBeGreaterThan(xs[4] + NAIL_MAX_SPAN / 2);
  });
});

describe("camera framing", () => {
  const cases: [EditorMode, number][] = (["five", "single"] as const).flatMap((mode) =>
    [0.4, 0.5, 0.75, 1, 1.6, 2.5].map((aspect): [EditorMode, number] => [mode, aspect]),
  );

  it.each(cases)("keeps the %s content on screen at aspect %f", (mode, aspect) => {
    const view = framing(mode, aspect);
    const camera = new PerspectiveCamera(CAMERA_FOV, aspect, 0.1, 400);
    camera.position.set(...view.position);
    camera.lookAt(...view.target);
    camera.updateMatrixWorld();

    // The real content: nails (and the plinth in five mode) at their largest.
    const halfWidth = mode === "five" ? PLINTH.width / 2 : NAIL_MAX_SPAN / 2;
    const bottom = mode === "five" ? 0 : view.target[1] - NAIL_MAX_LENGTH / 2;
    const top =
      mode === "five" ? PUCK_TOP + NAIL_GAP + NAIL_MAX_LENGTH : view.target[1] + NAIL_MAX_LENGTH / 2;
    const depth = FRAME_BOXES[mode].halfDepth;
    let widest = 0;
    let tallest = 0;
    for (const x of [-halfWidth, halfWidth]) {
      for (const y of [bottom, top]) {
        for (const z of [-depth, depth]) {
          const point = new Vector3(x, y, z).project(camera);
          widest = Math.max(widest, Math.abs(point.x));
          tallest = Math.max(tallest, Math.abs(point.y));
        }
      }
    }
    expect(widest).toBeLessThan(1);
    expect(tallest).toBeLessThan(0.95);
    // Not needlessly small either: one of the two directions is well filled.
    expect(Math.max(widest, tallest)).toBeGreaterThan(0.65);
    expect(view.minDistance).toBeLessThan(view.distance);
    expect(view.maxDistance).toBeGreaterThan(view.distance);
  });

  it("moves back as the canvas narrows, and enlarges the single nail", () => {
    expect(framing("five", 0.5).distance).toBeGreaterThan(framing("five", 1).distance);
    for (const aspect of [0.5, 1, 2.5]) {
      expect(framing("single", aspect).distance).toBeLessThan(framing("five", aspect).distance);
    }
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])("treats an unusable aspect %f as square", (aspect) => {
    expect(framing("five", aspect).distance).toBe(framing("five", 1).distance);
  });
});

describe("nail lift on the stand", () => {
  const extents = (length: number, width: number): Extents => ({
    min: [-width / 2, -length / 2, -0.3],
    max: [width / 2, length / 2, 0.3],
  });
  const poses = [-Math.PI / 2, -0.8, 0, 0.8, Math.PI / 2].flatMap((tilt) =>
    [0, 0.8, Math.PI / 2, Math.PI, 4.5].map((spin) => ({ tilt, spin })),
  );

  it.each([
    [1.4, 1.35],
    [2.2, 1],
    [3.4, 0.75],
  ])("never sinks a %f x %f nail into its holder", (length, width) => {
    const bounds = extents(length, width);
    const rest = nailCenterY(bounds, 0, 0);
    for (const { tilt, spin } of poses) {
      const center = nailCenterY(bounds, tilt, spin);
      expect(center + rotatedMinY(bounds, tilt, spin)).toBeGreaterThanOrEqual(PUCK_TOP + NAIL_GAP - 1e-9);
      expect(center).toBeGreaterThanOrEqual(rest);
    }
  });

  it("adds the lean to the tilt", () => {
    const flat: Extents = { min: [0, -1, 0], max: [0, 1, 0] };
    expect(rotatedMinY(flat, NAIL_LEAN, 0)).toBeCloseTo(-1);
    expect(rotatedMinY(flat, 0, 0)).toBeCloseTo(-Math.cos(NAIL_LEAN));
  });
});

describe("drag rotation", () => {
  it.each([
    { dx: 10, dy: 0, spin: 1, tilt: 0 },
    { dx: -10, dy: 0, spin: -1, tilt: 0 },
    { dx: 0, dy: 10, spin: 0, tilt: 1 },
    { dx: 0, dy: -10, spin: 0, tilt: -1 },
  ])("follows the pointer ($dx, $dy)", ({ dx, dy, spin, tilt }) => {
    const turn = dragRotation(dx, dy, 800, 600);
    expect(Math.sign(turn.spin)).toBe(spin);
    expect(Math.sign(turn.tilt)).toBe(tilt);
  });

  it("scales with the short side, with a floor for tiny stages", () => {
    expect(dragRotation(600, 0, 900, 600).spin).toBeCloseTo(1.5 * Math.PI);
    expect(dragRotation(10, 0, 0, 0).spin).toBeCloseTo(dragRotation(10, 0, 280, 280).spin);
  });
});

describe("geometry signature", () => {
  it("is stable and sensitive to any coordinate and to the count", () => {
    const base = hashPositions(new Float32Array([0, 1, 2, 3, 4, 5]));
    expect(hashPositions([0, 1, 2, 3, 4, 5])).toBe(base);
    expect(hashPositions([0, 1, 2, 3, 4, 5.001])).not.toBe(base);
    expect(hashPositions([1, 0, 2, 3, 4, 5])).not.toBe(base);
    expect(hashPositions([0, 1, 2])).not.toBe(base);
  });
});

describe("lighting presets", () => {
  it.each(Object.entries(LIGHTING))("%s has valid colours and positive intensities", (_id, preset) => {
    const { hemisphere, key, fill, environment } = preset;
    for (const color of [hemisphere.sky, hemisphere.ground, key.color, fill.color, environment.surround, environment.tint]) {
      expect(color).toMatch(/^#[0-9a-f]{6}$/);
    }
    for (const value of [hemisphere.intensity, key.intensity, fill.intensity, environment.strength]) {
      expect(value).toBeGreaterThan(0);
    }
  });

  it("makes bright brighter than soft", () => {
    expect(LIGHTING.bright.key.intensity).toBeGreaterThan(LIGHTING.soft.key.intensity);
    expect(LIGHTING.bright.environment.strength).toBeGreaterThan(LIGHTING.soft.environment.strength);
  });
});
