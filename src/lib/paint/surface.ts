/**
 * The paint texture of one nail: its layers composited over the base polish, clipped by a mask drawn
 * from the nail outline in UV space. Dabs go into a stroke buffer as pointer samples arrive; `render`,
 * called once per animation frame, folds them into the layer and the composite.
 */
import { outlineBounds, planarUV, type Point } from "@/lib/nail/outline";
import { BRUSHES } from "./brushes";
import { context2d, createCanvas, TEXTURE_SIZE } from "./canvas";
import { drawDab, type DabStyle } from "./dab";
import { type Dab, nailSpace, type NailSpace, StrokePath, uvToNail, uvToPixel } from "./stroke";

export const BASE_COLOR = "#dc9f94";

/** The mask reaches this many pixels past the outline so texture filtering never shows a bare rim. */
export const MASK_BLEED_PX = 2;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A finished stroke: the pixels of the area it touched, before and after. */
export interface StrokePatch {
  rect: Rect;
  before: ImageData;
  after: ImageData;
}

export interface CompositeLayer {
  canvas: HTMLCanvasElement | undefined;
  visible: boolean;
  opacity: number;
}

function union(a: Rect | null, b: Rect): Rect {
  if (!a) return b;
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  };
}

/** Copies one area between canvases of the same size. */
function blit(to: CanvasRenderingContext2D, from: HTMLCanvasElement, { x, y, width, height }: Rect) {
  to.drawImage(from, x, y, width, height, x, y, width, height);
}

export class NailSurface {
  readonly composite = createCanvas(TEXTURE_SIZE, TEXTURE_SIZE);
  readonly mask = createCanvas(TEXTURE_SIZE, TEXTURE_SIZE);
  private readonly strokeBuffer = createCanvas(TEXTURE_SIZE, TEXTURE_SIZE);
  private readonly backup = createCanvas(TEXTURE_SIZE, TEXTURE_SIZE);
  private readonly scratch = createCanvas(TEXTURE_SIZE, TEXTURE_SIZE);
  private space: NailSpace = { width: 1, height: 1 };
  private dirty: Rect | null = null;
  private stroke: Stroke | null = null;
  /** How many times the composite changed, i.e. how many texture uploads were asked for. */
  uploads = 0;

  constructor() {
    const ctx = context2d(this.composite);
    ctx.fillStyle = BASE_COLOR;
    ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  }

  /** Redraws the mask. Layer pixels stay where they are in UV space. */
  setOutline(points: readonly Point[]) {
    const bounds = outlineBounds(points);
    this.space = nailSpace(bounds);
    const ctx = context2d(this.mask);
    ctx.clearRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(...uvToPixel(...planarUV(x, y, bounds), TEXTURE_SIZE));
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle = "#000";
    ctx.lineWidth = MASK_BLEED_PX * 2;
    ctx.lineJoin = "round";
    ctx.fill();
    ctx.stroke();
  }

  /** Starts a stroke on a layer. Only one stroke is live per surface. */
  beginStroke(layer: HTMLCanvasElement, style: DabStyle): Stroke {
    this.stroke?.end();
    const full = { x: 0, y: 0, width: TEXTURE_SIZE, height: TEXTURE_SIZE };
    for (const canvas of [this.strokeBuffer, this.backup]) {
      context2d(canvas).clearRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
    }
    blit(context2d(this.backup), layer, full);
    this.stroke = new Stroke(this, layer, style, this.space);
    return this.stroke;
  }

  invalidate(rect: Rect = { x: 0, y: 0, width: TEXTURE_SIZE, height: TEXTURE_SIZE }) {
    this.dirty = union(this.dirty, rect);
  }

  /** Brings the composite up to date. Returns true when the texture needs uploading. */
  render(layers: readonly CompositeLayer[]): boolean {
    this.stroke?.flush();
    const rect = this.dirty;
    if (!rect) return false;
    this.dirty = null;
    const ctx = context2d(this.composite);
    ctx.globalAlpha = 1;
    ctx.fillStyle = BASE_COLOR;
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
    for (const { canvas, visible, opacity } of layers) {
      if (!canvas || !visible || opacity <= 0) continue;
      ctx.globalAlpha = opacity;
      blit(ctx, canvas, rect);
    }
    ctx.globalAlpha = 1;
    this.uploads += 1;
    return true;
  }

  /** @internal Draws dabs into the stroke buffer and returns the pixel area they cover. */
  stamp(dabs: readonly Dab[], style: DabStyle, space: NailSpace): Rect | null {
    const ctx = context2d(this.strokeBuffer);
    const scaleX = TEXTURE_SIZE / space.width;
    const scaleY = TEXTURE_SIZE / space.height;
    // Glitter flakes may poke slightly past the tip radius.
    const reach = style.settings.size * 0.75 + 0.02;
    let area: Rect | null = null;
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    for (const dab of dabs) {
      drawDab(ctx, dab, style);
      const x = Math.max(0, Math.floor((dab.x - reach) * scaleX));
      const y = Math.max(0, Math.floor((dab.y - reach) * scaleY));
      const width = Math.min(TEXTURE_SIZE, Math.ceil((dab.x + reach) * scaleX)) - x;
      const height = Math.min(TEXTURE_SIZE, Math.ceil((dab.y + reach) * scaleY)) - y;
      if (width > 0 && height > 0) area = union(area, { x, y, width, height });
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    return area;
  }

  /** @internal Rebuilds one area of the layer: the pixels before the stroke plus the masked stroke. */
  merge(layer: HTMLCanvasElement, rect: Rect, opacity: number, erase: boolean) {
    const masked = context2d(this.scratch);
    masked.save();
    masked.beginPath();
    masked.rect(rect.x, rect.y, rect.width, rect.height);
    masked.clip();
    masked.clearRect(rect.x, rect.y, rect.width, rect.height);
    blit(masked, this.strokeBuffer, rect);
    masked.globalCompositeOperation = "destination-in";
    blit(masked, this.mask, rect);
    masked.restore();

    const ctx = context2d(layer);
    ctx.save();
    ctx.clearRect(rect.x, rect.y, rect.width, rect.height);
    blit(ctx, this.backup, rect);
    ctx.globalAlpha = opacity;
    ctx.globalCompositeOperation = erase ? "destination-out" : "source-over";
    blit(ctx, this.scratch, rect);
    ctx.restore();
    this.invalidate(rect);
  }

  /** @internal */
  restore(layer: HTMLCanvasElement, rect: Rect) {
    const ctx = context2d(layer);
    ctx.clearRect(rect.x, rect.y, rect.width, rect.height);
    blit(ctx, this.backup, rect);
    this.invalidate(rect);
  }

  /** @internal */
  patch(layer: HTMLCanvasElement, rect: Rect): StrokePatch {
    const read = (canvas: HTMLCanvasElement) => context2d(canvas).getImageData(rect.x, rect.y, rect.width, rect.height);
    return { rect, before: read(this.backup), after: read(layer) };
  }

  /** @internal */
  release(stroke: Stroke) {
    if (this.stroke === stroke) this.stroke = null;
  }
}

export class Stroke {
  private readonly path: StrokePath;
  private pending: Rect | null = null;
  private touched: Rect | null = null;
  private pressed = false;
  private done = false;

  constructor(
    private readonly surface: NailSurface,
    private readonly layer: HTMLCanvasElement,
    private readonly style: DabStyle,
    private readonly space: NailSpace,
  ) {
    const { size, spacing, smoothness } = style.settings;
    this.path = new StrokePath(size * spacing, smoothness);
  }

  /** The pointer is over the nail at this UV. */
  moveTo(u: number, v: number) {
    if (this.done) return;
    if (BRUSHES[this.style.brush].single) {
      if (this.pressed) return;
      this.pressed = true;
    }
    this.draw(this.path.add(uvToNail(u, v, this.space)));
  }

  /** The pointer left the nail: finish this segment so a return does not draw a chord across it. */
  lift() {
    if (!this.done) this.draw(this.path.lift());
  }

  /** Folds the dabs drawn since the last call into the layer. */
  flush() {
    if (!this.pending) return;
    const rect = this.pending;
    this.pending = null;
    this.surface.merge(this.layer, rect, this.style.settings.opacity, this.style.brush === "eraser");
  }

  /** Completes the stroke. Null when it never touched the texture. */
  end(): StrokePatch | null {
    if (this.done) return null;
    this.lift();
    this.flush();
    this.done = true;
    this.surface.release(this);
    return this.touched && this.surface.patch(this.layer, this.touched);
  }

  /** Throws the stroke away, putting the layer back. */
  cancel() {
    if (this.done) return;
    this.done = true;
    this.pending = null;
    this.surface.release(this);
    if (this.touched) this.surface.restore(this.layer, this.touched);
  }

  private draw(dabs: readonly Dab[]) {
    if (!dabs.length) return;
    const area = this.surface.stamp(dabs, this.style, this.space);
    if (!area) return;
    this.pending = union(this.pending, area);
    this.touched = union(this.touched, area);
  }
}

const surfaces = new Map<number, NailSurface>();

/** The surface of a nail. It outlives the 3D view, so paint survives a remount. */
export function surfaceFor(nailId: number): NailSurface {
  let surface = surfaces.get(nailId);
  if (!surface) {
    surface = new NailSurface();
    surfaces.set(nailId, surface);
  }
  return surface;
}
