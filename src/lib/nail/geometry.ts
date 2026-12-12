import * as THREE from "three";
import {
  ACROSS_SEGMENTS,
  halfProfile,
  insidePolygon,
  loopFromHalf,
  outline,
  outlineBounds,
  planarUV,
  type Bounds,
  type Point,
} from "./outline";
import { clampParam, type NailParams, type ShapeId } from "./types";

export interface NailGeometryData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
  bounds: Bounds;
  groups: { start: number; count: number; materialIndex: 0 | 1 }[];
}

/** Segments in the half-round side wall; even, so one ring lands exactly on the outline. */
const EDGE_SEGMENTS = 8;

type V3 = [number, number, number];

const unit = ([x, y, z]: V3): V3 => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};

/** Height and slope of the top surface z = f(x, y) in outline coordinates (before the centring shift of y). */
function surfaceFunctions(params: NailParams, bounds: Bounds) {
  const length = clampParam("length", params.length);
  const curvature = clampParam("curvature", params.curvature);
  // Top surface z = f(x, y): circular transverse C-curve plus a gentle parabolic arch along the nail.
  const radius = bounds.maxX / Math.sin(0.08 + 0.98 * curvature);
  const arch = length * (0.012 + 0.05 * curvature);
  const apex = 0.42;
  const height = (x: number, y: number) =>
    Math.sqrt(radius * radius - x * x) - radius - arch * ((y / length - apex) / (1 - apex)) ** 2;
  const slope = (x: number, y: number): Point => [
    -x / Math.sqrt(radius * radius - x * x),
    (-2 * arch * (y / length - apex)) / ((1 - apex) ** 2 * length),
  ];
  return { height, slope };
}

/**
 * The top surface of a nail as a function of its UV: position and unit normal in the geometry's own
 * coordinates (the same frame as the mesh vertices). A UV outside the outline is pulled to the nail
 * edge, so whatever is attached by UV stays on the nail when the shape changes.
 */
export function nailSurfaceAt(shape: ShapeId, params: NailParams, u: number, v: number): { position: V3; normal: V3 } {
  const loop = outline(shape, params);
  const bounds = outlineBounds(loop);
  const { height, slope } = surfaceFunctions(params, bounds);
  const midY = clampParam("length", params.length) / 2;
  const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
  const tx = bounds.minX + clamp01(u) * (bounds.maxX - bounds.minX);
  const ty = bounds.minY + clamp01(v) * (bounds.maxY - bounds.minY);
  // Slide towards the centre line until inside the outline (a nail is star-shaped about it).
  const at = (t: number): Point => [tx * t, midY + (ty - midY) * t];
  let t = 1;
  if (!insidePolygon(loop, tx, ty)) {
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (insidePolygon(loop, ...at(mid))) lo = mid;
      else hi = mid;
    }
    t = lo;
  }
  const [x, y] = at(t);
  const [dx, dy] = slope(x, y);
  return { position: [x, y - midY, height(x, y)], normal: unit([-dx, -dy, 1]) };
}

/**
 * The nail is a solid: a top grid over a slightly inset outline, the same grid `thickness` lower
 * (along -Z) as the underside, and a half-elliptical wall that bulges from the inset boundary back
 * out to the true outline. The wall leaves both surfaces tangentially and shares their boundary
 * vertices, so the mesh is watertight and shades smoothly.
 */
export function buildNailGeometryData(shape: ShapeId, params: NailParams): NailGeometryData {
  const length = clampParam("length", params.length);
  const thickness = clampParam("thickness", params.thickness);
  const half = halfProfile(shape, params);
  const loop = loopFromHalf(half);
  const bounds = outlineBounds(loop);
  const midY = length / 2;
  const { height, slope } = surfaceFunctions(params, bounds);

  // The inset is an affine shrink about the nail centre, so it can never fold or self-intersect,
  // even around crisp corners and sharp points.
  const scaleX = 1 - thickness / 2 / bounds.maxX;
  const scaleY = 1 - thickness / 2 / midY;
  const inset = ([x, y]: Point): Point => [x * scaleX, midY + (y - midY) * scaleY];

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const addVertex = (x: number, y: number, z: number, n: V3): number => {
    positions.push(x, y - midY, z);
    normals.push(...n);
    uvs.push(...planarUV(x, y, bounds));
    return positions.length / 3 - 1;
  };
  const surfaceNormal = (x: number, y: number): V3 => {
    const [dx, dy] = slope(x, y);
    return unit([-dx, -dy, 1]);
  };
  const addSurface = ([x, y]: Point, under: boolean) => {
    const n = surfaceNormal(x, y);
    return addVertex(x, y, height(x, y) - (under ? thickness : 0), under ? [-n[0], -n[1], -n[2]] : n);
  };

  // Grid rows follow the profile samples; a zero-width row collapses to a single pole vertex.
  const buildGrid = (under: boolean) =>
    half.map(([halfWidth, y]) => {
      if (halfWidth === 0) {
        return new Array<number>(ACROSS_SEGMENTS + 1).fill(addSurface(inset([0, y]), under));
      }
      return Array.from({ length: ACROSS_SEGMENTS + 1 }, (_, i) =>
        addSurface(inset([halfWidth * ((2 * i) / ACROSS_SEGMENTS - 1), y]), under),
      );
    });
  const top = buildGrid(false);
  const bottom = buildGrid(true);

  /** Grid vertex ids along the boundary, in the same order as `loop`. */
  const boundary = (grid: number[][]): number[] => {
    const last = grid.length - 1;
    const flat = half[last][0] > 0;
    const ids = grid.map((row) => row[ACROSS_SEGMENTS]);
    if (flat) for (let i = ACROSS_SEGMENTS - 1; i > 0; i--) ids.push(grid[last][i]);
    for (let j = flat ? last : last - 1; j > 0; j--) ids.push(grid[j][0]);
    return ids;
  };

  // Side wall: pos(a) = inset + V * sin(a), dropping by thickness * (1 - cos(a)) / 2.
  const wall = loop.map((outer) => {
    const [x, y] = inset(outer);
    const [dx, dy] = slope(x, y);
    const vx = outer[0] - x;
    const vy = outer[1] - y;
    return { x, y, z: height(x, y), v: [vx, vy, dx * vx + dy * vy] as V3 };
  });
  const wallPoint = (k: number, a: number): V3 => {
    const { x, y, z, v } = wall[(k + wall.length) % wall.length];
    const s = Math.sin(a);
    return [x + v[0] * s, y + v[1] * s, z + v[2] * s - (thickness / 2) * (1 - Math.cos(a))];
  };
  const rings: number[][] = [boundary(top)];
  for (let m = 1; m < EDGE_SEGMENTS; m++) {
    const a = (Math.PI * m) / EDGE_SEGMENTS;
    rings.push(
      wall.map(({ v }, k) => {
        const p = wallPoint(k, a);
        // Average the two unit directions so uneven point spacing does not skew the tangent.
        const prev = wallPoint(k - 1, a);
        const next = wallPoint(k + 1, a);
        const before = unit([p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]]);
        const after = unit([next[0] - p[0], next[1] - p[1], next[2] - p[2]]);
        const [tx, ty, tz] = [before[0] + after[0], before[1] + after[1], before[2] + after[2]];
        const c = Math.cos(a);
        const [px, py, pz] = [v[0] * c, v[1] * c, v[2] * c - (thickness / 2) * Math.sin(a)];
        return addVertex(...p, unit([py * tz - pz * ty, pz * tx - px * tz, px * ty - py * tx]));
      }),
    );
  }
  rings.push(boundary(bottom));

  const indices: number[] = [];
  const triangle = (a: number, b: number, c: number) => {
    if (a !== b && b !== c && c !== a) indices.push(a, b, c);
  };
  const addGrid = (grid: number[][], under: boolean) => {
    for (let j = 0; j + 1 < grid.length; j++) {
      for (let i = 0; i < ACROSS_SEGMENTS; i++) {
        const [a, b, c, d] = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]];
        // Mirror the diagonal across the centre line so both halves triangulate symmetrically.
        const faces =
          i < ACROSS_SEGMENTS / 2 ? [[a, b, d], [b, c, d]] : [[a, b, c], [a, c, d]];
        for (const [p, q, r] of faces) {
          if (under) triangle(p, r, q);
          else triangle(p, q, r);
        }
      }
    }
  };

  addGrid(top, false);
  for (let m = 0; m < EDGE_SEGMENTS; m++) {
    for (let k = 0; k < loop.length; k++) {
      const n = (k + 1) % loop.length;
      triangle(rings[m][k], rings[m + 1][k], rings[m + 1][n]);
      triangle(rings[m][k], rings[m + 1][n], rings[m][n]);
    }
  }
  const paintable = indices.length;
  addGrid(bottom, true);

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint32Array(indices),
    bounds,
    groups: [
      { start: 0, count: paintable, materialIndex: 0 },
      { start: paintable, count: indices.length - paintable, materialIndex: 1 },
    ],
  };
}

export function createNailGeometry(shape: ShapeId, params: NailParams): THREE.BufferGeometry {
  const data = buildNailGeometryData(shape, params);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(data.positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(data.normals, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(data.uvs, 2));
  geometry.setIndex(new THREE.BufferAttribute(data.indices, 1));
  for (const { start, count, materialIndex } of data.groups) geometry.addGroup(start, count, materialIndex);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
