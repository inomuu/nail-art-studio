"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";

const RESTORE_GRACE_MS = 4000;

/** Calls `onFirstFrame` once, after a frame has actually been drawn. */
export function FirstFrame({ onFirstFrame }: { onFirstFrame: () => void }) {
  const frames = useRef(0);
  // Frame callbacks run before the draw, so the second call is the first one after a drawn frame.
  useFrame(() => {
    if (frames.current > 1) return;
    frames.current += 1;
    if (frames.current === 2) onFirstFrame();
  });
  return null;
}

/** Reports a lost WebGL context, its restore, or that no restore came in time. */
export function ContextWatcher({
  onLost,
  onRestored,
  onGone,
}: {
  onLost: () => void;
  onRestored: () => void;
  onGone: () => void;
}) {
  const gl = useThree((s) => s.gl);

  useEffect(() => {
    const canvas = gl.domElement;
    let timer: number | undefined;
    const lost = (event: Event) => {
      event.preventDefault(); // Without this the browser never restores the context.
      window.clearTimeout(timer);
      timer = window.setTimeout(onGone, RESTORE_GRACE_MS);
      onLost();
    };
    const restored = () => {
      window.clearTimeout(timer);
      onRestored();
    };
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    // Listeners go first on unmount: disposing the renderer loses the context on purpose.
    return () => {
      window.clearTimeout(timer);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
    };
  }, [gl, onLost, onRestored, onGone]);

  return null;
}
