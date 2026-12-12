"use client";

import type { OrbitControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { type ComponentRef, useEffect } from "react";
import { isAccessoryId } from "@/lib/decor/accessories";
import { useStudioStore } from "@/store";
import type { NailId } from "@/store/types";
import { isTextEntry } from "../ui";
import { ACCESSORY_DRAG_TYPE } from "./decorDrop";
import { pickAccessory } from "./pickAccessory";
import { pickNail } from "./pickNail";
import type { NailRegistry } from "./registry";

type Controls = ComponentRef<typeof OrbitControls>;

/** A press that moves less than this (CSS px) and lifts is a tap. */
const TAP_SLOP_PX = 10;

interface Press {
  pointerId: number;
  x: number;
  y: number;
  /** Set when the press grabbed a placed accessory: moving the pointer drags it. */
  grabbed: { nailId: NailId; id: string } | null;
  place: boolean;
  moved: boolean;
}

/**
 * Accessories on the canvas: drop from the library, tap to place the armed one, select and drag a
 * placed one over the surface. Active on the Decorations tab only. Listens in the capture phase so
 * the camera is held before the controls see a press that grabs an accessory.
 */
export function DecorInput({ registry }: { registry: NailRegistry }) {
  const get = useThree((s) => s.get);
  const gl = useThree((s) => s.gl);

  useEffect(() => {
    const canvas = gl.domElement;
    let press: Press | null = null;
    let held: { controls: Controls; rotate: boolean; zoom: boolean; pan: boolean } | null = null;

    const holdCamera = () => {
      const controls = get().controls as Controls | null;
      if (!controls || held) return;
      held = { controls, rotate: controls.enableRotate, zoom: controls.enableZoom, pan: controls.enablePan };
      controls.enableRotate = controls.enableZoom = controls.enablePan = false;
    };
    const releaseCamera = () => {
      if (!held) return;
      const { controls, rotate, zoom, pan } = held;
      held = null;
      controls.enableRotate = rotate;
      controls.enableZoom = zoom;
      controls.enablePan = pan;
    };
    const pick = (x: number, y: number, only?: NailId) => pickNail(registry, get().camera, canvas, x, y, only);

    const over = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes(ACCESSORY_DRAG_TYPE)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    };
    const drop = (event: DragEvent) => {
      const type = event.dataTransfer?.getData(ACCESSORY_DRAG_TYPE);
      if (!type || !isAccessoryId(type)) return;
      event.preventDefault();
      const hit = pick(event.clientX, event.clientY);
      if (!hit) return;
      const state = useStudioStore.getState();
      state.selectNail(hit.id);
      state.addDecoration(hit.id, type, hit.u, hit.v);
    };

    const down = (event: PointerEvent) => {
      if (press) return;
      const state = useStudioStore.getState();
      if (event.target !== canvas || event.button !== 0 || !event.isPrimary) return;
      if (state.rotateMode || state.activeTab !== "decorations") return;
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      const accessory = pickAccessory(registry, get().camera, canvas, event.clientX, event.clientY);
      const base = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
      if (accessory) {
        state.selectNail(accessory.nailId);
        state.selectDecoration({ nailId: accessory.nailId, id: accessory.id });
        holdCamera();
        press = { ...base, grabbed: { nailId: accessory.nailId, id: accessory.id }, place: false };
        return;
      }
      const hit = pick(event.clientX, event.clientY);
      if (!hit) return;
      state.selectNail(hit.id);
      state.selectDecoration(null);
      // A tap places the armed accessory; it waits for the lift so a pinch or a camera drag does not.
      press = { ...base, grabbed: null, place: state.armedAccessory !== null };
    };

    const move = (event: PointerEvent) => {
      if (!press || event.pointerId !== press.pointerId) return;
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > TAP_SLOP_PX) press.moved = true;
      if (!press.grabbed || !press.moved) return;
      if (event.pointerType === "mouse" && !(event.buttons & 1)) return finish();
      const { nailId, id } = press.grabbed;
      const hit = pick(event.clientX, event.clientY, nailId);
      if (hit) useStudioStore.getState().moveDecoration(nailId, id, hit.u, hit.v);
    };

    const finish = () => {
      press = null;
      useStudioStore.getState().sealHistory();
      releaseCamera();
    };

    const up = (event: PointerEvent) => {
      if (!press || event.pointerId !== press.pointerId) return;
      const tap = press.place && !press.moved && event.type === "pointerup";
      finish();
      if (!tap) return;
      const state = useStudioStore.getState();
      const hit = pick(event.clientX, event.clientY);
      if (hit && state.armedAccessory) state.addDecoration(hit.id, state.armedAccessory, hit.u, hit.v);
    };

    const key = (event: KeyboardEvent) => {
      const state = useStudioStore.getState();
      const target = event.target as HTMLElement | null;
      if (state.activeTab !== "decorations" || (target && isTextEntry(target.tagName, (target as HTMLInputElement).type, target.isContentEditable))) return;
      const { selectedDecoration } = state;
      if (event.key === "Escape") {
        state.selectDecoration(null);
        state.armAccessory(null);
      } else if ((event.key === "Delete" || event.key === "Backspace") && selectedDecoration && !(target instanceof HTMLButtonElement)) {
        event.preventDefault();
        state.deleteDecoration(selectedDecoration.nailId, selectedDecoration.id);
      }
    };

    canvas.addEventListener("dragover", over);
    canvas.addEventListener("drop", drop);
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    window.addEventListener("keydown", key);
    return () => {
      finish();
      canvas.removeEventListener("dragover", over);
      canvas.removeEventListener("drop", drop);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
      window.removeEventListener("keydown", key);
    };
  }, [get, gl, registry]);

  return null;
}
