import * as T from "three";
import { bake, box, cyl, group, orb, shape } from "../src/render/shapes";

type Station = [x: number, y: number, z: number, width: number, depth: number];
const lateral = new T.Vector3(1, 0, 0);

// Rings follow each joint through the bend, keeping their wide axis across the fingers.
function section(root: T.Group, color: number, path: Station[]) {
  const geo = new T.CylinderGeometry(1, 1, 1, 10, path.length - 1, true);
  const pos = geo.attributes.position;
  const centers = path.map(([x, y, z]) => new T.Vector3(x, y, z));
  centers.forEach((p, i) => {
    const dir = (centers[i + 1] ?? p)
      .clone()
      .sub(centers[i - 1] ?? p)
      .normalize();
    const back = lateral.clone().cross(dir).normalize();
    const across = dir.clone().cross(back);
    const [, , , w, d] = path[i];
    for (let j = 0; j <= 10; j++) {
      const k = (path.length - i - 1) * 11 + j;
      const v = p
        .clone()
        .addScaledVector(across, w * pos.getX(k))
        .addScaledVector(back, d * pos.getZ(k));
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  });
  geo.computeVertexNormals();
  shape(root, geo, color, 0, 0, 0, 1, 1, 1);
}

function stitch(g: T.Group, color: number, r: number, path: T.Vector3Tuple[]) {
  const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
  shape(g, new T.TubeGeometry(curve, 8, r, 5), color, 0, 0, 0, 1, 1, 1);
}

export function glove(parent: T.Object3D, winter: boolean) {
  const hand = group(parent);
  const leather = winter ? 0x304c40 : 0x754533;
  const worn = winter ? 0x506957 : 0x966145;
  const welt = winter ? 0x1d332e : 0x40281f;
  const sleeve = winter ? 0x5c1e28 : 0x2a2a2c;
  const fold = winter ? 0x42161f : 0x1c1c20;

  section(hand, leather, [
    [-10, -28, 20, 14, 9],
    [-7, -21, 17, 14.4, 9.1],
    [-5, -16, 16, 15, 9.8],
    [-3, -9, 14, 18.4, 9.5],
    [-2, -3, 13, 19.1, 8.3],
    [-1, 3, 11, 19.4, 5.9],
    [-1, 6, 10, 17, 3.8],
    [-1, 7, 9, 13, 0.4],
  ]);
  // Pinky to index. The knuckle line climbs to the middle finger.
  for (const [x, h, r] of [
    [-16, 8.3, 4.2],
    [-7, 10, 4.7],
    [2.5, 10.8, 5],
    [12.3, 10, 4.9],
  ]) {
    section(hand, leather, [
      [x - 1, -5, 13, r, 5],
      [x, 2, 12, r, 5.5],
      [x, h - 2, 8, r * 1.04, 5.3],
      [x, h, 3, r, 4.8],
      [x, h - 0.6, -3, r * 0.93, 4.6],
      [x, 5, -8, r, 4],
      [x, -1, -10, r * 0.93, 4.2],
      [x - 1, -7, -7, r * 0.83, 4],
      [x - 1, -9, -3, 1, 1],
    ]);
    const pad = orb(hand, worn, x, h - 4.1, 12.6, r * 0.98, 5.6, 4.35);
    pad.rotation.x = -0.52;
    stitch(hand, welt, 0.57, [
      [x - r * 0.7, h - 8.8, 16.9],
      [x, h - 8, 18],
      [x + r * 0.7, h - 8.8, 16.9],
    ]);
  }
  // Opposing thumb comes up under the right end of the bar.
  section(hand, leather, [
    [2, -20, 17, 8, 7],
    [9, -15, 14.4, 8.5, 7.7],
    [14, -11, 11.8, 7, 6.6],
    [19, -8, 7, 6, 5.9],
    [20, -9, 0, 5.8, 5.3],
    [20, -5, -7, 5.3, 5],
    [20, 1, -9, 4.4, 3.8],
    [19, 4, -9, 1, 1],
  ]);
  stitch(hand, welt, 0.89, [
    [4, -16, 24],
    [9, -10, 21],
    [14, -6, 16],
    [17, -3, 10],
  ]);
  for (const x of [-11, -3, 5]) {
    const u = x / 11;
    stitch(hand, worn, 0.84, [
      [x - 3, -15, 25 - 2 * u * u],
      [x, -8, 23.5 - u * u],
      [x + 1, -2, 21 - u * u],
    ]);
  }

  const arm = group(hand, -8, -24, 18);
  arm.rotation.z = -0.68;
  cyl(arm, leather, 0, -4, 0, 15, 17, 11.6);
  section(arm, sleeve, [
    [0, -67, 13, 26, 22],
    [0, -46, 10, 24, 20],
    [-1, -34, 8, 22, 18],
    [1, -31, 7, 23, 18],
    [0, -27, 6, 20, 15],
    [-1, -22, 5, 21, 18],
    [0, -16, 4, 19, 15],
    [0, -9, 2, 16, 13],
    [0, -7, 2, 12, 10],
  ]);
  for (const y of [-21, -32]) {
    const wrinkle = orb(arm, fold, 0, y, 14 - y * 0.26, 19, 2.8, 4.1);
    wrinkle.rotation.z = y === -21 ? -0.19 : 0.25;
  }
  const cuff = winter ? 0xcbbfa6 : 0x453731;
  cyl(arm, cuff, 0, -12, 2, 19, 14, 15);
  for (let i = 0; i < 15; i++) {
    const a = (2 * Math.PI * i) / 15;
    if (winter)
      orb(
        arm,
        i % 3 ? 0xe9ddc3 : 0xd9ccb5,
        17 * Math.sin(a),
        -12,
        2 + 13 * Math.cos(a),
        5,
        6.6,
        4.9,
      );
    else
      box(
        arm,
        fold,
        17 * Math.sin(a),
        -12,
        2 + 13 * Math.cos(a),
        3,
        10,
        3,
      ).rotation.y = a;
  }
  // Cinched wrist strap and a worn rectangular brass buckle.
  cyl(arm, welt, 0, -1, 0, 16.9, 8.3, 12.5);
  for (const y of [-4.3, 2.4]) cyl(arm, worn, 0, y, 0, 17, 0.92, 12.8);
  box(arm, leather, -2, -1, 12.6, 18, 5.5, 1.3);
  const clasp = group(arm, 4, -1, 12.8);
  clasp.rotation.y = 0.17;
  for (const s of [-1, 1]) {
    box(clasp, 0xbe8747, 0, s * 3.1, 0, 8.3, 1.45, 1.65);
    box(clasp, 0xd7b16e, s * 3.7, 0, 0, 1.27, 6.4, 1.65);
  }
  box(clasp, 0xb37c43, -1, 0, 0.72, 5.4, 1.38, 1.55);
  const mesh = bake(hand);
  mesh.castShadow = mesh.receiveShadow = true;
  return hand;
}
