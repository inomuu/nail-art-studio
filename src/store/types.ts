import type { Accessory, AccessoryId } from "@/lib/decor/accessories";
import type { FinishId } from "@/lib/material/finishes";
import type { NailParams, ParamKey, ShapeId } from "@/lib/nail/types";
import type { BrushId, BrushSettingKey, BrushSettings } from "@/lib/paint/brushes";
import type { StrokePatch } from "@/lib/paint/surface";

export const NAIL_IDS = [0, 1, 2, 3, 4] as const;
export type NailId = (typeof NAIL_IDS)[number];

export const HISTORY_LIMIT = 50;

export type EditorMode = "five" | "single";

export const LIGHTING_IDS = ["soft", "bright", "warm", "cool"] as const;
export const BACKGROUND_IDS = ["white", "ivory", "pink", "blue", "lavender", "gradient", "transparent"] as const;
export type BackgroundId = (typeof BACKGROUND_IDS)[number];

export type LightingId = (typeof LIGHTING_IDS)[number];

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
  finish: FinishId;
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
  /** Undoable polish finish of one nail. No-op if it already has it. */
  setFinish(id: NailId, finish: FinishId): void;
  /** Undoable, one entry: the same finish on every nail. */
  setFinishAll(finish: FinishId): void;
}

export interface ToolsSlice {
  activeTab: TabId;
  /** Tool panel collapsed (tablet / phone). */
  panelCollapsed: boolean;
  setActiveTab(tab: TabId): void;
  setPanelCollapsed(collapsed: boolean): void;
  brush: BrushId;
  /** Each brush remembers its own settings. */
  brushSettings: Record<BrushId, BrushSettings>;
  /** `#rrggbb`. */
  brushColor: string;
  /** Second colour of the gradient brush. */
  gradientColor: string;
  setBrush(brush: BrushId): void;
  /** Changes a setting of the current brush, clamped to its range. */
  setBrushSetting(key: BrushSettingKey, value: number): void;
  /** Ignores anything that is not a hex colour. */
  setBrushColor(color: string): void;
  setGradientColor(color: string): void;
  /** Newest first, at most RECENT_LIMIT. Colours are remembered once chosen, not while a wheel is dragged. */
  recentColors: readonly string[];
  /** Saved in this browser (localStorage). */
  favoriteColors: readonly string[];
  /** Makes it the shared colour and remembers it as recent. */
  chooseColor(color: string): void;
  rememberColor(color: string): void;
  toggleFavorite(color: string): void;
}

export const RECENT_LIMIT = 12;
export const FAVORITE_LIMIT = 48;

export const MAX_LAYERS = 8;

/** A paint layer's settings. Its pixels live in the layer registry, outside the store. */
export interface LayerMeta {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
}

export interface NailPaint {
  /** Bottom to top. Never empty. */
  layers: readonly LayerMeta[];
  activeLayerId: string;
  /** Bumped on every change to the layers or their pixels (once per stroke, never per dab). */
  revision: number;
}

/** Everything here except `selectLayer` is undoable. Calls that would change nothing add no history. */
export interface PaintSlice {
  paint: Record<NailId, NailPaint>;
  /** Adds an empty layer above the active one and selects it; ignored at MAX_LAYERS. */
  addLayer(id: NailId): void;
  selectLayer(id: NailId, layerId: string): void;
  /** `delta` +1 moves towards the top, -1 towards the bottom. */
  moveLayer(id: NailId, layerId: string, delta: 1 | -1): void;
  /** The last layer cannot be removed. */
  removeLayer(id: NailId, layerId: string): void;
  setLayerVisible(id: NailId, layerId: string, visible: boolean): void;
  /** Consecutive changes merge into one history entry until `sealHistory()`. */
  setLayerOpacity(id: NailId, layerId: string, opacity: number): void;
  commitStroke(id: NailId, layerId: string, patch: StrokePatch): void;
  clearNail(id: NailId): void;
  clearAll(): void;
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

/** Accessories by nail, attached to the nail surface by UV. Every edit is undoable. */
export interface DecorSlice {
  decorations: Record<NailId, readonly Accessory[]>;
  selectedDecoration: { nailId: NailId; id: string } | null;
  /** The accessory a tap on a nail will place (touch fallback to drag and drop). */
  armedAccessory: AccessoryId | null;
  armAccessory(type: AccessoryId | null): void;
  selectDecoration(selection: { nailId: NailId; id: string } | null): void;
  /** Places an accessory in the shared colour and selects it. Returns its id. */
  addDecoration(nailId: NailId, type: AccessoryId, u: number, v: number): string;
  /** Position edits merge into one entry until `sealHistory()`. */
  moveDecoration(nailId: NailId, id: string, u: number, v: number): void;
  resizeDecoration(nailId: NailId, id: string, size: number): void;
  rotateDecoration(nailId: NailId, id: string, rotation: number): void;
  recolorDecoration(nailId: NailId, id: string, color: string): void;
  /** Copies it slightly aside and selects the copy. Returns the copy's id. */
  duplicateDecoration(nailId: NailId, id: string): string | null;
  deleteDecoration(nailId: NailId, id: string): void;
}

export type StudioState = SceneSlice & NailsSlice & ToolsSlice & PaintSlice & DecorSlice & HistorySlice;
