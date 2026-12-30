import * as T from "three";
import { group } from "../../render/shapes";
import { barn, world } from "../yard";

const V = T.Vector3;
const up = new V(0, 1, 0);

// The dry stems, forks and tips all rotate together in a single draw.
function brush() {
  let seed = 43;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const stems = 64;
  const mesh = new T.InstancedMesh(
    new T.CylinderGeometry(0.61, 1, 1, 4),
    new T.MeshStandardMaterial({ roughness: 1, flatShading: true }),
    stems * 14,
  );
  const stick = new T.Object3D();
  let index = 0;
  function twig(a: T.Vector3, b: T.Vector3, w: number, tint: number) {
    const vector = b.clone().sub(a);
    stick.position.lerpVectors(a, b, 0.5);
    stick.scale.set(w, vector.length() + w, w);
    stick.quaternion.setFromUnitVectors(up, vector.normalize());
    stick.updateMatrix();
    mesh.setMatrixAt(index, stick.matrix);
    mesh.setColorAt(index++, new T.Color(tint));
  }
  for (let k = 0; k < stems; k++) {
    // Spiral outwards, then curl the last segment back towards the root.
    const u = (k + 0.5) / stems;
    const axis = new V().setFromSphericalCoords(
      1,
      Math.acos(2 * u - 1),
      k * 2.4,
    );
    const bend = axis
      .clone()
      .cross(up)
      .normalize()
      .applyAxisAngle(axis, rand() * 6.28);
    const reach = 0.55 + 0.23 * rand();
    const color = [0xb86c29, 0xf6c161, 0xbb843e, 0xffdb82, 0x86501c][k % 5];
    let last = new V();
    for (let i = 1; i <= 6; i++) {
      const angle = i * 0.31;
      const p = axis
        .clone()
        .multiplyScalar(reach * Math.sin(angle))
        .addScaledVector(bend, 0.22 * Math.cos(angle * 2.1) + 0.09 * rand());
      twig(last, p, 0.03 - i * 0.0029, color);
      if (i >= 3) {
        const branch = bend.clone().applyAxisAngle(axis, rand() * 6.28);
        const tip = p
          .clone()
          .addScaledVector(branch, 0.16 + 0.13 * rand())
          .addScaledVector(axis, 0.055);
        twig(p, tip, 0.014, color);
        twig(
          tip,
          tip.clone().addScaledVector(axis, 0.075).addScaledVector(bend, 0.081),
          0.011,
          0xffcd6b,
        );
      }
      last = p;
    }
  }
  mesh.count = index;
  return mesh;
}

export function tumbleweed(stage: T.Group) {
  // Barn-local coordinates keep this cutaway clear of the duel and gate.
  const prop = group(stage, barn.x, 0, barn.z - stage.position.z);
  prop.name = "Duel tumbleweed";
  prop.rotation.y = barn.yaw;
  const ball = brush();
  prop.add(ball);
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 18),
    new T.MeshBasicMaterial({
      color: 0x321a0a,
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  prop.add(shadow);
  const dust = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({
      color: 0xffd18a,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
    40,
  );
  dust.frustumCulled = false;
  prop.add(dust);
  const grain = new T.Object3D();
  const z = barn.h + 8.8;
  function shot(cam: T.PerspectiveCamera, u: number) {
    const x = (u - 0.5) * 15 + 3.4;
    const hop = (u * 4) % 1;
    const height =
      4 * hop * (1 - hop) * (0.28 + 0.14 * Math.sin(Math.floor(u * 4) * 2));
    ball.position.set(x, 0.76 + height, z + 0.16 * Math.cos(u * 11));
    ball.rotation.set(
      0.16 * Math.sin(u * 19),
      0.17 * Math.cos(u * 13),
      -x / 0.76,
    );
    shadow.position.set(x, 0.024, ball.position.z);
    shadow.scale.set(0.73 + height, 0.5 + height, 1);
    shadow.material.opacity = 0.56 - height * 0.83;
    for (let i = 0; i < dust.count; i++) {
      const age = (u * 4 + i * 0.017) % 1;
      const size = 0.032 * (1 - age) * (1 + 0.67 * Math.sin(i * 53));
      grain.position.set(
        x - age * (1.64 + 0.43 * Math.sin(i * 17)),
        0.042 + age * (0.32 + 0.25 * Math.sin(i * 41)),
        z + 0.37 * Math.cos(i),
      );
      grain.scale.set(size * 2, size, size);
      grain.updateMatrix();
      dust.setMatrixAt(i, grain.matrix);
    }
    dust.instanceMatrix.needsUpdate = true;
    const eye = world(x * 0.19 + 5.4, z + 8.8);
    const target = world(x * 0.28 + 2.55, z);
    cam.fov = 43;
    cam.position.set(eye.x, 1.62, eye.z);
    cam.lookAt(target.x, 2.37, target.z);
  }
  return { prop, shot };
}
