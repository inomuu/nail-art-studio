/**
 * Renders the card previews (accessories and finishes) from the real meshes and materials. One
 * offscreen WebGL context serves every card (browsers cap live contexts); each render is copied into
 * the card's own 2D canvas.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ACCESSORY_IDS, ACCESSORY_PREVIEW_COLORS, type AccessoryId } from "@/lib/decor/accessories";
import { buildAccessory } from "@/lib/decor/meshes";
import { FINISH_IDS, type FinishId } from "@/lib/material/finishes";
import { finishMaterialProps } from "@/lib/material/props";

export const PREVIEW_SIZE = { width: 112, height: 112 };
export const PREVIEW_REST_SPIN = -0.5;

export type PreviewKey = `accessory:${AccessoryId}` | `finish:${FinishId}`;

export const isPreviewKey = (key: string): key is PreviewKey =>
  ACCESSORY_IDS.some((id) => key === `accessory:${id}`) || FINISH_IDS.some((id) => key === `finish:${id}`);

interface PreviewScene {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  holder: THREE.Group;
}

/** undefined = not tried yet, null = 3D is unavailable. */
let preview: PreviewScene | null | undefined;
const objects = new Map<PreviewKey, THREE.Object3D>();

function createPreviewScene(): PreviewScene | null {
  try {
    const canvas = document.createElement("canvas");
    // Asked first: three logs a console error when it cannot get a context itself.
    const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
    if (!context) return null;
    const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    renderer.setSize(PREVIEW_SIZE.width, PREVIEW_SIZE.height, false);
    renderer.toneMapping = THREE.NeutralToneMapping;

    const scene = new THREE.Scene();
    const environment = new THREE.PMREMGenerator(renderer);
    scene.environment = environment.fromScene(new RoomEnvironment(), 0.04).texture;
    environment.dispose();
    const key = new THREE.DirectionalLight("#fff6ec", 1.4);
    key.position.set(-3, 4, 5);
    scene.add(key, new THREE.HemisphereLight("#fffdf9", "#b9a995", 0.8));
    const holder = new THREE.Group();
    scene.add(holder);

    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
    camera.position.set(0, -0.55, 1.2);
    camera.lookAt(0, 0, 0.04);
    return { renderer, scene, camera, holder };
  } catch {
    return null;
  }
}

function createObject(key: PreviewKey): THREE.Object3D {
  const [kind, id] = key.split(":");
  if (kind === "accessory") {
    const type = id as AccessoryId;
    const group = buildAccessory(type, ACCESSORY_PREVIEW_COLORS[type]);
    // Stand it on a little disc of nail polish so it reads as sitting on a surface.
    const base = new THREE.Mesh(
      new THREE.CircleGeometry(0.3, 40),
      new THREE.MeshPhysicalMaterial({ color: "#f3d7d0", roughness: 0.3, clearcoat: 1 }),
    );
    base.position.z = -0.002;
    return new THREE.Group().add(base, group);
  }
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 48, 32),
    new THREE.MeshPhysicalMaterial({ color: "#e49aae", ...finishMaterialProps(id as FinishId) }),
  );
  sphere.position.z = 0.1;
  return new THREE.Group().add(sphere);
}

/** Draws one preview into `target`. Returns false when no 3D render could be made. */
export function drawPreview(target: HTMLCanvasElement, key: PreviewKey, spin: number): boolean {
  if (preview === undefined) preview = createPreviewScene();
  const context = target.getContext("2d");
  if (!preview || !context || preview.renderer.getContext().isContextLost()) return false;

  let object = objects.get(key);
  if (!object) objects.set(key, (object = createObject(key)));
  preview.holder.clear();
  preview.holder.add(object);
  object.rotation.z = spin;
  preview.renderer.render(preview.scene, preview.camera);
  // Copied in the same task as the render, while the drawing buffer is still there.
  context.clearRect(0, 0, target.width, target.height);
  context.drawImage(preview.renderer.domElement, 0, 0, target.width, target.height);
  return true;
}
