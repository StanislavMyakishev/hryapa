import * as T from "three";
import { bake, box, cyl, group, orb, shape } from "./shapes";

type Path = T.Vector2Tuple[];
const seam = 0x292621,
  twill = 0x575443,
  worn = 0x746a50,
  thread = 0xb99a68;
const brass = 0xb67b3a;

// Give all the panels the same weave density, including the narrow turnbacks.
function fabric(g: T.Group, color: number, geo: T.BufferGeometry, z: number) {
  const { position: p, uv } = geo.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 38, p.getY(i) / 38);
  geo.computeVertexNormals();
  shape(g, geo, color, 0, 0, z, 1, 1, 1);
}

function patch(g: T.Group, color: number, z: number, points: Path) {
  const outline = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
  fabric(g, color, new T.ShapeGeometry(outline), z);
}

// Follow a seam with a welt, running stitches, or interlocking zipper teeth.
function run(
  g: T.Group,
  color: number,
  z: number,
  path: Path,
  width: number,
  pitch = 0,
  length = 0,
  depth = 0.28,
) {
  for (let i = 1; i < path.length; i++) {
    const [x, y] = path[i - 1],
      dx = path[i][0] - x,
      dy = path[i][1] - y;
    const span = Math.hypot(dx, dy),
      count = pitch ? Math.max(1, Math.round(span / pitch)) : 1;
    for (let j = 0; j < count; j++) {
      const t = (j + 0.5) / count;
      box(
        g,
        color,
        x + t * dx,
        y + t * dy,
        z,
        length || span + 0.2,
        width,
        depth,
      ).rotation.z = Math.atan2(dy, dx);
    }
  }
}

// Horizontal rings follow the shoulders, the waist, and the folds at each joint.
// Squared-off rings keep the front of the coat wide enough for the print.
type Section = [y: number, x: number, z: number, width: number, depth: number];
function cloth(
  g: T.Group,
  color: number,
  rings: Section[],
  flat = false,
  crease = 0,
) {
  const count = flat ? 32 : 16;
  const geo = new T.CylinderGeometry(1, 1, 1, count, rings.length - 1, true);
  const p = geo.attributes.position;
  const curve = (v: number) => (flat ? Math.sign(v) * Math.abs(v) ** 0.56 : v);
  for (let i = 0; i < p.count; i++) {
    const row = Math.floor(i / (count + 1));
    const [y, x, z, w, d] = rings[row];
    const u = curve(p.getX(i)),
      v = curve(p.getZ(i));
    const fold = crease * Math.sin(row * 1.7 + 4 * u) * u;
    p.setXYZ(i, x + w * u, y + 2 * fold, z + (d + fold) * v);
  }
  fabric(g, color, geo, 0);
}

function coat(g: T.Group) {
  cloth(
    g,
    0x484739,
    [
      [59, 49, -30, 44, 24],
      [51, 49, -30, 77, 26],
      [39, 49, -31, 94, 27],
      [17, 49, -32, 96, 28],
      [-7, 49, -32, 95, 28],
      [-43, 47, -32, 91, 28],
      [-59, 46, -33, 89, 29],
      [-64, 46, -34, 84, 28],
      [-74, 46, -33, 82, 29],
      [-81, 46, -32, 80, 28],
      [-88, 46, -31, 69, 26],
      [-93, 46, -31, 64, 24],
    ],
    true,
    1.8,
  );
  cloth(
    g,
    0x38362b,
    [
      [-80, 46, -32, 81, 29],
      [-82, 46, -32, 81, 29],
      [-89, 46, -31, 70, 27],
    ],
    true,
  );
  for (const s of [-1, 1]) {
    const arm = group(g, 49 + s * 87, 0, -31);
    cloth(
      arm,
      0x403d32,
      [
        [49, -s * 7, 0, 3, 5],
        [42, 0, 0, 19, 20],
        [28, s * 5, 0, 25, 28],
        [6, s * 11, 1, 25, 27],
        [-5, s * 17, 3, 21, 22],
        [-14, s * 24, 5, 23, 24],
        [-30, s * 43, 18, 21, 20],
        [-39, s * 52, 24, 23, 22],
        [-51, s * 57, 28, 19, 18],
        [-57, s * 57, 28, 0, 0],
      ],
      false,
      1.7,
    );
    const forearm = group(arm, s * 54, -36, 20);
    forearm.rotation.x = -1.66;
    cloth(
      forearm,
      0x39362e,
      [
        [0, 0, 0, 20, 19],
        [-19, s * 5, 0, 22, 22],
        [-27, s * 9, 0, 19, 18],
        [-39, s * 15, 0, 21, 20],
        [-96, s * 27, 0, 14, 14],
      ],
      false,
      1.2,
    );
    const seamLine: Path = [
      [49 + s * 35, 44],
      [49 + s * 56, 23],
      [49 + s * 70, 14],
    ];
    run(g, seam, -7, seamLine, 2.4, 0, 0, 6);
    run(g, worn, -3.8, seamLine, 0.53, 2.4, 1.62);
  }
}

function collar(g: T.Group) {
  // Ribbed shirt and raised collar on either side of the open zipper.
  patch(g, 0x5c5144, -3.6, [
    [49, -11],
    [20, 56],
    [78, 56],
  ]);
  for (const s of [-1, 1]) {
    const band: Path = [
      [49 + s * 22, 56],
      [49 + s * 12, 38],
      [49, 35],
    ];
    run(g, 0x302a25, -3.2, band, 6);
    run(g, 0x796959, -2.95, band, 4.8, 1.18, 0.88);
    const tab: Path = [
      [49 + s * 28, 57],
      [49 + s * 17, 33],
      [49, -9],
    ];
    run(g, seam, -2.8, tab, 9.5, 0, 0, 3.6);
    run(g, twill, -0.75, tab, 7.9, 0, 0, 1.3);
    run(g, worn, 0.1, tab, 6.3, 1.22, 0.62);
  }
  const zip: Path = [
    [49, -7],
    [49, -85],
  ];
  run(g, seam, -3.2, zip, 6.2, 0, 0, 2.4);
  run(g, 0x825a36, -1.8, zip, 1.78);
  run(g, 0xb48b54, -1.49, zip, 3.23, 1.9, 0.96);
  box(g, brass, 49, -8, -1.03, 5.2, 5, 0.86);
  box(g, 0x604027, 49, -8, -0.47, 2.9, 3, 0.43);
  const pull = group(g, 49, -8, 0);
  pull.rotation.z = -0.23;
  for (const s of [-1, 1]) box(pull, brass, s * 1.35, -4, 0, 0.81, 8, 0.75);
  box(pull, 0xd4a569, 0, -7.85, 0, 3.53, 1.37, 0.78);
}

export function trousers(g: T.Group) {
  const denim = 0x373a38,
    hide = 0x462e23;
  cloth(
    g,
    denim,
    [
      [-86, 46, -30, 65, 24],
      [-104, 46, -30, 67, 25],
      [-121, 46, -30, 63, 23],
      [-131, 46, -30, 44, 15],
    ],
    true,
  );
  cloth(
    g,
    hide,
    [
      [-87, 46, -30, 69, 26],
      [-89, 46, -30, 69, 29],
      [-101, 46, -30, 69, 29],
      [-103, 46, -30, 69, 26],
    ],
    true,
  );
  box(g, seam, 46, -95, 0, 24, 15, 2.6);
  for (const s of [-1, 1]) {
    box(g, brass, 46 + s * 11, -95, 1.8, 2.1, 16, 2.3);
    box(g, brass, 46, -95 + s * 7, 1.8, 22, 2.1, 2.3);
    box(g, denim, 46 + s * 35, -95, -2, 6, 18, 4);
    const leg = group(g, 46, 0, -25);
    cloth(
      leg,
      denim,
      [
        [-104, s * 32, -5, 32, 24],
        [-127, s * 32, -3, 31, 24],
        [-158, s * 33, 0, 26, 22],
        [-170, s * 35, 1, 22, 20],
        [-176, s * 35, 1, 24, 22],
        [-184, s * 35, 0, 21, 18],
        [-198, s * 37, 0, 22, 19],
        [-220, s * 39, -1, 18, 17],
        [-228, s * 40, -1, 22, 20],
        [-233, s * 40, -1, 18, 17],
      ],
      false,
      1.6,
    );
    const boot = group(leg, s * 40, 0, 0);
    boot.rotation.y = s * 0.17;
    cloth(
      boot,
      hide,
      [
        [-228, 0, 0, 18, 18],
        [-235, 0, 0, 19, 18],
        [-242, 0, 0, 17, 17],
        [-248, 0, 5, 17, 21],
        [-253, 0, 12, 18, 31],
        [-262, 0, 13, 19, 33],
        [-266, 0, 13, 19, 33],
      ],
      true,
    );
    cyl(boot, 0x261d1b, 0, -265, 13, 21, 8, 36);
    cyl(boot, 0x825438, 0, -262, 13, 20, 2, 35);
    for (let i = 0; i < 4; i++)
      box(
        boot,
        0x98785a,
        0,
        -235 - i * 4.2,
        18 + i * i,
        16,
        1.7,
        2,
      ).rotation.z = i % 2 ? 0.16 : -0.16;
  }
  box(g, brass, 52, -95, 2, 13, 1.7, 2);
}

function pocket(g: T.Group) {
  // The black lining is behind the print. Only the raised welt and the canvas
  // in front of it mask the photograph as it travels down the Z=0 plane.
  patch(g, 0x131310, -1.48, [
    [-34, -42],
    [-34, 1],
    [-22, 3.4],
    [2, 4.2],
    [23, 3.4],
    [34, 1],
    [35, -43],
    [26, -55],
    [-26, -55],
  ]);
  const front = new T.PlaneGeometry(1, 1, 16, 10);
  const p = front.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2,
      t = 0.5 - p.getY(i);
    const round = 1 - u * u;
    const width = 32.8 - 7 * Math.max(0, 10 * t - 9);
    const roll = 0.45 * Math.sin(10 * u + 5 * t) * Math.sin(Math.PI * t);
    p.setXYZ(i, u * width, 1.05 * u * u - 54 * t, 1.72 + round * (1.15 + roll));
  }
  fabric(g, 0x555341, front, 0);
  const mouth: Path = [
    [-32.8, 1],
    [-17, 0.24],
    [0, 0],
    [17, 0.24],
    [32.8, 1],
  ];
  const lower = (h: number): Path => mouth.map(([x, y]) => [x, y - h]);
  run(g, 0x24231a, -8.7, lower(-1.35), 2.5, 0, 0, 14);
  run(g, seam, 2.65, lower(4.1), 8.1, 0, 0, 1.9);
  run(g, twill, 3.77, lower(3.43), 6.75);
  run(g, worn, 4.01, lower(1.02), 1.85);
  run(g, 0x4a4332, 4.16, lower(1.13), 1.58, 1.03, 0.22);
  for (const dy of [2.67, 5.67])
    run(g, thread, 4.08, lower(dy), 0.42, 2.25, 1.33);
  for (const s of [-1, 1]) {
    box(g, 0x39362a, s * 32.25, -23.2, -7, 1.3, 48, 17.6);
    const side: Path = [
      [s * 31.4, -7],
      [s * 31.4, -47],
      [s * 25, -51],
    ];
    run(g, 0x39362a, 2.55, side, 2.65);
    run(g, worn, 2.77, side, 1.52);
    run(g, 0xaf9566, 2.98, side, 0.43, 2.31, 1.39);
    patch(g, 0x464332, 3, [
      [s * 30, -8],
      [s * 28, -11],
      [s * 11, -15],
    ]);
    patch(g, 0x646047, 3.08, [
      [s * 30, -30],
      [s * 29, -36],
      [s * 12, -20],
    ]);
    for (const [z, r, color] of [
      [4.11, 2.25, seam],
      [4.28, 1.79, brass],
      [4.43, 1.3, 0x835026],
    ]) {
      cyl(g, color, s * 29.33, -2.91, z, r, 0.19).rotation.x = Math.PI / 2;
    }
    orb(g, 0xd59f53, s * 29.33, -2.81, 4.52, 0.86, 0.86, 0.16);
  }
}

export function jacket(parent: T.Object3D): T.Group {
  const root = group(parent);
  root.name = "Canvas jacket";
  trousers(root);
  coat(root);
  collar(root);
  pocket(root);
  bake(root);
  return root;
}
