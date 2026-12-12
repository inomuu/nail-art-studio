/** Pure stroke math: texture mapping, path smoothing and dab placement. No canvas, no DOM. */
import type { Bounds, Point } from "@/lib/nail/outline";

/**
 * UV to texture-canvas pixels. A three.js CanvasTexture is flipped vertically on upload, so v = 0
 * (the cuticle) is the bottom row of the canvas.
 */
export function uvToPixel(u: number, v: number, size: number): Point {
  return [u * size, (1 - v) * size];
}

/**
 * The texture is square but the nail is not: UVs span the outline's bounding box. Strokes are laid out
 * in nail-local units (origin at the canvas top left, y down) and scaled per axis when drawn, so a
 * round dab stays round on the nail.
 */
export interface NailSpace {
  width: number;
  height: number;
}

export const nailSpace = (b: Bounds): NailSpace => ({ width: b.maxX - b.minX, height: b.maxY - b.minY });

export function uvToNail(u: number, v: number, space: NailSpace): Point {
  return [u * space.width, (1 - v) * space.height];
}

export interface Dab {
  x: number;
  y: number;
  /** Path length from the start of the stroke to this dab. */
  distance: number;
}

const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** Flattening steps of one curve piece; far finer than any dab spacing needs. */
const CURVE_STEPS = 16;

/**
 * Turns pointer samples into evenly spaced dabs. Samples pass through a lag filter (`smoothness`) and
 * are joined by quadratic curves through their midpoints, so a fast drag with few samples still comes
 * out as one continuous curved line. Every method returns the dabs that became final.
 */
export class StrokePath {
  private readonly step: number;
  private readonly follow: number;
  private filtered: Point | null = null;
  private raw: Point | null = null;
  /** Where the drawn path currently ends. */
  private pen: Point = [0, 0];
  /** Path length left before the next dab. */
  private until = 0;
  private travelled = 0;

  constructor(step: number, smoothness: number) {
    this.step = Math.max(step, 1e-3);
    this.follow = 1 - 0.85 * Math.min(1, Math.max(0, smoothness));
  }

  add(point: Point): Dab[] {
    this.raw = point;
    if (!this.filtered) {
      this.filtered = this.pen = point;
      this.until = this.step;
      return [{ x: point[0], y: point[1], distance: this.travelled }];
    }
    const previous = this.filtered;
    const next: Point = [
      previous[0] + (point[0] - previous[0]) * this.follow,
      previous[1] + (point[1] - previous[1]) * this.follow,
    ];
    this.filtered = next;
    const dabs: Dab[] = [];
    this.curve(previous, mid(previous, next), dabs);
    return dabs;
  }

  /** Ends the current segment at the last pointer sample; the next `add` starts a new one. */
  lift(): Dab[] {
    const dabs: Dab[] = [];
    if (this.filtered && this.raw) {
      this.curve(this.filtered, this.raw, dabs);
      this.filtered = this.raw = null;
    }
    return dabs;
  }

  private curve(control: Point, end: Point, dabs: Dab[]) {
    const start = this.pen;
    for (let i = 1; i <= CURVE_STEPS; i++) {
      const t = i / CURVE_STEPS;
      const s = 1 - t;
      this.line(
        [
          s * s * start[0] + 2 * s * t * control[0] + t * t * end[0],
          s * s * start[1] + 2 * s * t * control[1] + t * t * end[1],
        ],
        dabs,
      );
    }
  }

  private line(to: Point, dabs: Dab[]) {
    const [x, y] = this.pen;
    const length = Math.hypot(to[0] - x, to[1] - y);
    let at = this.until;
    while (at <= length) {
      const t = at / length;
      dabs.push({ x: x + (to[0] - x) * t, y: y + (to[1] - y) * t, distance: this.travelled + at });
      at += this.step;
    }
    this.until = at - length;
    this.travelled += length;
    this.pen = to;
  }
}
