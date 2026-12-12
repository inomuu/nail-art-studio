"use client";

import { Canvas } from "@react-three/fiber";
import { useCallback, useRef, useState } from "react";
import { NeutralToneMapping } from "three";
import { useStudioStore } from "@/store";
import { NAIL_IDS } from "@/store/types";
import { isPaintTab } from "../ui";
import { CameraRig } from "./CameraRig";
import { ContextWatcher, FirstFrame } from "./CanvasWatchers";
import { DecorInput } from "./DecorInput";
import { DisplayStand } from "./DisplayStand";
import { CAMERA_FOV, framing } from "./layout";
import { NailModel } from "./NailModel";
import { PaintInput } from "./PaintInput";
import { ProbePublisher } from "./ProbePublisher";
import type { NailRegistry } from "./registry";
import { type StageFailure, StageError, StageErrorBoundary, StageLoading } from "./StageStatus";
import { StudioLighting } from "./StudioLighting";
import { useRotateDrag } from "./useRotateDrag";

/** three needs WebGL 2. The probe's context is released at once: browsers cap live contexts. */
function hasWebGL2(): boolean {
  try {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return context !== null;
  } catch {
    return false;
  }
}

const INITIAL_CAMERA = { fov: CAMERA_FOV, near: 0.1, far: 400, position: framing("five", 1).position };

/** The 3D stage. Client only; fills its positioned parent, which paints the background. */
export function StageViewport() {
  const [failure, setFailure] = useState<StageFailure | null>(() => (hasWebGL2() ? null : "unavailable"));
  const [ready, setReady] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [registry] = useState<NailRegistry>(() => new Map());
  const rotateMode = useStudioStore((s) => s.rotateMode);
  const painting = useStudioStore((s) => isPaintTab(s.activeTab));
  const surfaceRef = useRef<HTMLDivElement>(null);
  useRotateDrag(surfaceRef);

  const showFirstFrame = useCallback(() => setReady(true), []);
  const failToStart = useCallback(() => setFailure("unavailable"), []);
  const loseContext = useCallback(() => setRestoring(true), []);
  const restoreContext = useCallback(() => {
    setRestoring(false);
    setGeneration((value) => value + 1);
  }, []);
  const giveUp = useCallback(() => setFailure("lost"), []);

  return (
    <div
      data-testid="stage"
      data-ready={ready && !failure ? "true" : "false"}
      className="absolute inset-0 touch-none select-none overflow-hidden"
    >
      <div
        ref={surfaceRef}
        className={`absolute inset-0 ${rotateMode ? "cursor-grab active:cursor-grabbing" : painting ? "cursor-crosshair" : ""}`}
      >
        {!failure && (
          <StageErrorBoundary onError={failToStart}>
            <Canvas
              dpr={[1, 2]}
              camera={INITIAL_CAMERA}
              gl={{ alpha: true, antialias: true, toneMapping: NeutralToneMapping }}
            >
              <StudioLighting generation={generation} />
              <DisplayStand />
              {NAIL_IDS.map((id) => (
                <NailModel key={id} id={id} registry={registry} />
              ))}
              <CameraRig />
              <PaintInput registry={registry} />
              <DecorInput registry={registry} />
              <ProbePublisher registry={registry} />
              <FirstFrame onFirstFrame={showFirstFrame} />
              <ContextWatcher onLost={loseContext} onRestored={restoreContext} onGone={giveUp} />
            </Canvas>
          </StageErrorBoundary>
        )}
      </div>
      {!failure && (!ready || restoring) && (
        <StageLoading message={restoring ? "Restoring the view…" : "Preparing your nails…"} />
      )}
      {failure && <StageError failure={failure} />}
    </div>
  );
}
