import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { grade } from "../render/retro";

let model: T.Group;

export async function loadFarmHands(data?: ArrayBuffer) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = data
    ? await loader.parseAsync(data, "")
    : await loader.loadAsync(
        new URL("../assets/models/farm-hands.glb", import.meta.url).href,
      );
  const material = grade(
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 }),
  );
  scene.traverse((part) => {
    if (part instanceof T.Mesh) part.material = material;
  });
  model = scene;
}

export function farmHandPart(
  name:
    | "BenchHold"
    | "BenchDrive"
    | "BenchOpen"
    | "BenchFlannel"
    | "AppleReach",
) {
  return model.getObjectByName(name)!.clone();
}
