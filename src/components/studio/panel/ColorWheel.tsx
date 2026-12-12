import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { hexToHsv, hsvToHex, type Hsv } from "@/lib/color/convert";
import { useStudioStore } from "@/store";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-deep";

/** Hue round the wheel, saturation out from the centre, brightness on the slider underneath. */
export function ColorWheel() {
  const color = useStudioStore((s) => s.brushColor);
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(color));
  const ref = useRef<HTMLDivElement>(null);

  // A colour chosen elsewhere (a swatch, the hex box) moves the marker; greys keep their hue.
  const [synced, setSynced] = useState(color);
  if (synced !== color) {
    setSynced(color);
    if (hsvToHex(hsv) !== color) setHsv(hexToHsv(color));
  }

  const apply = (next: Hsv) => {
    setHsv(next);
    useStudioStore.getState().setBrushColor(hsvToHex(next));
  };
  const remember = () => useStudioStore.getState().rememberColor(useStudioStore.getState().brushColor);

  const pick = (event: PointerEvent) => {
    const rect = ref.current!.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    apply({ h: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360, s: Math.min(1, Math.hypot(x, y) * 2), v: hsv.v });
  };

  const onKey = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 10 : 2;
    const moves: Record<string, Hsv> = {
      ArrowRight: { ...hsv, h: hsv.h + step },
      ArrowLeft: { ...hsv, h: hsv.h - step },
      ArrowUp: { ...hsv, s: hsv.s + step / 100 },
      ArrowDown: { ...hsv, s: hsv.s - step / 100 },
    };
    const next = moves[event.key];
    if (!next) return;
    event.preventDefault();
    apply({ ...next, h: (next.h + 360) % 360, s: Math.min(1, Math.max(0, next.s)) });
  };

  const angle = (hsv.h * Math.PI) / 180;
  return (
    <div className="flex w-36 shrink-0 flex-col items-center gap-2">
      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label="Colour wheel"
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv.h)}
        aria-valuetext={`${color}, hue ${Math.round(hsv.h)} degrees, saturation ${Math.round(hsv.s * 100)} percent`}
        data-testid="color-wheel"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          pick(event);
        }}
        onPointerMove={(event) => event.buttons && pick(event)}
        onPointerUp={remember}
        onKeyDown={onKey}
        onKeyUp={remember}
        className={`relative size-32 shrink-0 touch-none rounded-full border border-ink/15 shadow-soft ${FOCUS}`}
        style={{
          background:
            "radial-gradient(circle closest-side, #fff, rgb(255 255 255 / 0) 100%), conic-gradient(from 90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
        }}
      >
        <span className="absolute inset-0 rounded-full bg-black" style={{ opacity: 1 - hsv.v }} />
        <span
          aria-hidden="true"
          className="absolute size-4 -translate-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.35)]"
          style={{
            left: `${50 + Math.cos(angle) * hsv.s * 50}%`,
            top: `${50 + Math.sin(angle) * hsv.s * 50}%`,
            background: color,
          }}
        />
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(hsv.v * 100)}
        aria-label="Brightness"
        className="h-6 w-full accent-sky-deep pointer-coarse:h-10"
        onChange={(event) => apply({ ...hsv, v: event.currentTarget.valueAsNumber / 100 })}
        onPointerUp={remember}
        onKeyUp={remember}
      />
    </div>
  );
}
