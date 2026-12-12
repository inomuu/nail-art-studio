import { clampParam, type NailParams, type ShapeId } from "./types";

export type Point = readonly [number, number];

export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** Segments across the nail (also used to subdivide a flat free edge). */
export const ACROSS_SEGMENTS = 64;
const CUTICLE_STEPS = 24;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

/** A curve over u in [0,1] together with the number of samples it receives. */
type Segment = [steps: number, at: (u: number) => Point];

const line = (steps: number, a: Point, b: Point): Segment => [steps, (u) => mix(a, b, u)];

const cubic = (steps: number, a: Point, b: Point, c: Point, d: Point): Segment => [
  steps,
  (u) => {
    const v = 1 - u;
    const [p, q, r, s] = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
    return [p * a[0] + q * b[0] + r * c[0] + s * d[0], p * a[1] + q * b[1] + r * c[1] + s * d[1]];
  },
];

/** Rounded corner from `a` to `b` around the virtual sharp corner `c`. */
const corner = (steps: number, a: Point, c: Point, b: Point): Segment =>
  cubic(steps, a, mix(a, c, 0.55), mix(b, c, 0.55), b);

/** The point `dist` away from `from` in the direction of `to`. */
const toward = (from: Point, to: Point, dist: number): Point =>
  mix(from, to, dist / Math.hypot(to[0] - from[0], to[1] - from[1]));

/** Straight side followed by a rounded corner into a flat free edge. */
function straightFlat(hw: number, yc: number, L: number, radius: number): Segment[] {
  const a: Point = [hw, L - radius];
  return [line(40, [hw, yc], a), corner(32, a, [hw, L], [hw - radius, L])];
}

/** Straight side up to where a curved tip of height at most `tipHeight` takes over. */
function taper(hw: number, yc: number, L: number, tipHeight: number, handles: (ys: number, h: number) => [Point, Point]): Segment[] {
  const ys = Math.max(yc + 0.12 * (L - yc), L - tipHeight);
  const [b, c] = handles(ys, L - ys);
  return [line(16, [hw, yc], [hw, ys]), cubic(56, [hw, ys], b, c, [0, L])];
}

/** Right-hand side above the cuticle curve, from (cuticle half-width, yc) up to the free edge. */
const TIPS: Record<ShapeId, (hw: number, yc: number, L: number, t: number) => Segment[]> = {
  square: (hw, yc, L, t) => straightFlat(hw, yc, L, hw * lerp(0.24, 0.04, t)),
  squoval: (hw, yc, L, t) => straightFlat(hw, yc, L, hw * lerp(0.74, 0.44, t)),
  round: (hw, yc, L, t) => {
    const height = hw * lerp(0.82, 1.14, t);
    const ys = L - height;
    return [
      line(28, [hw, yc], [hw, ys]),
      [44, (u) => (u === 1 ? [0, L] : [hw * Math.cos((u * Math.PI) / 2), ys + height * Math.sin((u * Math.PI) / 2)])],
    ];
  },
  oval: (hw, yc, L, t) =>
    taper(hw, yc, L, hw * 3, (ys, h) => [
      [hw, ys + h * 0.58],
      [hw * lerp(0.76, 0.5, t), L],
    ]),
  almond: (hw, yc, L, t) =>
    taper(hw, yc, L, hw * 4.4, (ys, h) => [
      [hw * 0.98, ys + h * 0.42],
      [hw * lerp(0.44, 0.2, t), L - h * lerp(0, 0.04, t)],
    ]),
  stiletto: (hw, yc, L, t) =>
    taper(hw, yc, L, Infinity, (ys, h) => [
      [hw * 0.98, ys + h * 0.34],
      [hw * lerp(0.2, 0.06, t), L - h * lerp(0.05, 0.22, t)],
    ]),
  coffin: (hw, yc, L, t) => {
    const tipHalf = hw * lerp(0.64, 0.44, t);
    const radius = hw * lerp(0.16, 0.03, t);
    const knee: Point = [hw, yc + 0.22 * (L - yc)];
    const tip: Point = [tipHalf, L];
    const a = toward(tip, knee, radius);
    const lead = mix(a, [a[0] + (hw - tipHalf), a[1] - (L - knee[1])], 0.34);
    return [
      cubic(48, [hw, yc], [hw, lerp(yc, a[1], 0.26)], lead, a),
      corner(24, a, tip, [tipHalf - radius, L]),
    ];
  },
  flare: (hw, yc, L, t) => {
    const base = hw * 0.9;
    const tipHalf = hw * lerp(1.16, 1.32, t);
    const radius = hw * lerp(0.28, 0.05, t);
    const a: Point = [tipHalf - radius * 0.25, L - radius];
    return [
      cubic(48, [base, yc], [base, lerp(yc, a[1], 0.45)], [lerp(a[0], base, 0.45), lerp(a[1], yc, 0.25)], a),
      corner(24, a, [tipHalf, L], [tipHalf - radius, L]),
    ];
  },
  mountain: (hw, yc, L, t) => {
    const peak: Point = [0, L];
    const shoulder: Point = [hw, L - hw * lerp(0.58, 1.08, t)];
    const radius = hw * lerp(0.2, 0.04, t);
    const a: Point = [hw, shoulder[1] - radius];
    const b = toward(shoulder, peak, radius);
    // each peak edge bows out very slightly; softer tips bow more
    const bow = hw * lerp(0.07, 0.01, t);
    return [
      line(28, [hw, yc], a),
      corner(12, a, shoulder, b),
      cubic(32, b, [mix(b, peak, 1 / 3)[0] + bow, mix(b, peak, 1 / 3)[1]], [mix(b, peak, 2 / 3)[0] + bow, mix(b, peak, 2 / 3)[1]], peak),
    ];
  },
};

/**
 * Right half of the outline from the cuticle's lowest point (0, 0) to the free edge at y == length.
 * y is strictly increasing. The last x is 0 for pointed / round tips and positive for flat tips.
 */
export function halfProfile(shape: ShapeId, params: NailParams): Point[] {
  const L = clampParam("length", params.length);
  const hw = clampParam("width", params.width) / 2;
  const t = clampParam("tipShape", params.tipShape);
  const yc = hw * 0.52;
  const segments = TIPS[shape](hw, yc, L, t);
  const base = segments[0][1](0)[0];
  const points: Point[] = [[0, 0]];
  const cuticle: Segment = [
    CUTICLE_STEPS,
    (u) => [base * Math.sin((u * Math.PI) / 2), yc * (1 - Math.cos((u * Math.PI) / 2))],
  ];
  for (const [steps, at] of [cuticle, ...segments]) {
    for (let i = 1; i <= steps; i++) points.push(at(i / steps));
  }
  points[points.length - 1] = [points[points.length - 1][0], L];
  return points;
}

/** Closed counter-clockwise loop from a right half profile; the first point is not repeated. */
export function loopFromHalf(half: readonly Point[]): Point[] {
  const [tipX, tipY] = half[half.length - 1];
  const edge: Point[] = [];
  if (tipX > 0) {
    for (let i = 1; i < ACROSS_SEGMENTS; i++) edge.push([tipX * (1 - (2 * i) / ACROSS_SEGMENTS), tipY]);
  }
  const left = half
    .slice(1, tipX > 0 ? half.length : -1)
    .reverse()
    .map(([x, y]): Point => [-x, y]);
  return [...half, ...edge, ...left];
}

export function outline(shape: ShapeId, params: NailParams): Point[] {
  return loopFromHalf(halfProfile(shape, params));
}

export function outlineBounds(points: readonly Point[]): Bounds {
  const b = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  for (const [x, y] of points) {
    b.minX = Math.min(b.minX, x);
    b.maxX = Math.max(b.maxX, x);
    b.minY = Math.min(b.minY, y);
    b.maxY = Math.max(b.maxY, y);
  }
  return b;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function planarUV(x: number, y: number, b: Bounds): [number, number] {
  return [clamp01((x - b.minX) / (b.maxX - b.minX)), clamp01((y - b.minY) / (b.maxY - b.minY))];
}

/** Even-odd point-in-polygon test. */
export function insidePolygon(polygon: readonly Point[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
