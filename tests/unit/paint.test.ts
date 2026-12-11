import { createCanvas } from "@napi-rs/canvas";
import { beforeAll, describe, expect, it } from "vitest";
import { outline, outlineBounds, planarUV } from "@/lib/nail/outline";
import { DEFAULT_PARAMS, type ShapeId } from "@/lib/nail/types";
import {
  BRUSH_IDS,
  BRUSH_RANGES,
  BRUSH_SETTING_KEYS,
  BRUSHES,
  type BrushId,
  type BrushSettings,
  clampBrushSetting,
  normalizeHex,
} from "@/lib/paint/brushes";
import { context2d, layerPixels, setCanvasFactory, TEXTURE_SIZE } from "@/lib/paint/canvas";
import { gradientColorAt } from "@/lib/paint/dab";
import { startPaintSession } from "@/lib/paint/session";
import { BASE_COLOR, MASK_BLEED_PX, NailSurface } from "@/lib/paint/surface";
import { type Dab, StrokePath, uvToNail, uvToPixel } from "@/lib/paint/stroke";
import { createStudioStore, type StudioState } from "@/store";
import { MAX_LAYERS } from "@/store/types";

beforeAll(() => {
  setCanvasFactory((width, height) => createCanvas(width, height) as unknown as HTMLCanvasElement);
});

type Uv = [number, number];

const S = TEXTURE_SIZE;
const blank = () => createCanvas(S, S) as unknown as HTMLCanvasElement;

function seeded(seed = 1) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

function surfaceOf(shape: ShapeId = "square") {
  const surface = new NailSurface();
  surface.setOutline(outline(shape, DEFAULT_PARAMS));
  return surface;
}

/** Paints one stroke through the given UVs onto a layer. */
function paint(
  brush: BrushId,
  uvs: Uv[],
  settings: Partial<BrushSettings> = {},
  { surface = surfaceOf(), layer = blank(), color = "#ff0000", gradientColor = "#0000ff" } = {},
) {
  const stroke = surface.beginStroke(layer, {
    brush,
    settings: { ...BRUSHES[brush].defaults, smoothness: 0, ...settings },
    color,
    gradientColor,
    random: seeded(),
  });
  for (const [u, v] of uvs) stroke.moveTo(u, v);
  return { surface, layer, patch: stroke.end() };
}

const pixels = (canvas: HTMLCanvasElement) => context2d(canvas).getImageData(0, 0, S, S).data;

function rgbaAt(canvas: HTMLCanvasElement, u: number, v: number) {
  const [x, y] = uvToPixel(u, v, S);
  return [...context2d(canvas).getImageData(Math.min(S - 1, x), Math.min(S - 1, y), 1, 1).data];
}

const alphaAt = (canvas: HTMLCanvasElement, u: number, v: number) => rgbaAt(canvas, u, v)[3];

function paintedCount(canvas: HTMLCanvasElement) {
  const data = pixels(canvas);
  let count = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 0) count++;
  return count;
}

const across: Uv[] = [
  [0.2, 0.5],
  [0.8, 0.5],
];

describe("UV to pixel mapping", () => {
  it.each([
    { uv: [0, 0], pixel: [0, 1024] },
    { uv: [1, 1], pixel: [1024, 0] },
    { uv: [0, 1], pixel: [0, 0] },
    { uv: [0.5, 0.5], pixel: [512, 512] },
    { uv: [0.25, 0.75], pixel: [256, 256] },
  ])("maps uv $uv to $pixel (v = 0 is the bottom row)", ({ uv: [u, v], pixel }) => {
    expect(uvToPixel(u, v, 1024)).toEqual(pixel);
  });

  it("maps into nail units with y running from the free edge down", () => {
    const space = { width: 1, height: 2 };
    expect(uvToNail(0.5, 1, space)).toEqual([0.5, 0]);
    expect(uvToNail(1, 0.25, space)).toEqual([1, 1.5]);
  });

  it("puts a dot exactly at its UV, round on the nail despite the stretched texture", () => {
    const { layer } = paint("dot", [[0.3, 0.7]], { size: 0.2, hardness: 1 });
    expect(alphaAt(layer, 0.3, 0.7)).toBe(255);
    expect(alphaAt(layer, 0.3, 0.3)).toBe(0);
    const bounds = outlineBounds(outline("square", DEFAULT_PARAMS));
    const [halfU, halfV] = [0.1 / (bounds.maxX - bounds.minX), 0.1 / (bounds.maxY - bounds.minY)];
    expect(halfU).toBeGreaterThan(halfV * 1.5);
    for (const [du, dv] of [
      [halfU, 0],
      [-halfU, 0],
      [0, halfV],
      [0, -halfV],
    ]) {
      expect(alphaAt(layer, 0.3 + du * 0.85, 0.7 + dv * 0.85)).toBeGreaterThan(200);
      expect(alphaAt(layer, 0.3 + du * 1.15, 0.7 + dv * 1.15)).toBeLessThan(20);
    }
  });
});

describe("dab interpolation and spacing", () => {
  const gaps = (dabs: Dab[]) => dabs.slice(1).map((d, i) => Math.hypot(d.x - dabs[i].x, d.y - dabs[i].y));

  it.each([0.01, 0.05, 0.3])("fills a fast drag with dabs every %f units", (step) => {
    const path = new StrokePath(step, 0);
    const dabs = [...path.add([0, 0]), ...path.add([3, 0]), ...path.lift()];
    expect(dabs.length).toBeGreaterThanOrEqual(Math.floor(3 / step));
    expect(dabs.length).toBeLessThanOrEqual(Math.ceil(3 / step) + 1);
    for (const gap of gaps(dabs)) expect(gap).toBeCloseTo(step, 6);
    dabs.forEach((dab, i) => expect(dab.distance).toBeCloseTo(i * step, 6));
  });

  it("keeps the spacing even however the samples are cut up", () => {
    const path = new StrokePath(0.1, 0);
    const dabs = path.add([0, 0]);
    for (let i = 1; i <= 97; i++) dabs.push(...path.add([i * 0.0131, 0]));
    dabs.push(...path.lift());
    for (const gap of gaps(dabs)) expect(gap).toBeCloseTo(0.1, 6);
  });

  it("curves through the corners of a sparse drag", () => {
    const path = new StrokePath(0.02, 0);
    const dabs = [...path.add([0, 0]), ...path.add([1, 0]), ...path.add([1, 1]), ...path.lift()];
    for (const gap of gaps(dabs)) expect(gap).toBeLessThanOrEqual(0.0201);
    // The corner is rounded off: dabs exist that sit on neither straight leg.
    expect(dabs.some((d) => d.x > 0.6 && d.x < 0.97 && d.y > 0.03 && d.y < 0.4)).toBe(true);
    expect(Math.hypot(dabs.at(-1)!.x - 1, dabs.at(-1)!.y - 1)).toBeLessThan(0.02);
  });

  it("irons out a shaky line more the higher the smoothness", () => {
    const wobble = (smoothness: number) => {
      const path = new StrokePath(0.01, smoothness);
      const dabs: Dab[] = [];
      for (let i = 0; i <= 40; i++) dabs.push(...path.add([i * 0.02, i % 2 ? 0.05 : -0.05]));
      return Math.max(...dabs.slice(20).map((d) => Math.abs(d.y)));
    };
    expect(wobble(0.5)).toBeLessThan(wobble(0) * 0.75);
    expect(wobble(1)).toBeLessThan(wobble(0.5) * 0.75);
  });

  it("draws no chord between where the pointer left and where it came back", () => {
    const path = new StrokePath(0.05, 0.5);
    path.add([0, 0]);
    path.add([0.5, 0]);
    expect(path.lift().at(-1)!.x).toBeCloseTo(0.5, 1);
    expect(path.add([0.5, 2])).toEqual([{ x: 0.5, y: 2, distance: expect.any(Number) }]);
  });

  it("adds nothing for a pointer held still, and survives a zero step", () => {
    const path = new StrokePath(0, 0);
    expect(path.add([1, 1])).toHaveLength(1);
    expect([...path.add([1, 1]), ...path.add([1, 1]), ...path.lift()]).toEqual([]);
  });
});

describe("mask clipping", () => {
  it.each<ShapeId>(["square", "stiletto", "round", "almond"])(
    "stamps a stroke inside the %s outline and leaves every pixel outside unchanged",
    (shape) => {
      const surface = surfaceOf(shape);
      const layer = blank();
      const sweep: Uv[] = [];
      for (let row = 0; row <= 8; row++) sweep.push([row % 2 ? 1 : 0, row / 8], [row % 2 ? 0 : 1, row / 8]);
      paint("normal", sweep, { size: 0.6, hardness: 1 }, { surface, layer });
      const mask = pixels(surface.mask);
      const painted = pixels(layer);
      let inside = 0;
      let leaked = 0;
      let outside = 0;
      for (let i = 3; i < mask.length; i += 4) {
        if (mask[i] === 0) {
          outside++;
          if (painted[i] !== 0) leaked++;
        } else if (painted[i] === 255) inside++;
      }
      expect(leaked).toBe(0);
      expect(outside).toBeGreaterThan(1000);
      expect(inside).toBeGreaterThan(S * S * 0.5);

      surface.render([{ canvas: layer, visible: true, opacity: 1 }]);
      expect(rgbaAt(surface.composite, 0.5, 0.5).slice(0, 3)).toEqual([255, 0, 0]);
    },
  );

  it("draws the mask from the outline in UV space", () => {
    const surface = surfaceOf("stiletto");
    const points = outline("stiletto", DEFAULT_PARAMS);
    const bounds = outlineBounds(points);
    expect(alphaAt(surface.mask, 0.5, 0.5)).toBe(255);
    // The corners beside the stiletto's point are outside the nail.
    expect(alphaAt(surface.mask, 0.03, 0.97)).toBe(0);
    expect(alphaAt(surface.mask, 0.97, 0.97)).toBe(0);
    for (let i = 0; i < points.length; i += 17) {
      const [u, v] = planarUV(points[i][0], points[i][1], bounds);
      const [x, y] = uvToPixel(u, v, S);
      const clamp = (n: number) => Math.min(S - MASK_BLEED_PX, Math.max(0, Math.round(n) - 1));
      const around = context2d(surface.mask).getImageData(clamp(x), clamp(y), 2, 2).data;
      expect(Math.max(around[3], around[7], around[11], around[15])).toBeGreaterThan(0);
    }
  });

  it("leaves nothing behind for a stroke wholly outside the outline", () => {
    const { layer } = paint("dot", [[0.02, 0.98]], { size: 0.05 }, { surface: surfaceOf("stiletto") });
    expect(paintedCount(layer)).toBe(0);
  });

  it("keeps layer pixels when the outline changes", () => {
    const { surface, layer } = paint("normal", across);
    const before = paintedCount(layer);
    surface.setOutline(outline("stiletto", { ...DEFAULT_PARAMS, length: 3 }));
    expect(paintedCount(layer)).toBe(before);
  });
});

describe("brushes", () => {
  it("makes all seven leave visibly different marks", () => {
    const marks = BRUSH_IDS.map((brush) => {
      const surface = surfaceOf();
      const layer = blank();
      const ctx = context2d(layer);
      // Something for the eraser to remove.
      ctx.fillStyle = "#00aa00";
      ctx.fillRect(0, 480, S, 64);
      paint(brush, across, {}, { surface, layer });
      return pixels(layer);
    });
    for (let a = 0; a < marks.length; a++) {
      for (let b = a + 1; b < marks.length; b++) {
        let differing = 0;
        for (let i = 0; i < marks[a].length; i += 4) {
          if ([0, 1, 2, 3].some((c) => Math.abs(marks[a][i + c] - marks[b][i + c]) > 40)) differing++;
        }
        expect(differing, `${BRUSH_IDS[a]} vs ${BRUSH_IDS[b]}`).toBeGreaterThan(1000);
      }
    }
  });

  it("gives the liner a thin line and the soft brush a feathered one", () => {
    expect(paintedCount(paint("liner", across).layer)).toBeLessThan(paintedCount(paint("normal", across).layer) / 2);
    const soft = pixels(paint("soft", across).layer);
    const solid = pixels(paint("normal", across).layer);
    const partial = (data: Uint8ClampedArray) => {
      let some = 0;
      let all = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] > 0) all++;
        if (data[i] > 10 && data[i] < 200) some++;
      }
      return some / all;
    };
    expect(partial(soft)).toBeGreaterThan(partial(solid) * 3);
  });

  it("scatters glitter as separate flakes of several tints", () => {
    const data = pixels(paint("glitter", across).layer);
    const tints = new Set<string>();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 255) tints.add(`${data[i] >> 5},${data[i + 1] >> 5},${data[i + 2] >> 5}`);
    }
    expect(tints.size).toBeGreaterThan(3);
  });

  it("shifts the gradient brush from one colour towards the other, and back", () => {
    const { layer } = paint("gradient", across);
    const [startRed, , startBlue] = rgbaAt(layer, 0.21, 0.5);
    const [endRed, , endBlue] = rgbaAt(layer, 0.78, 0.5);
    expect(startRed).toBeGreaterThan(startBlue);
    expect(endBlue).toBeGreaterThan(startBlue + 80);
    expect(endRed).toBeLessThan(startRed - 80);
    expect(gradientColorAt(0, "#ff0000", "#0000ff")).toBe("#ff0000");
    expect(gradientColorAt(0.9, "#ff0000", "#0000ff")).toBe("#0000ff");
    expect(gradientColorAt(1.8, "#ff0000", "#0000ff")).toBe("#ff0000");
  });

  it("leaves one dot per press with the dotting tool, however far the drag goes", () => {
    const { layer } = paint("dot", across);
    expect(alphaAt(layer, 0.2, 0.5)).toBe(255);
    expect(alphaAt(layer, 0.5, 0.5)).toBe(0);
    expect(alphaAt(layer, 0.8, 0.5)).toBe(0);
  });

  it("erases only where it passes, back to bare polish", () => {
    const surface = surfaceOf();
    const { layer } = paint("normal", across, { size: 0.3 }, { surface });
    paint("eraser", [[0.5, 0.2], [0.5, 0.8]], {}, { surface, layer });
    expect(alphaAt(layer, 0.5, 0.5)).toBe(0);
    expect(alphaAt(layer, 0.25, 0.5)).toBe(255);
    surface.render([{ canvas: layer, visible: true, opacity: 1 }]);
    expect(rgbaAt(surface.composite, 0.5, 0.5)).toEqual(rgbaAt(new NailSurface().composite, 0.5, 0.5));
  });
});

describe("brush settings", () => {
  it("size widens the stroke", () => {
    const small = paintedCount(paint("normal", across, { size: 0.08 }).layer);
    expect(paintedCount(paint("normal", across, { size: 0.3 }).layer)).toBeGreaterThan(small * 2.5);
  });

  it.each([0.25, 0.5, 1])("opacity %f applies to the stroke as a whole, without build-up", (opacity) => {
    const loop: Uv[] = [...across, [0.2, 0.5], [0.8, 0.5]];
    expect(alphaAt(paint("normal", loop, { opacity }).layer, 0.5, 0.5) / 255).toBeCloseTo(opacity, 1);
  });

  it("hardness sharpens the edge", () => {
    const edge = (hardness: number) => {
      const { layer } = paint("dot", [[0.5, 0.5]], { size: 0.4, hardness });
      return alphaAt(layer, 0.5 + 0.15 / outlineBounds(outline("square", DEFAULT_PARAMS)).maxX / 2, 0.5);
    };
    expect(edge(1)).toBe(255);
    expect(edge(0)).toBeLessThan(140);
  });

  it("wide spacing breaks the stroke into separate dabs", () => {
    const dense = paint("normal", across, { size: 0.06, spacing: 0.1 }).layer;
    const sparse = paint("normal", across, { size: 0.06, spacing: 1.5 }).layer;
    const gapsAlong = (layer: HTMLCanvasElement) =>
      Array.from({ length: 100 }, (_, i) => alphaAt(layer, 0.22 + i * 0.0056, 0.5)).filter((a) => a === 0).length;
    expect(gapsAlong(dense)).toBe(0);
    expect(gapsAlong(sparse)).toBeGreaterThan(10);
  });

  it("colour is the colour painted", () => {
    const { layer } = paint("normal", across, {}, { color: "#12ab34" });
    expect(rgbaAt(layer, 0.5, 0.5)).toEqual([0x12, 0xab, 0x34, 255]);
  });

  it.each(BRUSH_SETTING_KEYS)("clamps %s into its range and ignores non-numbers", (key) => {
    const { min, max } = BRUSH_RANGES[key];
    expect(clampBrushSetting(key, -1e9, min)).toBe(min);
    expect(clampBrushSetting(key, 1e9, min)).toBe(max);
    for (const junk of [NaN, Infinity, -Infinity]) expect(clampBrushSetting(key, junk, max)).toBe(max);
  });

  it.each([
    ["#ABCDEF", "#abcdef"],
    ["abc", "#aabbcc"],
    ["  #123456 ", "#123456"],
    ["", null],
    ["-x", null],
    ["#12", null],
    ["#12345g", null],
    ["red", null],
    ["#1234567", null],
    ["1".repeat(5000), null],
    ["#fff;background:url(x)", null],
    ["＃ffffff", null],
  ])("reads the colour %j as %j", (input, expected) => {
    expect(normalizeHex(input)).toBe(expected);
  });

  it("is remembered per brush in the store, and rejects bad values", () => {
    const store = createStudioStore();
    const s = () => store.getState();
    s().setBrushSetting("size", 0.5);
    s().setBrush("liner");
    expect(s().brushSettings.liner.size).toBe(BRUSHES.liner.defaults.size);
    s().setBrushSetting("size", NaN);
    expect(s().brushSettings.liner.size).toBe(BRUSHES.liner.defaults.size);
    expect(s().brushSettings.normal.size).toBe(0.5);
    s().setBrushColor("#0F0");
    s().setBrushColor("nonsense");
    s().setGradientColor("#000000");
    s().setGradientColor("");
    expect([s().brushColor, s().gradientColor]).toEqual(["#00ff00", "#000000"]);
  });
});

describe("texture updates", () => {
  it("batches any number of dabs into one upload per rendered frame", () => {
    const surface = surfaceOf();
    const layer = blank();
    const layers = [{ canvas: layer, visible: true, opacity: 1 }];
    surface.render(layers);
    const uploads = surface.uploads;
    const stroke = surface.beginStroke(layer, {
      brush: "normal",
      settings: BRUSHES.normal.defaults,
      color: "#000000",
      gradientColor: "#ffffff",
      random: Math.random,
    });
    for (let i = 0; i <= 200; i++) stroke.moveTo(0.2 + i * 0.003, 0.5);
    expect(surface.uploads).toBe(uploads);
    expect(surface.render(layers)).toBe(true);
    expect(surface.render(layers)).toBe(false);
    expect(surface.uploads).toBe(uploads + 1);
    expect(rgbaAt(surface.composite, 0.4, 0.5)).toEqual([0, 0, 0, 255]);
  });

  it("composites visible layers bottom to top over the polish", () => {
    const surface = surfaceOf();
    const solid = (color: string) => {
      const layer = blank();
      const ctx = context2d(layer);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, S, S);
      return layer;
    };
    const red = solid("#ff0000");
    const blue = solid("#0000ff");
    const top = (layers: { canvas: HTMLCanvasElement; visible: boolean; opacity: number }[]) => {
      surface.invalidate();
      surface.render(layers);
      return rgbaAt(surface.composite, 0.5, 0.5).slice(0, 3);
    };
    const on = { visible: true, opacity: 1 };
    expect(top([{ canvas: red, ...on }, { canvas: blue, ...on }])).toEqual([0, 0, 255]);
    expect(top([{ canvas: blue, ...on }, { canvas: red, ...on }])).toEqual([255, 0, 0]);
    expect(top([{ canvas: red, ...on }, { canvas: blue, visible: false, opacity: 1 }])).toEqual([255, 0, 0]);
    const [r, , b] = top([{ canvas: red, ...on }, { canvas: blue, visible: true, opacity: 0.5 }]);
    expect(r).toBeCloseTo(128, -1);
    expect(b).toBeCloseTo(128, -1);
    const bare = top([]);
    expect(`#${bare.map((c) => c.toString(16).padStart(2, "0")).join("")}`).toBe(BASE_COLOR);
  });
});

function setup() {
  const store = createStudioStore();
  const s = (): StudioState => store.getState();
  const surface = surfaceOf();
  const nail = () => s().paint[0];
  const active = () => layerPixels.get(nail().activeLayerId)!;
  const stroke = (v = 0.5) => {
    const session = startPaintSession(store, 0, surface, seeded())!;
    for (const [u] of across) session.moveTo(u, v);
    session.end();
  };
  const names = () => nail().layers.map((layer) => layer.name);
  return { store, s, surface, nail, active, stroke, names };
}

describe("strokes in history", () => {
  it("touches the store only when the stroke ends, as one undo step", () => {
    const { store, s, surface } = setup();
    let updates = 0;
    store.subscribe(() => updates++);
    const session = startPaintSession(store, 0, surface)!;
    for (let i = 0; i <= 50; i++) session.moveTo(0.2 + i * 0.01, 0.5);
    surface.render([]);
    expect(updates).toBe(0);
    session.end();
    session.end();
    expect(s().past.map((c) => c.label)).toEqual(["Brush stroke"]);
  });

  it("undoes and redoes the pixels stroke by stroke", () => {
    const { s, active, stroke } = setup();
    stroke(0.7);
    stroke(0.3);
    const both = () => [alphaAt(active(), 0.5, 0.7), alphaAt(active(), 0.5, 0.3)];
    expect(both()).toEqual([255, 255]);
    s().undo();
    expect(both()).toEqual([255, 0]);
    s().undo();
    expect(both()).toEqual([0, 0]);
    s().redo();
    s().redo();
    expect(both()).toEqual([255, 255]);
  });

  it("stores only the area a stroke touched", () => {
    const { patch } = paint("normal", across);
    expect(patch!.rect.height).toBeLessThan(S / 4);
    expect(patch!.before.width).toBe(patch!.rect.width);
    expect(patch!.after.height).toBe(patch!.rect.height);
  });

  it("leaves no pixels and no history for a cancelled stroke", () => {
    const { store, s, surface, active } = setup();
    const session = startPaintSession(store, 0, surface)!;
    session.moveTo(0.2, 0.5);
    session.moveTo(0.8, 0.5);
    surface.render([]);
    session.cancel();
    session.end();
    expect(paintedCount(active())).toBe(0);
    expect(s().past).toEqual([]);
  });

  it("finishes a live stroke before undo, so the stroke is what gets undone", () => {
    const { store, s, surface, active } = setup();
    const session = startPaintSession(store, 0, surface)!;
    session.moveTo(0.2, 0.5);
    session.moveTo(0.8, 0.5);
    s().undo();
    session.moveTo(0.5, 0.2);
    session.end();
    expect(paintedCount(active())).toBe(0);
    expect(s().future).toHaveLength(1);
  });

  it("does not paint on a hidden layer", () => {
    const { store, s, surface, nail } = setup();
    s().setLayerVisible(0, nail().activeLayerId, false);
    expect(startPaintSession(store, 0, surface)).toBeNull();
  });
});

describe("layers", () => {
  it("gives every nail one empty layer", () => {
    const { s } = setup();
    for (const nail of Object.values(s().paint)) {
      expect(nail.layers).toMatchObject([{ name: "Layer 1", visible: true, opacity: 1 }]);
      expect(nail.activeLayerId).toBe(nail.layers[0].id);
    }
  });

  it("adds above the active layer, selects it, and stops at the limit", () => {
    const { s, nail, names } = setup();
    s().addLayer(0);
    s().selectLayer(0, nail().layers[0].id);
    s().addLayer(0);
    expect(names()).toEqual(["Layer 1", "Layer 3", "Layer 2"]);
    expect(nail().activeLayerId).toBe(nail().layers[1].id);
    for (let i = 0; i < 20; i++) s().addLayer(0);
    expect(nail().layers).toHaveLength(MAX_LAYERS);
    expect(s().paint[1].layers).toHaveLength(1);
  });

  it("paints on the selected layer only", () => {
    const { s, nail, stroke } = setup();
    s().addLayer(0);
    s().selectLayer(0, nail().layers[0].id);
    stroke();
    expect(paintedCount(layerPixels.get(nail().layers[0].id)!)).toBeGreaterThan(0);
    expect(layerPixels.has(nail().layers[1].id)).toBe(false);
  });

  it.each<{ name: string; edit: (s: StudioState, ids: string[]) => void }>([
    { name: "add", edit: (s) => s.addLayer(0) },
    { name: "reorder", edit: (s, [bottom]) => s.moveLayer(0, bottom, 1) },
    { name: "hide", edit: (s, [bottom]) => s.setLayerVisible(0, bottom, false) },
    { name: "delete", edit: (s, [, top]) => s.removeLayer(0, top) },
    { name: "opacity", edit: (s, [bottom]) => s.setLayerOpacity(0, bottom, 0.4) },
  ])("undoes and redoes: $name", ({ edit }) => {
    const { s, nail } = setup();
    s().addLayer(0);
    const state = () => ({ layers: nail().layers, activeLayerId: nail().activeLayerId });
    const before = state();
    edit(s(), before.layers.map((l) => l.id));
    const after = state();
    expect(after).not.toEqual(before);
    s().undo();
    expect(state()).toEqual(before);
    s().redo();
    expect(state()).toEqual(after);
  });

  it("brings a deleted layer back with its paint", () => {
    const { s, nail, stroke } = setup();
    s().addLayer(0);
    stroke();
    const id = nail().activeLayerId;
    const count = paintedCount(layerPixels.get(id)!);
    s().removeLayer(0, id);
    expect(layerPixels.has(id)).toBe(false);
    expect(nail().activeLayerId).toBe(nail().layers[0].id);
    s().undo();
    expect(nail().activeLayerId).toBe(id);
    expect(paintedCount(layerPixels.get(id)!)).toBe(count);
  });

  it("restores paint through undoing and redoing both the stroke and its new layer", () => {
    const { s, active, stroke } = setup();
    s().addLayer(0);
    stroke();
    s().undo();
    s().undo();
    s().redo();
    s().redo();
    expect(alphaAt(active(), 0.5, 0.5)).toBe(255);
  });

  it("merges one opacity slide into one undo step", () => {
    const { s, nail } = setup();
    const id = nail().activeLayerId;
    for (const value of [0.8, 0.6, 0.4]) s().setLayerOpacity(0, id, value);
    s().sealHistory();
    s().setLayerOpacity(0, id, 0.2);
    s().undo();
    expect(nail().layers[0].opacity).toBe(0.4);
    s().undo();
    expect(nail().layers[0].opacity).toBe(1);
  });

  it.each<{ name: string; edit: (s: StudioState, id: string) => void }>([
    { name: "deleting the only layer", edit: (s, id) => s.removeLayer(0, id) },
    { name: "moving past the top", edit: (s, id) => s.moveLayer(0, id, 1) },
    { name: "moving past the bottom", edit: (s, id) => s.moveLayer(0, id, -1) },
    { name: "an unknown layer", edit: (s) => s.setLayerVisible(0, "nope", false) },
    { name: "selecting an unknown layer", edit: (s) => s.selectLayer(0, "nope") },
    { name: "a NaN opacity", edit: (s, id) => s.setLayerOpacity(0, id, NaN) },
    { name: "an opacity already clamped to", edit: (s, id) => s.setLayerOpacity(0, id, 7) },
    { name: "clearing a blank nail", edit: (s) => s.clearNail(0) },
    { name: "clearing a blank design", edit: (s) => s.clearAll() },
  ])("ignores $name", ({ edit }) => {
    const { s, nail } = setup();
    const before = nail();
    edit(s(), before.activeLayerId);
    expect(nail()).toBe(before);
    expect(s().past).toEqual([]);
  });
});

describe("clearing", () => {
  const paintOn = (store: ReturnType<typeof createStudioStore>, id: 0 | 1) => {
    const session = startPaintSession(store, id, surfaceOf())!;
    session.moveTo(0.5, 0.5);
    session.end();
    return store.getState().paint[id].activeLayerId;
  };

  it("clears one nail and leaves the others", () => {
    const { store, s } = setup();
    const first = paintOn(store, 0);
    const second = paintOn(store, 1);
    s().addLayer(0);
    s().clearNail(0);
    expect(s().paint[0].layers).toHaveLength(1);
    expect(layerPixels.has(first)).toBe(false);
    expect(layerPixels.has(second)).toBe(true);
    s().undo();
    expect(s().paint[0].layers).toHaveLength(2);
    expect(alphaAt(layerPixels.get(first)!, 0.5, 0.5)).toBe(255);
  });

  it("clears the whole design in a single undo step, keeping the shapes", () => {
    const { store, s } = setup();
    s().setShape(0, "stiletto");
    const ids = [paintOn(store, 0), paintOn(store, 1)];
    s().clearAll();
    expect(ids.some((id) => layerPixels.has(id))).toBe(false);
    expect(s().nails[0].shape).toBe("stiletto");
    s().undo();
    expect(ids.every((id) => layerPixels.has(id))).toBe(true);
    s().redo();
    expect(ids.some((id) => layerPixels.has(id))).toBe(false);
  });
});
