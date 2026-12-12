import { ACCESSORY_IDS, ACCESSORY_LABELS, ACCESSORY_PREVIEW_COLORS, type AccessoryId, ROTATION_RANGE, SIZE_RANGE } from "@/lib/decor/accessories";
import { useStudioStore } from "@/store";
import { ACCESSORY_DRAG_TYPE } from "../scene/decorDrop";
import { NAIL_NAMES } from "../ui";
import { PreviewCard } from "./PreviewCard";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-deep";
const BUTTON = `h-9 rounded-full border border-sand px-3 text-xs text-ink hover:bg-mist disabled:opacity-40 ${FOCUS}`;

function AccessoryCard({ type, order }: { type: AccessoryId; order: number }) {
  const armed = useStudioStore((s) => s.armedAccessory === type);
  return (
    <PreviewCard
      previewKey={`accessory:${type}`}
      order={order}
      label={ACCESSORY_LABELS[type]}
      selected={armed}
      fallback={<span className="size-8 rounded-full" style={{ background: ACCESSORY_PREVIEW_COLORS[type] }} />}
      onSelect={() => useStudioStore.getState().armAccessory(armed ? null : type)}
      onDragStart={(event) => {
        event.dataTransfer.setData(ACCESSORY_DRAG_TYPE, type);
        event.dataTransfer.setData("text/plain", ACCESSORY_LABELS[type]);
        event.dataTransfer.effectAllowed = "copy";
      }}
    />
  );
}

/** One slider drag is one undo step: values merge until the gesture ends and seals the history. */
function EditSlider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}) {
  const seal = () => useStudioStore.getState().sealHistory();
  return (
    <label className="grid grid-cols-[4.5rem_1fr_3rem] items-center gap-2 text-xs text-ink-soft">
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={display}
        className="h-7 w-full accent-sky-deep pointer-coarse:h-10"
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
        onPointerDown={seal}
        onPointerUp={seal}
        onPointerCancel={seal}
        onKeyUp={seal}
        onBlur={seal}
      />
      <span className="text-right tabular-nums">{display}</span>
    </label>
  );
}

function Inspector() {
  const selection = useStudioStore((s) => s.selectedDecoration);
  const item = useStudioStore((s) =>
    s.selectedDecoration ? s.decorations[s.selectedDecoration.nailId].find((a) => a.id === s.selectedDecoration!.id) : undefined,
  );
  const brushColor = useStudioStore((s) => s.brushColor);
  if (!selection || !item) {
    return <p className="text-xs text-ink-soft">Tap a placed accessory to move, resize, rotate, recolour, copy or delete it.</p>;
  }
  const { nailId } = selection;
  const state = () => useStudioStore.getState();
  return (
    <div className="flex flex-col gap-1.5" role="group" aria-label="Selected accessory">
      <p className="text-xs text-ink" aria-live="polite">
        {ACCESSORY_LABELS[item.type]} · {NAIL_NAMES[nailId]} nail · drag it on the nail to move
      </p>
      <EditSlider
        label="Size"
        value={item.size}
        {...SIZE_RANGE}
        display={`${Math.round(item.size * 100)}%`}
        onChange={(value) => state().resizeDecoration(nailId, item.id, value)}
      />
      <EditSlider
        label="Rotation"
        value={item.rotation}
        {...ROTATION_RANGE}
        display={`${Math.round((item.rotation * 180) / Math.PI)}°`}
        onChange={(value) => state().rotateDecoration(nailId, item.id, value)}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 text-xs text-ink-soft">
          Colour
          <input
            type="color"
            aria-label="Accessory colour"
            value={item.color}
            onChange={(event) => state().recolorDecoration(nailId, item.id, event.currentTarget.value)}
            onBlur={() => state().sealHistory()}
            className={`size-8 cursor-pointer rounded-lg border border-sand bg-cream p-0.5 pointer-coarse:size-10 ${FOCUS}`}
          />
        </label>
        <button
          type="button"
          disabled={item.color === brushColor}
          onClick={() => state().recolorDecoration(nailId, item.id, brushColor)}
          className={BUTTON}
        >
          Use current colour
        </button>
        <button type="button" onClick={() => state().duplicateDecoration(nailId, item.id)} className={BUTTON}>
          Duplicate
        </button>
        <button type="button" onClick={() => state().deleteDecoration(nailId, item.id)} className={BUTTON}>
          Delete
        </button>
        <button type="button" onClick={() => state().selectDecoration(null)} className={BUTTON}>
          Done
        </button>
      </div>
    </div>
  );
}

export function DecorationsTab() {
  const nailId = useStudioStore((s) => s.selectedNailId);
  const armed = useStudioStore((s) => s.armedAccessory);
  const count = useStudioStore((s) => s.decorations[s.selectedNailId].length);
  const hint = armed
    ? `Tap the ${NAIL_NAMES[nailId].toLowerCase()} nail or any nail to place the ${ACCESSORY_LABELS[armed].toLowerCase()}.`
    : "Drag an accessory onto a nail, or pick one and tap a nail.";
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
      <div className="flex min-w-0 flex-col gap-2 lg:flex-1">
        <div
          role="group"
          aria-label="Accessory library"
          className="flex snap-x gap-2 overflow-x-auto p-0.5 pb-2 lg:grid lg:grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] lg:overflow-visible"
        >
          {ACCESSORY_IDS.map((id, order) => (
            <AccessoryCard key={id} type={id} order={order} />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs text-ink-soft" aria-live="polite">
            {hint} {count > 0 && `${count} on the ${NAIL_NAMES[nailId].toLowerCase()} nail.`}
          </p>
          <button
            type="button"
            disabled={!armed}
            onClick={() => {
              const s = useStudioStore.getState();
              if (s.armedAccessory) s.addDecoration(s.selectedNailId, s.armedAccessory, 0.5, 0.55);
            }}
            className={BUTTON}
          >
            Place on selected nail
          </button>
        </div>
      </div>
      <div className="lg:w-80 lg:shrink-0">
        <Inspector />
      </div>
    </div>
  );
}
