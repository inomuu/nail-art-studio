import { describe, expect, it } from "vitest";
import { buildNailGeometryData, createNailGeometry, type NailGeometryData } from "@/lib/nail/geometry";
import { outline, outlineBounds, planarUV, type Point } from "@/lib/nail/outline";
import { DEFAULT_PARAMS, PARAM_KEYS, PARAM_RANGES, SHAPE_IDS, type NailParams, type ShapeId } from "@/lib/nail/types";

const shapes = SHAPE_IDS.map((s) => [s] as const);
const withP = (p: Partial<NailParams>): NailParams => ({ ...DEFAULT_PARAMS, ...p });

/** All 2^5 min/max combinations plus the defaults. */
const EXTREMES: NailParams[] = [DEFAULT_PARAMS];
for (let mask = 0; mask < 1 << PARAM_KEYS.length; mask++) {
  const p = { ...DEFAULT_PARAMS };
  PARAM_KEYS.forEach((k, i) => (p[k] = PARAM_RANGES[k][mask & (1 << i) ? "max" : "min"]));
  EXTREMES.push(p);
}

const signedArea = (p: Point[]) =>
  p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0) / 2;

function selfIntersects(p: Point[]): boolean {
  const n = p.length;
  const cross = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const overlap = (a: Point, b: Point, c: Point, d: Point, k: 0 | 1) =>
    Math.max(Math.min(a[k], b[k]), Math.min(c[k], d[k])) <= Math.min(Math.max(a[k], b[k]), Math.max(c[k], d[k]));
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const [a, b, c, d] = [p[i], p[(i + 1) % n], p[j], p[(j + 1) % n]];
      if (!overlap(a, b, c, d, 0) || !overlap(a, b, c, d, 1)) continue;
      if (cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0) return true;
    }
  }
  return false;
}

/** Symmetric Hausdorff distance (vertices to polyline). */
function distance(a: Point[], b: Point[]): number {
  const oneWay = (from: Point[], to: Point[]) =>
    Math.max(
      ...from.map(([x, y]) =>
        Math.min(
          ...to.map(([ax, ay], i) => {
            const [bx, by] = to[(i + 1) % to.length];
            const [dx, dy] = [bx - ax, by - ay];
            const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
            return Math.hypot(x - ax - t * dx, y - ay - t * dy);
          }),
        ),
      ),
    );
  return Math.max(oneWay(a, b), oneWay(b, a));
}

describe("outline", () => {
  it.each(shapes)("%s is a closed CCW polyline in nail-local units", (shape) => {
    const p = outline(shape, DEFAULT_PARAMS);
    const b = outlineBounds(p);
    expect(p.length).toBeGreaterThanOrEqual(3);
    expect(p[0]).not.toEqual(p[p.length - 1]);
    expect(signedArea(p)).toBeGreaterThan(0);
    expect(b.minY).toBe(0);
    expect(b.maxY).toBe(DEFAULT_PARAMS.length);
    expect(b.minX).toBeCloseTo(-b.maxX, 10);
    if (shape !== "flare") expect(b.maxX - b.minX).toBeCloseTo(DEFAULT_PARAMS.width, 2);
  });

  it.each(shapes)("%s is simple without duplicate points at all param extremes", (shape) => {
    for (const params of EXTREMES) {
      const p = outline(shape, params);
      const label = JSON.stringify(params);
      p.forEach(([x, y], i) => {
        const [nx, ny] = p[(i + 1) % p.length];
        expect(Math.hypot(nx - x, ny - y), label).toBeGreaterThan(1e-6);
      });
      expect(selfIntersects(p), label).toBe(false);
      expect(signedArea(p), label).toBeGreaterThan(0);
      expect(outlineBounds(p).maxY, label).toBe(params.length);
    }
  });

  it.each(shapes)("%s responds to length, width and tipShape", (shape) => {
    const at = (p: Partial<NailParams>) => outline(shape, withP(p));
    expect(outlineBounds(at({ length: 3 })).maxY).toBe(3);
    expect(outlineBounds(at({ width: 1.3 })).maxX).toBeGreaterThan(outlineBounds(at({ width: 0.8 })).maxX + 0.2);
    expect(distance(at({ tipShape: 0 }), at({ tipShape: 1 }))).toBeGreaterThan(0.02);
  });

  it("shapes differ pairwise", () => {
    SHAPE_IDS.forEach((a, i) =>
      SHAPE_IDS.slice(i + 1).forEach((b) =>
        expect(distance(outline(a, DEFAULT_PARAMS), outline(b, DEFAULT_PARAMS)), `${a}/${b}`).toBeGreaterThan(0.03),
      ),
    );
  });

  it("planarUV maps bounds to the unit square and clamps", () => {
    const b = { minX: -1, maxX: 1, minY: 0, maxY: 4 };
    expect(planarUV(0, 1, b)).toEqual([0.5, 0.25]);
    expect(planarUV(-3, 9, b)).toEqual([0, 1]);
  });
});

type V3 = [number, number, number];
const vec = (a: Float32Array, i: number): V3 => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function triangles(g: NailGeometryData, material?: 0 | 1): V3[] {
  const out: V3[] = [];
  for (const { start, count, materialIndex } of g.groups) {
    if (material !== undefined && material !== materialIndex) continue;
    for (let i = start; i < start + count; i += 3) out.push([g.indices[i], g.indices[i + 1], g.indices[i + 2]]);
  }
  return out;
}
const faceNormal = (g: NailGeometryData, [a, b, c]: V3) =>
  cross(sub(vec(g.positions, b), vec(g.positions, a)), sub(vec(g.positions, c), vec(g.positions, a)));

/** Median vertical gap between underside and top vertices sharing the same (x, y). */
function separation(g: NailGeometryData): number {
  const key = (i: number) => `${g.positions[i * 3].toFixed(5)},${g.positions[i * 3 + 1].toFixed(5)}`;
  const top = new Map<string, number>();
  for (const i of triangles(g, 0).flat()) if (g.normals[i * 3 + 2] > 0.3) top.set(key(i), g.positions[i * 3 + 2]);
  const gaps: number[] = [];
  for (const i of new Set(triangles(g, 1).flat())) {
    const z = top.get(key(i));
    if (z !== undefined) gaps.push(z - g.positions[i * 3 + 2]);
  }
  expect(gaps.length).toBeGreaterThan(1000);
  return gaps.sort((a, b) => a - b)[gaps.length >> 1];
}

function checkMesh(shape: ShapeId, params: NailParams) {
  const g = buildNailGeometryData(shape, params);
  const n = g.positions.length / 3;
  const label = `${shape} ${JSON.stringify(params)}`;
  expect(g.normals.length).toBe(n * 3);
  expect(g.uvs.length).toBe(n * 2);
  expect(g.indices.length % 3).toBe(0);
  expect(g.indices.every((i) => i < n)).toBe(true);
  expect([g.positions, g.normals, g.uvs].every((a) => a.every(Number.isFinite))).toBe(true);
  expect(g.uvs.every((v) => v >= 0 && v <= 1)).toBe(true);
  expect(g.bounds).toEqual(outlineBounds(outline(shape, params)));

  let badBounds = 0;
  let badUnit = 0;
  for (let i = 0; i < n; i++) {
    const [x, y] = vec(g.positions, i);
    const outlineY = y + params.length / 2;
    const b = g.bounds;
    if (x < b.minX - 1e-5 || x > b.maxX + 1e-5 || outlineY < b.minY - 1e-5 || outlineY > b.maxY + 1e-5) badBounds++;
    const [u, v] = planarUV(x, outlineY, b);
    if (Math.abs(u - g.uvs[i * 2]) > 1e-5 || Math.abs(v - g.uvs[i * 2 + 1]) > 1e-5) badBounds++;
    if (Math.abs(Math.hypot(...vec(g.normals, i)) - 1) > 1e-5) badUnit++;
  }
  expect([badBounds, badUnit], label).toEqual([0, 0]);

  // groups tile the index buffer
  expect(g.groups.map((x) => x.materialIndex)).toEqual([0, 1]);
  expect(g.groups[0].start).toBe(0);
  expect(g.groups[1].start).toBe(g.groups[0].count);
  expect(g.groups[0].count + g.groups[1].count).toBe(g.indices.length);

  // outward winding, positive volume, watertight and consistently oriented (welded by position)
  const ids = new Map<string, number>();
  const weld = Array.from({ length: n }, (_, i) => {
    const k = vec(g.positions, i).map((v) => v.toFixed(6)).join();
    if (!ids.has(k)) ids.set(k, ids.size);
    return ids.get(k)!;
  });
  const edges = new Map<string, number>();
  let volume = 0;
  let inward = 0;
  let folded = 0;
  for (const t of triangles(g)) {
    const f = faceNormal(g, t);
    volume += dot(vec(g.positions, t[0]), cross(vec(g.positions, t[1]), vec(g.positions, t[2]))) / 6;
    for (const i of t) if (dot(f, vec(g.normals, i)) <= 0) inward++;
    for (let e = 0; e < 3; e++) {
      const k = `${weld[t[e]]}>${weld[t[(e + 1) % 3]]}`;
      edges.set(k, (edges.get(k) ?? 0) + 1);
    }
  }
  for (const t of triangles(g, 0)) {
    if (!t.every((i) => g.normals[i * 3 + 2] > 0.4)) continue;
    const [a, b, c] = t.map((i) => [g.uvs[i * 2], g.uvs[i * 2 + 1]]);
    if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) <= 0) folded++;
  }
  const open = [...edges].filter(([k, c]) => c !== 1 || edges.get(k.split(">").reverse().join(">")) !== 1).length;
  expect({ inward, folded, open }, label).toEqual({ inward: 0, folded: 0, open: 0 });
  expect(volume, label).toBeGreaterThan(0);
  return g;
}

describe("geometry", () => {
  it.each(shapes)("%s is a valid watertight solid at defaults", (shape) => {
    const g = checkMesh(shape, DEFAULT_PARAMS);
    const top = triangles(g, 0).flat().filter((i) => g.normals[i * 3 + 2] > 0.4);
    for (const k of [0, 1]) {
      const values = top.map((i) => g.uvs[i * 2 + k]);
      expect(values.reduce((a, b) => Math.min(a, b))).toBeLessThan(0.08);
      expect(values.reduce((a, b) => Math.max(a, b))).toBeGreaterThan(0.92);
    }
    // the crown of the top surface faces +Z, the underside faces -Z
    const mean = (m: 0 | 1) => {
      const t = triangles(g, m);
      return t.reduce((s, tri) => s + faceNormal(g, tri)[2], 0) / t.length;
    };
    expect(mean(0)).toBeGreaterThan(0);
    expect(mean(1)).toBeLessThan(0);
  });

  it.each(shapes)("%s stays valid at all param extremes", (shape) => {
    // even-parity half of the corners (every parameter pair still meets at all four min/max combinations)
    const parity = (i: number) => [...i.toString(2)].filter((c) => c === "1").length % 2;
    for (const params of EXTREMES.slice(1).filter((_, i) => parity(i) === 0)) checkMesh(shape, params);
  }, 60_000);

  it.each(shapes)("%s responds to thickness and curvature", (shape) => {
    for (const thickness of [0.04, 0.09, 0.18]) {
      expect(separation(buildNailGeometryData(shape, withP({ thickness })))).toBeCloseTo(thickness, 4);
    }
    const depth = (curvature: number) => {
      const z = buildNailGeometryData(shape, withP({ curvature })).positions.filter((_, i) => i % 3 === 2);
      return z.reduce((a, b) => Math.max(a, b)) - z.reduce((a, b) => Math.min(a, b));
    };
    expect(depth(0)).toBeLessThan(0.28);
    expect(depth(1)).toBeGreaterThan(depth(0) + 0.15);
  });

  it("is deterministic and wraps into a BufferGeometry", () => {
    expect(buildNailGeometryData("almond", DEFAULT_PARAMS)).toEqual(buildNailGeometryData("almond", DEFAULT_PARAMS));
    const data = buildNailGeometryData("coffin", DEFAULT_PARAMS);
    const geo = createNailGeometry("coffin", DEFAULT_PARAMS);
    expect(geo.getAttribute("position").count).toBe(data.positions.length / 3);
    expect(geo.getAttribute("normal").itemSize).toBe(3);
    expect(geo.getAttribute("uv").itemSize).toBe(2);
    expect(geo.index?.count).toBe(data.indices.length);
    expect(geo.groups).toEqual(data.groups);
    expect(geo.boundingBox).not.toBeNull();
    expect(geo.boundingSphere?.radius).toBeGreaterThan(0);
  });
});
