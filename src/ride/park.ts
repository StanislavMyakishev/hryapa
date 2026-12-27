import * as T from "three";
import { Batch, homestead, type V } from "./scenery";
import { landscape } from "./materials";
import {
  length,
  line,
  frame,
  geometry,
  turns,
  width,
  hills,
  gorge,
  bridge,
  jump,
  clamp,
  smooth,
} from "./circuit";
import { RunRandom } from "./random";
import { grid } from "./race";

const { abs, cos, sin, PI } = Math;
const ivory = 0xfff0cc,
  red = 0xff4021,
  dark = 0x20202f,
  gold = 0xffbf22;
function point(d: number, u: number, h = 0): V {
  const f = frame(d, u);
  return [f.x, f.y + h, f.z];
}
function strip(
  b: Batch,
  d: number,
  end: number,
  u: number,
  v: number,
  h: number,
  c: number,
) {
  b.quad(point(d, u, h), point(d, v, h), point(end, v, h), point(end, u, h), c);
}
function ribbon(
  b: Batch,
  d: number,
  end: number,
  u: number,
  v: number,
  y: number,
  h: number,
  c: number,
) {
  b.quad(point(d, u, y), point(end, v, y), point(end, v, h), point(d, u, h), c);
}
function banner(parent: T.Group) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#181422";
  g.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 32; i++)
    for (let j = 0; j < 4; j++)
      if ((i + j) % 2 === 0 && (i < 6 || i >= 26)) {
        g.fillStyle = "#fff2cd";
        g.fillRect(i * 32, j * 32, 32, 32);
      }
  g.fillStyle = "#ff4726";
  g.beginPath();
  g.moveTo(187, 128);
  g.lineTo(225, 0);
  g.lineTo(837, 0);
  g.lineTo(799, 128);
  g.fill();
  g.font = "101px 'Jersey 10',monospace";
  g.textAlign = "center";
  g.transform(1, 0, -0.17, 1, 10, 0);
  g.fillStyle = "#451b20";
  g.fillText("HOG  CUP", 516, 102, 542);
  g.fillStyle = "#fff6cb";
  g.fillText("HOG  CUP", 512, 97, 542);
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  const sign = new T.Mesh(
    new T.PlaneGeometry(14.4, 1.8),
    new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide }),
  );
  sign.position.set(0, frame(line).y + 5.88, -line + 0.32);
  parent.add(sign);
}
function festival(parent: T.Group, b: Batch) {
  banner(parent);
  const y = frame(line).y;
  b.box([0, y + 4.9, -line], 14.74, 1.96, 0.6, dark);
  b.box([0, y + 6.85, -line], 14.74, 0.16, 0.65, gold);
  for (const s of [-1, 1]) {
    for (const z of [-0.35, 0.35])
      b.box([s * 7.12, y - 2, -line + z], 0.34, 7, 0.2, dark);
    for (let i = 0; i < 7; i++)
      b.box(
        [s * 7.12, y + i * 0.68, -line],
        0.48,
        0.43,
        0.98,
        i % 2 ? ivory : red,
      );
    // Staggered spectators, timber benches and striped awnings.
    for (let j = 0; j < 4; j++) {
      const d = 6 + j * 13,
        p = point(d, s * 12);
      for (let row = 0; row < 5; row++) {
        const x = p[0] + s * row * 1.1,
          base = p[1] + 0.65 * row;
        b.box([x, base - 3, p[2]], 1.2, 3.5, 12, 0x76504a);
        for (let i = 0; i < 13; i++) {
          const z = p[2] - 5.5 + i * 0.9;
          if ((i * 3 + j + row) % 7 === 0) continue;
          const shirt = [gold, red, 0x437677, ivory, 0x4469a1, 0x3c2436][
            (i * 5 + row * 3 + j) % 6
          ];
          b.box([x, base + 0.5, z], 0.41, 0.63, 0.54, shirt);
          b.box([x, base + 1.12, z], 0.37, 0.35, 0.37, 0xf4a575);
          b.box([x - 0.05 * s, base + 1.45, z], 0.54, 0.12, 0.43, dark);
        }
      }
      for (const z of [-5.7, 5.7])
        b.box([p[0] + s * 4, p[1], p[2] + z], 0.22, 5.6, 0.24, dark);
      for (let k = 0; k < 8; k++)
        b.box(
          [p[0] + s * 1.96, p[1] + 5.55, p[2] - 5.25 + k * 1.5],
          7,
          0.23,
          1.5,
          k % 2 ? ivory : s === 1 ? red : 0x16888e,
        );
    }
    for (let i = 0; i < 13; i++) {
      const d = -16 + i * 8.4,
        u = s * 9.65;
      b.box(point(d, u, -2), 0.092, 7.36, 0.092, dark);
      ribbon(
        b,
        d,
        d + 1.35,
        u,
        u,
        2.1,
        5.32,
        i % 3 === 0 ? ivory : i % 3 === 1 ? red : gold,
      );
      ribbon(
        b,
        d + 0.06,
        d + 1.29,
        u - 0.012 * s,
        u - 0.012 * s,
        2.44,
        2.76,
        dark,
      );
    }
  }
  for (const [d, u] of grid) {
    strip(b, d + 1.58, d + 1.74, u - 0.91, u + 0.91, 0.026, ivory);
    for (const s of [-1, 1])
      strip(b, d + 0.68, d + 1.62, u + s * 0.91, u + s * 0.79, 0.025, ivory);
  }
  for (let i = -9; i < 9; i++)
    for (let j = 0; j < 3; j++)
      strip(
        b,
        line + j * 0.57,
        line + (j + 1) * 0.57,
        i * 0.57,
        (i + 1) * 0.57,
        0.026,
        (i + j) % 2 ? ivory : dark,
      );
}
function chevron(b: Batch, d: number, sign: number) {
  const u = -sign * (width(d) + 0.48);
  for (const s of [-1, 1])
    b.box(point(d, u + s * 0.59, -0.3), 0.12, 2.32, 0.12, 0x44333b);
  const at = (a: number, h: number, v = 0) => point(d - v, u + sign * a, h);
  b.quad(at(-1, 1.3), at(1, 1.3), at(1, 2.93), at(-1, 2.93), dark);
  for (const s of [-1, 1])
    b.quad(
      at(0.1, 2.11, 0.04),
      at(0.83, 2.11, 0.04),
      at(-0.08, 2.11 + s * 0.74, 0.04),
      at(-0.81, 2.11 + s * 0.74, 0.04),
      gold,
      1.32,
    );
}
function terrain(parent: T.Group, mat: Awaited<ReturnType<typeof landscape>>) {
  const soil = new Batch(),
    b = new Batch(),
    leaves = new Batch();
  const random = new RunRandom(734);
  const route = Array.from({ length: Math.ceil(length / 4) }, (_, i) =>
    geometry(i * 4),
  );
  function nearest(x: number, z: number) {
    let best = 1600;
    for (const q of route)
      best = Math.min(best, (x - q.x) ** 2 + (z - q.z) ** 2);
    return Math.sqrt(best);
  }
  const altitude = (x: number, z: number) => hills(x, z) - gorge(x, z) - 0.63;
  const n = 145;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const x = i * 7 - 310,
        z = j * 7 - 507;
      const dist = x < -35 || x > 414 || abs(z) > 310 ? 40 : nearest(x, z);
      const y =
        altitude(x, z) -
        2.55 * smooth((19 - dist) / 8) +
        smooth((dist - 20) / 18) * sin(x * 0.07 + z * 0.09) * 2.12;
      const a = soil.vertex(
        [x, y, z],
        0xb0a700,
        0.83 + 0.14 * cos(z * 0.062 + x * 0.03),
        x + 399,
        z,
      );
      if (i && j) soil.indices.push(a - n - 1, a - 1, a, a, a - n, a - n - 1);
    }
  const farms = [
    [-23, -91],
    [23, -116],
    [103, -138],
    [233, -111],
    [340, -166],
    [326, 49],
    [193, 199],
    [51, 93],
  ];
  for (let i = 0; i < 3750; i++) {
    const x = random.range(-126, 544),
      z = random.range(-416, 408);
    if (
      nearest(x, z) < 13 ||
      farms.some(([a, b]) => Math.abs(a - x) < 11 && Math.abs(z - b) < 11) ||
      (abs(x) < 25 && abs(z) < 68) ||
      sin(z * 0.041 + x * 0.03) + sin(z * 0.08 - x * 0.025) < -0.53
    )
      continue;
    const y = altitude(x, z) - 2.6,
      h = random.range(6, 19),
      w = h * 0.36;
    const color = [0xbba754, 0x788249, 0xe29b45, 0x7f9a47, 0xbb6e37][
      random.pick(5)
    ];
    if (h > 12) b.box([x, y - 1, z], 0.52, h * 0.56, 0.52, 0x50302e);
    for (let j = 0; j < 2; j++) {
      const a = i * 2.39 + (j * PI) / 2,
        dx = cos(a) * w,
        dz = sin(a) * w;
      const base = y + h * 0.17;
      leaves.quad(
        [x - dx, base, z - dz],
        [x + dx, base, z + dz],
        [x + dx, y + h, z + dz],
        [x - dx, y + h, z - dz],
        color,
        1.38,
      );
    }
  }
  for (const [x, z] of farms) homestead(b, [x, altitude(x, z), z]);
  soil.attach(parent, mat.ground).renderOrder = -2;
  b.attach(parent, mat.solid);
  leaves.attach(parent, mat.foliage);
}
export async function park(renderer: T.WebGLRenderer, scene: T.Scene) {
  const shade = document.createElement("canvas");
  shade.width = 256;
  shade.height = 4096;
  const ctx = shade.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 256, 4096);
  ctx.scale(4, 4096 / 1920);
  ctx.translate(32, 0);
  ctx.fillStyle = "#9f9f9f";
  ctx.fillRect(-6, line + 1, 14, 1.9);
  ctx.fillStyle = "#777";
  ctx.fillRect(-14, 0, 11, 54);
  for (let s = 0; s < length; s += 11) {
    const u = sin(s * 0.028) * 4.5;
    ctx.fillStyle = "#4a4a4a";
    ctx.beginPath();
    ctx.ellipse(u * 2, s, 5, 1.1, 0.42, 0, PI * 2);
    ctx.fill();
  }
  const mat = await landscape(renderer, shade, true);
  scene.add(mat.sky);
  const parent = new T.Group();
  scene.add(parent);
  terrain(parent, mat);
  const set = new Batch();
  festival(parent, set);
  for (const t of turns) {
    for (let d = t.entry + 4; d < t.end; d += 12) chevron(set, d, t.sign);
    for (let j = 0; j < 3; j++)
      for (const s of [-1, 1]) {
        const d = t.entry - 6 - j * 9;
        strip(
          set,
          d,
          d + 0.47,
          s * 2.42,
          s * 4.86,
          0.022,
          j === 2 ? ivory : j === 1 ? gold : red,
        );
      }
  }
  // The narrow viaduct has a solid maintenance walkway outside each rail.
  for (let d = bridge - 56; d < bridge + 60; d += 15)
    for (const s of [-1, 1]) {
      const u = s * 8.13;
      set.box(point(d, u, -18), 0.81, 21, 0.81, red);
      set.box(point(d, u, 2.94), 1.05, 0.27, 1.04, ivory);
      ribbon(set, d, d + 15, u, u, 2.45, 2.74, red);
    }
  for (let j = 0; j < 5; j++)
    for (const s of [-1, 1]) {
      const d = jump - 12 + j * 2.5;
      set.quad(
        point(d, 4.76 * s, 0.04),
        point(d + 1.19, 4.76 * s, 0.04),
        point(d + 2.7, 0, 0.04),
        point(d + 1.51, 0, 0.04),
        j % 2 ? ivory : gold,
      );
    }
  // Farm fences at the edges of the service strip visually separate
  // foreground turf from crops and provide speed cues on the straights.
  for (let i = 0; i < length - 5; i += 4) {
    if (i < 58 || Math.abs(i - bridge) < 69 || i > length - 20) continue;
    for (const dir of [-1, 1]) {
      const u = dir * 9.38;
      set.box(point(i, u, -0.25), 0.19, 1.52, 0.19, 0x6a4832);
      for (const h of [0.48, 0.99])
        ribbon(set, i, i + 4, u, u, h, h + 0.17, 0xac8153);
    }
  }
  set.attach(parent, mat.solid);
  const count = Math.ceil(length / 1.82);
  for (let start = 0; start < count; start += 45) {
    const road = new Batch(),
      b = new Batch();
    for (let i = start; i <= Math.min(count, start + 45); i++) {
      const d = (length * i) / count,
        w = width(d),
        f = frame(d);
      const span = [-16, -10, -w, -w * 0.5, 0, w * 0.5, w, 10, 16];
      for (const [j, u] of span.entries()) {
        const v: V = [
          f.x + cos(f.angle) * u,
          f.y + u * Math.tan(f.bank),
          f.z + sin(f.angle) * u,
        ];
        if (abs(u) > 12) v[1] = hills(v[0], v[2]) - gorge(v[0], v[2]) - 0.83;
        const a = road.vertex(v, 0xaea000, 0.89, (4 * u) / w, d);
        const n = span.length;
        if (i > start && j)
          road.indices.push(a - n - 1, a - 1, a, a, a - n, a - n - 1);
      }
      if (i === start) continue;
      const prev = (length * (i - 1)) / count,
        other = width(prev);
      for (const s of [-1, 1]) {
        const u = (w + 0.39) * s,
          v = (other + 0.39) * s;
        const bridgeDeck = abs(d - bridge) < 61;
        const col = bridgeDeck
          ? i % 4 < 2
            ? gold
            : dark
          : i % 8 < 4
            ? ivory
            : red;
        ribbon(b, prev, d, v, u, -0.11, 0.68, col);
        ribbon(b, prev, d, v - 0.012 * s, u - 0.012 * s, 0.06, 0.21, dark);
        b.quad(
          point(prev, v, 0.68),
          point(prev, v + 0.28 * s, 0.68),
          point(d, u + 0.28 * s, 0.68),
          point(d, u, 0.68),
          ivory,
        );
        if (f.turn.sign === s && abs(f.bend) > 0.06)
          b.quad(
            point(prev, v - 0.46 * s, 0.02),
            point(prev, v - 1.11 * s, 0.028),
            point(d, u - 1.11 * s, 0.028),
            point(d, u - 0.46 * s, 0.02),
            i % 2 ? red : ivory,
          );
      }
    }
    road.attach(parent, mat.ground).renderOrder = -2;
    b.attach(parent, mat.solid);
  }
  return mat.sky;
}
