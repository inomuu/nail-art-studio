import { Icon, type IconName } from "./icons";

/** The features behind these buttons arrive with later slices; until then the buttons are inert. */
const ACTIONS: { icon: IconName; label: string }[] = [
  { icon: "layers", label: "Layers" },
  { icon: "random", label: "Random" },
  { icon: "preview", label: "Experiment / Preview" },
  { icon: "export", label: "Export" },
  { icon: "more", label: "More" },
];

function ToolbarButton({ icon, label }: { icon: IconName; label: string }) {
  return (
    <button
      type="button"
      disabled
      aria-label={label}
      title={`${label}: coming soon`}
      className="flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full px-2 text-xs text-ink-soft disabled:cursor-default disabled:opacity-60 lg:px-3"
    >
      <Icon name={icon} />
      <span className="hidden lg:inline">{label}</span>
    </button>
  );
}

export function TopToolbar() {
  return (
    <header
      role="toolbar"
      aria-label="Studio"
      className="flex h-13 shrink-0 items-center gap-1 border-b border-sand bg-cream px-2 sm:px-3"
    >
      <ToolbarButton icon="back" label="Back" />
      <h1 className="truncate pl-1 text-sm font-medium tracking-[0.18em] text-ink uppercase max-sm:sr-only">
        Nail Art Studio
      </h1>
      <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
        {ACTIONS.map((action) => (
          <ToolbarButton key={action.label} {...action} />
        ))}
      </div>
    </header>
  );
}
