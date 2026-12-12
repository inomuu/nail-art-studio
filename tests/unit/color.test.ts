import { afterEach, describe, expect, it, vi } from "vitest";
import { COLLECTION_IDS, COLLECTIONS } from "@/lib/color/collections";
import { hexToHsv, hsvToHex } from "@/lib/color/convert";
import { FAVORITES_KEY, loadFavorites, saveFavorites } from "@/lib/color/favorites";
import { createStudioStore, RECENT_LIMIT } from "@/store";

afterEach(() => vi.unstubAllGlobals());

const memoryStorage = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value), data };
};

describe("colour conversion", () => {
  it.each([
    ["#ff0000", { h: 0, s: 1, v: 1 }],
    ["#00ff00", { h: 120, s: 1, v: 1 }],
    ["#0000ff", { h: 240, s: 1, v: 1 }],
    ["#808080", { h: 0, s: 0, v: 128 / 255 }],
    ["#000000", { h: 0, s: 0, v: 0 }],
  ])("%s <-> %o", (hex, hsv) => {
    const parsed = hexToHsv(hex);
    expect(parsed.h).toBeCloseTo(hsv.h);
    expect(parsed.s).toBeCloseTo(hsv.s);
    expect(parsed.v).toBeCloseTo(hsv.v);
    expect(hsvToHex(parsed)).toBe(hex);
  });

  it("round-trips every collection colour, wraps hue and clamps out-of-range input", () => {
    for (const { colors } of Object.values(COLLECTIONS)) {
      for (const { hex } of colors) expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    }
    expect(hsvToHex({ h: 480, s: 1, v: 1 })).toBe(hsvToHex({ h: 120, s: 1, v: 1 }));
    expect(hsvToHex({ h: -120, s: 2, v: 5 })).toBe("#0000ff");
    expect(hexToHsv("nonsense")).toEqual({ h: 0, s: 0, v: 0 });
  });
});

describe("colour collections", () => {
  it("has the eight requested collections of distinct, valid colours", () => {
    expect(COLLECTION_IDS.map((id) => COLLECTIONS[id].label)).toEqual([
      "Nude Collection",
      "Pastel Collection",
      "Korean Nail Colors",
      "Japanese Nail Colors",
      "Jelly Colors",
      "Chrome Colors",
      "Glitter Colors",
      "Dark & Gothic Colors",
    ]);
    for (const id of COLLECTION_IDS) {
      const { colors } = COLLECTIONS[id];
      expect(colors.length).toBeGreaterThanOrEqual(8);
      expect(new Set(colors.map((color) => color.hex)).size).toBe(colors.length);
      for (const { hex, name } of colors) {
        expect(hex).toMatch(/^#[0-9a-f]{6}$/);
        expect(name).not.toBe("");
      }
    }
  });
});

describe("favourite colours", () => {
  it.each([
    { name: "nothing saved", raw: undefined, expected: [] },
    { name: "valid list, normalised and de-duplicated", raw: '["#ABC","#aabbcc","#112233"]', expected: ["#aabbcc", "#112233"] },
    { name: "foreign entries are dropped", raw: '["#ff0000",4,null,"red"]', expected: ["#ff0000"] },
    { name: "not an array", raw: '{"a":1}', expected: [] },
    { name: "broken JSON", raw: "[#fff", expected: [] },
  ])("loads: $name", ({ raw, expected }) => {
    expect(loadFavorites(memoryStorage(raw === undefined ? {} : { [FAVORITES_KEY]: raw }))).toEqual(expected);
  });

  it("survives missing or throwing storage", () => {
    const blocked = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("full");
      },
    };
    expect(loadFavorites(blocked)).toEqual([]);
    expect(() => saveFavorites(["#ffffff"], blocked)).not.toThrow();
  });

  it("persists across a reload (a new store reads what the old one saved)", () => {
    const storage = memoryStorage();
    vi.stubGlobal("localStorage", storage);
    const first = createStudioStore().getState();
    first.toggleFavorite("#FF8800");
    first.toggleFavorite("#00aa55");
    first.toggleFavorite("#ff8800"); // toggles the first one off again
    expect(JSON.parse(storage.data.get(FAVORITES_KEY)!)).toEqual(["#00aa55"]);
    expect(createStudioStore().getState().favoriteColors).toEqual(["#00aa55"]);
  });
});

describe("shared colour, recent colours", () => {
  it("chooseColor sets the colour brushes use and remembers it once, newest first", () => {
    const store = createStudioStore();
    const s = () => store.getState();
    s().chooseColor("#112233");
    s().chooseColor("#445566");
    s().chooseColor("#112233");
    expect(s().brushColor).toBe("#112233");
    expect(s().recentColors).toEqual(["#112233", "#445566"]);
    s().chooseColor("not a colour");
    expect(s().brushColor).toBe("#112233");
    expect(s().recentColors).toHaveLength(2);
  });

  it("dragging a wheel (setBrushColor) changes the colour without filling the history of recent colours", () => {
    const store = createStudioStore();
    store.getState().setBrushColor("#123456");
    expect(store.getState().recentColors).toEqual([]);
    store.getState().rememberColor("#123456");
    expect(store.getState().recentColors).toEqual(["#123456"]);
  });

  it("keeps only the newest RECENT_LIMIT colours", () => {
    const store = createStudioStore();
    for (let i = 0; i < RECENT_LIMIT + 5; i++) store.getState().rememberColor(`#0000${(i + 16).toString(16)}`);
    expect(store.getState().recentColors).toHaveLength(RECENT_LIMIT);
    expect(store.getState().recentColors[0]).toBe(`#0000${(RECENT_LIMIT + 4 + 16).toString(16)}`);
  });
});
