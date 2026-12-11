import type { StateCreator } from "zustand";
import { finishActiveStroke } from "@/lib/paint/activeStroke";
import { HISTORY_LIMIT, type Command, type HistorySlice, type StudioState } from "./types";

export type HistoryState = Pick<HistorySlice, "past" | "future" | "mergeOpen">;

export interface HistoryStep {
  history: HistoryState;
  /** The entry that moved; the caller reverts it (undo) or applies it (redo). */
  command: Command;
}

/** Collapses `latest` into `first`: reverting goes back to before `first`, applying lands on `latest`. */
export function mergeCommands(first: Command, latest: Command): Command {
  return {
    label: latest.label,
    mergeKey: latest.mergeKey,
    apply: () => latest.apply(),
    revert: () => first.revert(),
  };
}

/** Records an already-applied command: merges or appends, clears the redo stack, caps the length. */
export function pushCommand(history: HistoryState, command: Command, limit = HISTORY_LIMIT): HistoryState {
  const top = history.past.at(-1);
  const merge = history.mergeOpen && top?.mergeKey !== undefined && top.mergeKey === command.mergeKey;
  const past = merge
    ? [...history.past.slice(0, -1), mergeCommands(top, command)]
    : [...history.past, command].slice(-limit);
  return { past, future: [], mergeOpen: true };
}

/** `future` is a stack: its last element is the next one to redo. */
export function undoStep({ past, future }: HistoryState): HistoryStep | null {
  const command = past.at(-1);
  if (!command) return null;
  return { command, history: { past: past.slice(0, -1), future: [...future, command], mergeOpen: false } };
}

export function redoStep({ past, future }: HistoryState): HistoryStep | null {
  const command = future.at(-1);
  if (!command) return null;
  return { command, history: { past: [...past, command], future: future.slice(0, -1), mergeOpen: false } };
}

export const createHistorySlice: StateCreator<StudioState, [], [], HistorySlice> = (set, get) => ({
  past: [],
  future: [],
  mergeOpen: false,
  execute(command) {
    command.apply();
    set(pushCommand(get(), command));
  },
  undo() {
    finishActiveStroke();
    const step = undoStep(get());
    if (!step) return;
    step.command.revert();
    set(step.history);
  },
  redo() {
    finishActiveStroke();
    const step = redoStep(get());
    if (!step) return;
    step.command.apply();
    set(step.history);
  },
  sealHistory() {
    set({ mergeOpen: false });
  },
  clearHistory() {
    set({ past: [], future: [], mergeOpen: false });
  },
});
