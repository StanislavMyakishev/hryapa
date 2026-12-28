import * as T from "three";
import { maps, rows } from "./hand-texture";
import { grade } from "./retro";
import { makeCuff } from "./cuff";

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

export type HandPose = {
  fingers: T.Vector3Tuple[][];
  // Optional finger motion, applied to skin, nail and bone together.
  flex?: (finger: number, point: T.Vector3) => void;
};

const gunPose: HandPose = {
  flex(i, p) {
    if (i !== 0) return;
    const curl = T.MathUtils.smoothstep(-p.z, 0, 52);
    p.z += curl * 12;
    p.x -= curl * 6;
  },
  fingers: [
    [
      [40, -91, 128],
      [54, -80, 9],
      [49, -83, -64],
      [10, -92, -79],
      [-23, -92, -66],
    ],
    [
      [48, -109, 132],
      [57, -114, 21],
      [28, -116, -18],
      [-41, -115, -8],
      [-55, -112, 54],
    ],
    [
      [45, -125, 137],
      [55, -147, 43],
      [30, -148, -5],
      [-41, -149, 7],
      [-56, -144, 69],
    ],
    [
      [32, -141, 144],
      [48, -175, 65],
      [26, -175, 17],
      [-39, -176, 23],
      [-53, -171, 75],
    ],
    [
      [6, -103, 139],
      [-34, -83, 106],
      [-58, -75, 80],
      [-65, -75, 49],
      [-60, -85, 18],
    ],
  ],
};

export const bottlePose: HandPose = {
  fingers: [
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
  ],
};

// The hand, tendons and skeleton all share the revolver's local coordinate frame.
// Dimensions below are in millimetres. Joint centers stay fixed while the grip thins.

export function makeGrip(root: T.Group, pose: HandPose = gunPose) {
  const skin = section(),
    bone = section(),
    cord = section();
  const color = new T.Color();
  // Cross-sections for the wrist use fixed axes. Finger sections follow each bend.
  function tube(
    part: Section,
    path: Ring[],
    col: number,
    steps = 10,
    slim = 0.45,
    axial = false,
    area: keyof typeof rows = "palm",
  ) {
    const [first, end] = rows[area];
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
        const ao = shade * (0.86 + 0.14 * Math.sin(theta));
        color
          .setHex(col)
          .multiplyScalar(ao)
          .toArray(part.color, part.color.length);
        part.uv.push(
          j / steps,
          (first + 0.5 + ((end - first) * i) / (pts.length - 1)) /
            maps[0].image.height,
        );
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
      [0, 0.68, 0.52],
      [0.11, 1.05, 0.96],
      [0.31, 0.72, 1],
      [0.72, 0.69, 0.91],
      [0.92, 1.03, 1],
      [1, 0.63, 0.58],
    ];
    const path = rows.map<Ring>(([t, m, shade]) => {
      const center = A.clone().lerp(B, t);
      const width = r * m * (1 + (tip - 1) * t);
      return [center.x, center.y, center.z, width, width * 0.94, shade];
    });
    tube(bone, path, 0xffedc3, 6, 1, false, "bone");
  }
  function joint(x: number, y: number, z: number, r: number) {
    tube(
      bone,
      [
        [x, y, z - r * 0.89, r * 0.52, r * 0.5, 0.68],
        [x, y, z, r, r, 1],
        [x, y, z + r * 0.86, r * 0.56, r * 0.56, 0.77],
      ],
      0xffe5b3,
      6,
      1,
      true,
      "bone",
    );
  }
  // Wrist to forearm: two long bones, their carpal ends and flexor tendons.
  shaft([4, -102, 148], [35, -118, 219], 17, 0.87);
  shaft([29, -148, 150], [60, -169, 219], 15, 0.86);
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
      [13, -117, 101, 42, 48, 0.82],
      [13, -117, 129, 53, 61],
      [17, -121, 145, 52, 59],
      [21, -126, 158, 47, 54, 0.82],
      [29, -129, 176, 46, 52, 1.08],
      [37, -130, 195, 50, 55, 0.81],
      [46, -135, 216, 50, 54, 0.44],
    ],
    0xedac83,
    10,
    0.36,
    true,
    "wrist",
  );
  // Thenar eminence and palm arch. The thumb wraps on the camera side of the stock.
  tube(
    skin,
    [
      [54, -118, 15, 20, 42, 0.69],
      [51, -119, 45, 34, 62, 0.83],
      [43, -118, 78, 44, 75, 1.02],
      [21, -114, 110, 63, 73],
      [5, -112, 132, 58, 65, 0.99],
      [12, -117, 149, 49, 55, 0.88],
      [20, -121, 161, 41, 46, 0.74],
    ],
    0xf5ae8a,
    10,
    0.18,
    true,
  );
  tube(
    skin,
    [
      [-43, -80, 56, 21, 25, 0.78],
      [-42, -87, 82, 27, 32, 0.95],
      [-30, -94, 109, 36, 43, 1.08],
      [-17, -102, 130, 36, 42],
      [3, -114, 151, 30, 35, 0.85],
    ],
    0xf8b790,
    9,
    0.21,
    true,
  );
  // Each finger has its own metacarpal, bent proximal/middle/distal phalanges
  // and a continuous outer pad. The index reaches around the trigger.
  const { fingers, flex: bend } = pose;
  const starts: number[][] = [];
  for (const [i, pts] of fingers.entries()) {
    starts.push([skin.xyz.length, bone.xyz.length]);
    const r = [17, 18.5, 17, 14.8, 22][i],
      last = pts.length - 1;
    const rings: Ring[] = [];
    for (let k = 0; k <= last; k++) {
      const p = pts[k];
      const width = r * [0.79, 1.08, 1.04, 0.97, 0.84][k];
      joint(...p, width * 0.7);
      if (k < last) {
        const e = pts[k + 1];
        shaft(p, e, width * 0.65, k === last - 1 ? 0.79 : 0.96);
        rings.push([...p, width, width, k === 1 ? 1.06 : 0.93]);
        const crease = vec(p).lerp(vec(e), 0.84);
        rings.push([
          crease.x,
          crease.y,
          crease.z,
          width * 0.91,
          width * 0.92,
          0.69,
        ]);
      } else {
        rings.push([...p, width, width]);
        const end = vec(p).addScaledVector(
          vec(p)
            .sub(vec(pts[k - 1]))
            .normalize(),
          width * 0.59,
        );
        rings.push([end.x, end.y, end.z, width * 0.45, width * 0.48, 0.86]);
      }
    }
    tube(skin, rings, i === 4 ? 0xffb98a : 0xeea176, 8, 0.4, false, "finger");
    if ((i > 0 && pose === gunPose) || i === 4) {
      const [x, y, z] = pts[last];
      const thumb = i === 4;
      const nail = (
        thumb
          ? [
              [x - 12, y + 9, z - 5, 3, 7, 0.6],
              [x - 17, y + 10, z + 2, 4.5, 11],
              [x - 22, y + 14, z + 16, 4.5, 11],
              [x - 20, y + 14, z + 21, 3, 8, 0.75],
            ]
          : [
              [x - r * 0.76, y, z - 15, 3, 6, 0.68],
              [x - r * 0.8, y, z - 10, 3.8, 8.5],
              [x - r * 0.78, y, z + 1, 3.6, 8.5],
              [x - r * 0.68, y, z + 6, 3, 6, 0.8],
            ]
      ) as Ring[];
      tube(skin, nail, 0xffd0ab, 6, 0.24, true, "nail");
    }
  }
  for (const j of [0, 1, 2]) {
    const y = -78 - 17 * j;
    tube(
      cord,
      [
        [-48, y, 84, 3],
        [-38, y - 1, 123, 3.8],
        [-18, y - 9, 159, 3.2],
        [18, y - 19, 213, 3.7],
      ],
      j === 0 ? 0xcf9a75 : 0xba694e,
      7,
    );
  }
  function mesh(part: Section, name: string, map: T.Texture | null = null) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(part.xyz, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(part.color, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(part.uv, 2));
    geo.setIndex(part.tri);
    geo.computeVertexNormals();
    if (bend && part !== cord) {
      const offset = new Float32Array(part.xyz.length);
      const v = new T.Vector3();
      const start = starts.map((s) => s[part === skin ? 0 : 1]);
      start.push(offset.length);
      for (let i = 0; i < fingers.length; i++) {
        for (let k = start[i]; k < start[i + 1]; k += 3) {
          v.fromArray(part.xyz, k).multiplyScalar(1000);
          bend(i, v);
          offset[k] = v.x * 0.001 - part.xyz[k];
          offset[k + 1] = v.y * 0.001 - part.xyz[k + 1];
          offset[k + 2] = v.z * 0.001 - part.xyz[k + 2];
        }
      }
      geo.morphTargetsRelative = true;
      geo.morphAttributes.position = [new T.BufferAttribute(offset, 3)];
    }
    const material = grade(
      new T.MeshStandardMaterial({
        map,
        vertexColors: true,
        flatShading: true,
        roughness: 0.79,
        alphaTest: part === skin ? 0.5 : 0,
      }),
    );
    const m = new T.Mesh(geo, material);
    m.name = name;
    m.frustumCulled = false;
    root.add(m);
    return m;
  }
  const outer = mesh(skin, "Skin", maps[0]),
    inner = mesh(bone, "Skeleton", maps[0]),
    tendons = mesh(cord, "Tendons");
  makeCuff(root);
  let last = -1;
  function updateGrip(hp: number, flex = 0) {
    if (outer.morphTargetInfluences && inner.morphTargetInfluences)
      outer.morphTargetInfluences[0] = inner.morphTargetInfluences[0] = flex;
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
