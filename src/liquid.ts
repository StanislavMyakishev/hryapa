import type { teamRunoff } from "./team-runoff";
import { pixelDrop } from "./pixels";
import { uploadInstances } from "./shapes";
import * as T from "three";
import { outlet, spraying, sprayTime, sweeping } from "./spray";
import type { Game } from "./sim";

const olive = 0x999418,
  foam = 0xd3c741;
const up = new T.Vector3(0, 1, 0);
export function liquid(
  scene: T.Scene,
  stain: (x: number, z: number, color: string, size: number) => void,
) {
  const mesh = new T.InstancedMesh(
    pixelDrop(),
    new T.MeshBasicMaterial({ vertexColors: true }),
    1450,
  );
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.name = "Vomit";
  scene.add(mesh);
  const pose = new T.Object3D(),
    color = new T.Color(),
    direction = new T.Vector3();
  const painted = new WeakSet<object>();
  function drop(
    x: number,
    y: number,
    z: number,
    r: number,
    c: number,
    length = r,
    dx = 0,
    dy = 1,
    dz = 0,
  ) {
    if (r <= 0 || mesh.count >= mesh.instanceMatrix.count) return;
    pose.position.set(x, y, z);
    pose.scale.set(r, length, r * 0.86);
    pose.quaternion.setFromUnitVectors(
      up,
      direction.set(dx, dy, dz).normalize(),
    );
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count, pose.matrix);
    mesh.setColorAt(mesh.count++, color.setHex(c));
  }
  return (
    g: Game,
    low: boolean,
    paintGround = true,
    runoff?: ReturnType<typeof teamRunoff>["draw"],
  ) => {
    mesh.count = 0;
    for (const b of g.bs) {
      const both = sweeping(b);
      if (b.dead || !(both || spraying(b))) continue;
      const t = sprayTime(b);
      if (t >= 0 || t <= -1.05) continue;
      for (const rear of both ? [false, true] : [b.act === "Rear blast"]) {
        const m = outlet(b, rear);
        const olive = rear ? 0x784018 : 0x999418;
        const u = Math.min(1, -t),
          drip = (g.t * 2 + b.i * 0.28) % 1;
        drop(m.x, m.y, m.z, 0.14 + 0.23 * (1 - u), olive);
        drop(m.x, m.y - drip * 0.35, m.z, 0.046, foam, 0.35 * drip);
        drop(m.x, m.y - 0.72 * drip, m.z, 0.09, olive, 0.135);
      }
    }
    const last: ((typeof g.spray.packets)[number] | undefined)[] = [];
    for (const q of g.spray.packets) {
      const olive = q.rear ? 0x784018 : g.night ? 0xd4b259 : 0x999418,
        foam = q.rear ? 0xc68538 : g.night ? 0xffefb8 : 0xd3c741,
        sludge = q.rear ? 0x411d0b : g.night ? 0x853411 : 0x68600c;
      const age = g.t - q.born,
        k = q.seed,
        r = q.r * (1 - 0.23 * age);
      const nozzle = 2 * q.owner + Number(q.rear);
      const prev = last[nozzle];
      last[nozzle] = q;
      // Short necks between neighbors stretch and break. Never bridge two heaves.
      if (prev && q.born - prev.born < (q.rear ? 0.026 : 0.058)) {
        const dx = q.x - prev.x,
          dy = q.y - prev.y,
          dz = q.z - prev.z,
          d = Math.hypot(dx, dy, dz);
        if (d < 1.56)
          drop(
            q.x - dx * 0.5,
            q.y - dy * 0.5,
            q.z - dz * 0.5,
            Math.min(r, prev.r) * (1.13 - 0.29 * d),
            olive,
            d * 0.81,
            dx,
            dy,
            dz,
          );
      }
      drop(
        q.x,
        q.y,
        q.z,
        r,
        k % 4 === 0 ? (q.rear ? 0x904719 : 0xab9f18) : olive,
        r * (1.62 + 0.42 * Math.sin(k * 7.7)),
        q.vx,
        q.vy,
        q.vz,
      );
      for (let i = 0; i < (low ? 3 : 6); i++) {
        const n = k * 39.4 + i * 12.97,
          a = n * 4.21,
          u = age * (0.5 + 0.49 * Math.sin(n * 5)),
          w = r * 0.72 + u * (q.rear ? 2.45 : 1.6);
        const x = q.x + Math.sin(a) * w,
          y = q.y + Math.cos(a) * w - u * u * (q.rear ? 5 : 2.7),
          z = q.z + Math.sin(n * 2) * w;
        if (y < 0.03) continue;
        const s = (0.034 + 0.047 * (1 + Math.cos(n * 4))) * (1 - 0.45 * age);
        drop(
          x,
          y,
          z,
          s,
          i === 0 ? foam : i === 1 ? sludge : olive,
          s * (1.3 + Math.abs(Math.sin(k + i)) * 1.6),
          q.vx,
          q.vy - 8 * u,
          q.vz,
        );
      }
    }
    for (const q of last) {
      if (!q || g.t - q.born > (q.rear ? 0.019 : 0.042)) continue;
      const b = g.bs[q.owner];
      if (!(spraying(b) || sweeping(b)) || b.dead) continue;
      const m = outlet(b, q.rear),
        dx = q.x - m.x,
        dy = q.y - m.y,
        dz = q.z - m.z;
      drop(
        m.x + dx * 0.5,
        m.y + dy * 0.5,
        m.z + dz * 0.5,
        q.r * 0.88,
        q.rear ? 0x784018 : olive,
        Math.hypot(dx, dy, dz) * 0.62,
        dx,
        dy,
        dz,
      );
    }
    for (const q of g.spray.contacts) {
      const olive = q.rear ? 0x784018 : g.night ? 0xd4b259 : 0x999418,
        foam = q.rear ? 0xc68538 : g.night ? 0xffefb8 : 0xd3c741,
        sludge = q.rear ? 0x411d0b : g.night ? 0x853411 : 0x68600c;
      const age = g.t - q.time;
      if (q.kind === "player") continue;
      const wall = q.kind === "barn",
        base = q.angle + (wall ? Math.PI : 0);
      if (paintGround && !painted.has(q) && !wall) {
        stain(q.x, q.z, q.rear ? "#522606df" : "#807306cd", 6 + q.r * 16);
        painted.add(q);
      }
      if (wall) {
        const h = Math.min(q.y, age * (1.1 + q.r * 3));
        drop(
          q.x,
          q.y - h * 0.5,
          q.z,
          q.r * 0.48 * (1 - age / 1.3),
          sludge,
          h * 0.5 + 0.09,
        );
      } else {
        drop(
          q.x,
          0.034,
          q.z,
          q.r * (1 + Math.min(0.4, age) * 3) * (1 - age / 1.3),
          olive,
          0.038,
        );
      }
      if (age > 0.62) continue;
      for (let i = 0; i < (low ? 4 : 9); i++) {
        const n = q.seed * 17 + i * 3.76,
          a = base + Math.sin(n) * (wall ? 1.12 : 2.86);
        const speed = 1.6 + 4 * Math.abs(Math.sin(n * 8)),
          vy = 1 + 4 * Math.abs(Math.cos(n * 3));
        const x = q.x + Math.sin(a) * age * speed,
          z = q.z + Math.cos(a) * age * speed;
        const height = q.y + age * (vy - 11 * age);
        const y = height < 0 ? -0.19 * height : height;
        if (height < -1.15) continue;
        const r = (0.04 + 0.095 * Math.abs(Math.cos(n))) * (1 - age / 0.62);
        drop(
          x,
          y,
          z,
          r,
          i % 4 ? olive : foam,
          r * 1.88,
          Math.sin(a) * speed,
          vy - 22 * age,
          Math.cos(a) * speed,
        );
      }
    }
    runoff?.(g.t, drop);
    uploadInstances(mesh);
  };
}
