import * as T from "three";
import { hazeBatch } from "./breath";
import { blast, rollPose } from "./roll";
import type { Boss } from "./sim";

const { smoothstep, lerp } = T.MathUtils;

// Each stream follows a fixed path from the yard into the spinning body.
// A bright tip pulls a thin, fading ribbon of dust behind it.
export function suctionView(scene: T.Scene, cam: T.Camera) {
  const streams = 44,
    samples = 10;
  const { smoke, geo, vertices, rgba } = hazeBatch(
    scene,
    streams * (samples + 1),
    "Roll suction",
  );
  const point = new T.Vector3(),
    tangent = new T.Vector3();
  const right = new T.Vector3(),
    up = new T.Vector3();
  const along = new T.Vector3(),
    across = new T.Vector3();
  let count = 0;
  function wisp(length: number, width: number, alpha: number) {
    // Stretch each wisp along the flow as seen from this camera.
    const theta = Math.atan2(tangent.dot(up), tangent.dot(right));
    const c = Math.cos(theta),
      s = Math.sin(theta);
    along
      .copy(right)
      .multiplyScalar(c)
      .addScaledVector(up, s)
      .multiplyScalar(length);
    across
      .copy(up)
      .multiplyScalar(c)
      .addScaledVector(right, -s)
      .multiplyScalar(width);
    for (let v = 0; v < 4; v++) {
      const a = v === 1 || v === 2 ? 1 : -1;
      const d = v < 2 ? -1 : 1;
      vertices.setXYZ(
        count,
        point.x + a * along.x + d * across.x,
        point.y + a * along.y + d * across.y,
        point.z + a * along.z + d * across.z,
      );
      rgba.setXYZW(count++, 1, 0.94, 0.82, alpha);
    }
  }

  return (b: Boss | undefined, reduced: boolean) => {
    smoke.visible = !!b;
    if (!b) return;
    const { x: centerX, z: centerZ, time: t } = b;
    const strength = smoothstep(t, -0.75, blast.pullTime);
    const fade =
      (0.32 + 0.68 * smoothstep(t, -1.15, 0.15)) *
      (1 - smoothstep(t, blast.pullTime - 0.12, blast.pullTime));
    const clock = t + 0.084 * t * t;
    const { direction, drop } = rollPose(b);
    const sin = Math.sin(b.face),
      cos = Math.cos(b.face);
    right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    count = 0;
    for (let i = 0; i < streams; i++) {
      const seed = i * 2.4;
      const side = i % 2 ? 1 : -1;
      const reach = 9 + 4 * Math.cos(seed);
      const low = i >= 36;
      const depth = low
        ? 12 + 5 * Math.sin(seed)
        : 1 + 11 * Math.sin(seed * 3.6);
      const endZ = low ? 1.6 : 2.8 * Math.cos(seed * 4.1);
      const height = low
        ? 0.18
        : i % 3
          ? 0.25 + 0.5 * (1 + Math.cos(seed * 2))
          : 5 + 2.8 * Math.sin(seed * 5);
      const curl = side * direction * (0.75 + 0.52 * Math.cos(seed * 7));
      const speed = 0.92 + 0.21 * Math.sin(seed * 3);
      const head = (3 + i * 0.618 + clock * speed) % 1;
      const opacity =
        (reduced ? 0.44 : 0.74 + 0.26 * strength) *
        fade *
        smoothstep(head, 0, 0.25);
      function sample(u: number, out: T.Vector3) {
        const x = side * (0.62 + reach * (1 - u));
        const y = low
          ? height + 1.75 * u ** 4
          : lerp(height, 3.37 - drop, u) + curl * Math.sin(u * Math.PI);
        const z = lerp(depth, endZ, u);
        return out.set(
          centerX + x * cos + z * sin,
          y,
          centerZ - x * sin + z * cos,
        );
      }
      for (let j = 0; j < samples; j++) {
        const tail = j / samples;
        const u = head - tail * 0.25;
        if (u <= 0) break;
        sample(u, point);
        const distance = point.distanceTo(cam.position);
        if (distance < 1.6) continue;
        sample(u + 0.01, tangent).sub(point);
        const alpha =
          opacity * smoothstep(distance, 1.6, 4) * (1 - smoothstep(u, 0.82, 1));
        if (j === 0) wisp(0.52, 0.045, alpha);
        wisp(0.54, 0.068 + 0.17 * tail, alpha * 0.5 * (1 - tail) ** 2);
      }
    }
    geo.setDrawRange(0, (count / 4) * 6);
    vertices.needsUpdate = rgba.needsUpdate = true;
  };
}
