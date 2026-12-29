import * as T from "three";

// A bright spine and soft, dusty edges. Keep all ground trails in one draw.
const profile = [-1, -0.37, -0.12, 0.1, 0.34, 1];
const density = [0, 0.19, 0.95, 0.95, 0.19, 0];
const steps = 10;
export const yardStreams = 36,
  footStreams = 10;

export function suctionView(scene: T.Scene, cam: T.Camera) {
  const size = (yardStreams + footStreams) * (steps + 1) * profile.length;
  const vertices = new T.Float32BufferAttribute(new Float32Array(size * 3), 3);
  const rgba = new T.Float32BufferAttribute(new Float32Array(size * 4), 4);
  const geo = new T.BufferGeometry();
  const indices: number[] = [];
  for (let i = 0; i < yardStreams + footStreams; i++) {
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
  const axis = new T.Vector3(),
    normal = new T.Vector3(),
    point = new T.Vector3();
  const dust = new T.Color(0xfff1d3),
    amber = new T.Color(0xff711a),
    color = new T.Color();

  function streak(
    i: number,
    start: T.Vector3,
    end: T.Vector3,
    strength: number,
    heat: number,
  ) {
    wind.visible = true;
    axis.subVectors(end, start);
    normal.subVectors(cam.position, start).cross(axis).normalize();
    let at = i * (steps + 1) * profile.length;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps;
      point.copy(start).addScaledVector(axis, t);
      // The leading end follows the clod. The tail hugs the ground.
      point.y = Math.max(0.055, point.y - 0.19 * t * (1 - t));
      const width = (0.105 + 0.18 * t) * (0.9 + 0.16 * Math.sin(i * 3.1));
      const fade = strength * (1 - t) ** 1.4 * (j === 0 ? 0.56 : 1);
      color.copy(dust).lerp(amber, heat * (1 - t));
      for (let k = 0; k < profile.length; k++) {
        const d = width * profile[k];
        vertices.setXYZ(
          at,
          point.x + d * normal.x,
          point.y + d * normal.y,
          point.z + d * normal.z,
        );
        rgba.setXYZW(at++, color.r, color.g, color.b, fade * density[k]);
      }
    }
    if (i === yardStreams + footStreams - 1)
      vertices.needsUpdate = rgba.needsUpdate = true;
  }
  return { wind, streak };
}
