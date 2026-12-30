import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { grade, grit } from "./retro";

// These pools rewrite the visible prefix on every frame.
export function uploadInstances(mesh: T.InstancedMesh) {
  if (!mesh.count) return;
  for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
    if (!attr) continue;
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, mesh.count * attr.itemSize);
    attr.needsUpdate = true;
  }
}

export const group = (parent: T.Object3D, x = 0, y = 0, z = 0) => {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};
export const baseMaterial = grade(
  new T.MeshStandardMaterial({
    map: grit(),
    flatShading: true,
    vertexColors: true,
    roughness: 0.78,
    side: T.DoubleSide,
  }),
);
const ball = new T.SphereGeometry(1, 9, 7),
  cube = new T.BoxGeometry(),
  tube = new T.CylinderGeometry(1, 1, 1, 12),
  cone = new T.ConeGeometry(1, 1, 12);
export function shape(
  g: T.Object3D,
  geo: T.BufferGeometry,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const m = new T.Mesh(geo, baseMaterial);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  m.userData.c = c;
  g.add(m);
  return m;
}
export const orb = (
  g: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h = w,
  d = w,
) => shape(g, ball, c, x, y, z, w, h, d);
export const box = (
  g: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) => shape(g, cube, c, x, y, z, w, h, d);
export const cyl = (
  g: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d = w,
) => shape(g, tube, c, x, y, z, w, h, d);
export const tip = (
  g: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d = w,
) => shape(g, cone, c, x, y, z, w, h, d);
export function ring(
  g: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  r: number,
  t: number,
) {
  return shape(g, new T.TorusGeometry(r, t, 8, 36), c, x, y, z, 1, 1, 1);
}
export function bake(g: T.Group, material: T.Material = baseMaterial) {
  const arr: T.BufferGeometry[] = [];
  g.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.updateWorldMatrix(true, false);
      const geo = o.geometry
        .clone()
        .applyMatrix4(
          new T.Matrix4().copy(g.matrixWorld).invert().multiply(o.matrixWorld),
        );
      const color = new T.Color(o.userData.c),
        n = geo.attributes.position.count,
        raw = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) color.toArray(raw, i * 3);
      geo.setAttribute("color", new T.BufferAttribute(raw, 3));
      arr.push(geo);
    }
  });
  g.clear();
  const mesh = new T.Mesh(mergeGeometries(arr), material);
  g.add(mesh);
  return mesh;
}
