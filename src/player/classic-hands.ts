import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { damageMaps } from "./hand-texture";
import { grade } from "../render/retro";

// Resting orientation of the scanned wrist, with local +Z along the filter.
export const cigarettePose = new T.Quaternion(
  0.199389,
  0.8554122,
  -0.4256853,
  0.2174995,
).normalize();

const cloth = grade(
  new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
);
const bone = grade(
  new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.8,
    flatShading: true,
  }),
);
// Keep the same shader when the first hit replaces the neutral mask.
const intact = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
intact.needsUpdate = true;
const maps = [intact, ...damageMaps];

function surface(roughness: number, inset: { value: number }) {
  const mat = grade(
    new T.MeshStandardMaterial({
      roughness,
      vertexColors: true,
      alphaTest: 0.5,
      map: intact,
    }),
  );
  const applyGrade = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    applyGrade.call(mat, shader, renderer);
    // Recede along the posed normals. This keeps the nail with the fingertip
    // and leaves the joints at the same locations through all damage stages.
    shader.uniforms.inset = inset;
    shader.vertexShader =
      "uniform float inset;\n" +
      shader.vertexShader.replace(
        "#include <morphtarget_vertex>",
        `#include <morphtarget_vertex>
       transformed -= inset * normalize(objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      `#include <normal_fragment_begin>
       vec3 facet = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
       normal = normalize(mix(normal, facet, .14));`,
    );
  };
  return mat;
}

// Keep the scan, nail beds and inner bones on the same pose throughout each action.
// The weapon is created before the GLB arrives, the other props on first use.
class Hand extends T.Group {
  private weights: number[][] = [];
  private skin: T.Mesh[] = [];
  private skeleton?: T.Mesh;
  private tendons?: T.Mesh;
  private inset = { value: 0 };
  private stage = -1;

  install(model: T.Object3D) {
    this.add(model);
    model.traverse((mesh) => {
      if (!(mesh instanceof T.Mesh)) return;
      if (mesh.morphTargetInfluences)
        this.weights.push(mesh.morphTargetInfluences);
      if (mesh.name.startsWith("Hand") || mesh.name.startsWith("Nails")) {
        this.skin.push(mesh);
        mesh.material = surface(
          mesh.name.startsWith("Hand") ? 0.92 : 0.48,
          this.inset,
        );
      } else if (mesh.name.startsWith("Skeleton")) {
        this.skeleton = mesh;
        mesh.material = bone;
      } else if (mesh.name.startsWith("Tendons")) {
        this.tendons = mesh;
        mesh.material = bone;
      } else mesh.material = cloth;
      mesh.frustumCulled = false;
    });
    this.pose(100);
  }

  pose(hp: number, amount = 0, arc = 0) {
    for (const weights of this.weights) {
      weights[0] = amount;
      if (weights.length > 1) weights[1] = arc;
    }
    const stage = hp >= 80 ? 0 : hp >= 60 ? 1 : hp >= 40 ? 2 : hp >= 20 ? 3 : 4;
    if (this.stage === stage) return;
    this.stage = stage;
    this.inset.value = stage * 0.0014;
    if (this.skeleton) this.skeleton.visible = stage >= 2;
    if (this.tendons) this.tendons.visible = stage > 0 && stage < 4;
    for (const mesh of this.skin) {
      mesh.visible = stage < 4;
      const material = mesh.material as T.MeshStandardMaterial;
      material.map = maps[Math.min(3, stage)];
      material.color.setHex(
        [0xffffff, 0xffeee5, 0xe8c5c6, 0xc79991, 0xffffff][stage],
      );
    }
  }
}

const poses = {
  WristR: new Hand(),
  WristL: new Hand(),
  BasketGrip: new Hand(),
  LighterGrip: new Hand(),
  BottleGrip: new Hand(),
  PhotoGrip: new Hand(),
  TearGrip: new Hand(),
};

export const classicShirt = new T.Group();

export async function loadClassicHands(data?: ArrayBuffer) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = data
    ? await loader.parseAsync(data, "")
    : await loader.loadAsync(
        new URL("../assets/models/classic-hands.glb", import.meta.url).href,
      );
  for (const [name, hand] of Object.entries(poses)) {
    hand.install(scene.getObjectByName(name)!);
  }
  const shirt = scene.getObjectByName("ClassicShirt") as T.Mesh;
  shirt.material = cloth;
  classicShirt.add(shirt);
}

export function classicHand(parent: T.Object3D, name: keyof typeof poses) {
  const anchor = poses[name];
  parent.add(anchor);
  return anchor;
}

// The duel and minigun need their own pose without reparenting the
// first-person wrist. Share the Blender meshes and their vertex colors.
export function copyTriggerHand(parent: T.Group) {
  const model = poses.WristR.children[0];
  if (!model) return;
  const hand = new Hand();
  const copy = model.clone();
  const cuff = copy.getObjectByName("FlannelR");
  if (cuff) cuff.visible = true;
  hand.install(copy);
  parent.add(hand);
  return hand;
}

export function supportHand(parent: T.Group) {
  const left = copyTriggerHand(parent);
  if (!left) return;
  left.scale.x = -1;
  left.position.set(-0.2, 0.035, 0.062);
  return left;
}

// The left grip around the tonic bottle is the right diameter for an apple.
// Keep a separate instance so feeding never reparents the healing animation.
export function appleHand(parent: T.Group) {
  const grip = new Hand();
  grip.install(poses.BottleGrip.children[0].clone());
  grip.position.y = 0.15;
  parent.add(grip);
  return grip;
}

// Keep the reload independent of the cigarette's current damage and finger spread.
// The scan is in meters, fingers along +Y.
export function loadingHand() {
  const source = poses.WristL.children[0];
  if (!source) return;
  const hand = new Hand();
  hand.install(source.clone());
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
