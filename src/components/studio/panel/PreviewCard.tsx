import { type DragEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { drawPreview, PREVIEW_REST_SPIN, PREVIEW_SIZE, type PreviewKey } from "./previewRenderer";

/** Radians per millisecond while a card is hovered or focused. */
const SPIN_SPEED = 0.0022;

/**
 * A card with a real 3D render of an accessory or finish, which turns while hovered or focused.
 * `fallback` stands in until the render exists, or if 3D is unavailable.
 */
export function PreviewCard({
  previewKey,
  order,
  label,
  selected,
  fallback,
  onSelect,
  onDragStart,
}: {
  previewKey: PreviewKey;
  order: number;
  label: string;
  selected: boolean;
  fallback: ReactNode;
  onSelect: () => void;
  onDragStart?: (event: DragEvent<HTMLButtonElement>) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rendered, setRendered] = useState(false);
  const [turning, setTurning] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (turning && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const start = performance.now();
      let frame = requestAnimationFrame(function turn(now) {
        drawPreview(canvas, previewKey, PREVIEW_REST_SPIN + (now - start) * SPIN_SPEED);
        frame = requestAnimationFrame(turn);
      });
      return () => cancelAnimationFrame(frame);
    }
    // Staggered, so a dozen renders never land in one task.
    const timer = window.setTimeout(() => {
      if (drawPreview(canvas, previewKey, PREVIEW_REST_SPIN)) setRendered(true);
    }, order * 40);
    return () => window.clearTimeout(timer);
  }, [previewKey, order, turning]);

  return (
    <button
      type="button"
      aria-pressed={selected}
      draggable={onDragStart !== undefined}
      onDragStart={onDragStart}
      onClick={onSelect}
      onPointerEnter={() => setTurning(true)}
      onPointerLeave={() => setTurning(false)}
      onFocus={() => setTurning(true)}
      onBlur={() => setTurning(false)}
      className="flex w-24 shrink-0 snap-start flex-col items-center gap-1 rounded-2xl border border-sand bg-cream px-1 py-2 shadow-soft hover:border-sky focus-visible:outline-2 focus-visible:outline-sky-deep aria-pressed:border-sky-deep aria-pressed:bg-mist lg:w-auto"
    >
      <span className="relative block size-14" data-preview={rendered ? "3d" : "fallback"}>
        {!rendered && <span className="absolute inset-0 grid place-items-center">{fallback}</span>}
        <canvas ref={canvasRef} aria-hidden="true" {...PREVIEW_SIZE} className="pointer-events-none absolute inset-0 size-full" />
      </span>
      <span className="text-center text-[0.68rem] leading-tight text-ink">{label}</span>
    </button>
  );
}
