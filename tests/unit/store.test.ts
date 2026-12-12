import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMS, PARAM_KEYS, PARAM_RANGES, type ParamKey } from "@/lib/nail/types";
import { createStudioStore, HISTORY_LIMIT, NAIL_IDS, useStudioStore, type StudioState } from "@/store";
import { mergeCommands, pushCommand, redoStep, undoStep, type HistoryState } from "@/store/history";
import type { Command } from "@/store/types";

type Store = ReturnType<typeof createStudioStore>;

function setup() {
  const store = createStudioStore();
  return { store, s: (): StudioState => store.getState() };
}

const command = (label: string, mergeKey?: string, log: string[] = []): Command => ({
  label,
  mergeKey,
  apply: () => void log.push(`apply ${label}`),
  revert: () => void log.push(`revert ${label}`),
});

const empty: HistoryState = { past: [], future: [], mergeOpen: false };
const labels = (commands: readonly Command[]) => commands.map((c) => c.label);

describe("pure history logic", () => {
  it.each([
    { name: "same key, open", keys: ["k", "k"], open: true, length: 1 },
    { name: "same key, sealed", keys: ["k", "k"], open: false, length: 2 },
    { name: "different keys", keys: ["k", "j"], open: true, length: 2 },
    { name: "no keys never merge", keys: [undefined, undefined], open: true, length: 2 },
  ])("merge: $name", ({ keys, open, length }) => {
    const first = pushCommand(empty, command("a", keys[0]));
    const second = pushCommand({ ...first, mergeOpen: open }, command("b", keys[1]));
    expect(second.past).toHaveLength(length);
    expect(second.mergeOpen).toBe(true);
  });

  it("merged entry reverts with the first command and applies the latest", () => {
    const log: string[] = [];
    const merged = mergeCommands(mergeCommands(command("a", "k", log), command("b", "k", log)), command("c", "k", log));
    merged.revert();
    merged.apply();
    expect(log).toEqual(["revert a", "apply c"]);
    expect(merged.mergeKey).toBe("k");
  });

  it("drops the oldest entry past the limit and moves entries on undo/redo", () => {
    let history = empty;
    for (const label of ["a", "b", "c"]) history = pushCommand(history, command(label), 2);
    expect(labels(history.past)).toEqual(["b", "c"]);

    const undone = undoStep(history)!;
    expect(undone.command.label).toBe("c");
    expect(labels(undone.history.past)).toEqual(["b"]);
    expect(labels(undone.history.future)).toEqual(["c"]);

    const redone = redoStep(undone.history)!;
    expect(redone.command.label).toBe("c");
    expect(labels(redone.history.past)).toEqual(["b", "c"]);
    expect(redone.history.future).toEqual([]);
    expect(redone.history.mergeOpen).toBe(false);

    expect(undoStep(empty)).toBeNull();
    expect(redoStep(empty)).toBeNull();
  });
});

describe("studio store", () => {
  it("has the documented defaults with separate objects per nail and per store", () => {
    const { s } = setup();
    expect(s()).toMatchObject({
      mode: "five",
      selectedNailId: 2,
      background: "ivory",
      lighting: "soft",
      rotateMode: false,
      cameraResetToken: 0,
      activeTab: "shapes",
      panelCollapsed: false,
      past: [],
      future: [],
      mergeOpen: false,
    });
    expect(s().nails).toEqual(NAIL_IDS.map((id) => ({ id, shape: "oval", params: DEFAULT_PARAMS, finish: "glossy" })));
    for (const id of NAIL_IDS) expect(s().rotations[id]).toEqual({ spin: 0, tilt: 0 });
    const params = [...s().nails, ...setup().s().nails].map((n) => n.params);
    expect(new Set([...params, DEFAULT_PARAMS]).size).toBe(11);
    expect(useStudioStore.getState().nails).toHaveLength(5);
  });

  const edits: { name: string; edit: (s: StudioState) => void }[] = [
    { name: "setShape", edit: (s) => s.setShape(1, "coffin") },
    { name: "setParam", edit: (s) => s.setParam(1, "length", 3) },
    {
      name: "applyToAll",
      edit: (s) => s.applyToAll(1),
    },
  ];

  it.each(edits)("$name is one entry, undoable and redoable, restoring exact values", ({ edit }) => {
    const { store, s } = setup();
    // Make nail 1 differ so applyToAll has something to copy.
    s().setShape(1, "square");
    s().setParam(1, "width", 1.2);
    s().clearHistory();
    const before = s().nails;
    const snapshot = structuredClone(before);

    edit(store.getState());
    const after = s().nails;
    const afterSnapshot = structuredClone(after);
    expect(s().past).toHaveLength(1);
    expect(after).not.toEqual(snapshot);
    expect(before).toEqual(snapshot);

    s().undo();
    expect(s().nails).toEqual(snapshot);
    s().nails.forEach((nail, i) => expect(nail).toBe(before[i]));
    expect([s().past.length, s().future.length]).toEqual([0, 1]);

    s().redo();
    expect(s().nails).toEqual(afterSnapshot);
    s().nails.forEach((nail, i) => expect(nail).toBe(after[i]));
    expect([s().past.length, s().future.length]).toEqual([1, 0]);
  });

  it("keeps unchanged nails' identity and keeps params across a shape change", () => {
    const { s } = setup();
    const before = s().nails;
    s().setShape(3, "stiletto");
    expect(s().nails[3].params).toBe(before[3].params);
    s().setParam(0, "curvature", 0.8);
    for (const id of [1, 2, 4]) expect(s().nails[id]).toBe(before[id]);
    expect(s().nails[0]).not.toBe(before[0]);
  });

  it("applyToAll copies without sharing refs and preserves already-matching nails", () => {
    const { s } = setup();
    s().setShape(0, "flare");
    s().setShape(4, "flare");
    const before = s().nails;
    s().applyToAll(0);
    expect(s().past).toHaveLength(3);
    for (const nail of s().nails) {
      expect(nail).toEqual({ id: nail.id, shape: "flare", params: before[0].params, finish: "glossy" });
    }
    expect(new Set(s().nails.map((n) => n.params)).size).toBe(5);
    expect(s().nails[0]).toBe(before[0]);
    expect(s().nails[4]).toBe(before[4]);
  });

  const noOps: { name: string; act: (s: StudioState) => void }[] = [
    { name: "same shape", act: (s) => s.setShape(0, "oval") },
    { name: "same param", act: (s) => s.setParam(0, "length", DEFAULT_PARAMS.length) },
    { name: "NaN when already default", act: (s) => s.setParam(0, "length", Number.NaN) },
    { name: "applyToAll when all match", act: (s) => s.applyToAll(2) },
    { name: "undo on empty", act: (s) => s.undo() },
    { name: "redo on empty", act: (s) => s.redo() },
  ];

  it.each(noOps)("no-op: $name", ({ act }) => {
    const { s } = setup();
    const before = s();
    act(before);
    expect(s().nails).toBe(before.nails);
    expect(s().past).toEqual([]);
    expect(s().future).toEqual([]);
  });

  it("a no-op edit keeps the redo stack", () => {
    const { s } = setup();
    s().setShape(0, "round");
    s().undo();
    s().setShape(0, "oval");
    expect(s().future).toHaveLength(1);
  });

  it.each(
    PARAM_KEYS.flatMap((key: ParamKey) => [
      { key, input: 1e9, expected: PARAM_RANGES[key].max },
      { key, input: -1e9, expected: PARAM_RANGES[key].min },
      { key, input: Number.NaN, expected: DEFAULT_PARAMS[key] },
      { key, input: Number.POSITIVE_INFINITY, expected: DEFAULT_PARAMS[key] },
    ]),
  )("clamps $key $input to $expected", ({ key, input, expected }) => {
    const { s } = setup();
    // Start away from both the bound and the default.
    s().setParam(0, key, (PARAM_RANGES[key].min + DEFAULT_PARAMS[key]) / 2 + 0.001);
    s().setParam(0, key, input);
    expect(s().nails[0].params[key]).toBe(expected);
  });

  it("a new command clears the redo stack", () => {
    const { s } = setup();
    s().setShape(0, "round");
    s().undo();
    s().setShape(0, "square");
    expect(s().future).toEqual([]);
    s().redo();
    expect(s().nails[0].shape).toBe("square");
  });

  it(`caps history at ${HISTORY_LIMIT}, dropping the oldest`, () => {
    const { s } = setup();
    expect(HISTORY_LIMIT).toBe(50);
    for (let i = 0; i < 55; i++) s().setShape(0, i % 2 ? "oval" : "round");
    expect(s().past).toHaveLength(50);
    for (let i = 0; i < 60; i++) s().undo();
    expect(s().future).toHaveLength(50);
    // The five oldest edits are gone: we land on the state after edit index 4 ("round").
    expect(s().nails[0].shape).toBe("round");
  });

  it("merges a slider run until sealed", () => {
    const { s } = setup();
    for (const value of [2.4, 2.6, 2.8]) s().setParam(0, "length", value);
    expect(s().past).toHaveLength(1);
    s().sealHistory();
    s().setParam(0, "length", 3);
    s().setParam(0, "length", 3.1);
    expect(s().past).toHaveLength(2);
    s().undo();
    expect(s().nails[0].params.length).toBe(2.8);
    s().undo();
    expect(s().nails[0].params.length).toBe(DEFAULT_PARAMS.length);
    s().redo();
    expect(s().nails[0].params.length).toBe(2.8);
    s().redo();
    expect(s().nails[0].params.length).toBe(3.1);
  });

  it.each(["undo", "undo+redo"])("%s seals the merge run", (action) => {
    const { s } = setup();
    s().setParam(0, "width", 1.1);
    s().sealHistory();
    s().setParam(0, "width", 1.2);
    s().undo();
    if (action === "undo+redo") s().redo();
    expect(s().mergeOpen).toBe(false);
    const depth = s().past.length;
    s().setParam(0, "width", 1.3);
    expect(s().past).toHaveLength(depth + 1);
  });

  it.each<{ name: string; nail: 0 | 1; key: ParamKey }>([
    { name: "nails", nail: 1, key: "length" },
    { name: "params", nail: 0, key: "width" },
  ])("does not merge across different $name", ({ nail, key }) => {
    const { s } = setup();
    s().setParam(0, "length", 3);
    s().setParam(nail, key, 1.3);
    expect(s().past).toHaveLength(2);
    s().undo();
    expect(s().nails[0].params.length).toBe(3);
    expect(s().nails[nail].params[key]).toBe(DEFAULT_PARAMS[key]);
  });

  it("a merged run ending at the original value still undoes cleanly", () => {
    const { s } = setup();
    const original = s().nails[0];
    s().setParam(0, "length", 3);
    s().setParam(0, "length", DEFAULT_PARAMS.length);
    s().undo();
    expect(s().nails[0]).toBe(original);
  });

  it("execute applies an external command; clearHistory empties both stacks", () => {
    const { s } = setup();
    const log: string[] = [];
    s().execute(command("a", undefined, log));
    s().execute(command("b", undefined, log));
    s().undo();
    expect(log).toEqual(["apply a", "apply b", "revert b"]);
    s().clearHistory();
    expect([s().past, s().future, s().mergeOpen]).toEqual([[], [], false]);
  });

  it("clamps tilt, leaves spin free, and ignores non-finite deltas", () => {
    const { s } = setup();
    const others = s().rotations[1];
    s().rotateNail(0, 10, 10);
    expect(s().rotations[0]).toEqual({ spin: 10, tilt: Math.PI / 2 });
    s().rotateNail(0, -1, -10);
    expect(s().rotations[0]).toEqual({ spin: 9, tilt: -Math.PI / 2 });
    s().rotateNail(0, Number.NaN, Number.POSITIVE_INFINITY);
    expect(s().rotations[0]).toEqual({ spin: 9, tilt: -Math.PI / 2 });
    expect(s().rotations[1]).toBe(others);
    s().resetNailRotation(0);
    expect(s().rotations[0]).toEqual({ spin: 0, tilt: 0 });
  });

  it("view and tool state stay out of history, and mode switching keeps the design", () => {
    const { s } = setup();
    s().setShape(4, "coffin");
    s().undo();
    const { nails, past, future } = s();
    s().setMode("single");
    s().selectNail(4);
    s().setBackground("gradient");
    s().setLighting("warm");
    s().setRotateMode(true);
    s().rotateNail(4, 0.5, 0.2);
    s().requestCameraReset();
    s().requestCameraReset();
    s().setActiveTab("materials");
    s().setPanelCollapsed(true);
    expect(s()).toMatchObject({
      mode: "single",
      selectedNailId: 4,
      background: "gradient",
      lighting: "warm",
      rotateMode: true,
      cameraResetToken: 2,
      activeTab: "materials",
      panelCollapsed: true,
    });
    expect(s().rotations[4]).toEqual({ spin: 0.5, tilt: 0.2 });
    s().setMode("five");
    expect(s().nails).toBe(nails);
    expect(s().past).toBe(past);
    expect(s().future).toBe(future);
    expect(s().selectedNailId).toBe(4);
  });

  it("notifies vanilla subscribers", () => {
    const store: Store = createStudioStore();
    const seen: string[] = [];
    const unsubscribe = store.subscribe((state) => seen.push(state.mode));
    store.getState().setMode("single");
    unsubscribe();
    expect(seen).toEqual(["single"]);
  });
});
