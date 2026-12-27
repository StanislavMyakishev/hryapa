import * as T from "three";
import { period, section } from "./course";
import { landscape } from "./materials";

export type V = [number, number, number];
const { sin, cos, abs, min, max } = Math;
const plus = ([x, y, z]: V, a: number, b: number, c = 0): V => [
  x + a,
  y + b,
  z + c,
];

// One indexed buffer per material per stretch, including all roadside props.
export class Batch {
  pos: number[] = [];
  color: number[] = [];
  uv: number[] = [];
  indices: number[] = [];
  vertex(p: V, hex: number, light: number, u = 0, v = 0) {
    this.pos.push(...p);
    this.color.push(
      ((hex >> 16) * light) / 255,
      (((hex >> 8) & 255) * light) / 255,
      ((hex & 255) * light) / 255,
    );
    this.uv.push(u, v);
    return this.pos.length / 3 - 1;
  }
  quad(a: V, b: V, c: V, d: V, col: number, k = 1) {
    const i = this.vertex(a, col, k, 0, 0);
    this.vertex(b, col, k, 1, 0);
    this.vertex(c, col, k, 1, 1);
    this.vertex(d, col, k, 0, 1);
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  tri(a: V, b: V, c: V, col: number, k = 1) {
    const i = this.vertex(a, col, k);
    this.vertex(b, col, k);
    this.vertex(c, col, k);
    this.indices.push(i, i + 1, i + 2);
  }
  box(p: V, w: number, h: number, l: number, col: number) {
    const x = w / 2,
      z = l / 2;
    const a = plus(p, -x, 0, z),
      b = plus(p, x, 0, z),
      c = plus(p, x, 0, -z),
      d = plus(p, -x, 0, -z);
    const e = plus(a, 0, h),
      f = plus(b, 0, h),
      g = plus(c, 0, h),
      j = plus(d, 0, h);
    this.quad(a, b, f, e, col, 0.77);
    this.quad(b, c, g, f, col, 0.55);
    this.quad(d, a, e, j, col);
    this.quad(e, f, g, j, col, 1.18);
    this.quad(c, d, j, g, col, 0.89);
  }
  rail(a: V, b: V, h: number, d: number, col: number) {
    const c = plus(b, 0, h),
      e = plus(a, 0, h);
    this.quad(a, b, c, e, col, 0.79);
    this.quad(e, c, plus(c, d, 0), plus(e, d, 0), col, 1.19);
  }
  attach(parent: T.Group, material: T.Material) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.color, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.indices);
    const mesh = new T.Mesh(g, material);
    parent.add(mesh);
    return mesh;
  }
}

// Blend from the factory yard into the hills over 36 m. The first yard
// straddles the finish line, so its ramps also wrap around the lap.
function district(s: number) {
  const d = min(abs(s - 78), abs(s - period - 78), abs(s - 1040));
  return 1 - T.MathUtils.smoothstep(d, 114, 150);
}

function hasGuard(s: number, side: number) {
  return (
    side * section(s + 2).curve < -0.0065 || (side === 1 && s >= 8 && s < 84)
  );
}
function terrain(s: number, u: number): V {
  const { x, y, width, bank } = section(s);
  const a = abs(u),
    side = Math.sign(u);
  const d = max(0, a - 5),
    t = (s * 2 * Math.PI) / period;
  const hill =
    sin(t * 7 + side * 1.6) +
    0.52 * cos(t * 13 + 1.4 * side) +
    0.76 * sin(0.073 * d + t * 4);
  const slope = min(1, d / 10) * min(11, d * 0.21) * hill;
  const cut = max(0, cos(t * 6 + side * 0.93) - 0.42) * min(19, d * 0.78);
  const shoulder = -0.25 * min(1, max(0, a - 4.1) * 0.63);
  const undulation = 0.15 * sin(t * 47 + u) * min(1, d / 3);
  const relief = 1 - district(s) * (1 - T.MathUtils.smoothstep(d, 25, 90));
  return [
    x + u + Math.sign(u) * min(a, 7) * (width * 1.46 - 1),
    y +
      bank * 1.46 * max(-5, min(u, 5)) +
      shoulder +
      relief * (slope + cut + undulation),
    -s,
  ];
}

export function homestead(b: Batch, p: V) {
  const red = 0xb8472e,
    ivory = 0xffdda5;
  b.box(plus(p, 0, -3), 10, 9, 13, red);
  for (let i = -9; i <= 9; i++) {
    b.box(plus(p, i * 0.51, -0.5, 6.51), 0.052, 6.5, 0.04, 0x732f24);
  }
  b.tri(
    plus(p, -5, 6, 6.5),
    plus(p, 5, 6, 6.5),
    plus(p, 0, 9.7, 6.5),
    0x823328,
  );
  for (const side of [-1, 1]) {
    b.box(plus(p, side * 4.85, -1, 6.56), 0.27, 7, 0.21, ivory);
    b.box(plus(p, side * 2.08, -1, 6.59), 0.2, 5.3, 0.16, ivory);
    const e = plus(p, side * 5.6, 5.86, 7.1),
      f = plus(p, 0, 10, 7.1);
    b.quad(
      e,
      f,
      plus(f, 0, 0, -14.2),
      plus(e, 0, 0, -14.2),
      side > 0 ? 0x39333b : 0x68544d,
    );
    b.rail(plus(e, 0, -0.26), plus(f, 0, -0.26), 0.29, 0.1, ivory);
    b.rail(plus(p, 0, 0.2, 6.68), plus(p, side * 2, 4, 6.68), 0.2, 0.06, ivory);
    b.box(plus(p, side * 5, 5.78), 0.22, 0.21, 14, ivory);
    for (let i = -2; i < 3; i++)
      b.box(plus(p, side * 5, 2.7, i * 2.4), 0.15, 1.55, 1.15, 0x35252a);
  }
  b.box(plus(p, 0, 5.76, 6.61), 10, 0.23, 0.22, ivory);
  b.box(plus(p, 0, 4.14, 6.62), 4.45, 0.23, 0.2, ivory);
  b.box(plus(p, 0, 6.46, 6.54), 1.6, 1.64, 0.18, ivory);
  b.box(plus(p, 0, 6.6, 6.7), 1.28, 1.33, 0.12, 0x37282d);
  // Corrugated grain silo with a faceted cap.
  const silo = plus(p, -8, 0, -1);
  const rim = (a: number) => plus(silo, 2.5 * cos(a), 11, 2.5 * sin(a));
  for (let i = 0; i < 16; i++) {
    const t = (i * Math.PI) / 8,
      a = rim(t),
      c = rim(t + Math.PI / 8),
      light = 0.82 - 0.24 * cos(t);
    b.quad(a, c, plus(c, 0, -15), plus(a, 0, -15), 0xb6aaa0, light);
    b.tri(a, c, plus(silo, 0, 13.2), 0x854031, light);
    for (let j = 0; j <= 4; j++)
      b.rail(plus(a, 0, -j * 2.5), plus(c, 0, -j * 2.5), 0.14, 0.04, 0x6a6160);
  }
}

// Coordinates follow the current road tangent. Large blocks stay set back
// from the lanes even on the inside of a bend.
function mill(
  b: Batch,
  s: number,
  side: number,
  variant: number,
  bridge: boolean,
) {
  const q = section(s);
  const x = side * 20.8 * q.width;
  const offset = (u: number, h: number, d: number): V => [
    q.x + x + (side * u) / q.width - (d * q.dx) / q.width,
    q.y + h,
    -s + (side * u * q.dx + d) / q.width,
  ];
  const h = bridge ? 18.9 : [9.4, 12.4, 7.8][variant],
    w = 9.4,
    l = 11;
  const brick = [0x8c4f39, 0x697285, 0xa2906c][variant];
  const cap = 0x38363c;
  // Wrap recessed strips of mill windows and corrugated shutters round
  // both facades, with a different value on the shaded street face.
  for (const front of [true, false]) {
    const length = front ? w : l,
      k = front ? 0.81 : side === 1 ? 0.96 : 0.61;
    const rect = (
      a: number,
      y: number,
      d: number,
      top: number,
      col: number,
      z = 0,
    ) => {
      const p = (u: number, v: number) =>
        front ? offset(u, v, l + z) : offset(-w - z, v, u);
      b.quad(p(a, y), p(d, y), p(d, top), p(a, top), col, k);
    };
    rect(-length, -7, length, h, brick);
    rect(-length, -7, length, 1.05, 0x484148, 0.02);
    rect(-length, h - 0.5, length, h + 0.18, cap, 0.05);
    rect(-length, h - 0.14, length, h + 0.03, 0xb5b3a5, 0.06);
    for (let i = 0; i < 5; i++) {
      const lo = length * (i * 0.4 - 1),
        hi = lo + 0.4 * length;
      rect(lo, -5, lo + 0.21, h - 0.4, 0x604e4a, 0.075);
      rect(lo + 0.07, -5, lo + 0.15, h - 0.44, 0xc0ad97, 0.081);
      for (let y = h - 3.1; y >= 2.6; y -= 3.05) {
        rect(lo + 0.47, y - 0.14, hi - 0.22, y + 1.79, cap, 0.035);
        for (let j = 0; j < 4; j++) {
          const a = lo + 0.55 + (j * (hi - lo - 0.82)) / 4;
          const light = (j + i * 3 + variant * 9 + Math.floor(y)) % 13 === 0;
          rect(
            a,
            y,
            a + (hi - lo - 0.82) / 4 - 0.09,
            y + 1.62,
            light ? 0xe9a455 : 0x1e2736,
            0.046,
          );
          rect(
            a,
            y + 1.14,
            a + (hi - lo - 0.82) / 4 - 0.09,
            y + 1.56,
            light ? 0xffd26c : 0x414653,
            0.05,
          );
        }
        rect(lo + 0.34, y - 0.23, hi - 0.08, y - 0.11, 0xac9f8f, 0.052);
      }
      if (i % 2 !== 0) {
        rect(lo + 0.43, -4, hi - 0.24, 3.98, 0x241e26, 0.1);
        for (let j = 0; j < 11; j++)
          rect(lo + 0.58, j * 0.32, hi - 0.4, j * 0.32 + 0.29, 0x665f61, 0.121);
        rect(lo + 0.47, 3.53, hi - 0.26, 3.85, 0xf2a331, 0.12);
      }
    }
  }
  b.quad(
    offset(-w, h, l),
    offset(w, h, l),
    offset(w, h, -l),
    offset(-w, h, -l),
    cap,
  );
  b.quad(
    offset(-w, -7, -l),
    offset(w, -7, -l),
    offset(w, h, -l),
    offset(-w, h, -l),
    brick,
    0.6,
  );
  b.quad(
    offset(w, -7, -l),
    offset(w, -7, l),
    offset(w, h, l),
    offset(w, h, -l),
    brick,
    0.74,
  );
  const vent = offset(0.2, h, 4);
  b.box(vent, 5.6, 1.6, 4.2, 0x6a6b75);
  for (let i = 0; i < 5; i++)
    b.box(plus(vent, 0, 0.24 + i * 0.23, 2.1), 5, 0.12, 0.11, 0x292d3b);
  if (variant !== 2) {
    for (let j = 0; j < (variant === 0 ? 2 : 1); j++) {
      const stack = offset(3, h, -6 + j * 5);
      const H = 17 - j * 4 + variant * 3;
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5,
          c = a + Math.PI / 5;
        const ring = (angle: number, y: number) =>
          plus(
            stack,
            cos(angle) * (1.43 - 0.033 * y),
            y,
            sin(angle) * (1.43 - 0.033 * y),
          );
        for (let n = 0; n < 6; n++) {
          const lo = n === 0 ? 0 : H - 10 + 2 * n,
            hi = H - 8 + 2 * n;
          b.quad(
            ring(a, lo),
            ring(c, lo),
            ring(c, hi),
            ring(a, hi),
            n === 0 ? 0x9c5e4d : n % 2 ? 0xc4442f : 0xf8dcc0,
            0.74 - 0.29 * cos(a),
          );
        }
      }
      b.box(plus(stack, 0, H + 2), 0.36, 0.32, 0.36, 0xff5022);
    }
  }
  if (bridge && side === 1) {
    // Keep both service crossings above the tallest jump and chase camera.
    const deck: V = [q.x, q.y + 14.95, -s];
    // Service crossing between two factory halls.
    b.box(deck, 36, 3.24, 4.5, 0x535563);
    // Box batches are open at the bottom, so close the soffit above the road.
    b.quad(
      plus(deck, -18, 0, -2.25),
      plus(deck, 18, 0, -2.25),
      plus(deck, 18, 0, 2.25),
      plus(deck, -18, 0, 2.25),
      0x21202c,
    );
    for (const y of [0, 2.97])
      b.box(plus(deck, 0, y), 36.4, 0.32, 4.85, 0x292a37);
    for (let u = -14; u < 14; u += 2) {
      b.box(plus(deck, u, 0.68, 2.29), 1.81, 1.94, 0.07, 0x151d27);
      b.box(plus(deck, u, 2.02, 2.34), 1.75, 0.52, 0.06, 0x3d4b5a);
      b.box(plus(deck, u, 1.09, 2.36), 1.9, 0.09, 0.07, 0x65697b);
      b.box(plus(deck, u, -0.065, 0.6), 1.21, 0.13, 0.16, 0xffde97);
    }
    for (let i = -12; i < 12; i++) {
      const p = plus(deck, i * 0.77, -0.085, 2.46);
      b.quad(
        p,
        plus(p, 0.79, 0),
        plus(p, 1.09, 0.5),
        plus(p, 0.3, 0.5),
        i % 2 ? 0xf9aa1f : 0x221f23,
      );
    }
  }
}

function freight(
  b: Batch,
  s: number,
  side: number,
  col: number,
  stack = false,
) {
  const p = terrain(s, side * 9.5);
  for (let i = 0; i <= (stack ? 1 : 0); i++) {
    const c = i ? 0x355470 : col,
      base = plus(p, 0, i * 2.7 - 0.85);
    b.box(base, 2.86, 3.51, 7.1, c);
    for (let j = -5; j <= 5; j++)
      b.box(plus(base, j * 0.225, 0.1, 3.57), 0.085, 3.31, 0.08, c);
    for (let j = -12; j <= 12; j++)
      b.box(plus(base, -side * 1.43, 0.1, j * 0.263), 0.08, 3.31, 0.1, c);
    for (const x of [-1.34, 1.34])
      b.box(plus(base, x, 0.12, 3.61), 0.106, 3.35, 0.105, 0x52454b);
    b.box(plus(base, 0.81, 2.67, 3.67), 0.65, 0.42, 0.04, 0xffdfae);
  }
}

export async function makeScenery(renderer: T.WebGLRenderer, scene: T.Scene) {
  const shadow = document.createElement("canvas");
  shadow.width = 512;
  shadow.height = period * 2;
  const ink = shadow.getContext("2d")!;
  ink.setTransform(8, 0, 0, 2, 256, 0);
  const { sky, ground, solid, foliage, wire } = await landscape(
    renderer,
    shadow,
  );
  scene.add(sky);
  let seed = 9347;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const chunks: T.Group[] = [];
  const span = 96;
  const tones = [0x87822b, 0x383c25, 0x70683c, 0x424e34, 0x4f893e, 0x5c6639];
  const farms: [number, number][] = [
    [256, -24],
    [418, 25],
    [818, -26],
    [1224, 23],
    [1662, -26],
  ];
  // A single continuous contact / cast shadow atlas, in road coordinates.
  function shade(u: number, s: number, w: number, h: number, alpha: number) {
    if (abs(u) > 30) return;
    ink.fillStyle = `rgba(255,255,255,${alpha})`;
    const ellipse = (y: number) => {
      ink.beginPath();
      ink.ellipse(u, y, w, h, 0, 0, 2 * Math.PI);
      ink.fill();
    };
    ellipse(s);
    if (s - h < 0) ellipse(s + period);
    if (s + h > period) ellipse(s - period);
  }

  for (let start = 0; start < period; start += span) {
    const group = new T.Group();
    scene.add(group);
    chunks.push(group);
    const mesh = new Batch(),
      b = new Batch(),
      links = new Batch(),
      leaves = new Batch();
    const columns = [
      0, 3.8, 4.15, 5, 5.8, 7, 9, 12, 16, 21, 28, 34, 40, 46, 52, 58, 64, 70,
      76, 82, 88, 94, 100, 106, 112, 118, 138, 178, 231, 320, 480,
    ];
    const row = [
      ...columns
        .slice(1)
        .reverse()
        .map((v) => -v),
      ...columns,
    ];
    for (let s = start; s <= start + span; s += 2) {
      for (const u of row) {
        const p = terrain(s, u);
        const incline = (terrain(s, u + 0.3)[1] - p[1]) / 0.3;
        const k =
          0.95 +
          min(0.19, max(-0.33, 0.39 * incline)) +
          0.075 * sin((s * Math.PI) / 60 + u * 0.44);
        // The blue channel carries the industrial apron blend.
        const i = mesh.vertex(p, 0x9a8f00, k, u, s);
        mesh.color[3 * i + 2] = district(s);
        if (u !== row[0] && s > start) {
          const j = i - row.length;
          mesh.indices.push(j - 1, j, i, i, i - 1, j - 1);
        }
      }
    }
    // Anchor props to the rendered triangles, including between widely
    // spaced terrain vertices in the distance.
    function anchor(s: number, u: number): V {
      const col = row.findIndex((v) => v >= u);
      const base = Math.floor((s - start) / 2);
      const x = (u - row[col - 1]) / (row[col] - row[col - 1]),
        z = (s - start) / 2 - base;
      const i = 3 * (base * row.length + col - 1),
        j = i + row.length * 3;
      const coord = (axis: number) => {
        const a = mesh.pos[i + axis],
          b = mesh.pos[i + 3 + axis],
          c = mesh.pos[j + 3 + axis],
          d = mesh.pos[j + axis];
        return x >= z
          ? a + (b - a) * x + (c - b) * z
          : a + (d - a) * z + (c - d) * x;
      };
      return [coord(0), coord(1), -s];
    }
    const crown = (
      p: V,
      w: number,
      h: number,
      col: number,
      k: number,
      angle: number,
    ) => {
      const x = w * 0.5 * cos(angle),
        z = w * 0.5 * sin(angle);
      const a = plus(p, -x, 0, -z),
        c = plus(p, x, 0, z);
      leaves.quad(a, c, plus(c, 0, h), plus(a, 0, h), col, k);
    };
    function tree(s: number, u: number, height: number, shrub = false) {
      const p = anchor(s, u),
        h = height;
      const fir =
        !shrub &&
        abs(u) < 84 &&
        sin((s * Math.PI) / 160 + u * 0.026) > 1.25 - rng();
      if (fir) {
        b.box(plus(p, 0, -1), h * 0.043, h * 0.65 + 1, h * 0.043, 0x4d3025);
        // Stagger tapered foliage planes so the firs have the same leaf
        // detail as the maples, even when passing close to a trunk.
        const k = 0.74 + 0.42 * rng();
        for (let l = 0; l < 4; l++) {
          const r = h * (0.337 - l * 0.056);
          const base = plus(p, 0, h * (0.09 + l * 0.222));
          const top = plus(base, 0, h * (0.61 - l * 0.057));
          for (let j = 0; j < 2; j++) {
            const angle = l * 0.97 + j * Math.PI * 0.5;
            const x = r * cos(angle),
              z = r * sin(angle);
            leaves.quad(
              plus(base, -x, 0, -z),
              plus(base, x, 0, z),
              plus(top, x * 0.22, 0, z * 0.22),
              plus(top, -x * 0.22, 0, -z * 0.22),
              0x526c54,
              k * (0.8 + 0.085 * l + j * 0.098),
            );
          }
        }
        shade(u, s, h * 0.31, h * 0.29, 0.83);
        shade(
          u + (section(s).dx + 0.24) * h * 0.48,
          s - 0.63 * h,
          h * 0.21,
          h * 0.72,
          0.51,
        );
        return;
      }
      const col = tones[Math.floor(rng() * tones.length)];
      const a = rng() * 0.75 - 0.38;
      if (!shrub) {
        b.box(plus(p, 0, -1), h * 0.052, h * 0.71 + 1, h * 0.048, 0x584036);
        if (abs(u) < 32) {
          for (const j of [-1, 1]) {
            b.rail(
              plus(p, 0, h * 0.22),
              plus(p, j * h * 0.22, h * 0.51, j * 0.54),
              0.18,
              0.15,
              0x624336,
            );
          }
        }
      }
      const foot = plus(p, 0, h * (shrub ? -0.24 : 0.245));
      const w = h * (shrub ? 1.67 : 0.96);
      crown(foot, w, h * 0.87, col, 0.94, a);
      crown(foot, w * 0.94, h * 0.84, col, 0.83, a + 1.62);
      if (!shrub && abs(u) < 57)
        crown(
          plus(foot, -0.09 * h, 0.18 * h, 0.14 * h),
          w * 0.74,
          0.72 * h,
          col,
          1.07,
          a - 0.54,
        );
      shade(u, s, w * 0.43, h * 0.32, 0.75);
      if (!shrub && abs(u) < 25) {
        const offset = (section(s).dx + 0.24) * h;
        for (let i = 1; i <= 5; i++)
          shade(
            u + i * offset * 0.29,
            s - i * h * 0.27,
            h * (i < 3 ? 0.05 : 0.37),
            h * 0.37,
            0.37,
          );
      }
    }
    for (const side of [-1, 1]) {
      const barrier = (s: number) => plus(terrain(s, side * 4.93), 0, 0.68);
      for (let s = start; s < start + span; s += 4) {
        if (district(s) > 0.8) continue;
        const q = section(s + 2);
        const guard = hasGuard(s, side);
        const fence = !guard && cos((s * Math.PI) / 120 + side) > 0.18;
        if (guard || fence) {
          const post = (s: number) =>
            fence ? plus(terrain(s, side * 6.28), 0, 0.93) : barrier(s);
          const a = post(s),
            c = post(s + 4);
          b.box(
            plus(a, 0, -1.28),
            0.18,
            1.51,
            0.18,
            fence ? 0x68402d : 0x726660,
          );
          const nextGuard = hasGuard(s + 4, side);
          const nextFence =
            !nextGuard && cos(((s + 4) * Math.PI) / 120 + side) > 0.18;
          if (nextGuard !== guard || nextFence !== fence)
            b.box(
              plus(c, 0, -1.28),
              0.18,
              1.51,
              0.18,
              fence ? 0x68402d : 0x726660,
            );
          if (fence) {
            for (const h of [-0.42, 0.02])
              b.rail(plus(a, 0, h), plus(c, 0, h), 0.126, 0.078, 0x857663);
          } else {
            for (let j = 0; j < 3; j++) {
              const off = (j === 1 ? 0.146 : 0.108) * -side;
              b.rail(
                plus(a, off, j * 0.089 - 0.14),
                plus(c, off, j * 0.089 - 0.14),
                0.095,
                0.055 * side,
                j === 1 ? 0x766f6f : 0xc2b7a4,
              );
            }
            if (s % 12 === 0)
              b.box(plus(a, 0, 0.14, 0.12), 0.132, 0.135, 0.04, 0xff6827);
          }
          shade(fence ? side * 6.28 : side * 4.93, s, 0.35, 0.32, 0.78);
        } else if (s % 16 === 0) {
          const p = terrain(s, side * 4.75);
          b.box(plus(p, 0, -0.13), 0.128, 1.2, 0.14, 0xffefcf);
          b.box(plus(p, 0, 0.7), 0.136, 0.26, 0.15, 0x362b2d);
          b.box(
            plus(p, 0, 0.765, 0.092),
            0.099,
            0.14,
            0.03,
            side === 1 ? 0xff5423 : 0xffe6a3,
          );
        }
        // Chevron boards sit outside the tighter bends and face the approach.
        if (guard && s % 16 === 0 && side * q.curve < -0.012) {
          const p = plus(terrain(s, 5.54 * side), 0, 1.19);
          b.box(plus(p, 0, -1.32, -0.105), 0.072, 2.35, 0.09, 0x4e4541);
          const f = (x: number, y: number, d = 0) =>
            plus(p, x, y, x * q.dx + d);
          b.quad(
            f(-0.55, 0),
            f(0.55, 0),
            f(0.55, 1.24),
            f(-0.55, 1.24),
            0x302529,
          );
          b.quad(
            f(-0.51, 0.04, 0.021),
            f(0.51, 0.04, 0.021),
            f(0.51, 1.2, 0.021),
            f(-0.51, 1.2, 0.021),
            0xffbd36,
          );
          for (const y of [0.04, 1.2])
            b.quad(
              f(-side * 0.44, 0.62, 0.034),
              f(-side * 0.012, 0.62, 0.034),
              f(side * 0.44, y, 0.034),
              f(side * 0.014, y, 0.034),
              0x302529,
            );
        }
      }
      for (let j = 0; j < 66; j++) {
        const s = start + rng() * span,
          u = side * (4.7 + rng() * 4.25),
          p = terrain(s, u);
        if (district(s) > 0.36) continue;
        const h = 0.085 + rng() * 0.28;
        for (let blade = 0; blade < 5; blade++) {
          const a = plus(p, rng() * 0.44 - 0.22, -0.054, rng() * 0.3 - 0.15);
          b.tri(
            a,
            plus(a, 0.079, 0),
            plus(a, rng() * 0.36 - 0.18, h * (0.45 + rng() * 0.81)),
            blade % 2 ? 0xb7883e : 0xd9b94e,
          );
        }
      }
      for (let i = 0; i < 38; i++) {
        const s = start + rng() * span,
          u = side * (7 + Math.pow(rng(), 1.42) * 108);
        if (farms.some(([z, x]) => abs(z - s) < 14 && abs(u - x) < 16))
          continue;
        const grove =
          sin((s * Math.PI) / 96 + side * 0.4) +
          cos((s * Math.PI) / 160 + u * 0.09);
        if (abs(u) < 58 && district(s) > 0.15) continue;
        if (abs(u) < 34 && grove < 0.77) continue;
        if (abs(u) > 50 && grove < -0.78) continue;
        tree(s, u, 3.8 + rng() * 7.4);
      }
      for (let i = 0; i < 11; i++) {
        const s = start + rng() * span;
        if (district(s) > 0.12) continue;
        if (sin((s * Math.PI) / 48 + side) < -0.46) continue;
        tree(s, side * (6.42 + rng() * 6), 0.62 + rng() * 1.62, true);
      }
    }

    for (const [s, u] of farms)
      if (s >= start && s < start + span) {
        homestead(b, anchor(s, u));
        shade(u, s, 9, 10, 0.88);
      }
    for (const [s, side, variant] of [
      [16, -1, 2],
      [43, 1, 0],
      [65, -1, 1],
      [91, 1, 2],
      [119, -1, 0],
      [152, -1, 1],
      [152, 1, 2],
      [185, 1, 1],
      [955, 1, 0],
      [1001, -1, 2],
      [1001, 1, 1],
      [1041, 1, 0],
      [1078, -1, 1],
      [1127, 1, 2],
      [1154, -1, 0],
    ]) {
      if (s < start || s >= start + span) continue;
      const bridge = s === 152 || s === 1001;
      mill(b, s, side, variant, bridge);
      shade(12 * side, s, 8.35, 13, 0.9);
      if (bridge && side === 1) {
        ink.fillStyle = "white";
        ink.fillRect(-13, s - 4, 26, 6);
      }
    }
    for (const [s, side, col, pair] of [
      [11, 1, 0xc24225, 0],
      [24, 1, 0x9b371d, 1],
      [89, -1, 0x314859, 0],
      [104, 1, 0x984022, 1],
      [175, -1, 0xb05225, 0],
      [955, -1, 0x963c1e, 0],
      [974, -1, 0x905330, 1],
      [1067, 1, 0x823d2d, 0],
      [1120, -1, 0x374850, 1],
    ])
      if (s >= start && s < start + span) {
        freight(b, s, side, col, !!pair);
        shade(side * 9.5, s, 2.42, 5, 0.88);
      }
    for (let s = start; s < start + span; s += 4)
      if (district(s) > 0.85) {
        for (const side of [-1, 1]) {
          const a = terrain(s, side * 5.7),
            d = terrain(s + 4, side * 5.7);
          if (cos(s * 0.05 + side) > 0.18) {
            b.box(plus(a, 0, -0.3), 0.098, 2.87, 0.098, 0x393844);
            for (const h of [0.09, 2.36])
              b.rail(plus(a, 0, h), plus(d, 0, h), 0.089, 0.075, 0x6a6b74);
            links.quad(a, d, plus(d, 0, 2.37), plus(a, 0, 2.37), 0x3d3f49);
          }
          if (s % 32 === (side > 0 ? 4 : 20)) {
            const post = terrain(s, side * 5.34);
            b.box(plus(post, 0, -0.45), 0.23, 7.75, 0.23, 0x505261);
            b.box(plus(post, -side * 1.23, 7.08), 2.59, 0.18, 0.21, 0x656a7a);
            b.box(plus(post, -side * 2.56, 6.97), 1.38, 0.29, 0.49, 0x363540);
            b.box(plus(post, -side * 2.56, 6.88), 1.23, 0.14, 0.41, 0xffdf90);
            b.box(plus(post, 0, -0.2), 0.44, 1.53, 0.47, 0x39353c);
            for (let i = 0; i < 3; i++)
              b.box(plus(post, 0, 0.28 + 0.37 * i), 0.46, 0.17, 0.48, 0xffae26);
          }
        }
      }
    // Telegraph lines continue across batch and period boundaries.
    for (let s = start + 16; s < start + span; s += 32) {
      const base = terrain(s, -6.84);
      b.box(plus(base, 0, -0.48), 0.236, 8.52, 0.23, 0x57382d);
      b.box(plus(base, 0, 7.24), 3.22, 0.16, 0.18, 0x553229);
      shade(-6.84, s, 0.47, 0.61, 0.8);
      for (const x of [-1.34, 0.74, 1.34]) {
        b.box(plus(base, x, 7.36), 0.138, 0.32, 0.148, 0x3e3734);
        const a = plus(base, x, 7.62),
          c = plus(terrain(s + 32, -6.84), x, 7.62);
        let last = a;
        for (let j = 1; j <= 8; j++) {
          const t = j / 8;
          const next = plus(
            a,
            (c[0] - a[0]) * t,
            (c[1] - a[1]) * t - 4 * t * (1 - t) * 0.92,
            -32 * t,
          );
          b.rail(last, next, 0.026, 0.02, 0x382e2e);
          last = next;
        }
      }
    }
    mesh.attach(group, ground).renderOrder = -2;
    b.attach(group, solid);
    if (links.indices.length) links.attach(group, wire);
    leaves.attach(group, foliage);
  }

  return (s: number, cam: T.Camera) => {
    sky.position.copy(cam.position);

    chunks.forEach((g, i) => {
      const mid = (i + 0.5) * span;
      const offset = period * Math.round((s - mid) / period);
      g.position.z = -offset;
      const distance = mid + offset - s;
      g.visible = distance >= -span && distance <= 440 + span * 0.5;
    });
  };
}
