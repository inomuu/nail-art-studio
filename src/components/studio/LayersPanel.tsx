import { useStudioStore } from "@/store";
import { type LayerMeta, MAX_LAYERS, type NailId } from "@/store/types";
import { Icon, type IconName } from "./icons";
import { NAIL_NAMES } from "./ui";

const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-deep";

function IconButton({ icon, label, disabled, onClick }: { icon: IconName; label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`grid size-8 shrink-0 place-items-center rounded-full text-ink hover:bg-cream disabled:cursor-default disabled:opacity-30 pointer-coarse:size-10 ${FOCUS}`}
    >
      <Icon name={icon} className="size-4" />
    </button>
  );
}

function LayerRow({ nailId, layer, index, count, active }: { nailId: NailId; layer: LayerMeta; index: number; count: number; active: boolean }) {
  const state = useStudioStore.getState;
  return (
    <li className={`flex items-center rounded-xl border pr-1 ${active ? "border-sky-deep bg-mist" : "border-sand"}`}>
      <IconButton
        icon={layer.visible ? "preview" : "hidden"}
        label={`${layer.visible ? "Hide" : "Show"} ${layer.name}`}
        onClick={() => state().setLayerVisible(nailId, layer.id, !layer.visible)}
      />
      <button
        type="button"
        aria-pressed={active}
        onClick={() => state().selectLayer(nailId, layer.id)}
        className={`h-9 min-w-0 flex-1 truncate px-1 text-left text-xs pointer-coarse:h-11 ${layer.visible ? "text-ink" : "text-ink-soft line-through"} ${FOCUS}`}
      >
        {layer.name}
      </button>
      <IconButton
        icon="up"
        label={`Move ${layer.name} up`}
        disabled={index === count - 1}
        onClick={() => state().moveLayer(nailId, layer.id, 1)}
      />
      <IconButton
        icon="down"
        label={`Move ${layer.name} down`}
        disabled={index === 0}
        onClick={() => state().moveLayer(nailId, layer.id, -1)}
      />
      <IconButton
        icon="clear"
        label={`Delete ${layer.name}`}
        disabled={count === 1}
        onClick={() => state().removeLayer(nailId, layer.id)}
      />
    </li>
  );
}

/** The selected nail's paint layers, listed top first. Stays open while painting. */
export function LayersPanel({ onClose }: { onClose: () => void }) {
  const nailId = useStudioStore((s) => s.selectedNailId);
  const layers = useStudioStore((s) => s.paint[s.selectedNailId].layers);
  const activeLayerId = useStudioStore((s) => s.paint[s.selectedNailId].activeLayerId);
  const active = layers.find((layer) => layer.id === activeLayerId)!;
  const seal = () => useStudioStore.getState().sealHistory();
  const opacity = Math.round(active.opacity * 100);

  return (
    <div
      role="dialog"
      aria-label="Layers"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      className="absolute top-full right-2 z-20 mt-2 flex max-h-[60dvh] w-72 max-w-[calc(100vw-1rem)] flex-col gap-2 overflow-y-auto rounded-2xl border border-sand bg-cream p-3 shadow-soft"
    >
      <div className="flex items-center gap-1">
        <h2 className="mr-auto text-xs font-medium text-ink">Layers · {NAIL_NAMES[nailId]} nail</h2>
        <button
          type="button"
          autoFocus
          disabled={layers.length >= MAX_LAYERS}
          onClick={() => useStudioStore.getState().addLayer(nailId)}
          className={`h-8 rounded-full border border-sky bg-mist px-3 text-xs text-ink hover:bg-sky/40 disabled:cursor-default disabled:opacity-40 ${FOCUS}`}
        >
          Add layer
        </button>
        <IconButton icon="close" label="Close layers" onClick={onClose} />
      </div>
      <ul className="flex flex-col gap-1">
        {layers
          .map((layer, index) => (
            <LayerRow
              key={layer.id}
              nailId={nailId}
              layer={layer}
              index={index}
              count={layers.length}
              active={layer.id === activeLayerId}
            />
          ))
          .reverse()}
      </ul>
      <label className="grid grid-cols-[auto_1fr_2.5rem] items-center gap-2 text-xs text-ink-soft">
        <span>Layer opacity</span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={opacity}
          aria-label="Layer opacity"
          className="h-7 w-full accent-sky-deep pointer-coarse:h-10"
          onChange={(event) =>
            useStudioStore.getState().setLayerOpacity(nailId, active.id, event.currentTarget.valueAsNumber / 100)
          }
          onPointerDown={seal}
          onPointerUp={seal}
          onPointerCancel={seal}
          onKeyUp={seal}
          onBlur={seal}
        />
        <span className="text-right tabular-nums">{opacity}%</span>
      </label>
    </div>
  );
}
