import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Game } from "./sim";
import { slotRules } from "./slots";
import { makeDisplays, makeGlow, jumpArrow } from "./slot-art";
import { skyRules } from "./sky-spin";
import { disco } from "./disco";
import { jackpot } from "./jackpot";
import { meteor } from "./meteor";
import { bake, box, group } from "./shapes";

function piece<M extends T.Material>(
  group: T.Group,
  geo: T.BufferGeometry,
  material: M,
  x: number,
  y: number,
  z: number,
  w = 1,
  h = 1,
  d = 1,
) {
  const m = new T.Mesh(geo, material);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  group.add(m);
  return m;
}

// Merge the indexed pieces of each rigid part by material. The button and
// lever keep their own origins. Only the drums and panels need textured UVs.
function bakeDetails(group: T.Group) {
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  for (const mesh of group.children) {
    if (!(mesh instanceof T.Mesh)) continue;
    const { geometry, material } = mesh;
    mesh.updateMatrix();
    const pos = geometry.attributes.position.clone().applyMatrix4(mesh.matrix);
    const geo = new T.BufferGeometry()
      .setIndex(geometry.index)
      .setAttribute("position", pos);
    if (material.vertexColors) {
      const color = new T.Color(mesh.userData.color);
      const values = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) color.toArray(values, 3 * i);
      geo.setAttribute("color", new T.BufferAttribute(values, 3));
    }
    const batch = batches.get(material);
    if (batch) batch.push(geo);
    else batches.set(material, [geo]);
  }
  group.clear();
  for (const [material, batch] of batches) {
    const geometry = mergeGeometries(batch);
    geometry.computeVertexNormals();
    group.add(new T.Mesh(geometry, material));
  }
}

function shape(verts: number[], indices: number[], uv?: number[]) {
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.setIndex(indices);
  if (uv) geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

type Section = [
  height: number,
  halfWidth: number,
  back: number,
  front: number,
  radius: number,
];
type Detail = [
  color: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  material?: T.Material,
];

function buildMachine(cab: T.Group, displays: ReturnType<typeof makeDisplays>) {
  const { drumMap, titleMap, panelMap } = displays;
  const block = new T.BoxGeometry();
  const chassis = new T.Group(),
    lever = new T.Group(),
    button = new T.Group();
  cab.add(chassis, lever, button);
  const plane = new T.PlaneGeometry(1, 1),
    ball = new T.SphereGeometry(1, 12, 8),
    tube = new T.CylinderGeometry(1, 1, 1, 12);
  const garnet = 0x7f1821,
    redBody = 0xb52627,
    oxblood = 0x50111e,
    coke = 0x210f19,
    baseMetal = 0x38212a,
    black = 0x140e18,
    bronze = 0x99501b,
    gilt = 0xe09736,
    bright = 0xffd675,
    brassDark = 0x6a2f15,
    ivory = 0xffebbe,
    cherry = 0xe73b2b;
  const enamel = new T.MeshStandardMaterial({
    flatShading: true,
    vertexColors: true,
    roughness: 0.43,
    metalness: 0.09,
  });
  const metal = new T.MeshStandardMaterial({
    flatShading: true,
    vertexColors: true,
    roughness: 0.35,
    metalness: 0.29,
  });
  const lamps = Array.from(
    { length: 4 },
    () => new T.MeshBasicMaterial({ color: 0xffdd83, toneMapped: false }),
  );
  const glass = new T.MeshBasicMaterial({ color: 0xff3820, toneMapped: false });

  function detail(
    group: T.Group,
    geo: T.BufferGeometry,
    col: number,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
    d = 1,
    material: T.Material = enamel,
  ) {
    const mesh = piece(group, geo, material, x, y, z, w, h, d);
    mesh.userData.color = col;
    return mesh;
  }
  const slab = (...args: Detail) => detail(chassis, block, ...args);
  const oval = (...args: Detail) => detail(chassis, ball, ...args);
  const cylinder = (
    group: T.Group,
    col: number,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    mat: T.Material = metal,
  ) => detail(group, tube, col, x, y, z, r, h, r, mat);
  const band = (
    col: number,
    lo: number,
    hi: number,
    w: number,
    b: number,
    f: number,
    rad = 0.15,
    mat = metal,
  ) =>
    shell(
      col,
      [
        [lo, w, b, f, rad],
        [hi, w, b, f, rad],
      ],
      mat,
    );

  // Straight facets keep the bevels crisp at game resolution.
  function shell(col: number, sections: Section[], mat = enamel) {
    const verts = [],
      indices = [],
      n = 12;
    for (const [y, w, b, f, r] of sections) {
      const offset = verts.length / 3,
        a = r * 0.29;
      // Clockwise from the front right when seen from above.
      for (const [x, z] of [
        [w - r, f],
        [w - a, f - a],
        [w, f - r],
        [w, b + r],
        [w - a, b + a],
        [w - r, b],
        [r - w, b],
        [a - w, b + a],
        [-w, b + r],
        [-w, f - r],
        [a - w, f - a],
        [r - w, f],
      ]) {
        verts.push(x, y, z);
      }
      if (offset)
        for (let k = 0; k < n; k++) {
          const i = offset + k,
            j = offset + ((k + 1) % n);
          indices.push(i - n, j - n, j, i - n, j, i);
        }
    }
    const last = verts.length / 3 - n;
    for (let i = 1; i < n - 1; i++)
      indices.push(0, i + 1, i, last, last + i, last + i + 1);
    detail(chassis, shape(verts, indices), col, 0, 0, 0, 1, 1, 1, mat);
  }
  // Extruded convex face. Point order is counterclockwise in front view.
  function relief(
    col: number,
    pts: number[][],
    depth: number,
    x: number,
    y: number,
    z: number,
    mat: T.Material = enamel,
  ) {
    const v = [],
      idx = [],
      n = pts.length;
    for (const d of [-depth / 2, depth / 2])
      for (const [a, b] of pts) v.push(a, b, d);
    for (let i = 1; i < n - 1; i++) idx.push(0, i + 1, i, n, n + i, n + i + 1);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      idx.push(i, j, j + n, i, j + n, i + n);
    }
    return detail(chassis, shape(v, idx), col, x, y, z, 1, 1, 1, mat);
  }
  const litFace = (
    map: T.Texture,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
  ) =>
    piece(
      cab,
      plane,
      new T.MeshBasicMaterial({ map, toneMapped: false }),
      x,
      y,
      z,
      w,
      h,
    );
  // Flared iron foot and brass tread.
  shell(coke, [
    [0.008, 1.15, -0.72, 1.07, 0.23],
    [0.075, 1.24, -0.78, 1.17, 0.25],
    [0.18, 1.24, -0.78, 1.17, 0.25],
    [0.24, 1.16, -0.71, 1.03, 0.22],
  ]);
  band(gilt, 0.17, 0.211, 1.236, -0.78, 1.158, 0.23);
  band(brassDark, 0.237, 0.28, 1.12, -0.69, 0.99, 0.21);
  shell(garnet, [
    [0.27, 1.105, -0.675, 0.965, 0.22],
    [0.36, 1.055, -0.66, 0.86, 0.19],
    [0.94, 0.97, -0.64, 0.71, 0.18],
    [1.16, 1.04, -0.66, 0.85, 0.18],
  ]);
  band(bronze, 0.325, 0.359, 1.087, -0.683, 0.91, 0.2);
  // Recessed coin return and lip full of battered pig tokens.
  slab(bronze, 0, 0.718, 0.834, 1.5, 0.51, 0.092, metal).rotation.x = -0.19;
  slab(coke, 0, 0.726, 0.873, 1.41, 0.428, 0.1).rotation.x = -0.19;
  slab(black, 0, 0.727, 0.932, 1.22, 0.23, 0.04).rotation.x = -0.19;
  slab(baseMetal, 0, 0.47, 1.075, 1.58, 0.12, 0.48);
  for (const s of [-1, 1]) {
    slab(bronze, s * 0.77, 0.53, 1.067, 0.095, 0.23, 0.5, metal);
    slab(gilt, s * 0.77, 0.643, 1.06, 0.095, 0.018, 0.49, metal);
    slab(gilt, s * 0.835, 0.715, 0.817, 0.036, 0.64, 0.04, metal).rotation.x =
      -0.211;
  }
  for (let j = 0; j < 2; j++) {
    const coin = cylinder(
      chassis,
      gilt,
      j ? 0.363 : -0.344,
      0.654,
      1.133,
      0.138,
      0.047,
    );
    coin.rotation.x = 1.19;
    const ring = detail(
      chassis,
      new T.TorusGeometry(0.097, 0.011, 4, 12),
      bright,
      j ? 0.363 : -0.344,
      0.666,
      1.155,
      1,
      1,
      1,
      metal,
    );
    ring.rotation.x = -0.38;
    for (const k of [-1, 1])
      oval(
        bronze,
        (j ? 0.363 : -0.344) + k * 0.032,
        0.667,
        1.161,
        0.013,
        0.037,
        0.012,
      );
  }
  for (let i = 0; i < 7; i++) {
    const token = cylinder(
      chassis,
      i % 3 ? gilt : bright,
      -0.59 + 0.195 * i,
      0.557 + 0.022 * (i % 3),
      1.058 + 0.036 * Math.sin(i * 3.4),
      0.14,
      0.045,
    );
    token.rotation.z = i % 2 ? 0.13 : -0.21;
    token.rotation.x = 0.22 + 0.17 * (i % 3);
  }
  slab(brassDark, 0, 0.505, 1.31, 1.63, 0.18, 0.072, metal);
  slab(bright, 0, 0.592, 1.312, 1.63, 0.042, 0.08, metal);
  slab(gilt, 0, 0.489, 1.35, 1.48, 0.055, 0.015, metal);
  // Sloped player deck with three-dimensional push button, brass bezel and coin acceptor.
  shell(oxblood, [
    [1.015, 1.003, -0.648, 0.78, 0.173],
    [1.185, 1.21, -0.696, 1.256, 0.205],
    [1.29, 1.22, -0.695, 1.285, 0.215],
  ]);
  band(gilt, 1.195, 1.238, 1.217, -0.709, 1.289, 0.216);
  shell(redBody, [
    [1.28, 1.22, -0.69, 1.29, 0.21],
    [1.338, 1.172, -0.672, 1.25, 0.184],
    [1.485, 1.075, -0.655, 0.638, 0.161],
  ]);
  slab(coke, 0, 1.421, 0.966, 1.905, 0.046, 0.528).rotation.x = -0.237;
  slab(gilt, 0, 1.379, 1.212, 1.89, 0.025, 0.038, metal);
  for (let i = 0; i < 3; i++) {
    const a = 1.48 + i * 0.012,
      z = 0.986 - i * 0.055;
    slab(
      i === 1 ? black : gilt,
      -0.682,
      a,
      z,
      0.36,
      0.065,
      0.055,
      metal,
    ).rotation.x = -0.23;
  }
  for (let j = -3; j <= 3; j++)
    slab(
      bronze,
      j * 0.081,
      1.457,
      0.973,
      0.032,
      0.035,
      0.2 + 0.032 * (3 - Math.abs(j)),
      metal,
    ).rotation.x = -0.24;
  button.position.set(0.695, 1.445, 0.971);
  button.rotation.x = -0.24;
  button.scale.set(0.862, 0.62, 0.862);
  cylinder(button, coke, 0, 0.02, 0, 0.245, 0.07, enamel);
  cylinder(button, bright, 0, 0.072, 0, 0.211, 0.061);
  cylinder(button, brassDark, 0, 0.105, 0, 0.175, 0.038);
  cylinder(button, 0, 0, 0.138, 0, 0.15, 0.058, glass);
  detail(button, ball, 0, 0, 0.166, 0, 0.149, 0.044, 0.149, glass);
  // Tapered walnut-red spine, two thick cheeks and a deep, shaded reel well.
  shell(oxblood, [
    [1.43, 1.065, -0.65, 0.45, 0.16],
    [1.65, 1.04, -0.66, 0.234, 0.14],
    [2.47, 1.033, -0.66, 0.105, 0.15],
    [2.86, 1.08, -0.642, 0.244, 0.16],
    [3.07, 1.01, -0.54, 0.21, 0.17],
  ]);
  slab(black, 0, 2.095, 0.272, 1.99, 1.165, 0.117);
  for (const s of [-1, 1]) {
    const side = [
      [1.426, 0.826],
      [1.568, 0.89],
      [1.702, 0.804],
      [2.455, 0.665],
      [2.654, 0.79],
      [2.825, 0.69],
      [2.975, 0.31],
    ];

    const v = [],
      ind = [];
    for (const [y, z] of side)
      for (const [x, d] of [
        [0.913, -0.59],
        [0.913, z],
        [1.116, z],
        [1.116, -0.59],
      ])
        v.push(s * x, y, d);
    for (let j = 0; j < side.length - 1; j++)
      for (let k = 0; k < 4; k++) {
        const i = 4 * j + k,
          h = 4 * j + ((k + 1) % 4);
        ind.push(i, h, h + 4, i, h + 4, i + 4);
      }
    if (s === -1) ind.reverse();
    detail(chassis, shape(v, ind), redBody, 0, 0, 0);
    slab(bronze, s * 1.117, 2.144, -0.4, 0.036, 1.26, 0.056, metal);
    slab(gilt, s * 1.061, 2.089, 0.75, 0.065, 1.011, 0.088, metal).rotation.x =
      -0.179;
    slab(
      bronze,
      s * 0.934,
      2.091,
      0.708,
      0.045,
      1.025,
      0.074,
      metal,
    ).rotation.x = -0.179;
    // Relief side escutcheons with brass hoops and raised snouts.
    const cap = (col: number, r: number, d: number, x: number, mat = metal) =>
      cylinder(chassis, col, s * x, 2.119, -0.02, r, d, mat).rotateZ(
        Math.PI / 2,
      );
    cap(brassDark, 0.406, 0.041, 1.126);
    cap(gilt, 0.373, 0.051, 1.15);
    cap(oxblood, 0.316, 0.044, 1.174, enamel);
    detail(
      chassis,
      new T.TorusGeometry(0.262, 0.012, 5, 16),
      gilt,
      s * 1.2,
      2.119,
      -0.02,
      1,
      1,
      1,
      metal,
    ).rotation.y = Math.PI / 2;
    oval(bright, s * 1.217, 2.119, -0.02, 0.054, 0.14, 0.196, metal);
    for (const t of [-1, 1])
      oval(brassDark, s * 1.264, 2.119, -0.02 + t * 0.074, 0.018, 0.067, 0.034);
    for (let j = 0; j < 5; j++) {
      const y = 1.773 + j * 0.158,
        z = 0.814 - 0.03 * j;
      oval(bronze, s * 0.998, y, z, 0.063, 0.063, 0.046, metal);
      oval(
        0,
        s * 0.998,
        y,
        z + 0.035,
        0.043,
        0.043,
        0.044,
        lamps[(s > 0 ? j : 4 - j) % 4],
      );
    }
    const marker = relief(
      0,
      [
        [0.075, -0.092],
        [0.075, 0.092],
        [-0.074, 0],
      ],
      0.064,
      s * 0.897,
      2.108,
      0.831,
      glass,
    );
    if (s < 0) marker.rotation.z = Math.PI;
  }
  // Physical reels. UVs wrap from the gap below the heart round the full circle.
  const rimPoints = [],
    rimTriangles = [],
    rimUV = [],
    segments = 48;
  for (let j = 0; j <= segments; j++) {
    const f = j / segments,
      a = 2 * Math.PI * f - Math.PI / 4;
    for (const sign of [-1, 1]) {
      rimPoints.push(sign * 0.283, 0.482 * Math.sin(a), 0.482 * Math.cos(a));
      rimUV.push((sign + 1) / 2, f);
    }
    if (j) {
      const k = 2 * j;
      rimTriangles.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }
  const rimGeo = shape(rimPoints, rimTriangles, rimUV);
  const reelMat = new T.MeshStandardMaterial({
    map: drumMap,
    roughness: 0.64,
    metalness: 0,
    emissive: 0xffffff,
    emissiveMap: drumMap,
    emissiveIntensity: 0.32,
  });
  const drums: T.Mesh[] = [];
  for (let i = -1; i <= 1; i++) {
    const drum = piece(cab, rimGeo, reelMat, 0.595 * i, 2.108, 0.311);
    drums.push(drum);
    cylinder(
      chassis,
      brassDark,
      i * 0.595,
      2.108,
      0.311,
      0.475,
      0.583,
    ).rotation.z = Math.PI / 2;
  }
  for (let i = -1; i <= 1; i += 2) {
    slab(coke, i * 0.2975, 2.108, 0.738, 0.029, 0.938, 0.132);
    slab(gilt, i * 0.2975, 2.108, 0.809, 0.014, 0.87, 0.014, metal);
  }
  slab(coke, 0, 1.625, 0.572, 1.86, 0.239, 0.585);
  slab(gilt, 0, 1.728, 0.844, 1.897, 0.052, 0.086, metal);
  slab(bronze, 0, 1.603, 0.861, 1.258, 0.225, 0.043, metal);
  const panel = litFace(panelMap, 0, 1.608, 0.887, 1.112, 0.189);
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      slab(
        gilt,
        s * (0.689 + i * 0.073),
        1.603,
        0.873,
        0.029,
        0.125,
        0.027,
        metal,
      ).rotation.z = -0.33;
  slab(coke, 0, 2.62, 0.475, 1.87, 0.272, 0.531);
  slab(bright, 0, 2.506, 0.734, 1.922, 0.054, 0.083, metal);
  // Arched marquee with warm chasing bulbs and a little gilt-crowned pig.
  const startOfSign = chassis.children.length;
  function arch(
    col: number,
    w: number,
    h: number,
    depth: number,
    z: number,
    y: number,
    mat: T.Material,
  ) {
    const pts = [
      [-w, -0.28 * h],
      [w, -0.28 * h],
      [w, 0.014 * h],
    ];
    for (let i = 1; i <= 16; i++) {
      const a = (i / 16) * Math.PI;
      pts.push([w * Math.cos(a), (0.014 + 0.477 * Math.sin(a)) * h]);
    }
    return relief(col, pts, depth, 0, y, z, mat);
  }
  arch(oxblood, 1.22, 1.22, 1.07, 0.025, 2.911, enamel);
  arch(gilt, 1.26, 1.25, 0.25, 0.535, 2.911, metal);
  arch(brassDark, 1.216, 1.18, 0.158, 0.656, 2.908, metal);
  arch(garnet, 1.189, 1.095, 0.148, 0.68, 2.908, enamel);
  arch(gilt, 1.071, 0.822, 0.097, 0.765, 2.924, metal);
  arch(coke, 1.023, 0.733, 0.072, 0.804, 2.919, enamel);
  const title = litFace(titleMap, 0, 2.939, 0.846, 1.778, 0.368);
  for (let i = 0; i < 17; i++) {
    const a = (i / 16) * Math.PI,
      x = 1.119 * Math.cos(a),
      y = 2.893 + 0.486 * Math.sin(a);
    oval(brassDark, x, y, 0.752, 0.074, 0.071, 0.036, metal);
    oval(0, x, y, 0.786, 0.052, 0.054, 0.047, lamps[i % 4]);
  }
  for (const s of [-1, 1]) {
    oval(bronze, 1.113 * s, 2.727, 0.757, 0.067, 0.067, 0.044, metal);
    oval(0, 1.113 * s, 2.727, 0.795, 0.045, 0.045, 0.039, lamps[3]);
  }
  // Faceted pig, pricked ears, inset nostrils, tiny painted catchlights.
  const pink = 0xf18473,
    rose = 0xb33640,
    salmon = 0xea655e;
  oval(oxblood, 0, 3.575, 0.233, 0.572, 0.424, 0.393);
  oval(pink, 0, 3.617, 0.323, 0.552, 0.417, 0.403);
  for (const s of [-1, 1]) {
    oval(salmon, 0.41 * s, 3.877, 0.319, 0.166, 0.286, 0.123).rotation.z =
      -s * 0.56;
    oval(rose, 0.443 * s, 3.893, 0.401, 0.102, 0.195, 0.065).rotation.z =
      -s * 0.56;
    oval(black, 0.216 * s, 3.69, 0.689, 0.048, 0.077, 0.034);
    oval(ivory, 0.216 * s - 0.011, 3.717, 0.72, 0.013, 0.018, 0.009);
    oval(salmon, 0.353 * s, 3.559, 0.623, 0.086, 0.051, 0.035);
  }
  oval(rose, 0, 3.522, 0.705, 0.263, 0.165, 0.124);
  oval(0xffa284, 0, 3.545, 0.743, 0.26, 0.159, 0.124);
  for (const s of [-1, 1])
    oval(oxblood, s * 0.095, 3.534, 0.857, 0.039, 0.073, 0.026);
  cylinder(chassis, bronze, 0, 4, 0.295, 0.221, 0.1);
  cylinder(chassis, bright, 0, 4.047, 0.295, 0.238, 0.05);
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.137,
      h = i === 0 ? 0.193 : 0.145;
    relief(
      gilt,
      [
        [-0.079, 0],
        [0.079, 0],
        [i * 0.047, h],
      ],
      0.117,
      x,
      4.066,
      0.401,
      metal,
    );
    oval(0, x + i * 0.047, 4.066 + h, 0.411, 0.037, 0.037, 0.037, lamps[2]);
  }
  // Give the whole sign, including its crown and bulbs, one hinge.
  const marquee = group(cab, 0, 3.28, 0);
  const sign = group(marquee, 0, -3.28, 0);
  sign.add(...chassis.children.slice(startOfSign));
  bakeDetails(sign);
  sign.add(title);
  // External one-armed lever with a mechanical axle, ferrules and ruby knob.
  lever.position.set(1.411, 1.505, 0.479);
  for (const [x, r, d, col] of [
    [1.179, 0.227, 0.221, brassDark],
    [1.288, 0.191, 0.176, gilt],
    [1.41, 0.148, 0.187, coke],
    [1.518, 0.109, 0.055, gilt],
  ])
    cylinder(chassis, col, x, 1.505, 0.479, r, d).rotation.z = Math.PI / 2;
  cylinder(lever, bronze, 0, 0.135, 0, 0.081, 0.235);
  cylinder(lever, bright, 0, 0.678, 0, 0.043, 1.067);
  cylinder(lever, gilt, 0, 1.108, 0, 0.086, 0.139);
  detail(lever, ball, 0x851124, 0, 1.265, 0, 0.179, 0.172, 0.177);
  detail(lever, ball, cherry, 0, 1.297, 0, 0.176, 0.173, 0.176);
  detail(lever, ball, 0xffbc8e, -0.04, 1.39, 0.133, 0.043, 0.039, 0.028);

  for (const part of [chassis, button, lever]) bakeDetails(part);
  const body = group(cab);
  body.add(chassis, button, panel);
  return {
    lamps,
    glass,
    drums,
    button,
    lever,
    metal,
    enamel,
    title,
    body,
    marquee,
  };
}

// Throw the actual moving parts clear of the broken casing. Keep their
// pivots separate from the live reel rotation and the lever's pull.
function looseParts(
  cab: T.Group,
  marquee: T.Group,
  lever: T.Group,
  drums: T.Mesh[],
) {
  const parts = [marquee, lever, ...drums].map((node, i) => {
    const pivot = group(cab);
    pivot.position.copy(node.position);
    node.position.set(0, 0, 0);
    pivot.add(node);
    return {
      pivot,
      start: pivot.position.clone(),
      vx: [-1.6, 2.8, -3.5, 0.7, 2.4][i],
      vy: [2.4, 3.6, 2.6, 4.8, 3.3][i],
      vz: [-2.7, -1.6, -0.5, 0.85, 0.3][i],
    };
  });
  return (time: number, tilt: number, reduced: boolean) => {
    const c = Math.cos(tilt),
      s = Math.sin(tilt);
    for (const [i, { pivot, start, vx, vy, vz }] of parts.entries()) {
      const t = Math.max(0, time);
      const floor =
        skyRules.buried + (i === 0 ? 0.65 : 0.36) - (start.x * s + start.y * c);
      const dx = vx * t * (reduced ? 0.3 : 1);
      const dy = Math.max(floor, vy * t - 11 * t * t);
      pivot.position.set(
        start.x + dx * c + dy * s,
        start.y + dy * c - dx * s,
        start.z + vz * t,
      );
      const spin = (reduced ? 0.23 : 1) * Math.min(t, 0.8);
      pivot.rotation.set(
        (i === 0 ? -2 : 8) * spin,
        vx * spin * 0.5,
        -vx * spin,
      );
      pivot.scale.setScalar(
        1 - T.MathUtils.smoothstep(t, 0.7 - 0.04 * i, 1.16 - 0.04 * i),
      );
      pivot.visible = pivot.scale.x > 0;
    }
  };
}

function makeTokens(
  world: T.Group,
  tokenMap: T.Texture,
  haze: ReturnType<typeof makeGlow>,
) {
  const block = new T.BoxGeometry(),
    plane = new T.PlaneGeometry();
  const neon = new T.MeshBasicMaterial({ color: 0xffbc28, toneMapped: false });
  const head = new T.MeshBasicMaterial({
    map: tokenMap,
    alphaTest: 0.3,
    toneMapped: false,
  });
  const rim = new T.MeshStandardMaterial({
    color: 0xffa914,
    metalness: 0.26,
    roughness: 0.38,
    emissive: 0x9f4b00,
  });
  const disc = new T.CylinderGeometry(0.55, 0.55, 0.16, 12),
    coinPlane = new T.PlaneGeometry(1.16, 1.16);
  const flare = haze(0xffca21, 0.43),
    shade = haze(0x37140b, 0.75);
  const upMat = new T.MeshBasicMaterial({
    map: jumpArrow(),
    alphaTest: 0.5,
    toneMapped: false,
  });
  function addToken() {
    const anchor = new T.Group(),
      spin = new T.Group();
    world.add(anchor);
    anchor.add(spin);
    piece(spin, disc, rim, 0, 0, 0).rotation.x = Math.PI / 2;
    for (const sign of [-1, 1])
      piece(spin, coinPlane, head, 0, 0, sign * 0.09).rotation.y =
        sign < 0 ? Math.PI : 0;
    const aura = piece(anchor, plane, flare, 0, 0, -0.12, 2.2, 2.2);
    const shadow = piece(anchor, plane, shade, 0, 0.045, 0, 1.71, 1.71);
    shadow.rotation.x = -Math.PI / 2;
    const up = piece(anchor, plane, upMat, 0, 0, 0, 0.78, 0.62);
    const sparkle = piece(anchor, block, neon, 0, 0, 0, 0.095, 0.095, 0.095);

    return { anchor, spin, aura, up, sparkle };
  }
  const tokens: ReturnType<typeof addToken>[] = [];
  return (game: Game, t: number) => {
    const q = game.slots;
    for (let i = q.coins.length; i < tokens.length; i++)
      tokens[i].anchor.visible = false;
    neon.color.setHex(q.spin && Math.sin(t * 13) > 0 ? 0xfffbc3 : 0xffbd25);
    for (let i = 0; i < q.coins.length; i++) {
      const token = (tokens[i] ??= addToken());
      const coin = q.coins[i],
        { anchor, spin, up, sparkle, aura } = token;
      anchor.visible = game.phase === "fight" && coin.cool <= 0;
      if (!anchor.visible) continue;
      anchor.position.set(coin.x, 0, coin.z);
      anchor.rotation.y = -game.p.yaw;
      const phase = t * 3 + i * 2.7;
      spin.position.y = (coin.high ? 2.72 : 1.04) + 0.114 * Math.sin(phase);
      spin.rotation.y = phase * 0.79;
      aura.position.y = spin.position.y;
      sparkle.position.set(
        0.56 * Math.cos(phase),
        spin.position.y + 0.55 * Math.sin(phase),
        0.15,
      );
      sparkle.rotation.z = t * 4;
      up.visible = coin.high;
      up.position.y = spin.position.y - 0.99;
    }
  };
}

// The barn jamb is solid cover in both editions. In Classic the machine
// moves out into the field, leaving feed crates on the original footprint.
function feedCrates(world: T.Group) {
  const crates = group(world, slotRules.x, 0, slotRules.z);
  crates.rotation.y = slotRules.yaw;
  for (let i = 0; i < 3; i++) {
    const crate = group(crates, 0, 0.66 + i * 1.33, -0.06);
    box(crate, 0x724123, 0, 0, 0, 2.4, 1.3, 1.76);
    for (let j = 0; j < 7; j++)
      box(
        crate,
        j % 2 ? 0xb7763b : 0x996037,
        (j - 3) * 0.328,
        0,
        0.887,
        0.311,
        1.2,
        0.067,
      );
    for (const s of [-1, 1]) {
      box(crate, 0xd18d4e, 0, s * 0.56, 0.95, 2.44, 0.14, 0.099);
      box(crate, 0xbb7d46, s * 1.14, 0, 0.94, 0.15, 1.29, 0.12);
      box(crate, 0x392c2b, s * 0.896, 0, 0, 0.076, 1.32, 1.88);
      box(crate, 0x9b6336, s * 1.18, 0, 0, 0.067, 0.18, 2.02).rotation.x =
        s * 0.53;
    }
    box(crate, 0xd39651, 0, 0, 0.99, 2.3, 0.15, 0.071).rotation.z =
      i % 2 ? 0.41 : -0.41;
  }
  box(crates, 0x633920, 0, 0.1, 1.22, 2.57, 0.2, 0.68);
  bake(crates);
  return crates;
}

export function makeHogCabinet(scene: T.Scene) {
  const world = new T.Group(),
    base = new T.Group(),
    cab = new T.Group();
  scene.add(world);
  world.add(base);
  base.add(cab);
  base.position.set(slotRules.x, 0, slotRules.z);
  base.rotation.y = slotRules.yaw;
  base.name = "HOG SPIN";

  const displays = makeDisplays();
  const {
    drums,
    lamps,
    button,
    glass,
    lever,
    metal,
    enamel,
    title,
    body,
    marquee,
  } = buildMachine(cab, displays);
  const scatter = looseParts(cab, marquee, lever, drums);
  const plane = new T.PlaneGeometry(),
    haze = makeGlow();
  const updateTokens = makeTokens(world, displays.tokenMap, haze);
  const crates = feedCrates(world);
  const dance = disco(world, haze);
  const payout = jackpot(base, displays.tokenMap);
  const fall = meteor(base, haze, displays.tokenMap);
  const target = group(cab, 0.595, 2.108, 0.897);
  target.name = "Right reel";
  const edge = new T.MeshBasicMaterial({ color: 0x50faff });
  for (const s of [-1, 1]) {
    piece(target, plane, edge, s * 0.302, 0, 0, 0.035, 0.88);
    piece(target, plane, edge, 0, s * 0.43, 0, 0.64, 0.035);
  }
  const floor = piece(
    base,
    plane,
    haze(0xff9827, 0.55),
    0,
    0.052,
    0.84,
    5.9,
    4.2,
  );
  floor.rotation.x = -Math.PI / 2;
  const contact = piece(
    base,
    plane,
    haze(0x160b08, 0.94),
    0,
    0.032,
    0.24,
    4.58,
    4.24,
  );
  contact.rotation.x = -Math.PI / 2;

  const bulbs = haze(0xff7c1c, 0.17);
  for (const sign of [-1, 1])
    piece(cab, plane, bulbs, sign * 1.02, 2.69, 0.92, 1.12, 2.29);
  const lamp = new T.PointLight(0xff8a30, 1, 5.7, 2);
  world.add(lamp);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  function update(game: Game, inMenu: boolean) {
    world.visible = !inMenu;
    if (inMenu) return;
    const q = game.slots,
      t = game.t + game.outro + game.barnTime,
      run = q.spin,
      won = q.result && q.result.type !== "miss";
    crates.visible = q.classic;
    updateTokens(game, t);
    dance(q, reduced.matches);
    payout(q, reduced.matches);
    const drop = q.drop;
    base.visible = !q.classic || !!drop;
    if (!base.visible) {
      lamp.intensity = 0;
      return;
    }
    const site = drop ?? slotRules;
    const age = drop?.age ?? 1;
    const end = drop?.breakAge;
    const broken = (end ?? 0) >= skyRules.rattle;
    const lit =
      age >= skyRules.boot &&
      (end === undefined || (!reduced.matches && end >= 0.06 && end < 0.14));
    body.visible = !broken;
    title.material.color.setHex(lit ? 0xffffff : 0x442f2b);
    base.position.set(site.x, 0, site.z);
    base.rotation.y = site.yaw;
    lamp.position.set(
      site.x + Math.sin(site.yaw) * 1.74,
      2.2,
      site.z + Math.cos(site.yaw) * 1.74,
    );
    target.visible = q.aiming;
    // Spread the narrow sun reflections across the curved trim.
    metal.roughness = game.night ? 0.35 : 0.53;
    enamel.roughness = game.night ? 0.43 : 0.52;
    displays.update(q);
    for (let i = 0; i < 3; i++) drums[i].rotation.x = (q.reel(i) * Math.PI) / 2;
    const phase = Math.floor(t * (run ? 16 : won ? 12 : 5));
    for (let i = 0; i < 4; i++) {
      const n = (i + phase) % 4;
      lamps[i].color.setHex(
        !lit
          ? 0x582919
          : n === 0
            ? 0xfff9cd
            : n === 1
              ? 0xffce52
              : n === 2
                ? 0xf37421
                : 0x99331a,
      );
    }
    const pull = run ? Math.sin(Math.PI * Math.min(1, run.age / 0.45)) : 0;
    button.position.y = 1.445 - pull * 0.055;
    glass.color.setHex(run || q.ready ? 0xff4226 : 0xcb1b12);
    const amp =
      run && !reduced.matches
        ? Math.min(1, run.age * 8, (q.stopTime - run.age) * 6)
        : 0;
    cab.position.x = amp * 0.031 * Math.sin(63 * t);
    cab.rotation.z = amp * 0.009 * Math.cos(45 * t);
    cab.position.y = amp * 0.012 * Math.sin(54 * t);
    const fade = T.MathUtils.smoothstep(end ?? 0, 0.87, skyRules.breakup);
    cab.position.z = 0;
    fall(cab, drop, fade, reduced.matches);
    if (end !== undefined && !broken && !reduced.matches)
      cab.rotation.z += 0.046 * Math.sin(end * 92);
    scatter((end ?? 0) - skyRules.rattle, drop?.tilt ?? 0, reduced.matches);
    contact.material.opacity = (1 - fade) * (age < 0 ? 0.58 : 0.94);
    contact.scale.setScalar(age < 0 ? 4.7 - 2 * age : 4.5);
    lever.rotation.x = 1.12 * pull;
    const pulse = 0.5 + 0.5 * Math.sin(t * (run ? 13 : 4));
    const light = run
      ? 5.5 + 3 * pulse
      : won
        ? 5
        : q.ready
          ? 2.45 + pulse
          : 0.9;
    floor.material.opacity = lit ? 0.29 + light * 0.075 : 0;
    lamp.intensity = lit ? light : 0;
    if (q.prize === "disco") {
      lamp.position.set(
        site.x - 3 * Math.sin(site.yaw),
        4,
        site.z - 3 * Math.cos(site.yaw),
      );
      lamp.intensity = 37;
    }

    lamp.color.setHex(q.result?.type === "heal" ? 0xff4035 : 0xffa32d);
    if (q.prize === "disco") lamp.color.setHSL((t * 0.42) % 1, 1, 0.58);
    bulbs.opacity = lit ? 0.055 + light * 0.027 : 0;
  }
  return { world, update };
}
