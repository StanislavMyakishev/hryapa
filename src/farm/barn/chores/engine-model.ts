import * as T from "three";
import { bake, box, cyl, group, ring, shape } from "../../../render/shapes";
import { armX, pivotY, studX, studY } from "./bench";

export const ink = 0x242126,
  iron = 0x464750,
  steel = 0xa8afb1,
  bright = 0xe0e7e5,
  brass = 0xcb8136,
  oil = 0x412c1e,
  red = 0xbf3121;
export const sides = [-1, 1];
const tau = 2 * Math.PI;
const round = new T.CylinderGeometry(1, 1, 1, 40);
const hexagon = new T.CylinderGeometry(1, 1, 1, 6);

export function disc(
  g: T.Group,
  color: number,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  hex = false,
) {
  const piece = shape(g, hex ? hexagon : round, color, x, y, z, r, h, r);
  piece.rotation.x = Math.PI / 2;
  return piece;
}
function profile(w: number, h: number, r: number) {
  const s = new T.Shape(),
    a = w / 2,
    b = h / 2;
  s.moveTo(a - r, b);
  s.lineTo(-a + r, b);
  s.lineTo(-a, b - r);
  s.lineTo(-a, -b + r);
  s.lineTo(-a + r, -b);
  s.lineTo(a - r, -b);
  s.lineTo(a, -b + r);
  s.lineTo(a, b - r);
  s.closePath();
  return s;
}
function hole(s: T.Shape, x: number, y: number, r: number) {
  const cut = new T.Path();
  cut.absarc(x, y, r, 0, tau, true);
  s.holes.push(cut);
}
export function extrusion(
  g: T.Group,
  s: T.Shape,
  color: number,
  z: number,
  d: number,
) {
  const geo = new T.ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: false,
    curveSegments: 12,
  });
  // Static batch meshes share an indexed layout with the Three primitives.
  geo.setIndex(
    Array.from({ length: geo.attributes.position.count }, (_, i) => i),
  );
  shape(g, geo, color, 0, 0, z, 1, 1, 1);
}
function flange(
  g: T.Group,
  c: number,
  z: number,
  d: number,
  w: number,
  h: number,
  rim = false,
) {
  const s = profile(w, h, 0.048);
  for (const a of sides)
    for (const b of sides) hole(s, a * studX, b * studY, 0.016);
  if (rim) s.holes.push(profile(0.328, 0.245, 0.036));
  extrusion(g, s, c, z, d);
}

export function casting(parent: T.Group) {
  const block = group(parent);
  flange(block, iron, -0.109, 0.109, 0.436, 0.37);
  for (let i = 0; i < 5; i++) {
    const z = -0.104 + i * 0.022;
    flange(block, 0x596068, z, 0.012, 0.505, 0.396);
    flange(block, steel, z + 0.009, 0.005, 0.506, 0.397);
  }
  flange(block, steel, -0.004, 0.023, 0.468, 0.39, true);
  flange(block, bright, 0.019, 0.003, 0.47, 0.392, true);
  for (const sign of sides) {
    const x = armX * sign;
    disc(block, iron, x, 0, 0.002, 0.057, 0.009);
    disc(block, brass, x, 0, 0.012, 0.028, 0.021);
    disc(block, ink, x, 0, 0.023, 0.014, 0.003);
    box(block, steel, x, pivotY, 0.027, 0.069, 0.063, 0.054);
    disc(block, ink, x, pivotY, 0.055, 0.015, 0.002);
    for (const j of sides) {
      disc(block, ink, sign * studX, j * studY, -0.027, 0.015, 0.007);
      disc(block, iron, sign * 0.055, j * 0.093, 0.003, 0.016, 0.009);
      disc(block, ink, sign * 0.055, j * 0.093, 0.009, 0.011, 0.005);
    }
    const exhaust = group(block, sign * 0.249, -0.012, -0.055);
    exhaust.rotation.y = (sign * Math.PI) / 2;
    disc(exhaust, iron, 0, 0, 0, 0.069, 0.034);
    disc(exhaust, steel, 0, 0, 0.02, 0.066, 0.011);
    disc(exhaust, ink, 0, 0, 0.026, 0.051, 0.004);
    ring(exhaust, brass, 0, 0, 0.029, 0.049, 0.003);
    for (const side of sides)
      disc(exhaust, iron, 0, side * 0.081, 0.032, 0.009, 0.056);
  }
  // The head is a single rigid body. The ports and guides line up on both faces.
  const face = group(block);
  face.rotation.x = Math.PI;
  const s = profile(0.469, 0.38, 0.056);
  for (const i of sides) {
    for (const j of sides) hole(s, i * studX, j * studY, 0.016);
    hole(s, i * armX, 0, i === 1 ? 0.087 : 0.101);
  }
  extrusion(face, s, steel, 0.108, 0.019);
  for (const i of sides) {
    const r = i === 1 ? 0.081 : 0.095;
    const x = i * armX;
    disc(face, ink, x, 0, 0.11, r + 0.008, 0.009);
    ring(face, iron, x, 0, 0.123, r + 0.003, 0.01);
    ring(face, 0x827a6a, x, 0, 0.128, r - 0.002, 0.004);
    for (const j of sides) {
      ring(face, bright, i * studX, j * studY, 0.127, 0.019, 0.002);
      disc(face, ink, i * 0.09, j * 0.127, 0.128, 0.012, 0.003);
    }
  }
  disc(face, iron, 0, 0.078, 0.128, 0.026, 0.006, true);
  disc(face, 0xe9d2ab, 0, 0.078, 0.133, 0.015, 0.007);
  box(face, ink, 0, 0.078, 0.139, 0.01, 0.023, 0.006);
  disc(face, iron, -armX, 0, 0.135, 0.092, 0.009);
  disc(face, 0x655a51, -armX, 0, 0.14, 0.082, 0.005);
  ring(face, steel, -armX, 0, 0.141, 0.088, 0.003);
  disc(block, steel, -armX, 0, 0.044, 0.011, 0.082);
  bake(block);
}
export function lid(parent: T.Group) {
  const g = group(parent);
  flange(g, iron, -0.045, 0.01, 0.465, 0.381);
  flange(g, steel, -0.035, 0.03, 0.47, 0.389);
  flange(g, bright, -0.005, 0.007, 0.461, 0.376);
  extrusion(g, profile(0.329, 0.271, 0.049), 0x6a737d, 0, 0.019);
  extrusion(g, profile(0.311, 0.26, 0.043), iron, 0.018, 0.01);
  for (let i = -3; i <= 3; i++) {
    const width = 0.309 - 0.012 * Math.abs(i) ** 2;
    box(g, steel, 0, i * 0.033, 0.037, width, 0.018, 0.023);
    box(g, bright, 0, i * 0.033 + 0.004, 0.049, width, 0.005, 0.002);
  }
  disc(g, ink, 0, 0, 0.055, 0.076, 0.016);
  ring(g, brass, 0, 0, 0.064, 0.069, 0.005);
  for (const side of sides) {
    box(g, 0xffb549, side * 0.018, 0, 0.066, 0.018, 0.08, 0.004).rotation.z =
      -side * 0.45;
    for (const b of sides)
      ring(g, iron, side * studX, b * studY, 0.004, 0.026, 0.005);
  }
  bake(g);
  return g;
}

export function rockerShaft(parent: T.Group) {
  const g = group(parent);
  cyl(g, iron, 0, 0, -0.005, 0.022, 0.325).rotation.z = Math.PI / 2;
  for (const s of sides) {
    const x = s * armX;
    box(g, steel, x, 0, 0, 0.071, 0.061, 0.044);
    cyl(g, brass, x - s * 0.049, 0, 0, 0.028, 0.026).rotation.z = Math.PI / 2;
    box(
      g,
      0x8c9498,
      x - s * 0.016,
      -0.032,
      0.006,
      0.035,
      0.154,
      0.034,
    ).rotation.z = -s * 0.22;
    disc(g, bright, x, 0, 0.023, 0.026, 0.009);
    disc(g, ink, x, 0, 0.028, 0.014, 0.004);
    disc(g, iron, x, -pivotY, 0.009, 0.024, 0.039);
    disc(g, steel, x, -pivotY, 0.029, 0.018, 0.017, true);
    box(g, ink, x, -pivotY, 0.038, 0.026, 0.005, 0.003);
  }
  bake(g);
  return g;
}
export function valveSpring(parent: T.Group) {
  const g = group(parent);
  const pts = Array.from({ length: 97 }, (_, i) => {
    const a = (6 * tau * i) / 96;
    return new T.Vector3(
      0.039 * Math.cos(a),
      0.039 * Math.sin(a),
      0.008 + (0.01 * i) / 16,
    );
  });
  const wire = new T.TubeGeometry(
    new T.CatmullRomCurve3(pts),
    96,
    0.005,
    6,
    false,
  );
  shape(g, wire, 0x818994, 0, 0, 0, 1, 1, 1);
  for (const z of [0.005, 0.07]) ring(g, iron, 0, 0, z, 0.038, 0.009);
  ring(g, bright, 0, 0, 0.077, 0.039, 0.005);
  ring(g, brass, 0, 0, 0.074, 0.024, 0.008);
  bake(g);
  return g;
}
export function keepers(parent: T.Group) {
  const g = group(parent);
  for (const i of sides) {
    const path = new T.TorusGeometry(0.016, 0.007, 6, 16, Math.PI - 0.18);
    shape(g, path, 0xe7a448, 0, i * 0.001, 0, 1, 1, 1).rotation.z =
      (i === 1 ? 0 : Math.PI) + 0.09;
  }
  bake(g);
  return g;
}
export function valve(parent: T.Group, damaged: boolean) {
  const g = group(parent);
  disc(g, damaged ? iron : bright, 0, 0, -0.102, 0.011, 0.212);
  for (const z of [-0.202, -0.194]) disc(g, ink, 0, 0, z, 0.012, 0.003);
  disc(g, iron, 0, 0, -0.021, 0.026, 0.026);
  if (damaged) {
    const s = new T.Shape();
    s.absarc(0, 0, 0.081, 0.98, 6.65, false);
    s.lineTo(0.047, 0.018);
    s.lineTo(0.031, 0.031);
    s.lineTo(0.035, 0.045);
    s.closePath();
    extrusion(g, s, 0x40312b, -0.009, 0.016);
    const burn = new T.Shape();
    burn.moveTo(0.049, 0.016);
    burn.lineTo(0.068, 0.028);
    burn.lineTo(0.048, 0.061);
    burn.lineTo(0.03, 0.04);
    burn.lineTo(0.027, 0.026);
    burn.closePath();
    extrusion(g, burn, 0x100b0b, -0.011, 0.004);
    for (let i = 0; i < 15; i++) {
      const a = i * 0.37 + 1.12;
      box(
        g,
        i % 2 ? 0xa3643c : 0x916a45,
        0.075 * Math.cos(a),
        0.075 * Math.sin(a),
        0.008,
        0.005,
        0.023,
        0.001,
      ).rotation.z = a;
    }
    for (let j = 0; j < 7; j++) {
      box(
        g,
        0xf3a351,
        0.028 + 0.004 * j,
        0.047 - 0.005 * j,
        0.009,
        0.009,
        0.006,
        0.002,
      ).rotation.z = 0.37;
    }
  } else {
    disc(g, bright, 0, 0, 0, 0.081, 0.014);
    disc(g, steel, 0, 0, 0.008, 0.073, 0.008);
    ring(g, bright, 0, 0, 0.012, 0.055, 0.002);
    box(g, iron, 0.042, 0, 0.013, 0.018, 0.004, 0.002);
  }
  bake(g);
  return g;
}
export function fastener(parent: T.Group) {
  const g = group(parent);
  disc(g, iron, 0, 0, -0.023, 0.012, 0.061);
  for (let i = 0; i < 6; i++)
    disc(g, steel, 0, 0, -0.047 + i * 0.007, 0.013, 0.003);
  disc(g, steel, 0, 0, 0.001, 0.027, 0.011, true);
  disc(g, bright, 0, 0, 0.009, 0.023, 0.006, true);
  disc(g, iron, 0, 0, 0.013, 0.009, 0.002, true);
  bake(g);
  return g;
}
export function sealRing(parent: T.Group) {
  const g = group(parent);
  flange(g, 0xad5729, 0, 0.006, 0.456, 0.376, true);
  bake(g);
  return g;
}
