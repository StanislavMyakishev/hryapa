import * as T from "three";
import { bake, cyl, group, orb, shape } from "./shapes";

type Ring = [x: number, y: number, z: number, height: number, depth: number];
const vertical = new T.Vector3(0, 1, 0);

// Elliptical sections turn with the finger as the last joint folds away
// from the camera. The first and last sections close inside the fingertips.
function contour(parent: T.Group, color: number, path: Ring[]) {
  const geo = new T.CylinderGeometry(1, 1, 1, 10, path.length - 1, true);
  const pos = geo.attributes.position;
  const centers = path.map(([x, y, z]) => new T.Vector3(x, y, z));
  centers.forEach((p, i) => {
    const axis = (centers[i + 1] ?? p)
      .clone()
      .sub(centers[i - 1] ?? p)
      .normalize();
    const back = axis.clone().cross(vertical).normalize();
    const up = back.clone().cross(axis);
    const [, , , h, d] = path[i];
    for (let j = 0; j <= 10; j++) {
      const k = i * 11 + j;
      const v = p
        .clone()
        .addScaledVector(up, h * pos.getX(k))
        .addScaledVector(back, d * pos.getZ(k));
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  });
  geo.computeVertexNormals();
  shape(parent, geo, color, 0, 0, 0, 1, 1, 1);
}

function sleeve(hand: T.Group) {
  const arm = group(hand, 37, -14, 0);
  arm.rotation.z = -0.626;
  contour(arm, 0x383437, [
    [6, 0, 0, 9, 8],
    [11, 0, 0, 12, 10],
    [14, 1, 0, 12.6, 11],
    [16, 0, 0, 11.7, 9.5],
    [21, -0.6, 0, 13.7, 12],
    [25, 0, 0, 12.6, 11.2],
    [30, 1, 0, 14.6, 13.4],
    [39, 0, 0, 14.3, 13],
    [54, 0, 1, 16, 14],
    [87, 0, 3, 18, 16],
  ]);
  for (const [x, y, angle] of [
    [15, 2, -0.37],
    [24, -2, 0.28],
    [35, 4, -0.52],
  ]) {
    orb(arm, 0x2d292b, x, y, 9.5, 1.48, 9, 2.2).rotation.z = angle;
  }
  cyl(arm, 0x47332c, 5.3, 0, 0, 10.3, 9.4, 9.3).rotation.z = -Math.PI / 2;
  for (const x of [1.25, 9.4])
    cyl(arm, 0x805644, x, 0, 0, 10.5, 0.82, 9.59).rotation.z = -Math.PI / 2;
  cyl(arm, 0x271f1c, 5.2, 1, 9.3, 2.23, 0.95).rotation.x = Math.PI / 2;
  cyl(arm, 0xb98957, 5.2, 1, 9.9, 1.65, 0.56).rotation.x = Math.PI / 2;
}

export function wipeHand(parent: T.Object3D): T.Group {
  const hand = group(parent);
  const skin = 0xe7a177,
    blush = 0xe19b74,
    crease = 0xb87050,
    nail = 0xffc7a6;
  contour(hand, skin, [
    [13, -7, 0, 6, 2],
    [17, -7, 0, 10.5, 4.7],
    [21, -7.3, 0, 11.1, 5.6],
    [26, -8.6, 0, 10.6, 6.1],
    [31, -10.7, 0, 9.3, 5.8],
    [35, -12.8, 0, 8.2, 5.5],
    [39, -15.3, 0, 8, 5.8],
    [45, -20, 0, 8.7, 6.2],
  ]);

  // The nail and first pad meet the tear at the local origin. The next
  // joint arches over the middle finger, leaving no extended pointing pose.
  contour(hand, 0xedab7e, [
    [0, 0, 0, 0, 0],
    [0.65, 0.35, 0.21, 1.52, 1.36],
    [2.4, 1.08, 0.7, 2.24, 2.1],
    [4.6, 1.89, 1.38, 2.39, 2.64],
    [6.8, 2.34, 1.86, 2.38, 2.53],
    [9.6, 2.49, 2.2, 2.83, 2.92],
    [12, 2.17, 2.06, 2.53, 2.74],
    [17, 0.8, 1.51, 2.93, 3.1],
    [20, 0.26, 1.2, 2.69, 2.51],
  ]);
  const tip = orb(hand, nail, 2.54, 1.03, 2.83, 1.89, 1.33, 0.39);
  tip.rotation.set(0.04, -0.46, 0.36);
  for (const [x, y, z] of [
    [5, 2, 4.1],
    [9, 2.48, 5.1],
    [10.2, 2.51, 5.07],
  ])
    orb(hand, crease, x, y, z, 0.22, 1.39, 0.18).rotation.z = 0.15;

  // Progressively shorten the three folded fingers toward the little finger.
  for (const [x, y, r] of [
    [3.52, -2.62, 2.92],
    [5.49, -7.98, 2.72],
    [9.18, -13.18, 2.47],
  ]) {
    contour(hand, skin, [
      [x + 5, y - 2, -7, 0, 0],
      [x + 3, y - 1.6, -6.34, r * 0.76, r * 0.76],
      [x + 0.1, y - 1.19, -3.47, r * 0.87, r * 0.84],
      [x, y, 1, r, r],
      [x + 2.45, y + 0.6, 2.24, r * 1.03, r * 1.09],
      [x + 6, y + 0.37, 2.58, r * 0.97, r],
      [17, y - 0.45, 2, r * 1.12, r * 1.13],
      [21, y - 0.62, 1, r, r * 0.87],
    ]);
    orb(hand, blush, x + 1.89, y + 0.44, 3.34, 2.35, r * 0.77, 1.5);
    orb(
      hand,
      crease,
      x + 2.55,
      y + 0.33,
      2.2 + r * 1.065,
      0.19,
      r * 0.54,
      0.2,
    ).rotation.z = 0.11;
    orb(hand, blush, 18, y - 0.48, 3.67, 3.91, r * 0.97, 1.8);
  }
  // Opposing thumb tucked behind the curled fingers.
  contour(hand, 0xcf835f, [
    [11.81, -18, -2, 0, 0],
    [13.2, -18.48, -2.36, 2.2, 2.06],
    [16.8, -19.05, -2.67, 2.84, 2.49],
    [21, -18.08, -2.92, 3.29, 3.11],
    [25, -15.87, -2.87, 4.1, 3.96],
    [31, -13.32, -1.47, 5.14, 4.1],
  ]);
  orb(hand, 0xf6b593, 14.61, -18.92, -0.13, 1.94, 1.41, 0.4).rotation.z = -0.17;
  sleeve(hand);
  const mesh = bake(hand);
  mesh.castShadow = mesh.receiveShadow = true;
  return hand;
}
