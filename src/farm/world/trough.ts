import { classicFinish } from "./classic-barn";
import * as T from "three";
import { bake, box, group, shape } from "../../render/shapes";

// Both ends and the mash follow the flare of the long boards.
function tapered(top: number, bottom: number, height: number) {
  const geo = new T.BoxGeometry();
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setZ(i, p.getZ(i) * (p.getY(i) > 0 ? top : bottom));
    p.setY(i, p.getY(i) * height);
  }
  geo.computeVertexNormals();
  return geo;
}

export function feedingTrough(parent: T.Group): void {
  const tub = group(parent);
  const end = tapered(1.02, 0.63, 0.63);
  const iron = 0x484441;
  box(tub, 0x513121, 0, 0.19, 0, 4.12, 0.12, 0.69);
  for (const sign of [-1, 1]) {
    box(tub, 0x633f2c, 1.65 * sign, 0.08, 0, 0.26, 0.16, 1.15);
    shape(tub, end, 0x925432, 2.08 * sign, 0.49, 0, 0.14, 1, 1);
    box(tub, 0xc28b58, 2.08 * sign, 0.8, 0, 0.14, 0.035, 1.03);
    const side = group(tub, 0, 0.49, 0.415 * sign);
    side.rotation.x = sign * 0.3;
    box(side, 0x4c2b1d, 0, 0, 0, 4.04, 0.57, 0.069);
    const boards = [0x73432a, 0x98603b, 0xac7245];
    for (let i = 0; i < boards.length; i++) {
      const y = (i - 1) * 0.194;
      box(side, boards[i], 0, y, 0, 4.06, 0.181, 0.096);
      box(side, 0x60351f, i - 1, y + 0.02, 0.049 * sign, 0.68, 0.017, 0.005);
    }
    box(side, 0xd09c66, 0, 0.29, 0, 4.05, 0.039, 0.11);
    for (const x of [-1.65, 1.65]) {
      box(side, iron, x, 0, sign * 0.052, 0.145, 0.6, 0.033);
      box(side, iron, x, 0.297, 0, 0.145, 0.039, 0.138);
      for (const y of [-0.205, 0.205])
        box(side, 0xb7aa8d, x, y, sign * 0.073, 0.062, 0.062, 0.023);
    }
  }

  shape(tub, tapered(0.855, 0.59, 0.42), 0x523023, 0, 0.46, 0, 4.03, 1, 1);
  const scrap = new T.SphereGeometry(1, 6, 3);
  const carrot = new T.CylinderGeometry(0.94, 0.18, 1, 6);
  for (const [x, z] of [
    [-1.42, 0.17],
    [0.83, -0.15],
  ]) {
    shape(tub, scrap, 0xcbac75, x, 0.665, z, 0.15, 0.14, 0.14);
    shape(
      tub,
      scrap,
      0x778140,
      x + 0.07,
      0.79,
      z,
      0.14,
      0.04,
      0.08,
    ).rotation.z = 0.32;
  }
  for (const [x, z, angle] of [
    [-0.42, -0.11, 0.55],
    [1.32, 0.14, -0.96],
  ]) {
    shape(tub, carrot, 0xdc6525, x, 0.675, z, 0.1, 0.48, 0.1).rotation.set(
      0,
      angle,
      1.45,
      "YXZ",
    );
  }
  // Short broken highlights on the wet surface.
  for (let i = 0; i < 13; i++) {
    const z = Math.sin(i * 7.2) * 0.31;
    box(
      tub,
      i % 3 ? 0x885940 : 0xb28e6c,
      (i - 6) * 0.29,
      0.672,
      z,
      0.14,
      0.006,
      0.032,
    );
  }
  bake(tub, classicFinish("rails"));
}
