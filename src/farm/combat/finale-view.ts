import * as T from "three";
import { apple } from "../intro/apples";
import { bake, group, uploadInstances } from "../../render/shapes";
import { contactHeight, finale, type Finale } from "./finale";

// Reuse the feeding apples across retries. The two jets use liquid.ts.
export function finaleView(scene: T.Scene, cam: T.Camera) {
  const root = group(scene);
  root.visible = false;
  const fruit = Array.from({ length: finale.count }, (_, i) => {
    const a = apple(root, i, 0, 0, 0);
    bake(a);
    a.name = "Airborne apple";
    a.scale.setScalar(finale.radius);
    return a;
  });
  const drops = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial(),
    // Reserve space for overlapping launches, returns and ground bursts.
    34 *
      Math.ceil((finale.flight + finale.returnTime + 0.53) / finale.interval),
  );
  drops.frustumCulled = false;
  root.add(drops);
  const color = new T.Color(),
    pose = new T.Object3D();
  function drop(
    x: number,
    y: number,
    z: number,
    r: number,
    c: number,
    stretch = 1,
  ) {
    pose.position.set(x, y, z);
    pose.scale.set(r, r * stretch, r);
    pose.updateMatrix();
    drops.setMatrixAt(drops.count, pose.matrix);
    drops.setColorAt(drops.count++, color.setHex(c));
  }
  const hoop = new T.RingGeometry(0.93, 1, 44);
  const disk = new T.CircleGeometry(1, 44);
  const marks: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[] = [];
  let used = 0;
  function mark(
    x: number,
    y: number,
    z: number,
    r: number,
    c: number,
    opacity: number,
    solid = false,
  ) {
    let m = marks[used++];
    if (!m) {
      m = new T.Mesh(
        hoop,
        new T.MeshBasicMaterial({
          transparent: true,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      );
      m.material.forceSinglePass = true;
      marks.push(m);
      root.add(m);
    }
    m.visible = true;
    m.geometry = solid ? disk : hoop;
    m.position.set(x, y, z);
    m.rotation.set(-Math.PI / 2, 0, 0);
    m.scale.setScalar(r);
    m.material.color.setHex(c);
    m.material.opacity = opacity;
    return m;
  }
  return (attack: Finale | undefined, reduced: boolean) => {
    root.visible = !!attack;
    if (!attack) return;
    drops.count = used = 0;
    for (const a of fruit) a.visible = false;
    attack.apples.forEach((a, i) => {
      const { x, y, z, age } = a;
      if (a.state === "flying" || a.state === "returning") {
        const m = fruit[i];
        m.scale.setScalar(finale.radius);
        m.position.set(x, y, z);
        m.visible = m.position.distanceTo(cam.position) > finale.radius;
        m.rotation.set(
          0.38 + 0.12 * Math.sin(i),
          age * 1.8,
          (i - 1) * 0.25 + 0.23 * Math.sin(age * 5),
        );
        const returning = a.state === "returning";
        if (!returning) {
          // Four overlapping disks soften the edge of the growing shadow.
          // The dust gathers as the apple drops and vanishes on a return.
          const q = a.target,
            u = age / finale.flight;
          const radius = 0.78 + 1.52 * u ** 1.7;
          for (let j = 0; j < 4; j++)
            mark(
              q.x,
              0.06 + 0.002 * j,
              q.z,
              radius * (1.22 - j * 0.17),
              0x241006,
              0.18 + u * 0.17,
              true,
            );
          const descent = Math.max(0, (u - 0.32) / 0.68);
          for (let k = 0; k < (reduced ? 4 : 12); k++) {
            const angle = k * 2.4 + u * 0.58,
              phase = (u * 2 + k * 0.618) % 1;
            const d = radius * (0.55 + 0.48 * phase);
            drop(
              q.x + Math.cos(angle) * d,
              0.08 + (0.11 + 0.45 * descent) * Math.sin(phase * Math.PI),
              q.z + Math.sin(angle) * d,
              (0.035 + 0.08 * descent) * (1 - 0.68 * phase),
              k % 3 === 0 ? 0x784423 : k % 2 ? 0xe59a43 : 0xf6c482,
              1.4,
            );
          }
        }
        const radius =
          finale.radius * (1.24 + (reduced ? 0 : 0.05 * Math.cos(age * 12)));
        const halo = mark(
          x,
          y,
          z,
          radius,
          returning ? 0x8cffbd : 0xffdd3e,
          0.97,
        );
        halo.visible = m.visible;
        halo.lookAt(cam.position);
        for (let j = 0; j < (reduced ? 4 : 10); j++) {
          const at = j * Math.PI * 0.2 + age * 3;
          const trail = returning ? j * 0.036 : 0;
          drop(
            x + Math.cos(at) * finale.radius * 0.88 + (a.origin.x - x) * trail,
            y + finale.radius * 0.8 * Math.sin(at) + (returning ? 0.15 : -0.4),
            z + Math.sin(at) * finale.radius * 0.64 + (a.origin.z - z) * trail,
            0.04 + 0.025 * (j % 3),
            returning ? 0xa9ffe3 : 0xffe289,
          );
        }
      } else if (age < 0.53) {
        const splat = a.state === "splat",
          u = age / 0.53;
        const r = splat ? 1.9 : finale.blast;
        // Show the apple breaking at ground contact even when a frame
        // spans the last few meters of the dive.
        if (!splat && age < 0.075) {
          const m = fruit[i];
          const squash = 1 - age / 0.075;
          m.position.set(x, contactHeight * squash, z);
          m.rotation.x = m.rotation.z = 0;
          m.scale.setScalar(finale.radius);
          m.scale.y *= squash;
          m.visible = true;
        }
        const wave = mark(
          x,
          splat ? y : 0.12,
          z,
          r * Math.min(1, u * 2.7),
          splat ? 0xffde55 : 0xff5418,
          1 - u,
        );
        if (splat) wave.lookAt(cam.position);
        else mark(x, 0.059, z, r, 0xff5115, 0.55 * (1 - u), true);
        for (let j = 0; j < (reduced ? 10 : 34); j++) {
          const at = j * 2.4;
          const len = r * (0.45 + 0.53 * Math.sin(j * 14) ** 2) * Math.sqrt(u);
          drop(
            x + len * Math.cos(at),
            Math.max(0.09, y * (1 - u) + u * (1 - u) * (1 + (j % 7))),
            z + len * Math.sin(at),
            (0.13 + 0.075 * (j % 5)) * (1 - u),
            [0xff2e0d, 0xffb019, 0xffdf77, 0x972316][j % 4],
          );
        }
      }
    });
    for (let i = used; i < marks.length; i++) marks[i].visible = false;
    uploadInstances(drops);
  };
}
