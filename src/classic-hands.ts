import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { grade } from "./retro";

// The two Blender roots are already in the game's moving prop frames.
const gun = new T.Group();
const pinch = new T.Group();
export const cigarettePose = new T.Quaternion().setFromUnitVectors(
  new T.Vector3(0, 0, 1),
  new T.Vector3(128, -132, 0).normalize(),
);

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
