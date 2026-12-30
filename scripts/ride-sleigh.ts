import * as T from "three";
import { bake, box, cyl, group, orb, ring, shape } from "../src/render/shapes";

const wine = 0x68141b,
  fir = 0x10483b,
  snow = 0xc3d0d5;
const brass = 0x96531f,
  gold = 0xd69539,
  rim = 0xe9bb72,
  iron = 0x372427;
const sides = [-1, 1];
const top = (u: number) => 30 + 27 * (u / 180) ** 2;
const face = (u: number) => -25 + 5 * (u / 180) ** 2;

function pipe(g: T.Group, color: number, radius: number, path: T.Vector3[]) {
  const curve = new T.CatmullRomCurve3(path);
  const geo = new T.TubeGeometry(curve, path.length * 3, radius, 8);
  shape(g, geo, color, 0, 0, 0, 1, 1, 1);
}

function coach(wood: T.Group, metal: T.Group) {
  // Bend the planking and its rolled brass lip around the same profile.
  const panel = new T.BoxGeometry(1, 1, 1, 48);
  const p = panel.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 372;
    p.setXYZ(
      i,
      180 + u,
      p.getY(i) > 0 ? top(u) - 3 : -8,
      face(u) + 7 * (p.getZ(i) - 0.5),
    );
  }
  panel.computeVertexNormals();
  shape(wood, panel, 0xa62b20, 0, 0, 0, 1, 1, 1);
  for (const [dy, dz, r, color] of [
    [-5, -0.8, 3.8, wine],
    [-3.5, 0, 3.5, brass],
    [-2.4, 0.45, 2.7, gold],
    [-1.6, 2.7, 0.66, rim],
    [-10, 0.1, 0.84, gold],
    [-26, 0.35, 1.8, wine],
  ]) {
    const path = Array.from({ length: 17 }, (_, i) => {
      const u = 23.2 * (i - 8);
      return new T.Vector3(180 + u, top(u) + dy, face(u) + dz);
    });
    pipe(metal, color, r, path);
  }
  // Worn streaks in the lacquer follow the grain, never crossing the banding.
  for (let i = 0; i < 93; i++) {
    const u = ((i * 109) % 371) - 185;
    const y = top(u) - 12 - ((i * 31) % 37);
    if (y < 0) continue;
    const cut = box(
      wood,
      i % 3 ? 0x84221c : 0xbf4b28,
      180 + u,
      y,
      face(u),
      3 + (i % 14),
      0.8,
      0.63,
    );
    cut.rotation.set(0, -u / 3240, u / 600);
  }
  for (const u of [
    -177, -158, -144, -101, -85, -19, 8, 66, 79, 141, 161, 182,
  ]) {
    const cap = orb(
      wood,
      snow,
      180 + u,
      top(u) - 0.6,
      face(u),
      10 + (u % 4),
      2.1 + Math.cos(u),
      3.2,
    );
    cap.rotation.z = u / 600;
  }
}

// Stepped hexagonal glass, folded metalwork and the green enamel roof.
function lantern(metal: T.Group, glass: T.Group, x: number) {
  const post = group(metal, x, 60, -17);
  const lamp = group(glass, x, 60, -17);
  function band(
    g: T.Group,
    color: number,
    y: number,
    r: number,
    h: number,
    upper = r,
  ) {
    const geo = new T.CylinderGeometry(upper, r, h, 6, 1, false, Math.PI / 6);
    shape(g, geo, color, 0, y, 0, 1, 1, 1);
  }
  band(post, brass, -30, 5, 23);
  band(post, iron, -41, 7.5, 3.5);
  band(post, gold, -39, 6, 1.7);
  band(post, iron, -26, 7, 5);
  band(post, gold, -23, 8, 2);
  band(post, fir, -19, 7, 7, 11);
  band(post, brass, -15, 13, 3, 14);
  band(post, gold, -13, 14, 2);
  band(post, iron, -11.5, 12, 1);
  band(lamp, 0xe68c2b, -8, 10.6, 6);
  band(lamp, 0xffe6a1, 0, 10.6, 10);
  band(lamp, 0xffbf55, 8, 10.6, 6);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * Math.PI) / 3;
    cyl(post, iron, 11 * Math.sin(a), 0, 11 * Math.cos(a), 1.13, 23);
  }
  band(post, brass, 12, 13, 2);
  band(post, gold, 13.5, 15, 1.5);
  band(post, fir, 17.5, 15, 7, 6);
  band(post, snow, 21, 7.6, 2.5, 5.2);
  orb(post, gold, 0, 24.2, 0, 3.9);
  orb(post, rim, 0, -26, 6.4, 1.6);
}

function badge(metal: T.Group) {
  const seal = group(metal, 180, 15.5, -20.5);
  for (const [z, r, color] of [
    [0, 20, wine],
    [1.8, 18.6, brass],
    [3.1, 16.3, fir],
  ]) {
    const geo = new T.CylinderGeometry(1, 1, 3, 24);
    shape(seal, geo, color, 0, 0, z, r, 1, r).rotation.x = Math.PI / 2;
  }
  ring(seal, gold, 0, 0, 4, 17, 1.6);
  for (let i = 0; i < 6; i++) {
    const spoke = group(seal, 0, 0, 5);
    spoke.rotation.z = (i * Math.PI) / 3;
    box(spoke, rim, 0, 8, 0, 2, 12.5, 1.8);
    for (const s of sides)
      box(spoke, rim, 2.1 * s, 10, 0, 1.6, 6.4, 1.85).rotation.z = -s * 0.79;
    orb(spoke, brass, 7.7, 11, 0, 1.15);
  }
  orb(seal, brass, 0, 0, 6, 7.4, 5.6, 2.8);
  orb(seal, gold, 0, 0, 7, 6.6, 4.7, 2.4);
  for (const s of sides) orb(seal, iron, s * 2.6, 0, 9.1, 1.15, 2.1, 0.55);
}

function rein(metal: T.Group, leather: T.Group, side: number) {
  const x = 180 + 48 * side;
  box(metal, brass, x, 25, -23, 7.6, 15, 4.5);
  box(metal, gold, x, 29, -21, 10.4, 4, 4.2);
  orb(metal, iron, x, 21, -20, 1.8);
  ring(metal, gold, x, 38, -22, 7.8, 2.1).rotation.y = side * 0.23;
  // Wrap the folded leather around the eye, then run it behind the palm.
  const loop = ring(leather, 0x2d201d, x + side * 7.7, 38, -23.6, 3.8, 1.6);
  loop.rotation.x = Math.PI / 2;
  loop.scale.z = 2.2;
  const path = [
    [56, 38, -20],
    [62, 42, -16],
    [78, 45, -9],
    [92, 44, -3],
    [104, 37, 0],
    [119, 26, -2],
    [124, 15, -6],
    [118, -9, -9],
  ].map(([u, y, z]) => new T.Vector3(180 + side * u, y, z));
  pipe(leather, 0x231c1d, 3.45, path);
  pipe(
    leather,
    0x604437,
    0.59,
    path.map((p) => p.clone().add(new T.Vector3(0, 1.9, 2.77))),
  );
  const buckle = group(metal, 180 + side * 64, 42.6, -15);
  buckle.rotation.set(0, -side * 0.44, side * 0.24);
  cyl(buckle, brass, 0, 0, 0, 4.16, 5.45).rotation.z = Math.PI / 2;
  orb(buckle, rim, 0, 0, 4, 1.14);
}

export function sleighPanel(root: T.Object3D) {
  const wood = group(root),
    metal = group(root),
    glass = group(root);
  coach(wood, metal);
  badge(metal);
  for (const side of sides) {
    lantern(metal, glass, 180 + side * 142);
    rein(metal, wood, side);
  }
  bake(wood);
  bake(
    metal,
    new T.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      metalness: 0.24,
      roughness: 0.49,
    }),
  );
  bake(glass, new T.MeshBasicMaterial({ vertexColors: true }));
}
