/**
 * The stroke being drawn right now, if any. Anything that changes layers or walks the history ends it
 * first, so its pixels are recorded before something else touches them.
 */
let finish: (() => void) | null = null;

export function setActiveStroke(next: (() => void) | null) {
  finish = next;
}

export function finishActiveStroke() {
  const current = finish;
  finish = null;
  current?.();
}
