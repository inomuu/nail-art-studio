import { useStudioStore } from "@/store";
import { BACKGROUND_IDS, LIGHTING_IDS } from "@/store/types";
import { BACKGROUNDS, LIGHTING_LABELS } from "./ui";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-deep";

/** The background colours and lighting presets: shared by the canvas selector and the More menu. */
export function SceneLook() {
  const background = useStudioStore((s) => s.background);
  const lighting = useStudioStore((s) => s.lighting);
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Backgrounds" className="grid grid-cols-4 gap-3">
        {BACKGROUND_IDS.map((id) => (
          <button
            key={id}
            type="button"
            aria-label={BACKGROUNDS[id].label}
            title={BACKGROUNDS[id].label}
            aria-pressed={background === id}
            // Safari does not focus a clicked button, which would blur-close a popover first.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => useStudioStore.getState().setBackground(id)}
            className={`size-8 rounded-full border border-ink/15 aria-pressed:ring-2 aria-pressed:ring-sky-deep aria-pressed:ring-offset-2 aria-pressed:ring-offset-cream ${FOCUS}`}
            style={{ background: BACKGROUNDS[id].css }}
          />
        ))}
      </div>
      <div role="group" aria-label="Lighting" className="grid grid-cols-2 gap-1.5">
        {LIGHTING_IDS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={lighting === id}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => useStudioStore.getState().setLighting(id)}
            className={`h-8 rounded-full border border-sand px-2 text-xs text-ink-soft hover:bg-mist aria-pressed:border-sky-deep aria-pressed:bg-mist aria-pressed:text-ink ${FOCUS}`}
          >
            {LIGHTING_LABELS[id]}
          </button>
        ))}
      </div>
    </div>
  );
}
