import { useState } from "react";
import { COLLECTION_IDS, COLLECTIONS } from "@/lib/color/collections";
import { normalizeHex } from "@/lib/paint/brushes";
import { useStudioStore } from "@/store";
import { ColorWheel } from "./ColorWheel";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-deep";

function Swatch({ color, name }: { color: string; name: string }) {
  const selected = useStudioStore((s) => s.brushColor === color);
  return (
    <button
      type="button"
      aria-label={`${name} ${color}`}
      title={`${name} ${color}`}
      aria-pressed={selected}
      onClick={() => useStudioStore.getState().chooseColor(color)}
      className={`size-7 shrink-0 rounded-full border border-ink/15 aria-pressed:ring-2 aria-pressed:ring-sky-deep aria-pressed:ring-offset-2 aria-pressed:ring-offset-cream pointer-coarse:size-9 ${FOCUS}`}
      style={{ background: color }}
    />
  );
}

function Row({ label, colors, empty }: { label: string; colors: readonly { name: string; hex: string }[]; empty?: string }) {
  return (
    <section aria-label={label} className="min-w-0">
      <h3 className="mb-1.5 text-[0.7rem] tracking-wide text-ink-soft">{label}</h3>
      {colors.length ? (
        <div className="flex flex-wrap gap-2">
          {colors.map(({ name, hex }) => (
            <Swatch key={`${name}-${hex}`} color={hex} name={name} />
          ))}
        </div>
      ) : (
        <p className="text-xs text-ink-soft/80">{empty}</p>
      )}
    </section>
  );
}

function HexInput() {
  const color = useStudioStore((s) => s.brushColor);
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? color;
  const valid = normalizeHex(shown) !== null;
  const commit = () => {
    const parsed = normalizeHex(shown);
    if (parsed) useStudioStore.getState().chooseColor(parsed);
    setDraft(null);
  };
  return (
    <label className="flex items-center gap-1.5 text-xs text-ink-soft">
      HEX
      <input
        type="text"
        value={shown}
        spellCheck={false}
        maxLength={7}
        aria-label="HEX colour"
        aria-invalid={!valid}
        onChange={(event) => {
          const value = event.currentTarget.value;
          setDraft(value);
          const parsed = /^#?[0-9a-f]{6}$/i.test(value.trim()) ? normalizeHex(value) : null;
          if (parsed) useStudioStore.getState().setBrushColor(parsed);
        }}
        onBlur={commit}
        onKeyDown={(event) => event.key === "Enter" && commit()}
        className={`h-8 w-[5.5rem] rounded-lg border border-sand bg-cream px-2 font-mono text-xs text-ink aria-invalid:border-red-400 pointer-coarse:h-10 ${FOCUS}`}
      />
    </label>
  );
}

function CurrentColor() {
  const color = useStudioStore((s) => s.brushColor);
  const favorite = useStudioStore((s) => s.favoriteColors.includes(s.brushColor));
  return (
    <div className="flex flex-wrap items-center gap-2">
      <HexInput />
      <input
        type="color"
        aria-label="Custom colour picker"
        value={color}
        onChange={(event) => useStudioStore.getState().setBrushColor(event.currentTarget.value)}
        onBlur={() => useStudioStore.getState().rememberColor(color)}
        className={`size-8 cursor-pointer rounded-lg border border-sand bg-cream p-0.5 pointer-coarse:size-10 ${FOCUS}`}
      />
      <button
        type="button"
        aria-pressed={favorite}
        onClick={() => useStudioStore.getState().toggleFavorite(color)}
        className={`h-8 rounded-full border border-sand px-3 text-xs text-ink-soft hover:bg-mist aria-pressed:border-sky-deep aria-pressed:bg-mist aria-pressed:text-ink pointer-coarse:h-10 ${FOCUS}`}
      >
        {favorite ? "★ Favourite" : "☆ Add to favourites"}
      </button>
    </div>
  );
}

/** The shared colour: brushes and new accessories use it. Picked here, from a collection or from history. */
export function ColorsTab() {
  const recent = useStudioStore((s) => s.recentColors);
  const favorites = useStudioStore((s) => s.favoriteColors);
  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <div className="flex shrink-0 flex-col items-start gap-2 sm:flex-row lg:flex-col">
        <ColorWheel />
        <div className="flex flex-col gap-2">
          <CurrentColor />
          <Row label="Recent colours" colors={recent.map((hex) => ({ name: "Recent", hex }))} empty="Colours you use appear here." />
          <Row label="Favourite colours" colors={favorites.map((hex) => ({ name: "Favourite", hex }))} empty="Star a colour to keep it." />
        </div>
      </div>
      <div role="group" aria-label="Colour collections" className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {COLLECTION_IDS.map((id) => (
          <Row key={id} label={COLLECTIONS[id].label} colors={COLLECTIONS[id].colors} />
        ))}
      </div>
    </div>
  );
}
