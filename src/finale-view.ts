import * as T from "three";
import { apple } from "./apples";
import { bake, group, uploadInstances } from "./shapes";
import { finale, spinEnd, streamLength, type Finale } from "./finale";

// Small solid droplets share one draw call. Use the same low-poly apples
// as the feeding basket and keep the three meshes across retries.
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
    220,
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
    const b = attack.boss,
      t = b.time;
    drops.count = used = 0;
    for (const a of fruit) a.visible = false;
    if (t < spinEnd - 1e-8) {
      const u = Math.min(1, t / finale.windup);
      const s = Math.sin(b.face),
        c = Math.cos(b.face);
      for (const side of [1, -1]) {
        const rear = side < 0;
        const start = rear ? 4.48 : 3.98;
        const high = rear ? 2.75 : b.i === 1 ? 2.27 : 2.44;
        const end = streamLength(b, side);
        const main = rear ? 0x924315 : 0x96b916;
        const light = rear ? 0xe59138 : 0xe6fc46;
        const dark = rear ? 0x55220e : 0x488809;
        if (u < 1) {
          // Two puddles at the outlets and a broken guide on the ground.
          for (let j = 0; j < 12; j++) {
            const d = start + ((end - start) * j) / 12;
            if (d > end) break;
            mark(
              b.x + side * s * d,
              0.048,
              b.z + side * c * d,
              0.13 + 0.14 * u,
              light,
              0.4 + u * 0.48,
              true,
            );
          }
          for (let j = 0; j < 7; j++) {
            const q = (j / 7 + t * 1.7) % 1;
            drop(
              b.x + side * s * start + 0.18 * c * Math.sin(j * 12),
              high * (1 - q * q) + 0.07,
              b.z + side * c * start - 0.18 * s * Math.sin(j * 12),
              u * 0.14,
              j % 2 ? light : main,
            );
          }
          continue;
        }
        const length = end - start;
        if (length <= 0) continue;
        for (let j = 0; j < 39; j++) {
          const v = (j + ((t * 24) % 1)) / 39;
          const d = start + length * v;
          const fall = Math.min(1, (d - start) / 0.82);
          const wave = Math.sin(j * 0.72 - t * 16);
          const y = 0.42 + (high - 0.42) * (1 - fall * fall) + 0.065 * wave;
          const x = b.x + s * d * side,
            z = b.z + c * d * side;
          drop(x, y, z, 0.34 + 0.04 * wave, j % 5 === 0 ? dark : main, 1.08);
          if (!reduced || j % 3 === 0) {
            const q = (j * 0.618 + t * 2.7) % 1;
            const offset = (j % 2 ? 1 : -1) * q * 0.63;
            drop(
              x + c * offset,
              y + 0.13 + q * (1 - q) * 1.45,
              z - s * offset,
              0.055 + 0.09 * (1 - q),
              light,
            );
          }
        }
        // Thin streak of foam under the moving front, with no lingering pool.
        for (let j = 0; j < 8; j++) {
          const d = start + (length * (j + 0.5)) / 8;
          const pad = mark(
            b.x + s * d * side,
            0.039,
            b.z + c * d * side,
            finale.halfWidth,
            main,
            0.52,
            true,
          );
          pad.scale.y = length / 10;
          pad.rotation.z = b.face;
        }
      }
    }
    attack.apples.forEach((a, i) => {
      const { x, y, z, age } = a;
      if (a.state === "flying" || a.state === "returning") {
        const m = fruit[i];
        m.position.set(x, y, z);
        m.visible = m.position.distanceTo(cam.position) > finale.radius;
        m.rotation.set(
          0.38 + 0.12 * Math.sin(i),
          age * 1.8,
          (i - 1) * 0.25 + 0.23 * Math.sin(age * 5),
        );
        const returning = a.state === "returning";
        if (!returning) {
          const q = a.target;
          const pulse = reduced ? 0 : Math.sin(age * 12);
          mark(
            q.x,
            0.053,
            q.z,
            finale.blast,
            0xf12a0a,
            0.14 + 0.05 * pulse,
            true,
          );
          mark(q.x, 0.075, q.z, finale.blast, 0xff3514, 0.96);
          mark(
            q.x,
            0.084,
            q.z,
            finale.blast * (1 - age / finale.flight),
            0xff9920,
            0.9,
          );
          for (let k = 0; k < 12; k++) {
            const at = (k * Math.PI) / 6;
            drop(
              q.x + finale.blast * Math.cos(at),
              0.18,
              q.z + finale.blast * Math.sin(at),
              0.08,
              0xff4815,
              2.4,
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
            x + Math.cos(at) * 0.72 + (a.origin.x - x) * trail,
            y + 0.65 * Math.sin(at) + (returning ? 0.15 : -0.4),
            z + Math.sin(at) * 0.52 + (a.origin.z - z) * trail,
            0.04 + 0.025 * (j % 3),
            returning ? 0xa9ffe3 : 0xffe289,
          );
        }
      } else if (age < 0.53) {
        const splat = a.state === "splat",
          u = age / 0.53;
        const r = splat ? 1.9 : finale.blast;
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
