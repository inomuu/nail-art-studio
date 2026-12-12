import { MeshPhysicalMaterial } from "three";
import { describe, expect, it } from "vitest";
import { FINISH_IDS, FINISH_LABELS, FINISHES, isFinishId } from "@/lib/material/finishes";
import { finishMaterialProps } from "@/lib/material/props";
import { LIGHTING } from "@/components/studio/scene/lighting";
import { BACKGROUNDS, LIGHTING_LABELS } from "@/components/studio/ui";
import { createStudioStore, LIGHTING_IDS, NAIL_IDS } from "@/store";

describe("polish finishes", () => {
  it("lists the nine finishes with labels", () => {
    expect(FINISH_IDS.map((id) => FINISH_LABELS[id])).toEqual([
      "Glossy",
      "Matte",
      "Jelly",
      "Transparent",
      "Pearl",
      "Metallic",
      "Chrome",
      "Holographic",
      "Glitter",
    ]);
    expect(isFinishId("chrome")).toBe(true);
    expect(isFinishId("satin")).toBe(false);
  });

  it("builds a MeshPhysicalMaterial for each finish, and each one looks different", () => {
    const looks = new Set<string>();
    for (const id of FINISH_IDS) {
      const material = new MeshPhysicalMaterial(finishMaterialProps(id));
      looks.add(JSON.stringify(finishMaterialProps(id), (key, value) => (key === "bumpMap" ? "sparkle" : value)));
      expect(material.roughness).toBe(FINISHES[id].roughness);
    }
    expect(looks.size).toBe(FINISH_IDS.length);
  });

  it.each([
    ["matte", (m: MeshPhysicalMaterial) => m.roughness > 0.8 && m.clearcoat === 0],
    ["jelly", (m: MeshPhysicalMaterial) => m.transparent && m.opacity < 1 && m.opacity > 0.5],
    ["transparent", (m: MeshPhysicalMaterial) => m.transparent && m.opacity < 0.5],
    ["pearl", (m: MeshPhysicalMaterial) => m.iridescence > 0 && m.sheen > 0],
    ["metallic", (m: MeshPhysicalMaterial) => m.metalness > 0.5 && m.roughness > 0.2],
    ["chrome", (m: MeshPhysicalMaterial) => m.metalness === 1 && m.roughness < 0.1],
    ["holographic", (m: MeshPhysicalMaterial) => m.iridescence === 1 && m.iridescenceThicknessRange[1] > 500],
    ["glitter", (m: MeshPhysicalMaterial) => m.bumpMap !== null && m.bumpScale > 1],
    ["glossy", (m: MeshPhysicalMaterial) => m.clearcoat === 1 && m.roughness < 0.3 && !m.transparent && m.metalness === 0],
  ] as const)("%s changes the material in its own way", (id, check) => {
    expect(check(new MeshPhysicalMaterial(finishMaterialProps(id)))).toBe(true);
  });
});

describe("finish edits", () => {
  it("is per nail, undoable and redoable", () => {
    const store = createStudioStore();
    const s = () => store.getState();
    expect(s().nails.map((nail) => nail.finish)).toEqual(NAIL_IDS.map(() => "glossy"));
    s().setFinish(1, "chrome");
    s().setFinish(1, "chrome");
    expect(s().nails.map((nail) => nail.finish)).toEqual(["glossy", "chrome", "glossy", "glossy", "glossy"]);
    expect(s().past).toHaveLength(1);
    s().undo();
    expect(s().nails[1].finish).toBe("glossy");
    s().redo();
    expect(s().nails[1].finish).toBe("chrome");
  });

  it("applies one finish to all nails as a single undo step and leaves shapes alone", () => {
    const store = createStudioStore();
    const s = () => store.getState();
    s().setShape(0, "almond");
    s().setFinishAll("pearl");
    expect(s().nails.every((nail) => nail.finish === "pearl")).toBe(true);
    s().setFinishAll("pearl");
    expect(s().past).toHaveLength(2);
    s().undo();
    expect(s().nails.every((nail) => nail.finish === "glossy")).toBe(true);
    expect(s().nails[0].shape).toBe("almond");
  });

  it("applyToAll keeps each nail's own finish", () => {
    const store = createStudioStore();
    store.getState().setFinish(3, "matte");
    store.getState().setShape(0, "coffin");
    store.getState().applyToAll(0);
    expect(store.getState().nails[3]).toMatchObject({ shape: "coffin", finish: "matte" });
  });
});

describe("backgrounds and lighting", () => {
  it("has the seven backgrounds, one of them transparent, and four distinct lighting presets", () => {
    expect(Object.keys(BACKGROUNDS)).toHaveLength(7);
    expect(BACKGROUNDS.transparent.css).toContain("repeating-conic-gradient");
    expect(LIGHTING_IDS.map((id) => LIGHTING_LABELS[id])).toEqual(["Soft studio", "Bright beauty", "Warm", "Cool"]);
    const looks = LIGHTING_IDS.map((id) => JSON.stringify(LIGHTING[id]));
    expect(new Set(looks).size).toBe(4);
    // Bright is the strongest light and environment.
    expect(LIGHTING.bright.key.intensity).toBeGreaterThan(LIGHTING.soft.key.intensity);
    expect(LIGHTING.bright.environment.strength).toBeGreaterThan(LIGHTING.soft.environment.strength);
  });

  it("switches them in the store without touching undo history", () => {
    const store = createStudioStore();
    store.getState().setBackground("transparent");
    store.getState().setLighting("cool");
    expect(store.getState()).toMatchObject({ background: "transparent", lighting: "cool" });
    expect(store.getState().past).toHaveLength(0);
  });
});
