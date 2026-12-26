import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { clamp, jumpMotion } from "./sim";
const source = new GLTFLoader().loadAsync(
  new URL("./assets/models/hog.glb", import.meta.url).href,
);
export function mount(pivot: T.Group, id: number) {
  const group = new T.Group();
  pivot.add(group);
  group.position.y = -3.37;
  let pose = (stride: number, air: number, bend: number, t: number) => {};
  const ready = source.then(({ scene, animations }) => {
    const model = clone(scene);
    group.add(model);
    const body = model.getObjectByName("hog") as T.SkinnedMesh<
      T.BufferGeometry,
      T.MeshStandardMaterial
    >;
    body.material = body.material.clone();
    body.material.color.setHex([0xbd8677, 0xd39883, 0xce876e][id]);
    body.frustumCulled = false;
    const mixer = new T.AnimationMixer(model);
    mixer.clipAction(animations[0]).play();
    const spine = model.getObjectByName("spine")!,
      neck = model.getObjectByName("neck")!;
    const limbs = Array.from({ length: 4 }, (_, j) => [
      model.getObjectByName("upper" + j)!,
      model.getObjectByName("lower" + j)!,
    ]);
    const gait = limbs.flat().map((j) => j.quaternion.clone());
    pose = (stride, air, bend, t) => {
      limbs.flat().forEach((j, k) => j.quaternion.copy(gait[k]));
      mixer.setTime((stride / 2.42) % 1);
      limbs.flat().forEach((j, k) => gait[k].copy(j.quaternion));
      spine.rotation.x = 0.021 * Math.sin(t * 3) + 0.052 * bend;
      neck.rotation.x = -0.14 * air;
      model.scale.y = 1 - 0.12 * bend;
      for (let j = 0; j < 4; j++) {
        const [top, knee] = limbs[j],
          s = j % 2 ? 1 : -1;
        top.rotation.x += s * (air * 0.31 - bend * 0.17);
        knee.rotation.x += s * (air * 0.57 + bend * 0.42);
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
        : 0;
      pose(stride, air, bend, t);
      return bend;
    },
  };
}
