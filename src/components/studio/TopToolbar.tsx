import { useRef, useState, type ButtonHTMLAttributes, type Ref } from "react";
import { Icon, type IconName } from "./icons";
import { LayersPanel } from "./LayersPanel";

/** The features behind these buttons arrive with later slices; until then the buttons are inert. */
const COMING_SOON: { icon: IconName; label: string }[] = [
  { icon: "random", label: "Random" },
  { icon: "preview", label: "Experiment / Preview" },
  { icon: "export", label: "Export" },
  { icon: "more", label: "More" },
];

function ToolbarButton({
  icon,
  label,
  ...rest
}: { icon: IconName; label: string; ref?: Ref<HTMLButtonElement> } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={rest.disabled ? `${label}: coming soon` : label}
      className="flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full px-2 text-xs text-ink-soft enabled:hover:bg-mist focus-visible:outline-2 focus-visible:outline-sky-deep disabled:cursor-default disabled:opacity-60 aria-expanded:bg-mist aria-expanded:text-ink lg:px-3"
      {...rest}
    >
      <Icon name={icon} />
      <span className="hidden lg:inline">{label}</span>
    </button>
  );
}

export function TopToolbar() {
  const [layersOpen, setLayersOpen] = useState(false);
  const layersButton = useRef<HTMLButtonElement>(null);
  const closeLayers = () => {
    setLayersOpen(false);
    layersButton.current?.focus();
  };
  return (
    <header
      role="toolbar"
      aria-label="Studio"
      className="relative z-10 flex h-13 shrink-0 items-center gap-1 border-b border-sand bg-cream px-2 sm:px-3"
    >
      <ToolbarButton icon="back" label="Back" disabled />
      <h1 className="truncate pl-1 text-sm font-medium tracking-[0.18em] text-ink uppercase max-sm:sr-only">
        Nail Art Studio
      </h1>
      <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
        <ToolbarButton
          ref={layersButton}
          icon="layers"
          label="Layers"
          aria-expanded={layersOpen}
          onClick={() => setLayersOpen(!layersOpen)}
        />
        {COMING_SOON.map((action) => (
          <ToolbarButton key={action.label} {...action} disabled />
        ))}
      </div>
      {layersOpen && <LayersPanel onClose={closeLayers} />}
    </header>
  );
}
