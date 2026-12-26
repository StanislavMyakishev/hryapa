export type Pt = { x: number; z: number };
export const width = 38,
  depth = 32;
export const barn = {
  x: 17,
  z: -10,
  w: 7,
  h: 5.7,
  yaw: -0.31,
  eave: 7.6,
  ridge: 11.05,
};
const c = Math.cos(barn.yaw),
  s = Math.sin(barn.yaw);
export function local(p: Pt) {
  const x = p.x - barn.x,
    z = p.z - barn.z;
  return { x: x * c - z * s, z: x * s + z * c };
}
export const world = (x: number, z: number) => ({
  x: barn.x + c * x + s * z,
  z: barn.z - s * x + c * z,
});
export function inside(p: Pt, r = 0) {
  const l = local(p);
  return Math.abs(l.x) < barn.w + r && Math.abs(l.z) < barn.h + r;
}
export function wall(p: Pt, dx: number, dz: number, limit = 90, r = 0) {
  const l = local(p),
    u = dx * c - dz * s || 1e-10,
    v = dx * s + dz * c || 1e-10;
  const a = (-barn.w - r - l.x) / u,
    b = (barn.w + r - l.x) / u,
    d = (-barn.h - r - l.z) / v,
    e = (barn.h + r - l.z) / v;
  const enter = Math.max(0, Math.min(a, b), Math.min(d, e));
  return enter <= Math.min(Math.max(a, b), Math.max(d, e))
    ? Math.min(limit, enter)
    : limit;
}
export const distance = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
export function blocked(a: Pt, b: Pt, r = 0) {
  const d = distance(a, b);
  return d > 0 && wall(a, (b.x - a.x) / d, (b.z - a.z) / d, d, r) < d;
}
// Route to a visible corner of the expanded barn. Include the next corner
// when the opposite long wall hides the target.
const corners = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
].map(([x, z]) => world(x * (barn.w + 5.4), z * (barn.h + 5.4)));
export function waypoint(a: Pt, b: Pt) {
  if (!blocked(a, b, 4.6)) return b;
  let best = Infinity,
    goal = b;
  for (const q of corners) {
    if (distance(q, a) < 0.6 || blocked(a, q, 4.55)) continue;
    for (const next of corners) {
      if (blocked(q, next, 4.55) || blocked(next, b, 4.55)) continue;
      const length = distance(a, q) + distance(q, next) + distance(next, b);
      if (length < best) {
        best = length;
        goal = q;
      }
    }
  }
  return goal;
}
export function flight(a: Pt, b: Pt, u: number, height: number) {
  return {
    x: a.x + (b.x - a.x) * u,
    z: a.z + (b.z - a.z) * u,
    y: 3 * (1 - u) + 4 * height * u * (1 - u),
  };
}
export function acidPath(a: Pt, b: Pt, height: number) {
  const start = { x: a.x, z: a.z };
  for (let i = 1; i <= 128; i++) {
    const u = i / 128,
      p = flight(start, b, u, height),
      l = local(p);
    const roof =
      barn.ridge - ((barn.ridge - barn.eave) * Math.abs(l.x)) / barn.w;
    if (inside(p, 0.18) && p.y <= roof + 0.18)
      return { start, b, height, u, impact: p, blocked: true };
  }
  return {
    start,
    b,
    height,
    u: 1,
    impact: flight(start, b, 1, height),
    blocked: false,
  };
}
