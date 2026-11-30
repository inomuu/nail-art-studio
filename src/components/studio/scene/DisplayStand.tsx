"use client";

import { RoundedBox } from "@react-three/drei";
import { memo, useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace, type Texture } from "three";
import { useStudioStore } from "@/store";
import { NAIL_IDS, type NailId } from "@/store/types";
import { nailX, PLINTH, PLINTH_TOP, PUCK_TOP } from "./layout";
import { useSelectOnClick } from "./useSelectOnClick";

const WARM_WHITE = "#fffdf9";
const IVORY = "#f8f3ea";
const SAND = "#ebe3d6";
const PALE_BLUE = "#a9c4dc";
const CHAMPAGNE = "#d9c7a8";

const FLAT: [number, number, number] = [-Math.PI / 2, 0, 0];

/** A round gradient fading to nothing at the edge: soft shadows and glows without a shadow pass. */
function useSoftDisc(rgb: string, strength: number): Texture {
  const texture = useMemo(() => {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d");
    if (context) {
      const half = size / 2;
      const gradient = context.createRadialGradient(half, half, 0, half, half, half);
      gradient.addColorStop(0, `rgba(${rgb}, ${strength})`);
      gradient.addColorStop(0.55, `rgba(${rgb}, ${strength * 0.6})`);
      gradient.addColorStop(1, `rgba(${rgb}, 0)`);
      context.fillStyle = gradient;
      context.fillRect(0, 0, size, size);
    }
    const created = new CanvasTexture(canvas);
    created.colorSpace = SRGBColorSpace;
    return created;
  }, [rgb, strength]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

function SoftDisc({ map, y, width, depth, x = 0 }: { map: Texture; y: number; width: number; depth: number; x?: number }) {
  return (
    <mesh position={[x, y, 0]} rotation={FLAT} scale={[width, depth, 1]}>
      <planeGeometry />
      <meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** One nail's holder. The selected one gets a pale blue ring, a faint glow and a marker on the front. */
const Holder = memo(function Holder({ id, shadow, glow }: { id: NailId; shadow: Texture; glow: Texture }) {
  const selected = useStudioStore((s) => s.selectedNailId === id);
  const active = useStudioStore((s) => s.mode === "five");
  const select = useSelectOnClick(id);

  return (
    <group position-x={nailX(id)} onClick={active ? select : undefined}>
      <mesh position-y={PLINTH_TOP + PLINTH.puckHeight / 2}>
        <cylinderGeometry args={[0.56, 0.61, PLINTH.puckHeight, 48]} />
        <meshStandardMaterial color={IVORY} roughness={0.45} />
      </mesh>
      <mesh position-y={PUCK_TOP} rotation={FLAT}>
        <torusGeometry args={[0.43, 0.012, 8, 64]} />
        <meshStandardMaterial color={CHAMPAGNE} roughness={0.3} metalness={0.55} />
      </mesh>
      <SoftDisc map={shadow} y={PUCK_TOP + 0.014} width={1} depth={0.7} />
      <group visible={selected}>
        <SoftDisc map={glow} y={PLINTH_TOP + 0.006} width={1.68} depth={1.68} />
        <mesh position-y={PUCK_TOP + 0.005} rotation={FLAT}>
          <torusGeometry args={[0.55, 0.032, 12, 72]} />
          <meshStandardMaterial color={PALE_BLUE} emissive={PALE_BLUE} emissiveIntensity={0.35} roughness={0.4} />
        </mesh>
        <mesh
          position={[0, PLINTH.baseHeight + PLINTH.bodyHeight / 2, PLINTH.depth / 2 - 0.08]}
          rotation-z={Math.PI / 2}
        >
          <capsuleGeometry args={[0.035, 0.42, 4, 12]} />
          <meshStandardMaterial color={PALE_BLUE} emissive={PALE_BLUE} emissiveIntensity={0.25} roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
});

/** The sample display of five-nail mode: a two-tier plinth with one holder per nail. */
export const DisplayStand = memo(function DisplayStand() {
  const visible = useStudioStore((s) => s.mode === "five");
  const shadow = useSoftDisc("94, 76, 54", 0.3);
  const glow = useSoftDisc("128, 170, 208", 0.55);

  return (
    <group visible={visible}>
      <SoftDisc map={shadow} y={-0.005} width={PLINTH.width * 1.25} depth={PLINTH.depth * 2.2} />
      <RoundedBox
        args={[PLINTH.width, PLINTH.baseHeight, PLINTH.depth]}
        radius={0.05}
        position-y={PLINTH.baseHeight / 2}
      >
        <meshStandardMaterial color={SAND} roughness={0.55} />
      </RoundedBox>
      {/* The front face sits at depth / 2 - 0.1, just behind the selection marker. */}
      <RoundedBox
        args={[PLINTH.width - 0.2, PLINTH.bodyHeight, PLINTH.depth - 0.2]}
        radius={0.1}
        position-y={PLINTH.baseHeight + PLINTH.bodyHeight / 2}
      >
        <meshStandardMaterial color={WARM_WHITE} roughness={0.5} />
      </RoundedBox>
      {NAIL_IDS.map((id) => (
        <Holder key={id} id={id} shadow={shadow} glow={glow} />
      ))}
    </group>
  );
});
