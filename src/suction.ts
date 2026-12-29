import * as T from "three";
import { blast, rollDirection, rollPose } from "./roll";
import type { Boss } from "./sim";

const { smoothstep, lerp } = T.MathUtils;
const tau = Math.PI * 2;
const streams = 8,
  steps = 56;
// A bright thread and a fine second edge inside a much softer dust trail.
const profile = [-1, -0.75, -0.69, -0.62, -0.31, -0.09, 0.1, 0.24, 0.57, 1];
const density = [0, 0.085, 0.36, 0.09, 0.15, 0.95, 0.86, 0.29, 0.092, 0];

export function suctionView(scene: T.Scene, cam: T.Camera) {
  const size = streams * (steps + 1) * profile.length;
  const vertices = new T.Float32BufferAttribute(new Float32Array(size * 3), 3);
  const rgba = new T.Float32BufferAttribute(new Float32Array(size * 4), 4);
  const geo = new T.BufferGeometry();
  const indices: number[] = [];
  for (let i = 0; i < streams; i++) {
    for (let j = 0; j < steps; j++) {
      const row = (i * (steps + 1) + j) * profile.length;
      for (let k = 1; k < profile.length; k++) {
        const a = row + k,
          b = a + profile.length;
        indices.push(a - 1, a, b - 1, b - 1, a, b);
      }
    }
  }
  geo.setIndex(indices);
  geo.setAttribute("position", vertices);
  geo.setAttribute("color", rgba);
  const wind = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      side: T.DoubleSide,
    }),
  );
  wind.material.forceSinglePass = true;
  wind.frustumCulled = false;
  wind.name = "Roll suction";
  scene.add(wind);
  const point = new T.Vector3(),
    tangent = new T.Vector3(),
    normal = new T.Vector3();
  const eye = new T.Vector3();
  const dust = new T.Color(0xfff3d9),
    amber = new T.Color(0xff7016),
    color = new T.Color();

  return (b: Boss | undefined, reduced: boolean) => {
    wind.visible = !!b;
    if (!b) return;
    const t =
      b.act === "Blast" ? blast.pullTime + blast.windup + b.time : b.time;
    const collapse = smoothstep(
      t,
      blast.pullTime,
      blast.pullTime + blast.windup,
    );
    const strength = smoothstep(t, -1.15, 0.12) * (1 - collapse);
    const hot = smoothstep(t, blast.pullTime - 1.15, blast.pullTime + 0.08);
    const clock = t + 0.072 * t * t;
    const { drop } = rollPose(b);
    const direction = rollDirection(b);
    const height = lerp(3.37 - drop, 0.4, collapse);
    wind.position.set(b.x, 0, b.z);
    wind.rotation.y = b.face;
    eye
      .copy(cam.position)
      .sub(wind.position)
      .applyAxisAngle(T.Object3D.DEFAULT_UP, -b.face);
    let at = 0;
    for (let i = 0; i < streams; i++) {
      const seed = i * 2.4;
      const start = (tau * i) / streams - direction * 0.78 * clock;
      const curl = direction * (3.35 + 0.54 * Math.cos(seed));
      const depth = 1.1 + 3.4 * Math.sin(seed * 3.6);
      const endZ = 2.55 + 1.98 * Math.cos(seed * 4.1);
      const speed = 0.62 + 0.07 * Math.sin(seed * 3);
      const head = (3 + i * 0.618 + clock * speed) % 1;
      // Track gusts along continuous spiral paths. A faint wake remains
      // between gusts, so the vortex never breaks into scattered dots.
      function sample(u: number, out: T.Vector3) {
        const a = start + curl * u * u;
        const radius = (1.14 + 9.8 * (1 - u) ** 1.44) * (1 - 0.83 * collapse);
        const y = Math.sin(a);
        // Compress the lower arc smoothly instead of cutting through the yard.
        const clearance = height - 0.17;
        const rise =
          y < 0 ? clearance * Math.tanh(radius / clearance) : radius * 0.81;
        return out.set(
          radius * Math.cos(a),
          height + y * rise,
          lerp(depth, endZ, u) * (1 - collapse),
        );
      }
      for (let j = 0; j <= steps; j++) {
        const u = j / steps;
        const tail = (1 + head - u) % 1;
        sample(u, point);
        sample(Math.min(1, u + 0.002), tangent).sub(point);
        normal.copy(eye).sub(point).cross(tangent).normalize();
        const taper = 0.35 + 0.65 * Math.sin(Math.PI * u);
        const width = (0.32 + 0.56 * taper) * (1 - 0.42 * u) * (1 - collapse);
        const fade =
          smoothstep(u, 0, 0.22) *
          (1 - smoothstep(u, 0.84, 1)) *
          smoothstep(point.distanceTo(eye), 1.2, 3.8) *
          (0.24 + 0.76 * (1 - tail) ** 1.65 * smoothstep(tail, 0, 0.078));
        const opacity = (reduced ? 0.53 : 1) * strength * fade;
        color.copy(dust).lerp(amber, hot * smoothstep(u, 0.23, 0.69));
        for (let k = 0; k < profile.length; k++) {
          const offset = width * profile[k];
          vertices.setXYZ(
            at,
            point.x + offset * normal.x,
            point.y + offset * normal.y,
            point.z + offset * normal.z,
          );
          rgba.setXYZW(at++, color.r, color.g, color.b, opacity * density[k]);
        }
      }
    }
    vertices.needsUpdate = rgba.needsUpdate = true;
  };
}
