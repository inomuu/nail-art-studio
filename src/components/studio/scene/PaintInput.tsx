"use client";

import type { OrbitControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { type ComponentRef, useEffect } from "react";
import { type PaintSession, startPaintSession } from "@/lib/paint/session";
import { surfaceFor } from "@/lib/paint/surface";
import { useStudioStore } from "@/store";
import { isPaintTab } from "../ui";
import { type NailHit, pickNail } from "./pickNail";
import type { NailRegistry } from "./registry";

type Controls = ComponentRef<typeof OrbitControls>;

/** Pointer travel is walked in steps of this many CSS px, so a fast drag follows the curved surface. */
const SAMPLE_PX = 6;
const MAX_SAMPLES = 64;
/** A stroke shorter than this when a second finger lands was the start of a pinch, not paint. */
const PINCH_SLOP_PX = 24;

interface Drag {
  pointerId: number;
  pointerType: string;
  session: PaintSession;
  x: number;
  y: number;
  travelled: number;
  onNail: boolean;
}

/**
 * Painting with mouse, pen or finger. A press on a nail starts a stroke and holds the camera still;
 * a press anywhere else is left to the camera controls. Listens in the capture phase so the camera
 * is held before the controls see the press.
 */
export function PaintInput({ registry }: { registry: NailRegistry }) {
  const get = useThree((s) => s.get);
  const gl = useThree((s) => s.gl);

  useEffect(() => {
    const canvas = gl.domElement;
    const pressed = new Set<number>();
    let drag: Drag | null = null;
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
    const pick = (x: number, y: number, only?: Drag["session"]["nailId"]) =>
      pickNail(registry, get().camera, canvas, x, y, only);

    /** The last point still on the nail between one that is and one that is not. */
    const edgeBetween = (inside: [number, number], outside: [number, number], nail: Drag["session"]["nailId"]) => {
      let [ax, ay] = inside;
      let [bx, by] = outside;
      let found: NailHit | null = null;
      for (let i = 0; i < 6; i++) {
        const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
        const hit = pick(mx, my, nail);
        if (hit) [found, ax, ay] = [hit, mx, my];
        else [bx, by] = [mx, my];
      }
      return found;
    };

    const sample = (current: Drag, x: number, y: number) => {
      const { session } = current;
      const length = Math.hypot(x - current.x, y - current.y);
      if (length === 0) return;
      const steps = Math.min(MAX_SAMPLES, Math.ceil(length / SAMPLE_PX));
      const [fromX, fromY] = [current.x, current.y];
      for (let i = 1; i <= steps; i++) {
        const next: [number, number] = [fromX + ((x - fromX) * i) / steps, fromY + ((y - fromY) * i) / steps];
        const last: [number, number] = [current.x, current.y];
        const hit = pick(...next, session.nailId);
        if (hit) {
          // Coming back onto the nail: start at its edge, not a step inside it.
          const entry = current.onNail ? null : edgeBetween(next, last, session.nailId);
          if (entry) session.moveTo(entry.u, entry.v);
          session.moveTo(hit.u, hit.v);
        } else if (current.onNail) {
          const exit = edgeBetween(last, next, session.nailId);
          if (exit) session.moveTo(exit.u, exit.v);
          session.lift();
        }
        current.onNail = hit !== null;
        [current.x, current.y] = next;
      }
      current.travelled += length;
    };

    const finish = () => {
      drag?.session.end();
      drag = null;
    };

    const down = (event: PointerEvent) => {
      if (event.isPrimary && !drag) pressed.clear();
      pressed.add(event.pointerId);
      if (drag) {
        if (event.pointerType !== "touch") return;
        if (drag.pointerType === "pen") {
          event.stopPropagation(); // A resting palm must neither paint nor move the camera.
        } else if (drag.pointerType === "touch") {
          // A second finger means pinch: drop the stroke and give zoom and pan back.
          if (drag.travelled < PINCH_SLOP_PX) drag.session.cancel();
          finish();
          if (held) {
            held.controls.enableZoom = held.zoom;
            held.controls.enablePan = held.pan;
          }
        }
        return;
      }
      if (event.target !== canvas || event.button !== 0 || pressed.size > 1) return;
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      const state = useStudioStore.getState();
      if (state.rotateMode || !isPaintTab(state.activeTab)) return;
      const hit = pick(event.clientX, event.clientY);
      if (!hit) return;
      state.selectNail(hit.id);
      const session = startPaintSession(useStudioStore, hit.id, surfaceFor(hit.id));
      if (!session) return;
      holdCamera();
      session.moveTo(hit.u, hit.v);
      drag = {
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        session,
        x: event.clientX,
        y: event.clientY,
        travelled: 0,
        onNail: true,
      };
    };

    const move = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      // The release can be lost, for example to a system dialog.
      if (event.pointerType === "mouse" && !(event.buttons & 1)) {
        finish();
        releaseCamera();
        return;
      }
      const coalesced = event.getCoalescedEvents?.() ?? [];
      for (const { clientX, clientY } of coalesced.length ? coalesced : [event]) sample(drag, clientX, clientY);
    };

    const up = (event: PointerEvent) => {
      pressed.delete(event.pointerId);
      if (drag?.pointerId === event.pointerId) {
        if (event.type === "pointerup") sample(drag, event.clientX, event.clientY);
        finish();
      }
      if (!drag && pressed.size === 0) releaseCamera();
    };

    const blur = () => {
      finish();
      pressed.clear();
      releaseCamera();
    };

    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    window.addEventListener("blur", blur);
    return () => {
      blur();
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
      window.removeEventListener("blur", blur);
    };
  }, [get, gl, registry]);

  return null;
}
