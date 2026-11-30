"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { memo } from "react";
import { useStudioStore } from "@/store";
import { LIGHTING } from "./lighting";

/** Softboxes of the reflection studio. The tall side strips draw the long gloss lines on the polish. */
const SOFTBOXES: {
  form: "rect" | "circle";
  position: [number, number, number];
  scale: [number, number, number];
  intensity: number;
}[] = [
  { form: "rect", position: [0, 5, 6], scale: [10, 2.2, 1], intensity: 1.8 },
  { form: "rect", position: [-6, 1.5, 4], scale: [1.1, 9, 1], intensity: 2.6 },
  { form: "rect", position: [7, 2, 3], scale: [0.7, 9, 1], intensity: 2 },
  { form: "rect", position: [0, 9, -1], scale: [9, 7, 1], intensity: 1.1 },
  { form: "circle", position: [3, 2.5, 8], scale: [1.4, 1.4, 1], intensity: 2.2 },
  { form: "rect", position: [-3, 3, -7], scale: [5, 2, 1], intensity: 1.2 },
];

/**
 * Lights plus an environment map rendered locally from light shapes (nothing is downloaded).
 * `generation` changes after a restored WebGL context, whose render targets come back empty.
 */
export const StudioLighting = memo(function StudioLighting({ generation }: { generation: number }) {
  const lighting = useStudioStore((s) => s.lighting);
  const { hemisphere, key, fill, environment } = LIGHTING[lighting];

  return (
    <>
      <hemisphereLight args={[hemisphere.sky, hemisphere.ground, hemisphere.intensity]} />
      <directionalLight position={[-4, 7, 6]} color={key.color} intensity={key.intensity} />
      <directionalLight position={[6, 3, 3]} color={fill.color} intensity={fill.intensity} />
      {/* Keyed: the map is captured once, so a new preset needs a new capture. */}
      <Environment key={`${lighting}-${generation}`} resolution={256} frames={1}>
        <color attach="background" args={[environment.surround]} />
        {SOFTBOXES.map((box, index) => (
          <Lightformer
            key={index}
            form={box.form}
            position={box.position}
            scale={box.scale}
            color={environment.tint}
            intensity={box.intensity * environment.strength}
          />
        ))}
      </Environment>
    </>
  );
});
