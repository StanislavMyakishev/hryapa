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
