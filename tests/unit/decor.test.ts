import { Box3, Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { ACCESSORY_IDS, ACCESSORY_LABELS, clampSize, normalizeAngle, SIZE_RANGE } from "@/lib/decor/accessories";
import { buildAccessory, setAccessoryColor } from "@/lib/decor/meshes";
import { accessoryPose } from "@/lib/decor/placement";
import { buildNailGeometryData, nailSurfaceAt } from "@/lib/nail/geometry";
import { halfProfile, insidePolygon, outline } from "@/lib/nail/outline";
import { DEFAULT_PARAMS, SHAPE_IDS } from "@/lib/nail/types";
import { createStudioStore } from "@/store";

describe("accessory meshes", () => {
  it("has the seven accessories, each a real 3D mesh standing on the surface", () => {
    expect(ACCESSORY_IDS.map((id) => ACCESSORY_LABELS[id])).toEqual([
      "Rhinestone",
      "Pearl",
      "Crystal",
      "Metallic charm",
      "3D flower",
      "Tiny bow",
      "Jewelry piece",
    ]);
    for (const id of ACCESSORY_IDS) {
      const group = buildAccessory(id, "#ff8899");
      const box = new Box3().setFromObject(group);
      const size = box.getSize(new Vector3());
      expect(box.min.z, id).toBeGreaterThanOrEqual(-0.03);
      expect(size.z, `${id} has depth`).toBeGreaterThan(0.025);
      expect(Math.max(size.x, size.y), `${id} is small enough for a nail`).toBeLessThan(0.4);
      expect(Math.max(size.x, size.y), id).toBeGreaterThan(0.08);
    }
  });

  it.each(ACCESSORY_IDS)("%s is recoloured through its tinted parts only", (id) => {
    const group = buildAccessory(id, "#102030");
    setAccessoryColor(group, "#aabbcc");
    const colours = new Set<string>();
    group.traverse((object) => {
      const material = (object as import("three").Mesh).material as import("three").MeshPhysicalMaterial | undefined;
      if (material) colours.add(material.color.getHexString());
    });
    expect(colours.has("aabbcc")).toBe(true);
    expect(colours.has("102030")).toBe(false);
  });

  it("clamps size and wraps angles", () => {
    expect(clampSize(99)).toBe(SIZE_RANGE.max);
    expect(clampSize(0)).toBe(SIZE_RANGE.min);
    expect(clampSize(Number.NaN)).toBe(1);
    expect(normalizeAngle(3 * Math.PI)).toBeCloseTo(Math.PI);
    expect(normalizeAngle(-Math.PI)).toBeCloseTo(Math.PI);
    expect(normalizeAngle(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe("attaching to the nail surface", () => {
  it("lands exactly on the mesh: a vertex's UV maps back to that vertex and its normal", () => {
    for (const shape of ["oval", "stiletto", "square"] as const) {
      const data = buildNailGeometryData(shape, DEFAULT_PARAMS);
      // The top grid comes first (the underside follows it): one row per profile sample, 65 vertices a row.
      const gridVertices = halfProfile(shape, DEFAULT_PARAMS).length * 65;
      let checked = 0;
      for (let vertex = 0; vertex < gridVertices; vertex += 97) {
        if (data.normals[vertex * 3 + 2] <= 0) continue; // the underside faces down
        const [u, v] = [data.uvs[vertex * 2], data.uvs[vertex * 2 + 1]];
        const { position, normal } = nailSurfaceAt(shape, DEFAULT_PARAMS, u, v);
        for (let axis = 0; axis < 3; axis++) {
          expect(position[axis]).toBeCloseTo(data.positions[vertex * 3 + axis], 3);
          expect(normal[axis]).toBeCloseTo(data.normals[vertex * 3 + axis], 3);
        }
        checked++;
      }
      expect(checked, shape).toBeGreaterThan(5);
    }
  });

  it("orients +Z to the surface normal for every rotation", () => {
    for (const rotation of [0, 1, -2.5]) {
      const pose = accessoryPose("almond", { ...DEFAULT_PARAMS, curvature: 1 }, { u: 0.12, v: 0.4, size: 1.5, rotation });
      const up = new Vector3(0, 0, 1).applyQuaternion(new Quaternion(...pose.quaternion));
      expect(up.distanceTo(new Vector3(...pose.normal))).toBeLessThan(1e-6);
      expect(pose.scale).toBe(1.5);
      expect(Math.abs(pose.normal[0])).toBeGreaterThan(0.1); // off the centre line the surface really tilts
    }
  });

  it("follows the surface when the shape or sizing changes, and never leaves the nail", () => {
    const spot = { u: 0.9, v: 0.95, size: 1, rotation: 0 };
    const poses = SHAPE_IDS.map((shape) => ({ shape, pose: accessoryPose(shape, DEFAULT_PARAMS, spot) }));
    expect(new Set(poses.map(({ pose }) => pose.position.map((n) => n.toFixed(3)).join())).size).toBeGreaterThan(4);
    for (const { shape, pose } of poses) {
      const midY = DEFAULT_PARAMS.length / 2;
      expect(insidePolygon(outline(shape, DEFAULT_PARAMS), pose.position[0], pose.position[1] + midY), shape).toBe(true);
    }
    const tipward = { ...spot, u: 0.5, v: 0.9 };
    const longer = accessoryPose("oval", { ...DEFAULT_PARAMS, length: 3.2 }, tipward);
    const shorter = accessoryPose("oval", DEFAULT_PARAMS, tipward);
    expect(longer.position[1]).toBeGreaterThan(shorter.position[1] + 0.3);
    const flat = accessoryPose("oval", { ...DEFAULT_PARAMS, curvature: 0 }, { ...spot, u: 0.8, v: 0.5 });
    const curved = accessoryPose("oval", { ...DEFAULT_PARAMS, curvature: 1 }, { ...spot, u: 0.8, v: 0.5 });
    expect(curved.position[2]).toBeLessThan(flat.position[2]);
  });
});

describe("accessory edits", () => {
  const setup = () => {
    const store = createStudioStore();
    const s = () => store.getState();
    const id = s().addDecoration(2, "bow", 0.4, 0.5);
    const item = () => s().decorations[2].find((entry) => entry.id === id)!;
    return { s, id, item };
  };

  it("places an accessory in the shared colour, selects it, and undoes cleanly", () => {
    const store = createStudioStore();
    const s = () => store.getState();
    s().setBrushColor("#336699");
    const id = s().addDecoration(1, "pearl", 0.3, 0.6);
    expect(s().decorations[1]).toEqual([{ id, type: "pearl", u: 0.3, v: 0.6, size: 1, rotation: 0, color: "#336699" }]);
    expect(s().selectedDecoration).toEqual({ nailId: 1, id });
    s().undo();
    expect(s().decorations[1]).toEqual([]);
    expect(s().selectedDecoration).toBeNull();
    s().redo();
    expect(s().decorations[1]).toHaveLength(1);
    expect(s().selectedDecoration).toEqual({ nailId: 1, id });
  });

  it.each([
    ["move", (s: ReturnType<typeof setup>["s"], id: string) => s().moveDecoration(2, id, 0.7, 0.2), { u: 0.7, v: 0.2 }],
    ["resize", (s: ReturnType<typeof setup>["s"], id: string) => s().resizeDecoration(2, id, 2), { size: 2 }],
    ["rotate", (s: ReturnType<typeof setup>["s"], id: string) => s().rotateDecoration(2, id, 1.2), { rotation: 1.2 }],
    ["recolour", (s: ReturnType<typeof setup>["s"], id: string) => s().recolorDecoration(2, id, "#ABCDEF"), { color: "#abcdef" }],
  ])("%s is one undoable, redoable step", (_name, act, change) => {
    const { s, id, item } = setup();
    const before = { ...item() };
    act(s, id);
    expect(item()).toMatchObject(change);
    expect(s().past.at(-1)?.label).not.toBe("Add accessory");
    s().undo();
    expect(item()).toEqual(before);
    s().redo();
    expect(item()).toMatchObject(change);
  });

  it("merges a drag into one step until the history is sealed, and ignores no-ops and bad input", () => {
    const { s, id, item } = setup();
    const entries = s().past.length;
    for (const u of [0.45, 0.5, 0.55]) s().moveDecoration(2, id, u, 0.5);
    expect(s().past).toHaveLength(entries + 1);
    s().sealHistory();
    s().moveDecoration(2, id, 0.9, 0.5);
    expect(s().past).toHaveLength(entries + 2);
    s().moveDecoration(2, id, 0.9, 0.5);
    s().resizeDecoration(2, "missing", 2);
    s().recolorDecoration(2, id, "nope");
    expect(s().past).toHaveLength(entries + 2);
    s().moveDecoration(2, id, 5, -3);
    expect(item()).toMatchObject({ u: 1, v: 0 });
    s().resizeDecoration(2, id, 50);
    expect(item().size).toBe(SIZE_RANGE.max);
  });

  it("duplicates beside the original and selects the copy; delete removes it; both undo", () => {
    const { s, id, item } = setup();
    const copyId = s().duplicateDecoration(2, id)!;
    const copy = s().decorations[2].find((entry) => entry.id === copyId)!;
    expect(copyId).not.toBe(id);
    expect({ ...copy, id: "", u: 0, v: 0 }).toEqual({ ...item(), id: "", u: 0, v: 0 });
    expect(Math.hypot(copy.u - item().u, copy.v - item().v)).toBeGreaterThan(0.05);
    expect(s().selectedDecoration).toEqual({ nailId: 2, id: copyId });
    s().deleteDecoration(2, copyId);
    expect(s().decorations[2]).toHaveLength(1);
    expect(s().selectedDecoration).toBeNull();
    s().undo();
    expect(s().decorations[2]).toHaveLength(2);
    s().undo();
    expect(s().decorations[2]).toHaveLength(1);
    expect(s().duplicateDecoration(2, "missing")).toBeNull();
  });

  it("keeps accessories when the shape changes, and clearing removes and restores them with the paint", () => {
    const { s, id } = setup();
    s().setShape(2, "stiletto");
    expect(s().decorations[2].map((entry) => entry.id)).toEqual([id]);
    s().clearNail(2);
    expect(s().decorations[2]).toEqual([]);
    expect(s().selectedDecoration).toBeNull();
    s().undo();
    expect(s().decorations[2].map((entry) => entry.id)).toEqual([id]);
    s().clearAll();
    expect(s().decorations[2]).toEqual([]);
    s().undo();
    expect(s().decorations[2]).toHaveLength(1);
  });
});
