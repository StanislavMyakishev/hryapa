import * as T from "three";

export type V = [number, number, number];
const { sin, cos } = Math;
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
