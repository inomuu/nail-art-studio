import * as THREE from "three";
import type { AccessoryId } from "./accessories";

/**
 * Procedural 3D accessories. Each is a group whose local +Z points away from the nail and whose
 * base sits at z = 0 (slightly sunk, so it never floats). One unit is about a tenth of a nail width.
 */

const TINT = "tint";

function tinted(color: string, patch: THREE.MeshPhysicalMaterialParameters) {
  const material = new THREE.MeshPhysicalMaterial({ color, ...patch });
  material.userData[TINT] = true;
  return material;
}

const fixed = (color: string, patch: THREE.MeshPhysicalMaterialParameters) =>
  new THREE.MeshPhysicalMaterial({ color, ...patch });

function lathe(profile: [number, number][], segments: number) {
  return new THREE.LatheGeometry(
    profile.map(([r, h]) => new THREE.Vector2(r, h)),
    segments,
  ).rotateX(Math.PI / 2);
}

/** Lathe geometry is built around Y; rotateX turns that axis into +Z. Flat shading shows facets. */
function faceted(geometry: THREE.BufferGeometry) {
  return geometry.toNonIndexed();
}

function part(geometry: THREE.BufferGeometry, material: THREE.Material, place?: (mesh: THREE.Mesh) => void) {
  const mesh = new THREE.Mesh(geometry, material);
  place?.(mesh);
  return mesh;
}

const GEM = { roughness: 0.04, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.4, flatShading: true } as const;
const GOLD = { roughness: 0.22, metalness: 1, clearcoat: 0.4, clearcoatRoughness: 0.1, envMapIntensity: 1.6 } as const;

function gemGeometry() {
  // Girdle, crown and flat table of a brilliant-cut stone, eight facets round.
  return faceted(lathe([[0, -0.012], [0.07, 0.0], [0.082, 0.014], [0.06, 0.05], [0.036, 0.062], [0, 0.062]], 8));
}

function buildRhinestone(color: string) {
  return [part(gemGeometry(), tinted(color, GEM))];
}

function buildPearl(color: string) {
  const material = tinted(color, {
    roughness: 0.16,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    iridescence: 0.55,
    iridescenceIOR: 1.5,
    sheen: 1,
    sheenColor: new THREE.Color("#fff6fa"),
    sheenRoughness: 0.3,
  });
  return [part(new THREE.SphereGeometry(0.075, 28, 20), material, (m) => m.position.set(0, 0, 0.05))];
}

function buildCrystal(color: string) {
  const shard = (radius: number, height: number) =>
    faceted(lathe([[0, -0.01], [radius, 0], [radius, height * 0.62], [0, height]], 6));
  const material = tinted(color, { ...GEM, roughness: 0.02 });
  return [
    part(shard(0.045, 0.2), material),
    part(shard(0.03, 0.12), material, (m) => {
      m.position.set(0.07, 0.02, 0);
      m.rotation.set(0.1, 0.5, 0);
    }),
    part(shard(0.025, 0.1), material, (m) => {
      m.position.set(-0.06, -0.04, 0);
      m.rotation.set(-0.3, -0.2, 0);
    }),
  ];
}

function buildCharm(color: string) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? 0.095 : 0.045;
    const angle = Math.PI / 2 + (i * Math.PI) / 5;
    const [x, y] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const star = new THREE.ExtrudeGeometry(shape, {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  star.translate(0, 0, 0.004);
  return [part(star, tinted(color, GOLD))];
}

function buildFlower(color: string) {
  const petals = Array.from({ length: 6 }, (_, i) => {
    const angle = (i * Math.PI) / 3;
    return part(new THREE.SphereGeometry(0.05, 18, 12), tinted(color, { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15, sheen: 0.6 }), (m) => {
      m.scale.set(1.35, 0.8, 0.45);
      m.position.set(Math.cos(angle) * 0.07, Math.sin(angle) * 0.07, 0.022);
      m.rotation.z = angle;
    });
  });
  const centre = part(new THREE.SphereGeometry(0.036, 20, 14), fixed("#f6c85a", { roughness: 0.3, metalness: 0.4, clearcoat: 0.6 }), (m) =>
    m.position.set(0, 0, 0.05),
  );
  return [...petals, centre];
}

function buildBow(color: string) {
  const silk = tinted(color, { roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.1, sheen: 1, sheenColor: new THREE.Color("#ffffff"), sheenRoughness: 0.4 });
  const loop = (side: 1 | -1) =>
    part(new THREE.SphereGeometry(0.06, 20, 14), silk, (m) => {
      m.scale.set(1.25, 0.8, 0.5);
      m.position.set(side * 0.075, 0, 0.03);
      m.rotation.z = side * 0.28;
    });
  const tail = (side: 1 | -1) =>
    part(new THREE.CapsuleGeometry(0.014, 0.075, 4, 8), silk, (m) => {
      m.scale.set(1.5, 1, 0.5);
      m.position.set(side * 0.03, -0.065, 0.014);
      m.rotation.z = side * 0.4;
    });
  const knot = part(new THREE.SphereGeometry(0.03, 16, 12), silk, (m) => {
    m.scale.set(1, 0.9, 0.9);
    m.position.set(0, 0, 0.034);
  });
  return [loop(1), loop(-1), tail(1), tail(-1), knot];
}

function buildJewelry(color: string) {
  const ring = part(new THREE.TorusGeometry(0.085, 0.014, 12, 36), tinted(color, GOLD), (m) => m.position.set(0, 0, 0.014));
  const stone = part(gemGeometry().scale(0.8, 0.8, 0.8), fixed("#f3f7ff", GEM), (m) => m.position.set(0, 0, 0.012));
  const studs = [0, 1, 2, 3].map((i) =>
    part(new THREE.SphereGeometry(0.015, 10, 8), tinted(color, GOLD), (m) => {
      const angle = (i * Math.PI) / 2 + Math.PI / 4;
      m.position.set(Math.cos(angle) * 0.085, Math.sin(angle) * 0.085, 0.03);
    }),
  );
  return [ring, stone, ...studs];
}

const BUILDERS: Record<AccessoryId, (color: string) => THREE.Mesh[]> = {
  rhinestone: buildRhinestone,
  pearl: buildPearl,
  crystal: buildCrystal,
  charm: buildCharm,
  flower: buildFlower,
  bow: buildBow,
  jewelry: buildJewelry,
};

export function buildAccessory(type: AccessoryId, color: string): THREE.Group {
  const group = new THREE.Group();
  group.userData.accessory = type;
  group.add(...BUILDERS[type](color));
  return group;
}

/** Recolours the tinted parts (the stone of a jewelry piece, the centre of a flower stay as they are). */
export function setAccessoryColor(group: THREE.Group, color: string): void {
  group.traverse((object) => {
    const material = (object as THREE.Mesh).material as THREE.Material | undefined;
    if (material?.userData[TINT]) (material as THREE.MeshPhysicalMaterial).color.set(color);
  });
}

export function disposeAccessory(group: THREE.Group): void {
  group.traverse((object) => {
    const mesh = object as THREE.Mesh;
    mesh.geometry?.dispose();
    (mesh.material as THREE.Material | undefined)?.dispose();
  });
}
