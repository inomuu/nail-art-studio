import { type RefObject, useEffect } from "react";
import { useStudioStore } from "@/store";
import { CLICK_SLOP_PX, dragRotation } from "./layout";

/**
 * While the store is in rotate mode, a one-finger or left-button drag that starts anywhere on the
 * element turns the selected nail.
 */
export function useRotateDrag(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const pressed = new Set<number>();
    let drag: { pointerId: number; x: number; y: number; moving: boolean } | null = null;

    const down = (event: PointerEvent) => {
      if (event.isPrimary) pressed.clear();
      pressed.add(event.pointerId);
      drag = null; // A second finger means pinch, not rotate.
      if (pressed.size > 1 || event.button !== 0 || !useStudioStore.getState().rotateMode) return;
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, moving: false };
    };
    const move = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      const state = useStudioStore.getState();
      if (!state.rotateMode) {
        drag = null;
        return;
      }
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      // A tap must stay a tap: nothing turns until the pointer has clearly moved.
      if (!drag.moving && Math.hypot(dx, dy) <= CLICK_SLOP_PX) return;
      drag = { pointerId: drag.pointerId, x: event.clientX, y: event.clientY, moving: true };
      const { spin, tilt } = dragRotation(dx, dy, element.clientWidth, element.clientHeight);
      state.rotateNail(state.selectedNailId, spin, tilt);
    };
    const up = (event: PointerEvent) => {
      pressed.delete(event.pointerId);
      if (drag?.pointerId === event.pointerId) drag = null;
    };

    element.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      element.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [ref]);
}
