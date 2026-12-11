import type { NailParams, ParamKey, ShapeId } from "@/lib/nail/types";

export const NAIL_IDS = [0, 1, 2, 3, 4] as const;
export type NailId = (typeof NAIL_IDS)[number];

export const HISTORY_LIMIT = 50;

export type EditorMode = "five" | "single";

export const BACKGROUND_IDS = ["white", "ivory", "pink", "blue", "lavender", "gradient", "transparent"] as const;
export type BackgroundId = (typeof BACKGROUND_IDS)[number];

export type LightingId = "soft" | "bright" | "warm" | "cool";

export const TAB_IDS = ["shapes", "colors", "brushes", "patterns", "decorations", "textures", "materials"] as const;
export type TabId = (typeof TAB_IDS)[number];

/** View-only rotation of one nail, radians. `spin` is about the nail's long (Y) axis, `tilt` about X. */
export interface NailRotation {
  spin: number;
  tilt: number;
}

export interface SceneSlice {
  mode: EditorMode;
  selectedNailId: NailId;
  background: BackgroundId;
  lighting: LightingId;
  /** While true, dragging on the canvas rotates the selected nail instead of orbiting the camera. */
  rotateMode: boolean;
  /** View state: not part of undo history. tilt is clamped to [-PI/2, PI/2]; spin wraps freely. */
  rotations: Record<NailId, NailRotation>;
  /** Incremented to ask the scene to reset the camera. */
  cameraResetToken: number;
  setMode(mode: EditorMode): void;
  selectNail(id: NailId): void;
  setBackground(id: BackgroundId): void;
  setLighting(id: LightingId): void;
  setRotateMode(on: boolean): void;
  rotateNail(id: NailId, deltaSpin: number, deltaTilt: number): void;
  resetNailRotation(id: NailId): void;
  requestCameraReset(): void;
}

export interface NailDesign {
  id: NailId;
  shape: ShapeId;
  params: NailParams;
}

export interface NailsSlice {
  /** Index equals id. An unchanged nail keeps its object identity across edits to other nails. */
  nails: readonly NailDesign[];
  /** Undoable. Keeps the nail's params. No-op (no history entry) if the shape is already set. */
  setShape(id: NailId, shape: ShapeId): void;
  /**
   * Undoable; value is clamped with clampParam. Consecutive calls for the same nail + key merge into ONE
   * history entry until `sealHistory()` is called (slider release). No-op if the value does not change.
   */
  setParam(id: NailId, key: ParamKey, value: number): void;
  /** Undoable, one entry: copies shape and params of `sourceId` to all nails. No-op if all already match. */
  applyToAll(sourceId: NailId): void;
}

export interface ToolsSlice {
  activeTab: TabId;
  /** Tool panel collapsed (tablet / phone). */
  panelCollapsed: boolean;
  setActiveTab(tab: TabId): void;
  setPanelCollapsed(collapsed: boolean): void;
}

/** A reversible edit. Later slices (paint, material, decorations) push their own commands. */
export interface Command {
  label: string;
  /** Consecutive unsealed commands with the same mergeKey collapse into one entry. */
  mergeKey?: string;
  apply(): void;
  revert(): void;
}

export interface HistorySlice {
  past: readonly Command[];
  future: readonly Command[];
  /** False after sealHistory/undo/redo: the next command starts a new entry. */
  mergeOpen: boolean;
  /** Applies the command, records it, clears the redo stack, and drops the oldest entry past HISTORY_LIMIT. */
  execute(command: Command): void;
  undo(): void;
  redo(): void;
  sealHistory(): void;
  clearHistory(): void;
}

export type StudioState = SceneSlice & NailsSlice & ToolsSlice & HistorySlice;
