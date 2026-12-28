import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { grade } from "./retro";

// The two Blender roots are already in the game's moving prop frames.
const gun = new T.Group();
const pinch = new T.Group();
const triggerTargets: { weights: number[]; index: number }[] = [];

// The finger and its nail are separate meshes with matching Blender shapes.
export function pullTrigger(amount: number) {
  for (const { weights, index } of triggerTargets) weights[index] = amount;
}

// Resting orientation of the scanned wrist, with local +Z along the filter.
export const cigarettePose = new T.Quaternion(
  0.199389,
  0.8554122,
  -0.4256853,
  0.2174995,
).normalize();

export async function loadClassicHands() {
  const { scene } = await new GLTFLoader().loadAsync(
    new URL("./assets/models/classic-hands.glb", import.meta.url).href,
  );
  const cloth = grade(
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
  );
  const nails = grade(cloth.clone());
  nails.roughness = 0.48;
  const skin = grade(cloth.clone());
  const applyGrade = skin.onBeforeCompile;
  // A hint of the face normal keeps the knuckles angular without splitting
  // every triangle into three independent vertices in the GLB.
  skin.onBeforeCompile = (shader, renderer) => {
    applyGrade.call(skin, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      `#include <normal_fragment_begin>
       vec3 facet = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
       normal = normalize(mix(normal, facet, .14));`,
    );
  };
  scene.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh)) return;
    const index = mesh.morphTargetDictionary?.Trigger;
    if (index !== undefined && mesh.morphTargetInfluences)
      triggerTargets.push({ weights: mesh.morphTargetInfluences, index });
    if (mesh.name.startsWith("Hand")) mesh.material = skin;
    else if (mesh.name.startsWith("Nails")) mesh.material = nails;
    else mesh.material = cloth;
    mesh.frustumCulled = false;
  });
  gun.add(scene.getObjectByName("WristR")!);
  pinch.add(scene.getObjectByName("WristL")!);
}

export function classicHand(parent: T.Object3D, side: "left" | "right") {
  const anchor = side === "left" ? pinch : gun;
  parent.add(anchor);
  return anchor;
}

// Give the reload its own pose. Keep the cigarette mesh untouched, sharing
// only its sleeve and materials. The scan is in meters, fingers along +Y.
export function loadingHand() {
  const hand = pinch.children[0]?.clone();
  if (!hand) return;
  const point = new T.Vector3();
  const ease = T.MathUtils.smoothstep;
  function curl(y: number, z: number, angle: number) {
    const dy = point.y - y,
      dz = point.z - z;
    point.y = y + dy * Math.cos(angle) - dz * Math.sin(angle);
    point.z = z + dy * Math.sin(angle) + dz * Math.cos(angle);
  }
  hand.traverse((part) => {
    if (!(part instanceof T.Mesh) || part.name.startsWith("Flannel")) return;
    const geometry = (part.geometry = part.geometry.clone());
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const { x, y, z } = point.fromBufferAttribute(pos, i);
      if (y < -0.09) continue;
      // Bend from the fingertips back to the knuckles in the scan's rest
      // coordinates. The nails must follow the same joints as the skin.
      if (y < 0 && x < 0 && z > 0.048) {
        const thumb = ease(y, -0.09, -0.06);
        curl(-0.105, 0.075, -0.15 * thumb);
        point.y += 0.006 * thumb;
      } else if (x < 0.006 - 0.23 * y) {
        curl(0.018, -0.003, 0.39 * ease(y, -0.003, 0.04));
        curl(-0.064, -0.015, 0.38 * ease(y, -0.08, -0.027));
      } else if (x < 0.053) {
        curl(0.04, 0.015, 0.44 * ease(y, 0.029, 0.055));
        curl(-0.002, -0.016, 0.45 * ease(y, -0.02, 0.024));
        curl(-0.05, -0.015, 0.54 * ease(y, -0.072, -0.02));
        point.x += 0.01 * ease(y, -0.035, 0.035);
      }
      pos.setXYZ(i, point.x, point.y, point.z);
    }
    geometry.computeVertexNormals();
  });
  // Pivot on the rim between the two finger pads.
  hand.position.set(0.03, 0.014, -0.073);
  return hand;
}
