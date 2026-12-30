import * as T from "three";
import { bake, box, cyl, group, orb, shape, tip } from "../../render/shapes";
import { grade } from "../../render/retro";

type Point = T.Vector3Tuple;
const scarlet = 0xe0261b,
  wine = 0x79101d,
  fir = 0x094637;
const gold = 0xffb52c,
  brass = 0xb65a13,
  cream = 0xffebbe;
const sides = [-1, 1];
const coin = new T.CylinderGeometry(1, 1, 1, 32);

function trim(parent: T.Group, color: number, r: number, path: Point[]) {
  const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
  const geo = new T.TubeGeometry(curve, (path.length - 1) * 3, r, 6);
  shape(parent, geo, color, 0, 0, 0, 1, 1, 1);
}

function runners(red: T.Group, metal: T.Group) {
  for (const s of sides) {
    // The toe rolls back and inwards so the scroll reads from the gate as
    // well as in profile. The straight length touches the floor at y = 0.
    const z = s * 0.632;
    box(metal, gold, -0.154, 0.061, z, 2.978, 0.122, 0.115);
    box(metal, brass, -0.154, 0.049, z, 2.98, 0.034, 0.127);
    const toe: Point[] = [
      [1.32, 0.063, z],
      [1.637, 0.138, 0.704 * s],
      [1.891, 0.35, 0.792 * s],
      [1.953, 0.6, 0.778 * s],
      [1.851, 0.767, 0.638 * s],
      [1.69, 0.756, 0.474 * s],
      [1.621, 0.588, 0.426 * s],
      [1.715, 0.476, 0.523 * s],
      [1.821, 0.54, 0.617 * s],
    ];
    trim(metal, gold, 0.063, toe);
    trim(
      metal,
      cream,
      0.014,
      toe.map(([x, y, d]) => [x, y + 0.031, d + s * 0.049]),
    );
    orb(metal, brass, 1.821, 0.54, 0.617 * s, 0.092);
    orb(red, scarlet, 1.882, 0.55, 0.617 * s, 0.052);
    trim(metal, gold, 0.061, [
      [-1.631, 0.065, z],
      [-1.794, 0.108, z],
      [-1.953, 0.284, z],
    ]);
    orb(metal, gold, -1.953, 0.284, z, 0.063);
    for (const x of [-1.235, 0.872]) {
      for (const d of sides)
        trim(metal, gold, 0.044, [
          [x + 0.31 * d, 0.116, z],
          [x + 0.168 * d, 0.234, z],
          [x, 0.537, z],
        ]);
      box(red, wine, x, 0.32, z, 0.153, 0.456, 0.168);
      for (const y of [0.167, 0.488])
        box(metal, brass, x, y, z, 0.218, 0.088, 0.197);
      orb(metal, gold, x, 0.329, z + s * 0.082, 0.05);
    }
    trim(metal, brass, 0.036, [
      [0.878, 0.16, z],
      [1.04, 0.51, 0],
    ]);
  }
  box(red, wine, -0.287, 0.582, 0, 2.995, 0.165, 1.325);
  box(metal, brass, -0.287, 0.539, 0, 3.027, 0.049, 1.362);
}

// A deformed indexed box gives each board a finished inside, outside and rim.
// Sample the very same edge for the gilded cap and the inset pinstripe.
function board(
  parent: T.Group,
  metal: T.Group,
  point: (u: number, v: number, w: number) => Point,
) {
  const geo = new T.BoxGeometry(1, 1, 1, 24);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++)
    p.setXYZ(i, ...point(p.getX(i) + 0.5, p.getY(i) + 0.5, p.getZ(i)));
  geo.computeVertexNormals();
  shape(parent, geo, scarlet, 0, 0, 0, 1, 1, 1);
  for (const [v, w, r, color] of [
    [1, 0, 0.052, gold],
    [0.91, 0.5, 0.013, cream],
    [0.065, 0.5, 0.025, brass],
  ]) {
    const edge = Array.from({ length: 13 }, (_, i) => point(i / 12, v, w));
    trim(metal, color, r, edge);
  }
}

// The seal faces local +Z, allowing the same design on all four panels.
function seal(parent: T.Group) {
  for (const [z, r, color] of [
    [0, 0.329, wine],
    [0.027, 0.303, gold],
    [0.048, 0.271, fir],
  ])
    shape(parent, coin, color, 0, 0, z, r, 0.038, r).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const branch = group(parent, 0, 0, 0.081);
    branch.rotation.z = (i * Math.PI) / 3;
    box(branch, cream, 0, 0.134, 0, 0.033, 0.211, 0.024);
    for (const s of sides)
      box(branch, cream, 0.036 * s, 0.176, 0, 0.025, 0.107, 0.027).rotation.z =
        -s * 0.79;
    box(branch, gold, 0.118, 0.218, 0, 0.029, 0.029, 0.026).rotation.z = 0.785;
  }
  orb(parent, gold, 0, 0, 0.098, 0.132, 0.096, 0.036);
  orb(parent, 0xff8167, 0, 0, 0.124, 0.111, 0.075, 0.035);
  for (const s of sides)
    orb(parent, 0x45102a, 0.043 * s, 0, 0.154, 0.019, 0.041, 0.013);
}

function coach(paint: T.Group, metal: T.Group) {
  board(paint, metal, (u, v, w) => {
    const a = 2 * u - 1;
    return [
      1.206 + 0.093 * v - 0.191 * a * a + 0.072 * w,
      0.557 + 0.073 * a * a + v * (0.817 - 0.232 * a * a),
      a * (0.633 + 0.078 * v),
    ];
  });
  const crest = group(metal, 1.296, 0.968, 0);
  crest.rotation.set(0, Math.PI / 2, -0.11, "ZYX");
  seal(crest);
  box(paint, wine, -1.735, 0.929, 0, 0.125, 0.655, 1.353);
  box(metal, gold, -1.735, 1.262, 0, 0.163, 0.087, 1.474);
  const tail = group(metal, -1.804, 0.926, 0);
  tail.rotation.y = -Math.PI / 2;
  tail.scale.setScalar(0.73);
  seal(tail);
  const rail = new T.CatmullRomCurve3([
    new T.Vector3(-1.765, 1.275, 0),
    new T.Vector3(-1.36, 1.194, 0),
    new T.Vector3(-0.84, 1.477, 0),
    new T.Vector3(-0.205, 1.034, 0),
    new T.Vector3(0.435, 0.975, 0),
    new T.Vector3(1.11, 1.215, 0),
  ]);
  for (const s of sides) {
    trim(metal, gold, 0.025, [
      [-1.804, 1.07, 0.249 * s],
      [-1.804, 1.027, 0.479 * s],
      [-1.804, 1.136, 0.675 * s],
    ]);
    board(paint, metal, (u, v, w) => {
      const p = rail.getPoint(u);
      return [
        p.x,
        0.568 + v * (p.y - 0.568),
        s * (0.632 + 0.078 * v + 0.079 * w),
      ];
    });
    const badge = group(metal, -0.836, 1.018, 0.727 * s);
    badge.rotation.y = s > 0 ? 0 : Math.PI;
    badge.scale.setScalar(0.85);
    seal(badge);
    trim(metal, gold, 0.026, [
      [-1.625, 0.86, 0.718 * s],
      [-1.467, 0.964, 0.734 * s],
      [-1.176, 0.929, 0.73 * s],
    ]);
    trim(metal, gold, 0.027, [
      [-0.526, 0.918, 0.715 * s],
      [-0.203, 0.818, 0.719 * s],
      [0.414, 0.786, 0.714 * s],
      [0.917, 0.925, 0.735 * s],
    ]);
    const vine: Point[] = [];
    for (let i = 0; i < 5; i++) {
      const z = s * (0.366 + 0.063 * i);
      const y = 0.942 + 0.084 * Math.sin((i * Math.PI) / 4);
      vine.push([1.292 - 0.424 * z * z, y, z]);
      orb(metal, gold, 1.306 - 0.424 * z * z, y, z, 0.038, 0.039, 0.036);
    }
    trim(paint, fir, 0.047, vine);
  }
}

function seat(cloth: T.Group, metal: T.Group) {
  // Deep green rolled upholstery, buttons and a scalloped fleece edge.
  box(cloth, 0x3e201b, -0.217, 0.744, 0, 1.117, 0.23, 1.201);
  const back = group(cloth, -0.754, 1.236, 0);
  back.rotation.z = 0.173;
  box(back, wine, 0, 0, 0, 0.191, 0.976, 1.346);
  for (let i = -3; i <= 3; i++) {
    const z = i * 0.169;
    orb(cloth, 0x166555, -0.222, 0.885, z, 0.589, 0.117, 0.137);
    orb(back, 0x165643, 0.108, -0.009, z, 0.144, 0.49, 0.136);
    for (const y of [-0.145, 0.132])
      orb(metal, gold, -0.511 - y * 0.173, 1.27 + y, z, 0.024);
  }
  for (let i = -6; i <= 6; i++)
    orb(
      back,
      cream,
      0.017,
      0.471 - 0.002 * i * i,
      i * 0.103,
      0.145,
      0.116,
      0.111,
    );
  for (const s of sides) {
    orb(back, cream, 0.042, 0.298, 0.61 * s, 0.112, 0.166, 0.122);
    trim(metal, gold, 0.037, [
      [-0.61, 1.214, 0.568 * s],
      [-0.338, 1.128, 0.579 * s],
      [0.177, 1.112, 0.578 * s],
      [0.239, 0.93, 0.582 * s],
    ]);
    orb(cloth, 0x822132, -0.177, 1.136, 0.58 * s, 0.366, 0.066, 0.094);
  }
}

function cargo(cloth: T.Group, metal: T.Group) {
  // Tie the overfilled parcel sack behind the driver.
  const sack = group(cloth, -1.319, 1.307, -0.269);
  sack.rotation.x = -0.14;
  orb(sack, 0xac1a1d, 0, 0, 0, 0.476, 0.662, 0.464);
  orb(sack, scarlet, 0.121, 0.137, 0.032, 0.362, 0.461, 0.376);
  // Gathered cloth above the drawstring.
  for (let i = 0; i < 9; i++) {
    const a = (2 * Math.PI * i) / 9;
    const fold = group(sack, 0, 0.57, 0);
    fold.rotation.y = a;
    orb(
      fold,
      i % 2 ? scarlet : 0xbb1b14,
      0.128,
      0.139,
      0,
      0.076,
      0.172,
      0.074,
    ).rotation.z = -0.49;
  }
  cyl(sack, gold, 0, 0.595, 0, 0.222, 0.069);
  for (const s of sides) {
    trim(sack, gold, 0.021, [
      [0, 0.599, -0.21],
      [s * 0.145, 0.44, -0.329],
      [s * 0.191, 0.191, -0.405],
    ]);
    orb(sack, gold, s * 0.191, 0.191, -0.405, 0.047);
  }
  for (const [x, y, z, scale, tint, angle] of [
    [-1.336, 0.961, 0.296, 0.6, 0x007764, 0.096],
    [-1.248, 1.501, 0.375, 0.472, 0x225c9f, -0.187],
    [-1.282, 1.895, 0.305, 0.305, 0x0d8872, 0.11],
  ]) {
    const parcel = group(cloth, x, y, z);
    parcel.rotation.y = angle;
    parcel.scale.setScalar(scale);
    box(parcel, tint, 0, 0, 0, 1, 1, 1);
    box(parcel, tint, 0, 0.405, 0, 1.049, 0.207, 1.049);
    box(parcel, gold, 0, 0, 0, 0.161, 1.039, 1.065);
    box(parcel, gold, 0, 0, 0, 1.065, 1.052, 0.161);
    if (y < 1.8) continue;
    for (const s of sides) {
      const loop = group(metal, x, y + 0.62 * scale, z + s * 0.127 * scale);
      loop.rotation.set(0.532 * s, Math.PI / 2, 0);
      loop.scale.setScalar(scale);
      shape(
        loop,
        new T.TorusGeometry(0.131, 0.034, 5, 12),
        gold,
        0,
        0,
        0,
        1.24,
        0.704,
        1,
      );
    }
  }
}

function lanterns(metal: T.Group, glass: T.Group) {
  for (const s of sides) {
    const x = 1.045,
      z = 0.714 * s;
    const post = group(metal, x, 1.252, z);
    cyl(post, brass, 0, -0.209, 0, 0.053, 0.695);
    for (const y of [-0.489, -0.106, 0.102, 0.405])
      cyl(post, gold, 0, y, 0, 0.134, 0.045);
    cyl(post, 0x30222a, 0, 0.049, 0, 0.109, 0.091);
    for (const a of [-1, 1])
      for (const d of sides)
        box(post, 0x411f1c, 0.075 * a, 0.256, 0.077 * d, 0.025, 0.29, 0.025);
    cyl(glass, 0xffb126, x, 1.414, z, 0.106, 0.101);
    cyl(glass, 0xfff5ac, x, 1.509, z, 0.107, 0.14);
    cyl(glass, 0xffd865, x, 1.602, z, 0.104, 0.061);
    tip(post, 0x245044, 0, 0.494, 0, 0.17, 0.148);
    orb(post, gold, 0, 0.59, 0, 0.048);
  }
}

export function sleigh(parent: T.Object3D): T.Group {
  const root = group(parent);
  root.name = "Sleigh";
  const paint = group(root),
    metal = group(root),
    cloth = group(root),
    glass = group(root);
  runners(paint, metal);
  coach(paint, metal);
  seat(cloth, metal);
  cargo(cloth, metal);
  lanterns(metal, glass);
  const finish = (roughness: number, metalness: number) =>
    grade(
      new T.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        roughness,
        metalness,
        side: T.DoubleSide,
      }),
    );
  bake(paint, finish(0.33, 0.04));
  bake(metal, finish(0.32, 0.23));
  bake(cloth);
  bake(glass, new T.MeshBasicMaterial({ vertexColors: true }));
  return root;
}
