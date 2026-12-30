import { clamp } from "../shared/math";
import type { RollPose } from "./combat/roll";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { jumpMotion } from "./actors";
const source = new GLTFLoader()
  .loadAsync(new URL("../assets/models/hog.glb", import.meta.url).href)
  .then((asset) => {
    // Mask only the projecting sliver of the underlying hog mesh. Keep
    // the separate ear meshes and all vertex positions and normals intact.
    const body = asset.scene.getObjectByName("hog") as T.SkinnedMesh;
    const position = body.geometry.getAttribute("position");
    const index = body.geometry.getIndex()!;
    for (let i = 0; i < index.count; i += 3) {
      for (let j = i; j < i + 3; j++) {
        const v = index.getX(j);
        if (
          position.getX(v) < -0.5 &&
          position.getY(v) > 4.8 &&
          position.getZ(v) > 2.45
        ) {
          index.setX(i + 1, index.getX(i));
          index.setX(i + 2, index.getX(i));
          break;
        }
      }
    }
    return asset;
  });
export function mount(pivot: T.Group, id: number) {
  const group = new T.Group();
  pivot.add(group);
  group.position.y = -3.37;
  let pose: (
    stride: number,
    air: number,
    bend: number,
    t: number,
    roll: RollPose,
    spread: number,
    paw: number,
    drawArm: number,
  ) => void = () => {};
  const ready = source.then(({ scene, animations }) => {
    const model = clone(scene);
    group.add(model);
    const body = model.getObjectByName("hog") as T.SkinnedMesh<
      T.BufferGeometry,
      T.MeshStandardMaterial
    >;
    body.material = body.material.clone();
    body.material.color.setHex([0xbd8677, 0xd39883, 0xce876e][id]);
    // The pelvis is fixed. For every joint influencing hog.glb, the distance
    // to its first rotating ancestor + remaining bone lengths + longest
    // bind-space vertex offset is at most 6.91 m from this center. Blended
    // positions stay inside the sphere through every stride, tuck and jump.
    body.boundingSphere = new T.Sphere(new T.Vector3(0, 3.55, -0.5), 7);
    const mixer = new T.AnimationMixer(model);
    mixer.clipAction(animations[0]).play();
    const spine = model.getObjectByName("spine")!,
      neck = model.getObjectByName("neck")!;
    const limbs = Array.from({ length: 4 }, (_, j) => [
      model.getObjectByName("upper" + j)!,
      model.getObjectByName("lower" + j)!,
    ]);
    const joints = limbs.flat();
    const gait = joints.map((j) => j.quaternion.clone());
    pose = (stride, air, bend, t, roll, spread, paw, drawArm) => {
      joints.forEach((j, k) => j.quaternion.copy(gait[k]));
      mixer.setTime((stride / 2.42) % 1);
      joints.forEach((j, k) => gait[k].copy(j.quaternion));
      spine.rotation.x = 0.021 * Math.sin(t * 3) + 0.052 * bend;
      neck.rotation.x = -0.14 * air;
      spine.rotation.z = roll.twist;
      neck.rotation.z = roll.lag * 0.6 - roll.twist;
      neck.rotation.x += 0.12 * roll.tuck;
      const squash = 0.1 * roll.brace + 0.055 * roll.impact;
      model.scale.set(1 + 0.045 * roll.brace, 1 - 0.12 * bend - squash, 1);
      model.position.y = 3.37 * squash;
      for (let j = 0; j < 4; j++) {
        const [top, knee] = limbs[j],
          s = j % 2 ? 1 : -1;
        top.scale.y = 1;
        if (drawArm && j % 2 === 1) {
          // Keep the gun arm level in world space even during the backbend.
          const free = j === 1;
          top.rotation.set(
            roll.pitch - (free ? 0.48 : drawArm),
            0,
            free ? -0.5 : 0.23,
          );
          knee.rotation.set(free ? -0.63 : 0, 0, 0);
          continue;
        }
        if (roll.pitch > 0) {
          // Counter the pivot rotation to keep both hind hooves planted.
          // Both shoulders open to a straight T as the body rises.
          const upright = roll.pitch / (Math.PI / 2);
          const side = j < 2 ? -1 : 1;
          const front = j % 2 === 1;
          top.rotation.set(
            top.rotation.x * (1 - upright) + roll.pitch,
            0,
            // The hooves have slightly different heights in the bind pose.
            front ? side * roll.pitch - 0.05 * upright : 0,
          );
          knee.rotation.set(knee.rotation.x * (1 - upright), 0, 0);
          if (!front) top.scale.y = 1 - (roll.recoil * 0.5) / 3.54;
          continue;
        }
        top.rotation.x += s * (air * 0.31 - bend * 0.17);
        knee.rotation.x += s * (air * 0.57 + bend * 0.42);
        // Forelegs fold back, hind legs forward. Stagger the pairs so the
        // free hooves kick while the low shoulder takes the weight.
        top.rotation.x *= 1 - roll.tuck;
        knee.rotation.x *= 1 - roll.tuck;
        const side = j < 2 ? -1 : 1;
        const load = side * roll.direction * Math.sin(roll.turn);
        const curl = roll.tuck * (0.84 - 0.16 * load);
        const kick =
          roll.tuck * Math.sin(roll.turn * 3 + side * 1.6 + j * 0.71);
        top.rotation.x += s * (0.23 * roll.brace + 0.69 * curl + 0.19 * kick);
        knee.rotation.x -= s * (0.58 * roll.brace + 1.53 * curl + 0.32 * kick);
        top.rotation.z += side * (0.14 * roll.brace - 0.24 * curl + 0.1 * kick);
        knee.rotation.z += side * 0.21 * curl;
        if (j === 0) {
          top.rotation.x -= paw * 0.73;
          knee.rotation.x += paw * 1.12;
        }
        // Front hooves reach ahead, hind hooves trail. Open both pairs
        // sideways from the shoulders and hips as the spin picks up.
        if (spread > 0) {
          top.rotation.x += (-s * 0.77 - top.rotation.x) * spread;
          top.rotation.z += side * 1.12 * spread;
          knee.rotation.x *= 1 - spread;
          knee.rotation.z += side * 0.17 * spread;
        }
      }
    };
  });
  return {
    ready,
    animate: (
      stride: number,
      lift: number,
      h: number,
      jump: boolean,
      t: number,
      roll: RollPose,
      spread = 0,
      paw = 0,
      drawArm = 0,
      crouch = 0,
    ) => {
      const air = clamp(lift / 4, 0, 1);
      const bend = jump
        ? h < -jumpMotion.air
          ? Math.sin(
              Math.PI *
                clamp(
                  (h + jumpMotion.air + jumpMotion.crouch) / jumpMotion.crouch,
                  0,
                  1,
                ),
            )
          : h >= 0
            ? Math.sin(Math.PI * Math.sqrt(clamp(h / 0.47, 0, 1)))
            : 0
        : crouch;
      pose(stride, air, bend, t, roll, spread, paw, drawArm);
      return bend;
    },
  };
}
