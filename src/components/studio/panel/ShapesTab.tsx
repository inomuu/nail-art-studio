import { PARAM_KEYS, PARAM_RANGES, SHAPE_IDS, SHAPE_LABELS, type ParamKey, type ShapeId } from "@/lib/nail/types";
import { useStudioStore } from "@/store";
import { NAIL_NAMES } from "../ui";
import { ShapeThumbnail } from "./ShapeThumbnail";

function ShapeCard({ shape, order }: { shape: ShapeId; order: number }) {
  const selected = useStudioStore((s) => s.nails[s.selectedNailId].shape === shape);
  return (
    <ShapeThumbnail
      shape={shape}
      order={order}
      label={SHAPE_LABELS[shape]}
      selected={selected}
      onSelect={() => {
        const state = useStudioStore.getState();
        state.setShape(state.selectedNailId, shape);
      }}
    />
  );
}

/** One slider drag is one undo step: values merge until the gesture ends and seals the history. */
function ParamSlider({ param }: { param: ParamKey }) {
  const value = useStudioStore((s) => s.nails[s.selectedNailId].params[param]);
  const { label, min, max, step } = PARAM_RANGES[param];
  const seal = () => useStudioStore.getState().sealHistory();
  // Shown as 0-100 across the range: nail-local units mean nothing to a user.
  const percent = Math.round(((value - min) / (max - min)) * 100);

  return (
    <label className="grid grid-cols-[5rem_1fr_2rem] items-center gap-2 text-xs text-ink-soft">
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={`${percent}%`}
        className="h-7 w-full accent-sky-deep pointer-coarse:h-10"
        onChange={(event) => {
          const state = useStudioStore.getState();
          state.setParam(state.selectedNailId, param, event.currentTarget.valueAsNumber);
        }}
        onPointerDown={seal}
        onPointerUp={seal}
        onPointerCancel={seal}
        onKeyUp={seal}
        onBlur={seal}
      />
      <span className="text-right tabular-nums">{percent}</span>
    </label>
  );
}

export function ShapesTab() {
  const selectedNailId = useStudioStore((s) => s.selectedNailId);
  const shape = useStudioStore((s) => s.nails[s.selectedNailId].shape);

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      <div
        role="group"
        aria-label="Nail shape library"
        className="flex shrink-0 snap-x gap-2 overflow-x-auto p-0.5 pb-2 lg:grid lg:min-w-0 lg:flex-1 lg:grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] lg:overflow-visible"
      >
        {SHAPE_IDS.map((id, order) => (
          <ShapeCard key={id} shape={id} order={order} />
        ))}
      </div>
      <div className="flex flex-col gap-1 lg:w-80 lg:shrink-0">
        <div className="mb-1 flex items-center justify-between gap-2">
          <p className="text-xs text-ink" aria-live="polite">
            {NAIL_NAMES[selectedNailId]} nail · {SHAPE_LABELS[shape]}
          </p>
          <button
            type="button"
            title="Copy this nail's shape and sizing to all five nails"
            onClick={() => {
              const state = useStudioStore.getState();
              state.applyToAll(state.selectedNailId);
            }}
            className="h-9 shrink-0 rounded-full border border-sky bg-mist px-3 text-xs text-ink hover:bg-sky/40 focus-visible:outline-2 focus-visible:outline-sky-deep"
          >
            Apply to all
          </button>
        </div>
        {PARAM_KEYS.map((param) => (
          <ParamSlider key={param} param={param} />
        ))}
      </div>
    </div>
  );
}
