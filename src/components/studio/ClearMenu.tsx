import { useEffect, useRef, useState } from "react";
import { useStudioStore } from "@/store";
import { Icon } from "./icons";
import { NAIL_NAMES } from "./ui";

type Target = "nail" | "all";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-deep";

function ConfirmClear({ target, onClose }: { target: Target; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const nailId = useStudioStore((s) => s.selectedNailId);
  const subject = target === "all" ? "all five nails" : `the ${NAIL_NAMES[nailId].toLowerCase()} nail`;

  useEffect(() => ref.current?.showModal(), []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-clear-title"
      onClose={onClose}
      className="pointer-events-auto m-auto w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-sand bg-cream p-5 text-ink shadow-soft backdrop:bg-ink/25"
    >
      <h2 id="confirm-clear-title" className="text-sm font-semibold">
        Clear {subject}?
      </h2>
      <p className="mt-2 text-xs leading-relaxed text-ink-soft">
        All paint, layers and accessories on {subject} will be removed. Shapes and finishes stay as they are, and Undo brings it all back.
      </p>
      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          autoFocus
          onClick={() => ref.current?.close()}
          className={`h-9 rounded-full border border-sand px-4 text-xs hover:bg-mist ${FOCUS}`}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            const state = useStudioStore.getState();
            if (target === "all") state.clearAll();
            else state.clearNail(nailId);
            ref.current?.close();
          }}
          className={`h-9 rounded-full bg-sky px-4 text-xs font-medium hover:bg-sky/80 ${FOCUS}`}
        >
          Clear
        </button>
      </div>
    </dialog>
  );
}

/** The Clear button: choose one nail or the whole design, then confirm. */
export function ClearMenu() {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState<Target | null>(null);
  const nailId = useStudioStore((s) => s.selectedNailId);
  const items: { target: Target; label: string }[] = [
    { target: "nail", label: `Clear ${NAIL_NAMES[nailId].toLowerCase()} nail` },
    { target: "all", label: "Clear all nails" },
  ];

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
          aria-label="Clear options"
          className="absolute right-0 bottom-full mb-3 flex w-44 flex-col rounded-2xl border border-sand bg-cream p-1 shadow-soft"
        >
          {items.map(({ target, label }) => (
            <button
              key={target}
              type="button"
              // Safari does not focus a clicked button, which would blur-close the menu first.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setOpen(false);
                setConfirming(target);
              }}
              className={`h-10 rounded-xl px-3 text-left text-xs text-ink hover:bg-mist ${FOCUS}`}
            >
              {label}…
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        aria-label="Clear"
        title="Clear"
        aria-expanded={open}
        onClick={(event) => {
          event.currentTarget.focus();
          setOpen(!open);
        }}
        className={`grid size-10 place-items-center rounded-full text-ink hover:bg-mist ${FOCUS}`}
      >
        <Icon name="clear" />
      </button>
      {confirming && <ConfirmClear target={confirming} onClose={() => setConfirming(null)} />}
    </div>
  );
}
