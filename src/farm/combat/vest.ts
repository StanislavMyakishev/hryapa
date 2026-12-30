import * as T from "three";
import { surface } from "../../render/retro";
import { bake, box, shape } from "../../render/shapes";

function nameTape() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#101419";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#788187";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.strokeRect(4, 4, 504, 104);
  ctx.setLineDash([]);
  ctx.font = "900 92px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = ctx.strokeStyle = "#fff9e6";
  ctx.lineWidth = 3;
  ctx.strokeText("BULLETPROOF", 256, 89, 478);
  ctx.fillText("BULLETPROOF", 256, 89, 478);
  const map = surface(new T.CanvasTexture(canvas));
  map.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(
    new T.PlaneGeometry(3.92, 0.9),
    new T.MeshBasicMaterial({ map }),
  );
}

// Inner and outer edges of one strap, from the chest buckle over the
// outstretched foreleg to the back buckle, in the upright pig's frame.
const shoulder = [
  [1, 0.48, 1.92, 1.65, 0.48, 1.92],
  [1, 0.77, 1.92, 1.65, 0.77, 1.92],
  [1.04, 1.12, 1.72, 1.75, 1.08, 1.49],
  [1.18, 1.64, 1.61, 1.98, 1.5, 1.24],
  [1.43, 2.17, 1.43, 2.32, 1.93, 0.99],
  [1.77, 2.57, 1.03, 2.59, 2.24, 0.7],
  [1.93, 2.76, 0.37, 2.72, 2.37, 0.32],
  [1.97, 2.79, -0.07, 2.74, 2.4, -0.12],
  [1.89, 2.71, -0.61, 2.68, 2.32, -0.53],
  [1.69, 2.45, -1.11, 2.42, 2.02, -0.95],
  [1.41, 2.03, -1.58, 2.11, 1.66, -1.29],
  [1.15, 1.5, -1.88, 1.85, 1.28, -1.62],
  [1.02, 1.09, -2.06, 1.69, 1.04, -1.96],
  [1, 0.77, -2.36, 1.65, 0.77, -2.36],
  [1, 0.48, -2.36, 1.65, 0.48, -2.36],
].map(([x, y, z, a, b, c]) => ({
  inner: new T.Vector3(x, y, z),
  outer: new T.Vector3(a, b, c),
}));

function strap(width: number, depth: number, lift: number) {
  const steps = shoulder.length - 1;
  const geo = new T.BoxGeometry(1, 1, 1, 1, steps, 1);
  const p = geo.getAttribute("position");
  const v = new T.Vector3(),
    normal = new T.Vector3(),
    along = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    const j = Math.round((p.getY(i) + 0.5) * steps);
    const { inner, outer } = shoulder[j];
    along.subVectors(
      shoulder[Math.min(j + 1, steps)].inner,
      shoulder[Math.max(j - 1, 0)].inner,
    );
    normal.subVectors(outer, inner).cross(along).normalize();
    v.lerpVectors(inner, outer, 0.5 + p.getX(i) * width);
    v.addScaledVector(normal, lift + depth * p.getZ(i));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Both plates, shoulder straps and waistband follow the pig's pitching torso.
// In the upright frame +Z faces the belly and +Y points up toward the snout.
export function bulletproofVest() {
  const vest = new T.Group();
  vest.name = "Bulletproof vest";
  vest.rotation.x = Math.PI / 2;
  const cloth = 0x303b49,
    trim = 0x151c26,
    webbing = 0x54606b,
    brass = 0xecad4b;
  const wrap = new T.CylinderGeometry(1, 1, 1, 16);
  const p = wrap.getAttribute("position");
  const flatten = (v: number) => Math.sign(v) * Math.sqrt(Math.abs(v));
  for (let i = 0; i < p.count; i++) {
    p.setX(i, flatten(p.getX(i)));
    p.setZ(i, flatten(p.getZ(i)));
  }
  wrap.computeVertexNormals();
  shape(vest, wrap, cloth, 0, -0.75, -0.22, 2.45, 2.24, 2.03);
  for (const y of [-1.77, -1.14, -0.52, 0.16])
    shape(vest, wrap, trim, 0, y, -0.22, 2.5, 0.22, 2.08);
  const pad = strap(1, 0.23, 0);
  const band = strap(0.65, 0.07, 0.13);
  for (const side of [-1, 1]) {
    shape(vest, pad, trim, 0, 0, 0, side, 1, 1);
    shape(vest, band, webbing, 0, 0, 0, side, 1, 1);
    box(vest, webbing, side * 2.49, -0.87, -0.22, 0.14, 0.8, 0.68);
    box(vest, trim, side * 2.57, -0.87, -0.22, 0.08, 0.46, 0.42);
  }
  for (const side of [-1, 1]) {
    const z = (d: number) => -0.22 + side * d;
    box(vest, trim, 0, -0.56, z(1.99), 4.12, 2.47, 0.48);
    box(vest, cloth, 0, -0.56, z(2.22), 3.99, 2.33, 0.11);
    for (const x of [-1.32, 1.32]) {
      box(vest, trim, x, 0.63, z(2.26), 0.65, 0.36, 0.13);
      box(vest, brass, x, 0.64, z(2.34), 0.43, 0.09, 0.04);
    }
    for (const x of [-1.41, -0.47, 0.47, 1.41]) {
      box(vest, trim, x, -1.33, z(2.33), 0.86, 0.68, 0.21);
      box(vest, webbing, x, -1.16, z(2.45), 0.85, 0.31, 0.1);
      box(vest, trim, x, -1.28, z(2.51), 0.21, 0.32, 0.06);
    }
  }
  bake(vest);
  const front = nameTape(),
    back = front.clone();
  front.position.set(0, -0.32, 2.07);
  back.position.set(0, -0.32, -2.51);
  back.rotation.y = Math.PI;
  vest.add(front, back);
  return vest;
}
