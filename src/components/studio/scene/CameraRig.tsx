"use client";

import { OrbitControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { type ComponentRef, useLayoutEffect, useRef } from "react";
import { useStudioStore } from "@/store";
import { framing } from "./layout";

/**
 * Orbit / zoom / pan controls plus default framing. The camera returns to the default when the mode,
 * the single-mode nail, the canvas aspect or the reset token changes.
 */
export function CameraRig() {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / s.size.height);
  const mode = useStudioStore((s) => s.mode);
  const framedNail = useStudioStore((s) => (s.mode === "single" ? s.selectedNailId : -1));
  const resetToken = useStudioStore((s) => s.cameraResetToken);
  const rotateMode = useStudioStore((s) => s.rotateMode);

  useLayoutEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const next = framing(mode, aspect);
    // An undamped update spends any leftover inertia, so it cannot drift the new framing.
    controls.enableDamping = false;
    controls.update();
    controls.minDistance = next.minDistance;
    controls.maxDistance = next.maxDistance;
    controls.target.set(...next.target);
    camera.position.set(...next.position);
    controls.update();
    controls.enableDamping = true;
  }, [camera, mode, framedNail, resetToken, aspect]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.09}
      // In rotate mode a drag turns the nail; only wheel / pinch zoom stays with the camera.
      enableRotate={!rotateMode}
      enablePan={!rotateMode}
      rotateSpeed={0.7}
      // The stand has no underside to look at; a lone nail can be viewed from below.
      minPolarAngle={Math.PI * 0.12}
      maxPolarAngle={mode === "five" ? Math.PI * 0.52 : Math.PI * 0.86}
    />
  );
}
