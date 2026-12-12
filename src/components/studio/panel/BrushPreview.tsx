import { useEffect, useRef } from "react";
import { BRUSHES, type BrushId, type BrushSettings } from "@/lib/paint/brushes";
import { drawDab } from "@/lib/paint/dab";
import { BASE_COLOR } from "@/lib/paint/surface";
import { StrokePath } from "@/lib/paint/stroke";

const WIDTH = 160;
const HEIGHT = 64;
/** Preview pixels per nail-local unit. */
const SCALE = 120;

/** A repeatable stand-in for Math.random, so glitter flakes do not jump on every redraw. */
function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 48271) >>> 0) % 2147483647;
    return seed / 2147483647;
  };
}

/** A sample stroke drawn by the real brush code with the brush's current settings. */
export function BrushPreview({
  brush,
  settings,
  color,
  gradientColor,
}: {
  brush: BrushId;
  settings: BrushSettings;
  color: string;
  gradientColor: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    const stroke = document.createElement("canvas");
    stroke.width = WIDTH;
    stroke.height = HEIGHT;
    const pen = stroke.getContext("2d")!;
    pen.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    const style = { brush, settings, color, gradientColor, random: seeded(7) };
    const [w, h] = [WIDTH / SCALE, HEIGHT / SCALE];
    if (BRUSHES[brush].single) {
      for (const x of [0.22, 0.5, 0.78]) drawDab(pen, { x: w * x, y: h / 2, distance: 0 }, style);
    } else {
      const path = new StrokePath(settings.size * settings.spacing, 0);
      const dabs = [];
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        dabs.push(...path.add([w * (0.12 + 0.76 * t), h * (0.5 - 0.22 * Math.sin(t * Math.PI * 2))]));
      }
      for (const dab of [...dabs, ...path.lift()]) drawDab(pen, dab, style);
    }
    if (brush === "eraser") {
      // Shown as the gap it leaves in a band of polish.
      ctx.fillStyle = color;
      ctx.fillRect(10, HEIGHT * 0.22, WIDTH - 20, HEIGHT * 0.56);
      ctx.globalCompositeOperation = "destination-out";
    }
    ctx.globalAlpha = settings.opacity;
    ctx.drawImage(stroke, 0, 0);
  }, [brush, settings, color, gradientColor]);

  return (
    <canvas
      ref={ref}
      width={WIDTH}
      height={HEIGHT}
      aria-hidden="true"
      className="h-8 w-20 rounded-lg"
      // On the polish colour, so pale paints and the eraser show up.
      style={{ background: BASE_COLOR }}
    />
  );
}
