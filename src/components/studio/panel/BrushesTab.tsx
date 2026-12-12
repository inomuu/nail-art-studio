import { BRUSH_IDS, BRUSH_RANGES, BRUSH_SETTING_KEYS, BRUSHES, type BrushId, type BrushSettingKey } from "@/lib/paint/brushes";
import { useStudioStore } from "@/store";
import { NAIL_NAMES } from "../ui";
import { BrushPreview } from "./BrushPreview";

const SWATCHES: { name: string; color: string }[] = [
  { name: "Rose", color: "#b8325a" },
  { name: "Cherry", color: "#c1121f" },
  { name: "Blush", color: "#f4a6b8" },
  { name: "Butter", color: "#ffd966" },
  { name: "Sage", color: "#8fae8b" },
  { name: "Sky blue", color: "#7fb2e5" },
  { name: "Lilac", color: "#a98bd0" },
  { name: "Milk white", color: "#fffaf2" },
  { name: "Ink black", color: "#1f1b1d" },
];

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-deep";

function BrushCard({ brush }: { brush: BrushId }) {
  const selected = useStudioStore((s) => s.brush === brush);
  const settings = useStudioStore((s) => s.brushSettings[brush]);
  const color = useStudioStore((s) => s.brushColor);
  const gradientColor = useStudioStore((s) => s.gradientColor);
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => useStudioStore.getState().setBrush(brush)}
      className={`flex shrink-0 snap-start flex-col items-center gap-1 rounded-2xl border border-sand bg-cream px-2 py-2 text-xs text-ink-soft shadow-soft hover:bg-mist aria-pressed:border-sky-deep aria-pressed:bg-mist aria-pressed:text-ink ${FOCUS}`}
    >
      <BrushPreview brush={brush} settings={settings} color={color} gradientColor={gradientColor} />
      <span className="whitespace-nowrap">{BRUSHES[brush].label}</span>
    </button>
  );
}

function ColorWell({ label, value, onChange }: { label: string; value: string; onChange: (color: string) => void }) {
  return (
    <label className="flex shrink-0 items-center gap-1.5 text-xs text-ink-soft">
      {label}
      <input
        type="color"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        className={`size-8 cursor-pointer rounded-lg border border-sand bg-cream p-0.5 pointer-coarse:size-10 ${FOCUS}`}
      />
    </label>
  );
}

function ColorControls() {
  const brush = useStudioStore((s) => s.brush);
  const color = useStudioStore((s) => s.brushColor);
  const gradientColor = useStudioStore((s) => s.gradientColor);
  if (brush === "eraser") return <p className="text-xs text-ink-soft">The eraser removes paint from the active layer.</p>;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <ColorWell label="Colour" value={color} onChange={(value) => useStudioStore.getState().setBrushColor(value)} />
      {brush === "gradient" && (
        <ColorWell
          label="Fade to"
          value={gradientColor}
          onChange={(value) => useStudioStore.getState().setGradientColor(value)}
        />
      )}
      <div role="group" aria-label="Quick colours" className="flex flex-wrap gap-1.5">
        {SWATCHES.map((swatch) => (
          <button
            key={swatch.color}
            type="button"
            aria-label={swatch.name}
            title={swatch.name}
            aria-pressed={color === swatch.color}
            onClick={() => useStudioStore.getState().setBrushColor(swatch.color)}
            className={`size-6 rounded-full border border-ink/15 aria-pressed:ring-2 aria-pressed:ring-sky-deep aria-pressed:ring-offset-1 pointer-coarse:size-8 ${FOCUS}`}
            style={{ background: swatch.color }}
          />
        ))}
      </div>
    </div>
  );
}

function SettingSlider({ setting }: { setting: BrushSettingKey }) {
  const value = useStudioStore((s) => s.brushSettings[s.brush][setting]);
  // A dot is a single dab: there is no path to space or smooth.
  const unused = useStudioStore((s) => !!BRUSHES[s.brush].single && (setting === "spacing" || setting === "smoothness"));
  const { label, min, max, step } = BRUSH_RANGES[setting];
  const percent = Math.round(((value - min) / (max - min)) * 100);
  return (
    <label className={`grid grid-cols-[5rem_1fr_2rem] items-center gap-2 text-xs text-ink-soft ${unused ? "opacity-40" : ""}`}>
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={unused}
        aria-label={label}
        aria-valuetext={`${percent}%`}
        className="h-7 w-full accent-sky-deep pointer-coarse:h-10"
        onChange={(event) => useStudioStore.getState().setBrushSetting(setting, event.currentTarget.valueAsNumber)}
      />
      <span className="text-right tabular-nums">{percent}</span>
    </label>
  );
}

export function BrushesTab() {
  const nailId = useStudioStore((s) => s.selectedNailId);
  const rotateMode = useStudioStore((s) => s.rotateMode);
  const hiddenLayer = useStudioStore((s) => {
    const { layers, activeLayerId } = s.paint[s.selectedNailId];
    const active = layers.find((layer) => layer.id === activeLayerId);
    return active && !active.visible ? active.name : null;
  });
  const hint = rotateMode
    ? "Turn off “Rotate selected nail” to paint."
    : hiddenLayer
      ? `${hiddenLayer} of the ${NAIL_NAMES[nailId].toLowerCase()} nail is hidden. Show it in Layers to paint on it.`
      : "Drag on a nail to paint. Drag beside the nails to turn the view.";

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
      <div className="flex min-w-0 flex-col gap-2 lg:flex-1">
        <div
          role="group"
          aria-label="Brush library"
          className="flex snap-x gap-2 overflow-x-auto p-0.5 pb-1 lg:flex-wrap lg:overflow-visible"
        >
          {BRUSH_IDS.map((brush) => (
            <BrushCard key={brush} brush={brush} />
          ))}
        </div>
        <ColorControls />
        <p className="text-xs text-ink-soft" aria-live="polite">
          {hint}
        </p>
      </div>
      <div className="flex flex-col gap-1 lg:w-80 lg:shrink-0">
        {BRUSH_SETTING_KEYS.map((setting) => (
          <SettingSlider key={setting} setting={setting} />
        ))}
      </div>
    </div>
  );
}
