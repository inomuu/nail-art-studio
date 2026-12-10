import { type ButtonHTMLAttributes, useState } from "react";
import { useStudioStore } from "@/store";
import { BACKGROUND_IDS, NAIL_IDS, type EditorMode } from "@/store/types";
import { Icon, type IconName } from "./icons";
import { BACKGROUNDS, NAIL_NAMES } from "./ui";

const CARD = "pointer-events-auto flex items-center gap-0.5 rounded-full border border-sand bg-cream/90 p-1 shadow-soft";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-deep";

function RoundButton({
  icon,
  label,
  ...rest
}: { icon: IconName; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-10 place-items-center rounded-full text-ink hover:bg-mist aria-pressed:bg-sky/45 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent ${FOCUS}`}
      {...rest}
    >
      <Icon name={icon} />
    </button>
  );
}

const MODES: { id: EditorMode; label: string; wide: string; narrow: string }[] = [
  { id: "five", label: "Five-Finger Mode", wide: "Five-Finger", narrow: "Five" },
  { id: "single", label: "Single-Nail Mode", wide: "Single-Nail", narrow: "Single" },
];

function ModeToggle() {
  const mode = useStudioStore((s) => s.mode);
  return (
    <div role="group" aria-label="Editing mode" className={CARD}>
      {MODES.map(({ id, label, wide, narrow }) => (
        <button
          key={id}
          type="button"
          aria-label={label}
          aria-pressed={mode === id}
          onClick={() => useStudioStore.getState().setMode(id)}
          className={`h-10 rounded-full px-3 text-xs text-ink-soft aria-pressed:bg-sky/45 aria-pressed:font-medium aria-pressed:text-ink ${FOCUS}`}
        >
          <span className="max-lg:hidden">{wide}</span>
          <span className="lg:hidden">{narrow}</span>
        </button>
      ))}
    </div>
  );
}

function ViewControls() {
  const rotateMode = useStudioStore((s) => s.rotateMode);
  const rotated = useStudioStore((s) => {
    const { spin, tilt } = s.rotations[s.selectedNailId];
    return spin !== 0 || tilt !== 0;
  });
  return (
    <div role="group" aria-label="View" className={CARD}>
      <RoundButton
        icon="rotate"
        label="Rotate selected nail"
        aria-pressed={rotateMode}
        onClick={() => useStudioStore.getState().setRotateMode(!rotateMode)}
      />
      <RoundButton
        icon="straighten"
        label="Reset nail rotation"
        disabled={!rotated}
        onClick={() => {
          const state = useStudioStore.getState();
          state.resetNailRotation(state.selectedNailId);
        }}
      />
      <RoundButton icon="camera" label="Reset camera" onClick={() => useStudioStore.getState().requestCameraReset()} />
    </div>
  );
}

/** Reaches every nail without the canvas: needed in single mode, and for keyboard users. */
function NailPicker() {
  const selected = useStudioStore((s) => s.selectedNailId);
  return (
    <div role="group" aria-label="Selected nail" className={CARD}>
      {NAIL_IDS.map((id) => (
        <button
          key={id}
          type="button"
          aria-label={`${NAIL_NAMES[id]} nail`}
          title={`${NAIL_NAMES[id]} nail`}
          aria-pressed={selected === id}
          onClick={() => useStudioStore.getState().selectNail(id)}
          className={`grid size-9 place-items-center rounded-full text-xs text-ink-soft hover:bg-mist aria-pressed:bg-sky/45 aria-pressed:font-medium aria-pressed:text-ink ${FOCUS}`}
        >
          {id + 1}
        </button>
      ))}
    </div>
  );
}

function HistoryControls() {
  const canUndo = useStudioStore((s) => s.past.length > 0);
  const canRedo = useStudioStore((s) => s.future.length > 0);
  return (
    <div role="group" aria-label="History" className={CARD}>
      <RoundButton icon="undo" label="Undo" disabled={!canUndo} onClick={() => useStudioStore.getState().undo()} />
      <RoundButton icon="redo" label="Redo" disabled={!canRedo} onClick={() => useStudioStore.getState().redo()} />
    </div>
  );
}

function BackgroundSelector() {
  const background = useStudioStore((s) => s.background);
  const [open, setOpen] = useState(false);
  return (
    <div
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      {open && (
        <div
          role="group"
          aria-label="Backgrounds"
          className="absolute right-0 bottom-full mb-3 grid w-48 grid-cols-4 gap-3 rounded-2xl border border-sand bg-cream p-3 shadow-soft"
        >
          {BACKGROUND_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-label={BACKGROUNDS[id].label}
              title={BACKGROUNDS[id].label}
              aria-pressed={background === id}
              // Safari does not focus a clicked button, which would blur-close the popover first.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => useStudioStore.getState().setBackground(id)}
              className={`size-8 rounded-full border border-ink/15 aria-pressed:ring-2 aria-pressed:ring-sky-deep aria-pressed:ring-offset-2 aria-pressed:ring-offset-cream ${FOCUS}`}
              style={{ background: BACKGROUNDS[id].css }}
            />
          ))}
        </div>
      )}
      <RoundButton
        icon="background"
        label="Background"
        aria-expanded={open}
        onClick={(event) => {
          event.currentTarget.focus();
          setOpen(!open);
        }}
      />
    </div>
  );
}

/** Controls floating over the stage. The empty space between them passes pointers to the canvas. */
export function CanvasControls() {
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between gap-2 p-2 sm:p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <ModeToggle />
        <ViewControls />
      </div>
      <div className="grid grid-cols-2 items-end gap-2 md:grid-cols-[1fr_auto_1fr]">
        <div className="col-span-2 justify-self-center md:order-2 md:col-span-1">
          <NailPicker />
        </div>
        <div className="justify-self-start md:order-1">
          <HistoryControls />
        </div>
        <div className="justify-self-end md:order-3">
          <div className={CARD}>
            <BackgroundSelector />
            {/* Clearing arrives with painting: there is nothing to clear yet. */}
            <RoundButton icon="clear" label="Clear" disabled title="Clear: coming soon" />
          </div>
        </div>
      </div>
    </div>
  );
}
