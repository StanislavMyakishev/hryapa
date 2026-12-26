import * as T from "three";

type Ring = [...T.Vector3Tuple, width: number, height?: number, shade?: number];
type Section = {
  xyz: number[];
  thin: number[];
  color: number[];
  uv: number[];
  tri: number[];
};
const section = (): Section => ({
  xyz: [],
  thin: [],
  color: [],
  uv: [],
  tri: [],
});
const vec = ([x, y, z]: T.Vector3Tuple | Ring) => new T.Vector3(x, y, z);

// The hand, tendons and skeleton all share the revolver's local coordinate frame.
// Dimensions below are in millimetres. Joint centers stay fixed while the grip thins.

export function makeGrip(root: T.Group, bottle = false) {
  const skin = section(),
    bone = section(),
    cord = section(),
    cuff = section();
  const color = new T.Color();
  // Cross-sections for the wrist use fixed axes. Finger sections follow each bend.
  function tube(
    part: Section,
    path: Ring[],
    col: number,
    steps = 10,
    slim = 0.45,
    axial = false,
  ) {
    const v0 = part.xyz.length / 3,
      pts = path.map(vec);
    const up = new T.Vector3(0, 1, 0);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i],
        t = pts[Math.min(pts.length - 1, i + 1)]
          .clone()
          .sub(pts[Math.max(0, i - 1)])
          .normalize();
      const side = axial
        ? new T.Vector3(1, 0, 0)
        : up.clone().cross(t).normalize();
      const top = axial ? up : t.clone().cross(side);
      const [, , , a, b = a, shade = 1] = path[i];
      for (let j = 0; j <= steps; j++) {
        const theta = (Math.PI * 2 * j) / steps;
        const d = side
          .clone()
          .multiplyScalar(a * Math.cos(theta))
          .addScaledVector(top, b * Math.sin(theta));
        const full = p.clone().add(d).multiplyScalar(0.001);
        const thin = p.clone().addScaledVector(d, slim).multiplyScalar(0.001);
        full.toArray(part.xyz, part.xyz.length);
        thin.toArray(part.thin, part.thin.length);
        const ao = shade * (0.91 + 0.09 * Math.sin(theta));
        color
          .setHex(col)
          .multiplyScalar(ao)
          .toArray(part.color, part.color.length);
        part.uv.push(j / steps, i / (pts.length - 1));
        if (j < steps && i > 0) {
          const c = v0 + i * (steps + 1) + j,
            prev = c - steps - 1;
          part.tri.push(prev, prev + 1, c, c, prev + 1, c + 1);
        }
      }
    }
    const last = v0 + (pts.length - 1) * (steps + 1);
    for (let j = 1; j < steps - 1; j++) {
      part.tri.push(v0, v0 + j + 1, v0 + j, last, last + j, last + j + 1);
    }
  }
  function shaft(a: T.Vector3Tuple, b: T.Vector3Tuple, r: number, tip = 1) {
    const A = vec(a),
      B = vec(b);
    const rows = [
      [0, 0.62, 0.7],
      [0.06, 1.08, 0.91],
      [0.17, 1, 0.97],
      [0.35, 0.7, 1],
      [0.72, 0.69, 0.97],
      [0.87, 0.96, 0.93],
      [0.95, 1.04, 0.98],
      [1, 0.62, 0.63],
    ];
    const path = rows.map<Ring>(([t, m, shade]) => {
      const center = A.clone().lerp(B, t);
      const width = r * m * (1 + (tip - 1) * t);
      return [center.x, center.y, center.z, width, width * 0.94, shade];
    });
    tube(bone, path, 0xffe6b5, 8);
  }
  function joint(
    x: number,
    y: number,
    z: number,
    r: number,
    h = r,
    part = bone,
    col = 0xffebc3,
  ) {
    tube(
      part,
      [-0.95, -0.62, 0, 0.62, 0.95].map((f) => {
        const w = Math.sqrt(1 - f * f);
        return [x, y, z + f * r, r * w, h * w, 0.98 - 0.16 * f * f];
      }),
      col,
      9,
      0.53,
      true,
    );
  }
  // Wrist to forearm: two long bones, their carpal ends and flexor tendons.
  shaft([4, -102, 148], [122, -166, 399], 19, 0.82);
  shaft([29, -148, 150], [157, -219, 398], 16, 0.78);
  for (const [x, y, z, r] of [
    [6, -102, 141, 16],
    [19, -119, 148, 15],
    [22, -141, 145, 14],
    [46, -109, 130, 13],
    [37, -130, 139, 14],
    [8, -125, 137, 14],
    [0, -93, 121, 13],
  ])
    joint(x, y, z, r);
  tube(
    skin,
    [
      [11, -116, 97, 36, 45, 0.85],
      [17, -119, 127, 51, 61],
      [18, -122, 150, 49, 56],
      [24, -127, 170, 45, 51, 0.9],
      [34, -129, 191, 47, 51],
      [52, -137, 231, 51, 59],
      [82, -146, 282, 57, 65],
      [120, -172, 353, 48, 57],
      [147, -196, 423, 44, 51],
    ],
    0xecad81,
    15,
    0.36,
    true,
  );
  // Thenar eminence and palm arch. The thumb wraps on the camera side of the stock.
  tube(
    skin,
    [
      [57, -118, 20, 19, 49, 0.82],
      [52, -120, 46, 34, 65],
      [42, -121, 78, 43, 72],
      [19, -113, 107, 62, 70],
      [11, -110, 127, 56, 64],
      [14, -116, 143, 50, 53],
      [22, -121, 158, 39, 42, 0.86],
    ],
    0xf0af87,
    14,
    0.18,
    true,
  );
  tube(
    skin,
    [
      [-40, -85, 41, 20, 24],
      [-32, -84, 73, 28, 34],
      [-26, -97, 104, 34, 44],
      [-11, -105, 129, 33, 38],
      [10, -112, 147, 21, 26],
    ],
    0xf8b78d,
    12,
    0.21,
    true,
  );
  // Each finger has its own metacarpal, bent proximal/middle/distal phalanges
  // and a continuous outer pad. The index reaches around the trigger.
  const fingers: T.Vector3Tuple[][] = bottle
    ? [
        [
          [40, -91, 128],
          [59, -65, 56],
          [57, -56, 6],
          [12, -56, -30],
          [-36, -54, -21],
        ],
        [
          [48, -109, 132],
          [66, -98, 48],
          [55, -91, 2],
          [5, -91, -35],
          [-43, -91, -14],
        ],
        [
          [45, -125, 137],
          [63, -128, 52],
          [53, -125, 0],
          [6, -125, -35],
          [-48, -124, -9],
        ],
        [
          [32, -141, 144],
          [57, -158, 65],
          [58, -154, 12],
          [12, -154, -31],
          [-38, -153, -20],
        ],
        [
          [6, -103, 139],
          [-33, -78, 91],
          [-57, -69, 76],
          [-68, -67, 47],
          [-65, -67, 18],
        ],
      ]
    : [
        [
          [40, -91, 128],
          [54, -80, 9],
          [51, -83, -49],
          [19, -90, -67],
          [-15, -88, -53],
        ],
        [
          [48, -109, 132],
          [56, -114, 21],
          [32, -118, -8],
          [-23, -118, -8],
          [-54, -115, 18],
        ],
        [
          [45, -125, 137],
          [55, -147, 43],
          [28, -148, 8],
          [-28, -148, 10],
          [-52, -144, 40],
        ],
        [
          [32, -141, 144],
          [47, -176, 71],
          [21, -173, 32],
          [-22, -172, 32],
          [-46, -168, 59],
        ],
        [
          [6, -103, 139],
          [-33, -78, 91],
          [-54, -70, 53],
          [-62, -70, 18],
          [-56, -78, -8],
        ],
      ];
  for (const [i, pts] of fingers.entries()) {
    const r = [17, 18, 16.3, 14, 20][i],
      last = pts.length - 1;
    const rings: Ring[] = [];
    for (let k = 0; k <= last; k++) {
      const p = pts[k];
      const width = r * [0.79, 1.08, 0.99, 0.92, 0.78][k];
      joint(...p, width * 0.68);
      if (k < last) {
        const e = pts[k + 1];
        shaft(p, e, width * 0.64, k === last - 1 ? 0.79 : 0.96);
        rings.push([...p, width, width, k === 1 ? 1.06 : 0.93]);
        const center = vec(p).lerp(vec(e), 0.55);
        rings.push([
          center.x,
          center.y,
          center.z,
          width * 0.95,
          width * 0.93,
          1,
        ]);
        const crease = vec(p).lerp(vec(e), 0.88);
        rings.push([
          crease.x,
          crease.y,
          crease.z,
          width * 0.88,
          width * 0.91,
          0.78,
        ]);
      } else {
        rings.push([...p, width, width]);
        const end = vec(p).lerp(vec(pts[k - 1]), -0.25);
        rings.push([end.x, end.y, end.z, width * 0.45, width * 0.48, 0.86]);
      }
    }
    tube(skin, rings, i === 4 ? 0xffbe94 : 0xf0aa80, 10, 0.4);
    if (i > 0 && (!bottle || i === 4)) {
      const [x, y, z] = pts[last];
      const nail: Ring[] = [
        [x - 8, y, z - 12, 3, 7],
        [x - 11, y, z - 5, 4, 9],
        [x - 11, y, z + 5, 4, 8],
        [x - 8, y, z + 9, 3, 5],
      ];
      tube(skin, nail, i === 4 ? 0xffdcc0 : 0xf6c29d, 8, 0.27, true);
    }
  }
  for (const j of [0, 1, 2]) {
    const y = -78 - 17 * j;
    tube(
      cord,
      [
        [-42, y, 84, 3],
        [-32, y - 1, 123, 3.8],
        [-19, y - 5, 159, 3.2],
        [11, y - 13, 213, 3.7],
        [51, y - 33, 290, 5],
      ],
      j === 0 ? 0xcf9a75 : 0xba694e,
      7,
    );
  }
  // Rolled work shirt and the stitched, worn leather cuff stay intact.
  tube(
    cuff,
    [
      [67, -147, 256, 61, 68, 0.65],
      [70, -148, 263, 69, 74],
      [79, -151, 278, 70, 78],
      [89, -155, 291, 68, 76, 0.63],
      [120, -174, 344, 80, 89],
      [165, -199, 438, 98, 96],
    ],
    0x32565b,
    13,
    1,
    true,
  );
  tube(
    cuff,
    [
      [48, -135, 218, 54, 60, 0.58],
      [50, -136, 222, 58, 64],
      [61, -142, 245, 62, 68],
      [63, -144, 248, 58, 64, 0.55],
    ],
    0x563323,
    14,
    1,
    true,
  );
  for (const z of [224, 241]) {
    const x = (z - 222) * 0.48 + 50,
      y = -136 - (z - 222) * 0.26;
    tube(
      cuff,
      [
        [x, y, z, 59 + (z - 222) * 0.19, 65 + (z - 222) * 0.19],
        [
          x + 0.8,
          y - 0.5,
          z + 2,
          59.5 + (z - 222) * 0.19,
          65.5 + (z - 222) * 0.19,
        ],
      ],
      0xba8343,
      14,
      1,
      true,
    );
  }
  joint(15, -94, 231, 7, 7, cuff, 0xe6a348);
  function mesh(part: Section, name: string, map: T.Texture | null = null) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(part.xyz, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(part.color, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(part.uv, 2));
    geo.setIndex(part.tri);
    geo.computeVertexNormals();
    const material = new T.MeshStandardMaterial({
      map,
      vertexColors: true,
      flatShading: true,
      roughness: 0.79,
      alphaTest: map ? 0.5 : 0,
    });
    const m = new T.Mesh(geo, material);
    m.name = name;
    m.frustumCulled = false;
    root.add(m);
    return m;
  }
  const outer = mesh(skin, "Skin", maps[0]),
    inner = mesh(bone, "Skeleton"),
    tendons = mesh(cord, "Tendons");
  mesh(cuff, "Cuff");
  let last = -1;
  function updateGrip(hp: number) {
    const stage = hp >= 80 ? 0 : hp >= 60 ? 1 : hp >= 40 ? 2 : hp >= 20 ? 3 : 4;
    if (last === stage) return;
    last = stage;
    outer.visible = stage < 4;
    inner.visible = stage >= 2;
    tendons.visible = stage > 0 && stage < 4;
    outer.material.map = maps[Math.min(3, stage)];
    outer.material.color.setHex(
      [0xffffff, 0xeee7d9, 0xdbcac6, 0xc79991, 0xffffff][stage],
    );
    const pos = outer.geometry.attributes.position;
    const weight = [0, 0.17, 0.43, 0.72, 1][stage];
    for (let i = 0; i < skin.xyz.length; i++)
      pos.array[i] = skin.xyz[i] + (skin.thin[i] - skin.xyz[i]) * weight;
    pos.needsUpdate = true;
    outer.geometry.computeVertexNormals();
  }
  updateGrip(100);
  return updateGrip;
}

// Seed all four maps with the same marks so damage grows in place.
// Both hands share these small RGBA textures and restore the same skin on heal.
function skinMap(stage: number) {
  const rgba = new Uint8Array(64 * 64 * 4);
  let seed = 76211;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const marks = Array.from({ length: 28 }, () => [
    rand() * 64,
    rand() * 64,
    2 + rand() * 7,
    rand(),
  ]);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const dust = rand();
      let v = 0;
      for (const [a, b, r, t] of marks) {
        const d = Math.min(Math.abs(a - x), 64 - Math.abs(a - x));
        v = Math.max(
          v,
          (1 - (d * d + 0.64 * (b - y) ** 2) / (r * r)) * (0.5 + 0.55 * t),
        );
      }
      const stain = v + 0.14 * dust + 0.08 * Math.sin((x + y) * 0.41);
      if (stage >= 2 && stain > (stage === 2 ? 0.99 : 0.71)) continue;
      let rgb = [255, 251, 242];
      if (stain > 1.17 - 0.221 * stage) rgb = [123, 36, 35];
      else if (stain > 0.94 - 0.195 * stage) rgb = [189, 105, 98];
      else if (stain > 0.6 - 0.1 * stage) rgb = [237, 218, 193];
      const a = 0.87 + 0.13 * dust;

      const i = 4 * (64 * y + x);
      rgba[i] = a * rgb[0];
      rgba[i + 1] = a * rgb[1];
      rgba[i + 2] = a * rgb[2];
      rgba[i + 3] = 255;
    }
  const map = new T.DataTexture(rgba, 64, 64);
  map.flipY = true;
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}
const maps = [0, 1, 2, 3].map(skinMap);
