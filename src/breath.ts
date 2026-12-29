import * as T from "three";
import { smoking, type Cigarette } from "./cigarette";

// Rough, translucent wisps with the same nearest-neighbour sampling as the farm.
function haze() {
  const size = 32,
    data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = ((i % size) - 15.5) / 16,
      y = (Math.floor(i / size) - 15.5) / 16;
    const edge =
      0.09 * Math.sin(10 * x + 6 * y) + 0.06 * Math.sin(16 * y - 2 * x);
    const a = Math.max(0, 1 - Math.hypot(x, y) + edge);
    data.set([242, 235, 219, Math.min(255, Math.round(a * 8) * 31)], 4 * i);
  }
  const map = new T.DataTexture(data, size, size);
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}

// Camera-facing puffs share a single indexed mesh and the farm's pixel grain.
export function hazeBatch(parent: T.Object3D, size: number, name: string) {
  const vertices = new T.Float32BufferAttribute(
    new Float32Array(size * 4 * 3),
    3,
  );
  const rgba = new T.Float32BufferAttribute(new Float32Array(size * 4 * 4), 4);
  const geo = new T.BufferGeometry(),
    indices: number[] = [],
    uv: number[] = [];
  for (let i = 0; i < size * 4; i += 4) {
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  geo.setIndex(indices);
  geo.setAttribute("position", vertices);
  geo.setAttribute("color", rgba);
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const smoke = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      map: haze(),
    }),
  );
  smoke.frustumCulled = false;
  smoke.name = name;
  parent.add(smoke);
  return { smoke, geo, vertices, rgba };
}

// One batch for the thin trail off the moving coal, breath and steam.
// Positions are relative to the camera. The trail is sampled on game time.
export function makeBreath(parent: T.Group) {
  const trail = Array.from({ length: 28 }, () => ({
    at: -Infinity,
    point: new T.Vector3(),
  }));
  let next = 0,
    last = -Infinity,
    current: Cigarette | undefined;
  const { smoke, geo, vertices, rgba } = hazeBatch(parent, 64, "Breath");
  let count = 0;
  function cloud(x: number, y: number, z: number, r: number, a: number) {
    if (a <= 0) return;
    const k = 4 * count++;
    vertices.setXYZ(k, x - r, y - r, z);
    vertices.setXYZ(k + 1, x + r, y - r, z);
    vertices.setXYZ(k + 2, x + r, y + r, z);
    vertices.setXYZ(k + 3, x - r, y + r, z);
    for (let i = k; i < k + 4; i++) rgba.setXYZW(i, 0.86, 0.92, 1, a);
  }
  return (
    c: Cigarette,
    t: number,
    end: T.Vector3,
    emitTrail: boolean,
    wet: number,
    reduced: boolean,
  ) => {
    count = 0;
    if (current !== c) {
      for (const p of trail) p.at = -Infinity;
      current = c;
      last = -Infinity;
    }
    const damp = wet < 0.6;
    if (emitTrail && !c.released && t - last >= 0.03) {
      const w = trail[next];
      w.point.copy(end);
      w.at = last = t;
      next = (next + 1) % trail.length;
    }
    for (const { at, point } of trail) {
      const u = (t - at) / 0.86;
      if (u < 0 || u >= 1) continue;
      const bend = reduced ? 0 : Math.sin(7 * u - 4 * at) * 0.043 * u;
      cloud(
        point.x + bend - 0.027 * u,
        point.y + u * 0.247,
        point.z - 0.024 * u,
        0.009 + 0.04 * u,
        (1 - u) * 0.28,
      );
    }
    // A broad stream from the lower lip drifts left of the sight. Longer
    // draws leave more suspended smoke, without covering the reticle.
    const age = damp ? wet : c.exhale;
    if (age < 1.6) {
      const strength = damp
        ? 0.61
        : 0.56 + 0.44 * (c.duration / smoking.maximum);
      for (let i = 0; i < 34; i++) {
        const u = (age - i * (damp ? 0.004 : 0.013)) / (damp ? 0.45 : 1.13);
        if (u <= 0 || u >= 1) continue;
        const r = (0.012 + 0.14 * u) * strength;
        const swirl = reduced ? 0 : Math.sin(3.47 * i + u * 5) * r * 0.69;
        const a = (1 - u) ** 1.4 * (reduced ? 0.085 : 0.19);
        if (damp)
          cloud(end.x + swirl, end.y + 0.16 * u, end.z - 0.03 * u, r, a);
        else
          cloud(
            -0.025 - 0.32 * u + swirl,
            -0.152 + 0.12 * u + 0.25 * u * u + Math.cos(i * 1.8) * r * 0.43,
            -0.19 - 0.53 * u,
            r,
            a,
          );
      }
    }
    smoke.visible = count > 0;
    geo.setDrawRange(0, count * 6);
    vertices.needsUpdate = rgba.needsUpdate = true;
  };
}
