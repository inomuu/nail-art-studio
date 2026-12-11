import { useEffect, useRef, useState } from "react";
import { DEFAULT_PARAMS, type ShapeId } from "@/lib/nail/types";
import { outlinePath } from "../ui";
import { drawShapeThumbnail, THUMBNAIL_REST_SPIN, THUMBNAIL_SIZE } from "./thumbnailRenderer";

/** Radians per millisecond while a card is hovered or focused. */
const SPIN_SPEED = 0.0022;

/**
 * A shape card with a real 3D render of that shape's geometry, which turns while hovered or focused.
 * The flat outline stands in until the render exists, or if 3D is unavailable.
 */
export function ShapeThumbnail({
  shape,
  order,
  label,
  selected,
  onSelect,
}: {
  shape: ShapeId;
  order: number;
  label: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rendered, setRendered] = useState(false);
  const [turning, setTurning] = useState(false);
  const { d, viewBox } = outlinePath(shape, DEFAULT_PARAMS);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (turning && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const start = performance.now();
      let frame = requestAnimationFrame(function turn(now) {
        drawShapeThumbnail(canvas, shape, THUMBNAIL_REST_SPIN + (now - start) * SPIN_SPEED);
        frame = requestAnimationFrame(turn);
      });
      return () => cancelAnimationFrame(frame);
    }
    // Staggered, so nine renders never land in one task.
    const timer = window.setTimeout(() => {
      if (drawShapeThumbnail(canvas, shape, THUMBNAIL_REST_SPIN)) setRendered(true);
    }, order * 40);
    return () => window.clearTimeout(timer);
  }, [shape, order, turning]);

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      onPointerEnter={() => setTurning(true)}
      onPointerLeave={() => setTurning(false)}
      onFocus={() => setTurning(true)}
      onBlur={() => setTurning(false)}
      className="flex w-22 shrink-0 snap-start flex-col items-center gap-1 rounded-2xl border border-sand bg-cream px-1 py-2 shadow-soft hover:border-sky focus-visible:outline-2 focus-visible:outline-sky-deep aria-pressed:border-sky-deep aria-pressed:bg-mist lg:w-auto"
    >
      <span className="relative block h-16 w-12" data-preview={rendered ? "3d" : "outline"}>
        {!rendered && (
          <svg aria-hidden="true" viewBox={viewBox} className="absolute inset-0 size-full fill-sand stroke-sky-deep">
            <path d={d} vectorEffect="non-scaling-stroke" />
          </svg>
        )}
        <canvas ref={canvasRef} aria-hidden="true" {...THUMBNAIL_SIZE} className="absolute inset-0 size-full" />
      </span>
      <span className="text-center text-[0.68rem] leading-tight text-ink">{label}</span>
    </button>
  );
}
