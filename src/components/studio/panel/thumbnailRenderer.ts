/**
 * Renders the shape-card previews from the real nail geometry. One offscreen WebGL context serves
 * every card (browsers cap live contexts); each render is copied into the card's own 2D canvas.
 */
import * as THREE from "three";
import { createNailGeometry } from "@/lib/nail/geometry";
import { DEFAULT_PARAMS, type ShapeId } from "@/lib/nail/types";

export const THUMBNAIL_SIZE = { width: 96, height: 128 };
export const THUMBNAIL_REST_SPIN = -0.55;

interface PreviewScene {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  mesh: THREE.Mesh;
}

/** undefined = not tried yet, null = 3D is unavailable. */
let preview: PreviewScene | null | undefined;
const geometries = new Map<ShapeId, THREE.BufferGeometry>();

function createPreviewScene(): PreviewScene | null {
  try {
    const canvas = document.createElement("canvas");
    // Asked first: three logs a console error when it cannot get a context itself.
    const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
    if (!context) return null;
    const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    renderer.setSize(THUMBNAIL_SIZE.width, THUMBNAIL_SIZE.height, false);
    renderer.toneMapping = THREE.NeutralToneMapping;

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight("#fffdf9", "#b9a995", 1.7));
    const key = new THREE.DirectionalLight("#fff6ec", 1.8);
    key.position.set(-3, 4, 5);
    const rim = new THREE.DirectionalLight("#e8f0f7", 1.1);
    rim.position.set(5, 1, 2);
    scene.add(key, rim);

    const mesh = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshPhysicalMaterial({ color: "#dc9f94", roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 }),
    );
    scene.add(mesh);

    // The default nail length plus a margin fills the height.
    const halfHeight = DEFAULT_PARAMS.length * 0.58;
    const halfWidth = (halfHeight * THUMBNAIL_SIZE.width) / THUMBNAIL_SIZE.height;
    const camera = new THREE.OrthographicCamera(-halfWidth, halfWidth, halfHeight, -halfHeight, 0.1, 20);
    camera.position.set(0, 0, 8);
    return { renderer, scene, camera, mesh };
  } catch {
    return null;
  }
}

/** Draws one shape into `target`. Returns false when no 3D render could be made. */
export function drawShapeThumbnail(target: HTMLCanvasElement, shape: ShapeId, spin: number): boolean {
  if (preview === undefined) preview = createPreviewScene();
  const context = target.getContext("2d");
  if (!preview || !context || preview.renderer.getContext().isContextLost()) return false;

  let geometry = geometries.get(shape);
  if (!geometry) {
    geometry = createNailGeometry(shape, DEFAULT_PARAMS);
    // The card has one material; the material groups of the stage nail do not apply.
    geometry.clearGroups();
    geometries.set(shape, geometry);
  }
  preview.mesh.geometry = geometry;
  preview.mesh.rotation.set(-0.2, spin, 0);
  preview.renderer.render(preview.scene, preview.camera);
  // Copied in the same task as the render, while the drawing buffer is still there.
  context.clearRect(0, 0, target.width, target.height);
  context.drawImage(preview.renderer.domElement, 0, 0, target.width, target.height);
  return true;
}
