import { DataTexture, LinearFilter, NearestFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from "three";
import { FINISHES, type FinishId } from "./finishes";

let sparkle: DataTexture | undefined;

/** Tiny random facets, read as a bump map: every one catches the light at its own angle. */
function sparkleTexture(): DataTexture {
  if (!sparkle) {
    const size = 128;
    const data = new Uint8Array(size * size * 4);
    let seed = 20240517;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < size * size; i++) {
      const value = random() < 0.3 ? 255 * random() : 128;
      data.set([value, value, value, 255], i * 4);
    }
    sparkle = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
    sparkle.wrapS = sparkle.wrapT = RepeatWrapping;
    sparkle.repeat.set(5, 7);
    sparkle.magFilter = NearestFilter;
    sparkle.minFilter = LinearFilter;
    sparkle.needsUpdate = true;
  }
  return sparkle;
}

/** `MeshPhysicalMaterial` constructor / JSX props of a finish. */
export function finishMaterialProps(finish: FinishId) {
  const { sparkle: facets, opacity, ...preset } = FINISHES[finish];
  return {
    ...preset,
    opacity,
    transparent: opacity < 1,
    ...(facets > 0 ? { bumpMap: sparkleTexture(), bumpScale: 2.4 * facets } : {}),
  };
}
