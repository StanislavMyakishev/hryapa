import * as T from "three";
import { bake, box, cyl, group, ring, shape, tip } from "../../render/shapes";

import { photoSpot } from "../yard";
const steel = 0x9daca7,
  iron = 0x46464a,
  rust = 0x803520,
  oak = 0xb77945;
const card = new T.PlaneGeometry();
const tire = new T.TorusGeometry(0.79, 0.21, 8, 24);
const quarterTurn = Math.PI / 2;

// A slightly compressed block with chamfered corners. Pull the straw in
// around the two ties so the binding follows the silhouette at every angle.
function baleGeometry(binding: boolean) {
  const geo = new T.BoxGeometry(2, 2, 2, binding ? 1 : 8, 4, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const pinch = binding ? 1.005 : Math.abs(x) === 0.5 ? 0.955 : 1;
    const k = pinch * (Math.abs(y * z) === 1 ? 0.85 : 1);
    pos.setXYZ(i, x, y * k, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}
const straw = baleGeometry(false),
  twine = baleGeometry(true);
const stalks = [0xffde74, 0xdb9f38, 0xf5c158, 0x96602a];

export function bale(
  stack: T.Group,
  x: number,
  y: number,
  z: number,
  random: () => number,
  yaw = quarterTurn,
) {
  const b = group(stack, x, y, z);
  b.rotation.y = yaw + (random() - 0.5) * 0.15;
  shape(
    b,
    straw,
    random() < 0.5 ? 0xd79c3a : 0xe9b24b,
    0,
    0,
    0,
    0.98,
    0.46,
    0.73,
  );
  for (const sign of [-1, 1]) {
    const u = sign * 0.49;
    shape(b, twine, 0x65402a, u, 0, 0, 0.043, 0.455, 0.722);
    box(b, 0x9b6837, u, 0.11, 0.73, 0.11, 0.085, 0.052).rotation.z =
      sign * 0.28;
    box(b, 0x81502b, u + 0.02, 0.034, 0.732, 0.038, 0.12, 0.02).rotation.z =
      sign * 0.37;
  }
  // Broken stalks along the long faces and the short cut ends.
  for (let i = 0; i < 36; i++) {
    const color = stalks[i % 4],
      u = random() * 1.84 - 0.92;
    const k = 1 - 0.045 * (1 - Math.abs(Math.abs(u) - 0.49) / 0.49);
    const length = 0.09 + random() * 0.22;
    const blade = shape(
      b,
      card,
      color,
      u,
      (random() - 0.5) * 0.57,
      0.733 * k,
      length,
      0.023,
      1,
    );
    blade.rotation.z = (random() - 0.5) * 0.31;
    if (i % 2 === 0) {
      const top = shape(
        b,
        card,
        color,
        u,
        0.462 * k,
        (random() - 0.5) * 0.97,
        length,
        0.027,
        1,
      );
      top.rotation.set(-quarterTurn, 0, (random() - 0.5) * 0.4);
    }
    const end = shape(
      b,
      card,
      color,
      i % 2 ? -0.984 : 0.984,
      (random() - 0.5) * 0.59,
      (random() - 0.5) * 1.12,
      0.065,
      0.037,
      1,
    );
    end.rotation.set(0, quarterTurn, random() * Math.PI);
  }
}

function fork(parent: T.Group) {
  const f = group(parent, -4.52, 0.012, 1.14);
  f.rotation.set(-0.06, 1.14, 0.03, "YXZ");
  for (const x of [-0.27, -0.09, 0.09, 0.27]) {
    tip(f, steel, x, 0.29, 0.035, 0.038, 0.58).rotation.x = Math.PI - 0.12;
  }
  box(f, iron, 0, 0.594, 0, 0.63, 0.084, 0.085);
  cyl(f, oak, 0, 1.39, 0, 0.048, 1.41);
  cyl(f, iron, 0, 0.705, 0, 0.079, 0.24);
  cyl(f, 0xd49945, 0, 0.81, 0, 0.083, 0.045);
  for (const side of [-1, 1]) {
    box(f, rust, side * 0.075, 2.184, 0, 0.052, 0.293, 0.074).rotation.z =
      -side * 0.48;
  }
  box(f, 0xd9a970, 0, 2.317, 0, 0.34, 0.087, 0.08);
}

function crate(parent: T.Group, x: number, y: number, z: number, yaw: number) {
  const c = group(parent, x, y + 0.55, z);
  c.rotation.y = yaw;
  box(c, 0x482715, 0, 0, 0, 1.02, 1.05, 1.02);
  for (let i = 0; i < 5; i++) {
    box(c, i % 2 ? oak : 0xa1683c, 0.21 * (i - 2), 0.525, 0, 0.2, 0.05, 1.04);
  }
  for (let j = 0; j < 4; j++) {
    const face = group(c);
    face.rotation.y = quarterTurn * j;
    for (let i = 0; i < 4; i++) {
      box(
        face,
        i % 2 ? 0x94613c : 0x834c2e,
        0,
        0.25 * (i - 1.5),
        0.51,
        1.03,
        0.236,
        0.05,
      );
    }
    for (const d of [-1, 1]) {
      box(face, oak, 0, d * 0.487, 0.56, 1.11, 0.12, 0.078);
      box(face, 0xb77b4c, d * 0.48, 0, 0.56, 0.11, 0.86, 0.077);
      for (const h of [-1, 1]) {
        box(face, iron, d * 0.463, h * 0.487, 0.605, 0.038, 0.038, 0.017);
      }
    }
    box(face, 0xc88d52, 0, 0, 0.558, 0.125, 1.14, 0.075).rotation.z =
      (j % 2 ? 1 : -1) * 0.78;
  }
}

function ladder(parent: T.Group) {
  const l = group(parent, 4.87, 0.03, -3.93);
  l.rotation.set(-0.344, -quarterTurn, 0, "YXZ");
  for (const s of [-1, 1]) {
    box(l, oak, s * 0.51, 2.4, 0, 0.12, 4.8, 0.145);
    for (const y of [0.12, 4.69]) box(l, iron, s * 0.51, y, 0, 0.13, 0.2, 0.16);
  }
  for (let i = 0; i < 10; i++) {
    const y = 0.32 + i * 0.45;
    box(l, i % 3 ? 0xcb995e : 0xa06b41, 0, y, 0, 0.92, 0.089, 0.115);
    for (const s of [-1, 1])
      box(l, steel, s * 0.51, y, 0.077, 0.046, 0.046, 0.02);
  }
}

function drum(parent: T.Group, x: number, z: number, color: number) {
  const d = group(parent, x, 0, z);
  cyl(d, color, 0, 0.778, 0, 0.53, 1.49);
  for (const y of [0.04, 0.52, 1.04, 1.53]) {
    cyl(d, iron, 0, y, 0, 0.557, 0.071);
    cyl(d, steel, 0, y + 0.021, 0, 0.561, 0.017);
  }
  cyl(d, 0xecc78d, 0, 0.78, 0, 0.535, 0.303);
  cyl(d, color, 0, 1.556, 0, 0.494, 0.022);
  cyl(d, iron, 0.24, 1.592, 0.21, 0.084, 0.055);
  cyl(d, steel, 0.24, 1.622, 0.21, 0.061, 0.018);
}

function wheel(parent: T.Group) {
  const w = group(parent, 5.68, 1.085, 0.85);
  w.rotation.set(-0.17, -1.23, 0, "YXZ");
  shape(w, tire, 0x232225, 0, 0, 0, 1, 1, 1.58);
  for (let i = 0; i < 24; i++) {
    const tread = group(w);
    tread.rotation.z = (Math.PI * i) / 12;
    for (const side of [-1, 1]) {
      box(tread, 0x353435, 0, 1, side * 0.161, 0.157, 0.142, 0.34).rotation.y =
        side * 0.51;
    }
  }
  for (const [r, depth, col] of [
    [0.646, 0.42, steel],
    [0.57, 0.45, 0x9e4227],
    [0.447, 0.46, 0xd47339],
    [0.206, 0.57, rust],
    [0.129, 0.62, iron],
  ]) {
    cyl(w, col, 0, 0, 0, r, depth).rotation.x = quarterTurn;
  }
  for (let i = 0; i < 6; i++) {
    const a = group(w);
    a.rotation.z = (Math.PI * i) / 3;
    cyl(a, 0x41231d, 0, 0.359, 0.231, 0.083, 0.018).rotation.x = quarterTurn;
    cyl(a, steel, 0, 0.168, 0.294, 0.031, 0.028).rotation.x = quarterTurn;
  }
}

function fuelCan(parent: T.Group, x: number, y: number, z: number) {
  const can = group(parent, x, y, z);
  const enamel = 0xb53f25;
  box(can, enamel, 0, 0.397, 0, 0.67, 0.794, 0.364);
  box(can, rust, 0, 0.048, 0, 0.69, 0.096, 0.378);
  for (const d of [-1, 1]) {
    box(can, 0xd65632, 0, 0.42, 0.19, 0.07, 0.63, 0.036).rotation.z = d * 0.78;
    box(can, enamel, 0.084 + d * 0.19, 0.865, 0, 0.069, 0.17, 0.104);
  }
  box(can, enamel, 0.084, 0.95, 0, 0.45, 0.074, 0.104);
  cyl(can, iron, -0.234, 0.818, 0, 0.08, 0.063);
}

// The cabinet sits behind the same aisle boundary as the bench.
function cabinet(parent: T.Group) {
  const c = group(parent, photoSpot.x, 0, -4.57);
  const teal = 0x375955,
    dark = 0x203633;
  for (const s of [-1, 1]) {
    for (const z of [-0.39, 0.39])
      box(c, dark, s * 0.794, 0.133, z, 0.13, 0.266, 0.13);
    box(c, teal, s * 0.838, 0.648, 0, 0.093, 0.998, 1.016);
  }
  box(c, dark, 0, 0.636, 0, 1.64, 1.017, 0.948);
  for (let i = 0; i < 3; i++) {
    const y = 0.335 + i * 0.32;
    box(c, teal, 0, y, 0.491, 1.555, 0.296, 0.081);
    box(c, 0x446a63, 0, y, 0.538, 1.458, 0.223, 0.015);
    box(c, 0x825431, 0, y, 0.551, 0.244, 0.124, 0.027);
    box(c, 0xe5ca89, 0, y, 0.568, 0.176, 0.064, 0.009);
    for (const s of [-1, 1]) {
      const x = s * 0.535;
      for (const d of [-1, 1])
        box(c, 0x734522, x + d * 0.109, y, 0.585, 0.03, 0.048, 0.087);
      box(c, 0xc58a44, x, y, 0.623, 0.254, 0.036, 0.035);
    }
  }
  box(c, 0x563325, 0, photoSpot.y - 0.09, 0, 1.886, 0.12, 1.15);
  for (let i = 0; i < 5; i++)
    box(
      c,
      i % 2 ? oak : 0xa77142,
      0,
      photoSpot.y - 0.019,
      (i - 2) * 0.229,
      1.91,
      0.038,
      0.226,
    );
  // A folded linen runner beneath the frame.
  box(c, 0x8c3324, 0, photoSpot.y + 0.006, 0.14, 1.245, 0.012, 0.886);
  box(c, 0x8c3324, 0, photoSpot.y - 0.096, 0.581, 1.245, 0.211, 0.014);
  for (const y of [0.147, 0.17])
    box(c, 0xe6bc7e, 0, photoSpot.y - y, 0.59, 1.245, 0.012, 0.008);
}

function toolBoard(parent: T.Group) {
  const rack = group(parent, 0, 2.447, -5.192);
  box(rack, 0x422a22, 0, 0, 0, 4.38, 1.55, 0.1);
  for (let j = 0; j < 7; j++)
    box(
      rack,
      j % 2 ? 0x815134 : 0x724031,
      0,
      (j - 3) * 0.21,
      0.058,
      4.23,
      0.201,
      0.035,
    );
  for (let i = 0; i < 6; i++) {
    const x = -1.783 + 0.292 * i,
      len = 0.788 - 0.083 * i;
    const spanner = group(rack, x, 0.437, 0.139);
    spanner.rotation.z = ((i % 3) - 1) * 0.045;
    box(spanner, steel, 0, -len / 2, 0, 0.072, len, 0.036);
    box(spanner, iron, 0, -len / 2, 0.019, 0.025, len - 0.149, 0.006);
    for (const y of [0, -len]) {
      ring(spanner, steel, 0, y, 0, 0.092, 0.029);
    }
    cyl(rack, iron, x, 0.49, 0.146, 0.028, 0.135).rotation.x = quarterTurn;
  }
  for (let i = 0; i < 5; i++) {
    const x = 0.154 + i * 0.168;
    cyl(rack, steel, x, -0.133, 0.15, 0.019, 0.616);
    cyl(rack, i % 2 ? rust : 0xd9a350, x, 0.245, 0.15, 0.061, 0.296);
  }
  box(rack, iron, 0.49, 0.084, 0.154, 0.941, 0.064, 0.167);
  const cog = group(rack, 1.486, -0.01, 0.129);
  for (let i = 0; i < 18; i++) {
    const a = (2 * Math.PI * i) / 18;
    box(
      cog,
      iron,
      0.398 * Math.cos(a),
      0.398 * Math.sin(a),
      0,
      0.11,
      0.066,
      0.054,
    ).rotation.z = a;
    if (i % 3 === 0)
      box(
        cog,
        steel,
        0.206 * Math.cos(a),
        0.206 * Math.sin(a),
        0,
        0.34,
        0.057,
        0.052,
      ).rotation.z = a;
  }
  ring(cog, iron, 0, 0, 0, 0.352, 0.06);
  ring(cog, steel, 0, 0, 0.039, 0.363, 0.016);
  ring(cog, iron, 0, 0, 0, 0.099, 0.032);
  box(rack, iron, 0, 0.862, 0.121, 2.613, 0.148, 0.271);
  box(rack, 0xffedb5, 0, 0.799, 0.212, 2.492, 0.061, 0.123);
}

function bench(parent: T.Group) {
  const b = group(parent, 0, 0, -4.61);
  for (const s of [-1, 1]) {
    for (const side of [-1, 1]) {
      box(b, 0x65402f, 2.19 * s, 0.492, side * 0.432, 0.179, 0.984, 0.15);
    }
    box(b, oak, 0, 0.882, 0.458 * s, 4.75, 0.189, 0.124);
    box(b, 0x905939, 2.19 * s, 0.495, 0, 0.115, 1.07, 0.091).rotation.x = 0.93;
  }
  box(b, 0x764b32, 0, 0.24, 0, 4.55, 0.09, 0.944);
  for (let j = 0; j < 4; j++)
    box(
      b,
      j % 2 ? oak : 0xad693d,
      0,
      1.031,
      (j - 1.5) * 0.31,
      4.95,
      0.11,
      0.301,
    );
  // A mechanic's toolbox, blue vise with jaws and a sliding handle.
  const tools = group(b, -1.61, 1.09, 0.025);
  box(tools, rust, 0, 0.17, 0, 1.02, 0.34, 0.51);
  box(tools, 0xc1432a, 0, 0.314, 0, 1.06, 0.107, 0.548);
  box(tools, iron, 0, 0.411, 0, 0.346, 0.09, 0.083);
  for (const d of [-1, 1])
    box(tools, steel, d * 0.34, 0.247, 0.28, 0.085, 0.134, 0.037);
  const vise = group(b, 1.817, 1.087, 0.292);
  const blue = 0x346380;
  cyl(vise, blue, 0, 0.061, 0, 0.24, 0.122);
  box(vise, blue, 0, 0.212, 0, 0.542, 0.208, 0.229);
  for (const d of [-1, 1]) {
    box(vise, blue, d * 0.166, 0.326, 0, 0.16, 0.29, 0.284);
    box(vise, steel, d * 0.135, 0.461, 0, 0.159, 0.079, 0.309);
    cyl(vise, steel, 0.392, 0.218 + d * 0.184, 0, 0.044, 0.048);
  }
  cyl(vise, steel, 0.3, 0.22, 0, 0.059, 0.245).rotation.z = quarterTurn;
  cyl(vise, iron, 0.392, 0.22, 0, 0.022, 0.365);
  for (let i = 0; i < 3; i++) {
    const x = 1.47 - i * 0.295,
      h = 0.34 - 0.057 * i;
    cyl(b, [0x945123, 0x788f86, 0x565e4a][i], x, 1.09 + h / 2, -0.31, 0.119, h);
    cyl(b, steel, x, 1.101 + h, -0.31, 0.124, 0.022);
    cyl(b, 0xf8ddb2, x, 1.09 + h / 2, -0.31, 0.121, 0.11);
  }
  const hammer = group(b, -1.56, 1.136, 0.445);
  hammer.rotation.y = 0.09;
  box(hammer, oak, 0, 0, 0, 0.782, 0.074, 0.08);
  box(hammer, iron, 0.307, 0.016, 0, 0.142, 0.125, 0.297);
  box(hammer, steel, 0.307, 0.016, 0.155, 0.132, 0.115, 0.063);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 1.25;
    box(b, i === 0 ? 0x455b53 : 0x754533, x, 0.493, 0, 1.04, 0.416, 0.699);
    box(b, 0x37291d, x, 0.55, 0.35, 0.365, 0.095, 0.023);
  }
}

// A soft footprint shared by the whole interior. Its center stays dark
// underneath furniture and fades out beyond contact with the floor.
export function contactMaterial() {
  const size = 48,
    data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = (((i % size) + 0.5) * 2) / size - 1,
      y = ((Math.floor(i / size) + 0.5) * 2) / size - 1;
    const alpha = 1 - T.MathUtils.smoothstep(Math.hypot(x, y), 0.25, 1);
    data.set([255, 255, 255, Math.round(alpha * 200)], i * 4);
  }
  const map = new T.DataTexture(data, size, size);
  map.needsUpdate = true;
  map.magFilter = map.minFilter = T.LinearFilter;
  return new T.MeshBasicMaterial({
    map,
    color: 0x100807,
    transparent: true,
    depthWrite: false,
  });
}

export function barnProps(parent: T.Object3D) {
  const props = group(parent),
    shadows = group(parent);
  const shade = (x: number, z: number, w: number, d: number) => {
    shape(shadows, card, 0xffffff, x, 0.012, z, w, d, 1).rotation.x =
      -quarterTurn;
  };
  let seed = 3411;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // Hayloft side, with the offset tiers supported by the bales below.
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 3 - row; i++) {
      const z = 0.2 + (i - 1 + row * 0.5) * 2.12;
      bale(props, -5.56 + random() * 0.08, 0.462 + 0.922 * row, z, random);
      if (!row) shade(-5.52, z, 2.77, 3.54);
    }
  }
  fork(props);
  crate(props, -5.54, 0, -3.94, 0.04);
  crate(props, -5.53, 1.1, -3.94, -0.173);
  shade(-5.54, -3.94, 2.19, 2.14);

  bench(props);
  toolBoard(props);
  shade(0, -4.58, 6.65, 2.13);
  for (const s of [-1, 1]) {
    shade(2.18 * s, -4.2, 1.08, 1.03);
    shade(3.43 * s, -4.59, 2.04, 2.01);
  }
  cabinet(props);
  crate(props, 3.43, 0, -4.59, -0.116);
  fuelCan(props, 3.43, 1.1, -4.59);

  ladder(props);
  shade(4.91, -3.93, 1.11, 1.98);
  drum(props, 5.04, -2.36, 0xb6442c);
  drum(props, 5.97, -1.49, 0x3e6475);
  shade(5.04, -2.36, 1.92, 1.97);
  shade(5.97, -1.49, 1.97, 1.94);
  wheel(props);
  shade(5.48, 0.85, 1.8, 2.36);
  for (let i = 0; i < 3; i++) {
    shape(
      props,
      tire,
      0x2d2b2c,
      5.57 + i * 0.065,
      0.2 + i * 0.402,
      2.91,
      0.714,
      0.714,
      0.96,
    ).rotation.x = quarterTurn;
  }
  shade(5.62, 2.91, 2.31, 2.28);

  const loose = group(parent);
  // A trail of loose straw thins towards the bike. Keep the aisle clear.
  for (let i = 0; i < 155; i++) {
    const x = -4.89 + random() ** 2 * 2.83;
    const z = random() * 8.02 - 3.63;
    const blade = shape(
      loose,
      card,
      stalks[i % 4],
      x,
      0.02 + random() * 0.014,
      z,
      0.09 + random() * 0.31,
      0.018 + random() * 0.018,
      1,
    );
    blade.rotation.set(-quarterTurn, 0, random() * Math.PI);
  }
  const mesh = bake(props);
  mesh.name = "Barn props";
  bake(shadows, contactMaterial()).name = "Barn contact shadows";
  return { mesh, loose: bake(loose) };
}
