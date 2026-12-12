import { describe, expect, it } from "vitest";
import { PLACEHOLDER_ITEMS } from "@/components/studio/panel/placeholders";
import {
  BACKGROUNDS,
  historyShortcut,
  isPhoneViewport,
  isTextEntry,
  type KeyChord,
  NAIL_NAMES,
  outlinePath,
  TAB_LABELS,
} from "@/components/studio/ui";
import { DEFAULT_PARAMS, SHAPE_IDS } from "@/lib/nail/types";
import { BRUSH_IDS, BRUSHES } from "@/lib/paint/brushes";
import { BACKGROUND_IDS, NAIL_IDS, TAB_IDS } from "@/store/types";

const chord = (patch: Partial<KeyChord>): KeyChord => ({
  key: "z",
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...patch,
});

describe("history shortcuts", () => {
  it.each([
    { name: "Ctrl+Z", patch: { ctrlKey: true }, action: "undo" },
    { name: "Cmd+Z", patch: { metaKey: true }, action: "undo" },
    { name: "Shift+Ctrl+Z", patch: { ctrlKey: true, shiftKey: true, key: "Z" }, action: "redo" },
    { name: "Shift+Cmd+Z", patch: { metaKey: true, shiftKey: true, key: "Z" }, action: "redo" },
    { name: "Caps Lock Ctrl+Z", patch: { ctrlKey: true, key: "Z" }, action: "undo" },
    { name: "plain Z", patch: {}, action: null },
    { name: "Ctrl+Alt+Z", patch: { ctrlKey: true, altKey: true }, action: null },
    { name: "Ctrl+Y", patch: { ctrlKey: true, key: "y" }, action: null },
  ])("$name -> $action", ({ patch, action }) => {
    expect(historyShortcut(chord(patch))).toBe(action);
  });

  it.each([
    { tag: "INPUT", type: undefined, editable: false, text: true },
    { tag: "INPUT", type: "text", editable: false, text: true },
    { tag: "INPUT", type: "number", editable: false, text: true },
    { tag: "TEXTAREA", type: undefined, editable: false, text: true },
    { tag: "DIV", type: undefined, editable: true, text: true },
    // A focused slider must not swallow the studio undo.
    { tag: "INPUT", type: "range", editable: false, text: false },
    { tag: "INPUT", type: "color", editable: false, text: false },
    { tag: "BUTTON", type: "button", editable: false, text: false },
  ])("treats $tag $type (editable $editable) as text entry: $text", ({ tag, type, editable, text }) => {
    expect(isTextEntry(tag, type, editable)).toBe(text);
  });
});

describe("phone detection", () => {
  it.each([
    { name: "portrait phone", size: [390, 844], coarse: true, phone: true },
    { name: "landscape phone", size: [844, 390], coarse: true, phone: true },
    { name: "narrow window", size: [500, 900], coarse: false, phone: true },
    { name: "portrait tablet", size: [768, 1024], coarse: true, phone: false },
    { name: "landscape tablet", size: [1180, 820], coarse: true, phone: false },
    { name: "short desktop window", size: [1200, 520], coarse: false, phone: false },
    { name: "desktop", size: [1440, 900], coarse: false, phone: false },
  ])("$name: $phone", ({ size: [width, height], coarse, phone }) => {
    expect(isPhoneViewport(width, height, coarse)).toBe(phone);
  });
});

describe("editor shell content", () => {
  it("labels every nail, tab and background", () => {
    expect(NAIL_IDS.map((id) => NAIL_NAMES[id])).toEqual(["Thumb", "Index", "Middle", "Ring", "Little"]);
    expect(TAB_IDS.map((id) => TAB_LABELS[id])).toEqual([
      "Nail Shapes",
      "Colors",
      "Brushes",
      "Patterns",
      "Decorations",
      "Textures",
      "Materials",
    ]);
    expect(new Set(BACKGROUND_IDS.map((id) => BACKGROUNDS[id].css)).size).toBe(7);
    expect(new Set(BACKGROUND_IDS.map((id) => BACKGROUNDS[id].label)).size).toBe(7);
  });

  it("previews the tabs of later slices with distinct items", () => {
    expect(Object.keys(PLACEHOLDER_ITEMS)).toEqual(["patterns", "textures"]);
    expect(Object.keys(PLACEHOLDER_ITEMS).every((id) => TAB_IDS.includes(id as never))).toBe(true);
    for (const items of Object.values(PLACEHOLDER_ITEMS)) {
      expect(items.length).toBeGreaterThanOrEqual(7);
      expect(new Set(items).size).toBe(items.length);
    }
  });

  it("offers the seven requested brushes in the built Brushes tab", () => {
    expect(BRUSH_IDS.map((id) => BRUSHES[id].label)).toEqual([
      "Normal",
      "Fine liner",
      "Soft",
      "Glitter",
      "Gradient",
      "Dotting tool",
      "Eraser",
    ]);
  });
});

describe("shape outline path", () => {
  it("gives every shape its own closed path", () => {
    const paths = SHAPE_IDS.map((shape) => outlinePath(shape, DEFAULT_PARAMS).d);
    expect(new Set(paths).size).toBe(SHAPE_IDS.length);
    for (const d of paths) expect(d).toMatch(/^M[\d.\- L]+Z$/);
  });

  it("puts the free edge at the top, inside a padded viewBox", () => {
    const { d, viewBox } = outlinePath("stiletto", DEFAULT_PARAMS);
    const [minX, minY, width, height] = viewBox.split(" ").map(Number);
    expect(minY).toBeLessThan(0);
    expect(height).toBeCloseTo(DEFAULT_PARAMS.length + 0.16);
    const points = [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    for (const [x, y] of points) {
      expect(x).toBeGreaterThan(minX);
      expect(x).toBeLessThan(minX + width);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(DEFAULT_PARAMS.length);
    }
    // The cuticle's lowest point (nail y = 0) is drawn at the bottom.
    expect(points[0]).toEqual([0, DEFAULT_PARAMS.length]);
    // The stiletto's tip is the single topmost point, on the centre line.
    expect(points.filter(([, y]) => y === 0)).toEqual([[0, 0]]);
  });
});
