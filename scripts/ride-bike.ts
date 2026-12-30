import * as T from "three";
import { bake, group, box, cyl, orb, ring, shape } from "../src/render/shapes";
import { grade } from "../src/render/retro";

const steel = 0xb7b8b2,
  chrome = 0xe9efe9,
  iron = 0x4a4741;
const rubber = 0x211e1d,
  brass = 0xb77a34,
  red = 0xab2619;
const disc = new T.CylinderGeometry(1, 1, 1, 32);

function pipe(g: T.Group, c: number, radius: number, path: T.Vector3Tuple[]) {
  const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
  const geo = new T.TubeGeometry(curve, path.length * 3, radius, 10);
  shape(g, geo, c, 0, 0, 0, 1, 1, 1);
}

function dial(
  g: T.Group,
  c: number,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
) {
  shape(g, disc, c, x, y, z, r, h, r).rotation.x = Math.PI / 2;
}

function grip(g: T.Group, m: T.Group, side: number) {
  const u = group(g, 45, 40);
  const a = group(m, 45, 40);
  u.rotation.z = a.rotation.z = 0.13;
  cyl(u, rubber, 0, 0, 0, 5.8, 62).rotation.z = Math.PI / 2;
  for (let x = -29; x < -17; x += 2)
    cyl(u, iron, x, 0, 0, 6.1, 1).rotation.z = Math.PI / 2;
  for (const [x, r, w, color] of [
    [-32, 6.1, 4, steel],
    [-34, 5.1, 2, iron],
    [24, 7.3, 4, brass],
    [40, 6.9, 3, steel],
    [44, 6.1, 2, iron],
  ])
    cyl(a, color, x, 0, 0, r, w).rotation.z = Math.PI / 2;
  pipe(m, steel, 4.7, [
    [74, 44, 0],
    [102, 46, -7],
    [116, 36, -14],
    [134, 22, -18],
    [158, 21, -24],
    [180, 22, -26],
  ]);
  pipe(m, chrome, 1.15, [
    [74, 46, 3],
    [102, 48, -4],
    [116, 39, -11],
    [134, 24, -15],
    [158, 23, -21],
    [180, 24, -23],
  ]);
  pipe(m, iron, 1.45, [
    [74, 42, 4],
    [101, 44, -3],
    [115, 34, -10],
    [133, 20, -14],
    [158, 19, -20],
    [180, 20, -22],
  ]);
  // Brake or clutch lever, pivot, switch housing and wiring.
  pipe(m, steel, 1.85, [
    [73, 47, -10],
    [66, 56, -17],
    [45, 57, -19],
    [21, 52, -18],
    [11, 46, -11],
  ]);
  orb(m, steel, 11, 46, -11, 3.8);
  box(u, 0x353330, 33, 0, 0, 15, 19, 17);
  box(u, rubber, 33, -2, 8, 13, 12, 4);
  box(u, side === 1 ? 0x7d2420 : 0x393e3c, 33, -1, 11, 9, 6, 4).rotation.x =
    0.25;
  box(a, steel, 33, 8, 5, 13, 3, 10);
  dial(a, iron, 32, 8, 11, 2.4, 1.3);
  box(a, chrome, 32, 8, 11.8, 2.8, 0.7, 0.5).rotation.z = 0.62;
  pipe(g, rubber, 1.23, [
    [78, 48, -12],
    [101, 57, -18],
    [137, 44, -26],
    [163, 23, -30],
  ]);
  pipe(g, 0x343030, 1.53, [
    [77, 34, -8],
    [89, 13, -13],
    [130, 8, -27],
    [155, 15, -26],
  ]);
  pipe(m, steel, 1.7, [
    [78, 49, -7],
    [73, 57, -9],
    [43, 75, -10],
  ]);
  pipe(g, rubber, 2.65, [
    [77, 48, -7],
    [74, 56, -9],
    [68, 61, -10],
  ]);
  const housing = group(m, 36, 79, -10);
  housing.scale.y = 0.85;
  dial(housing, iron, 0, -1, 0, 17.4, 5);
  ring(housing, steel, 0, 0, 3, 15.1, 2.1);
  dial(housing, rubber, 0, 0, 3.4, 14.4, 1);
  dial(housing, 0x818b88, 0, 0, 4.3, 13, 1);
}

function instruments(g: T.Group, m: T.Group) {
  const panel = group(m, 180, 35);
  orb(panel, iron, 0, -10, -11, 47, 14, 9);
  for (const s of [-1, 1]) {
    const x = 32 * s;
    dial(panel, rubber, x, -6, -3, 11.6, 11);
    ring(panel, steel, x, -6, 4, 10.3, 1.4);
    dial(panel, 0x181b1a, x, -6, 5, 9.3, 1);
    for (let i = -3; i <= 3; i++) {
      const tick = group(panel, x, -6, 6);
      tick.rotation.z = i * 0.42;
      box(tick, i === -3 ? red : 0xe1d4b8, 0, 7, 0, 1, 2, 0.8);
    }
    const pointer = group(panel, x, -6, 7);
    pointer.rotation.z = s * 0.48;
    box(pointer, 0xd3652e, 0, 2.4, 0, 1, 7, 0.6);
    orb(panel, brass, x, -6, 7.8, 1.5);
    box(panel, s < 0 ? 0x477556 : 0xbd832d, x, -11, 7, 5.3, 1.5, 1);
    dial(panel, iron, x, -17, -5, 2.8, 5);
    box(panel, chrome, x, -17, -1, 3.7, 1, 1).rotation.z = -0.42 * s;
  }
  dial(panel, iron, 0, 0, -5, 23, 17);
  ring(panel, chrome, 0, 0, 4, 21.4, 2.2);
  ring(panel, rubber, 0, 0, 5, 19.5, 1);
  dial(panel, 0x2d302a, 0, 0, 5, 19, 0.7);
  for (let i = 0; i < 25; i++) {
    const tick = group(g, 180, 35, 6);
    tick.rotation.z = 2.25 - (i * 4.5) / 24;
    box(
      tick,
      i > 20 ? 0xb54b30 : 0xf9eccb,
      0,
      17,
      0,
      0.81,
      i % 4 ? 1.9 : 3.3,
      0.5,
    );
  }
  box(g, 0x161410, 180, 24.5, 6, 13, 4, 1);
  for (let i = 0; i < 5; i++)
    box(
      g,
      i === 4 ? 0xb4542a : 0xc2b385,
      175 + i * 2.5,
      24.5,
      7,
      1.6,
      2.8,
      0.5,
    );
}

export function handlebars(root: T.Group) {
  const matte = group(root),
    metal = group(root);
  for (const s of [-1, 1]) {
    const x = s === -1 ? 0 : 360;
    const gripBase = group(matte, x),
      trim = group(metal, x);
    gripBase.scale.x = trim.scale.x = -s;
    grip(gripBase, trim, s);
  }
  // Tank, twin pinstripes and knurled filler cap.
  const tank = group(matte, 180, -21, -4);
  shape(tank, new T.SphereGeometry(1, 28, 12), red, 0, 0, 0, 71, 37, 29);
  for (const s of [-1, 1]) {
    pipe(tank, brass, 2.35, [
      [28 * s, 12, 1],
      [48 * s, 9, 4],
      [56 * s, 3, 7],
      [64 * s, -12, 8],
    ]);
    pipe(tank, 0xe9d5a5, 1.02, [
      [27 * s, 12, 4],
      [47 * s, 9, 7],
      [55 * s, 3, 10],
      [63 * s, -12, 11],
    ]);
  }
  const cap = group(metal, 180, 2, 23);
  cap.scale.y = 0.46;
  dial(cap, iron, 0, 0, 0, 20, 3);
  ring(cap, steel, 0, 0, 3, 17, 2);
  dial(cap, iron, 0, 0, 4, 15, 1);
  for (let i = 0; i < 12; i++) {
    const pin = group(cap, 0, 0, 5);
    pin.rotation.z = (i * Math.PI) / 6;
    orb(pin, chrome, 0, 12, 0, 1.28);
  }
  orb(cap, brass, 0, 0, 7, 7, 6, 2);
  for (const s of [-1, 1]) orb(cap, rubber, s * 2.7, 0, 9, 1.3, 2.6, 0.5);
  instruments(matte, metal);
  bake(matte);
  bake(
    metal,
    grade(
      new T.MeshStandardMaterial({
        vertexColors: true,
        metalness: 0.18,
        roughness: 0.36,
        flatShading: true,
        side: T.DoubleSide,
      }),
    ),
  );
}
