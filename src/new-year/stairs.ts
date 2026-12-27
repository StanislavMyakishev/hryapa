import * as T from "three";
import { bake, box, group, orb, tip } from "../shapes";
import { barn, local, world } from "../yard";
import { type Encounter, descentDuration } from "./encounter";

// Keep the reveal outside the gate until the player crosses it.
export function revealMouth(
  camera: T.PerspectiveCamera,
  time: number,
  reduced: boolean,
) {
  const u = reduced ? 0.52 : T.MathUtils.smootherstep(time, 0, 4.3);
  const pos = world(1.6 * (1 - u), 23 - 6 * u);
  camera.position.set(pos.x, 3.3 - u, pos.z);
  camera.fov = 65;
  camera.lookAt(barn.x, 5 - u, barn.z);
}
export function stairwell() {
  const scene = new T.Scene();
  scene.background = new T.Color(0x250009);
  scene.fog = new T.FogExp2(0x620d09, 0.082);
  const portal = new T.Scene();
  const gate = group(portal, barn.x, 0, barn.z);
  gate.rotation.y = barn.yaw;
  const frame = group(gate, 0, 0, barn.h - 0.34);
  box(frame, 0x21040a, 0, 2.9, -1, 7, 6, 0.22);
  for (let i = 0; i < 10; i++)
    box(frame, 0xff5923, 0, 0.1 + i * 0.086, -0.84, 6 - i * 0.43, 0.05, 0.06);
  for (const x of [-3, 3]) box(frame, 0xff9233, x, 2.7, -0.81, 0.1, 5.4, 0.15);
  bake(frame, new T.MeshBasicMaterial({ vertexColors: true }));
  const tunnel = group(scene),
    lights = group(scene);
  for (let i = 0; i < 42; i++) {
    const y = -i * 0.29,
      z = -i * 0.62;
    box(tunnel, i % 2 ? 0x52363a : 0x432832, 0, y - 0.2, z, 5.5, 0.4, 0.65);
    box(tunnel, 0xd18c60, 0, y, z + 0.27, 5.5, 0.025, 0.06);
    box(tunnel, 0x8e161c, 0, y + 0.004, z, 1.9, 0.024, 0.64);
    for (const s of [-1, 1]) {
      box(tunnel, 0x3c2025, s * 3.1, y + 2, z, 1, 7, 0.66);
      if (i % 4 === 0) {
        box(tunnel, 0x82453c, s * 2.52, y + 2, z, 0.33, 5, 0.36);
        tip(
          tunnel,
          0xe3b678,
          s * 1.93,
          y + 3.68,
          z,
          0.21,
          2.6,
          0.33,
        ).rotation.z = s * 0.63;
        orb(
          lights,
          i < 14 ? (i % 8 ? 0xffcd48 : 0x45ffab) : 0xff3814,
          s * 2.26,
          y + 1.6,
          z,
          0.11,
        );
      }
    }
    box(tunnel, 0x41202a, 0, y + 4.8, z, 6, 0.8, 0.67);
  }
  bake(tunnel);
  bake(lights, new T.MeshBasicMaterial({ vertexColors: true }));
  const torch = new T.PointLight(0xff7339, 24, 12);
  scene.add(torch, new T.AmbientLight(0xff8877, 0.74));
  return {
    portal(r: T.WebGLRenderer, c: T.Camera) {
      r.autoClear = false;
      r.render(portal, c);
      r.autoClear = true;
    },
    draw(
      r: T.WebGLRenderer,
      c: T.PerspectiveCamera,
      n: Encounter,
      reduced: boolean,
    ) {
      const u = Math.min(1, n.descent / descentDuration);
      const step = u * 32;
      const entry = n.entry!;
      const lateral = local(entry).x;
      const start = 1 - T.MathUtils.smoothstep(u, 0, 0.18);
      c.position.set(
        T.MathUtils.clamp(lateral, -2, 2) * start,
        1.72 - step * 0.29 + (reduced ? 0 : 0.044 * Math.cos(step * Math.PI)),
        0.25 - step * 0.62,
      );
      const yaw = -entry.yaw - barn.yaw;
      const heading = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      c.rotation.set(
        -0.38 +
          start * (entry.pitch + 0.38) +
          (reduced ? 0 : 0.045 * Math.sin(10 * u)),
        start * T.MathUtils.clamp(heading, -0.65, 0.65),
        0,
        "YXZ",
      );
      torch.position.copy(c.position);
      torch.position.z -= 1.4;
      torch.intensity = 25 * (1 - u * 0.6);
      c.fov = 67;
      c.updateProjectionMatrix();
      // The weapon scene owns the camera, so drawing this scene cannot update it.
      c.updateWorldMatrix(true, false);
      r.render(scene, c);
    },
  };
}
