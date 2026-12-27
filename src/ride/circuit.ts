// The same arc-length coordinate drives the road mesh, tyres, pace notes,
// racing lines and timing loop. Distances are in metres, headings clockwise.
const { sin, cos, atan2, abs, hypot, min, max, tan } = Math;
export const clamp = (x: number, lo = 0, hi = 1) => max(lo, min(x, hi));
export const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const vertices = [
  [0, -188, 63],
  [175, -188, 61],
  [175, -69, 31],
  [282, -69, 32],
  [282, -270, 39],
  [377, -270, 39],
  [377, -32, 59],
  [253, 53, 35],
  [393, 149, 43],
  [289, 242, 49],
  [175, 155, 48],
  [95, 219, 38],
  [0, 126, 56],
];
const heading = (a: number[], b: number[]) => atan2(b[0] - a[0], a[1] - b[1]);
let x = 0,
  z = 0,
  distance = 0;
export const turns = vertices.map((p, i) => {
  const prev = vertices[(i + vertices.length - 1) % vertices.length],
    next = vertices[(i + 1) % vertices.length];
  const yaw = heading(prev, p),
    diff = heading(p, next) - yaw;
  const angle = atan2(sin(diff), cos(diff)),
    sign = Math.sign(angle);
  const reach = tan(abs(angle) * 0.5);
  const len = (v: number[]) => hypot(v[0] - p[0], v[1] - p[1]);
  const radius = min(p[2], (0.46 * min(len(prev), len(next))) / reach);
  const offset = radius * reach;
  const sx = p[0] - offset * sin(yaw),
    sz = p[1] + offset * cos(yaw);
  const entry = distance + hypot(sx - x, sz - z);
  distance = entry + radius * abs(angle);
  x = p[0] + offset * sin(yaw + angle);
  z = p[1] - offset * cos(yaw + angle);
  return {
    sx,
    sz,
    yaw,
    entry,
    end: distance,
    sign,
    radius,
    angle,
    pace: Math.sqrt(radius * 12.7),
  };
});
export const length = distance + hypot(x, z);
export const line = 16,
  laps = 2,
  finish = length * laps + line;
export function wrap(d: number) {
  return d - length * Math.floor(d / length);
}
export function corner(d: number) {
  const pos = wrap(d);
  return turns.find((t) => t.end > pos) ?? turns[0];
}
export function geometry(d: number) {
  const turn = corner(d);
  const pos = wrap(d),
    s = pos > turn.end ? pos - length : pos;
  const { sx, sz, yaw, entry, end, sign, radius } = turn;
  const offset = s - entry;
  const r = sign * radius;
  const angle = yaw + max(0, offset) / r;
  const x = sx + (offset < 0 ? sin(yaw) * offset : r * (cos(yaw) - cos(angle)));
  const z =
    sz + (offset < 0 ? -cos(yaw) * offset : r * (sin(yaw) - sin(angle)));
  const bend = sign * smooth(offset / 9) * smooth((end - s) / 9);
  return {
    x,
    z,
    angle,
    bend,
    curve: offset < 0 ? 0 : 1 / r,
    turn,
    gap: -offset,
  };
}
// The escarpment, the gorge and the rolling back section are part of
// the terrain. The bridge deck follows a separate elevation profile.
export function hills(x: number, z: number) {
  return (
    7 * sin(0.018 * x) * cos(0.013 * z) +
    5 * sin(0.021 * z) +
    19 * smooth((x - 169) / 162) * smooth((46 - z) / 240) +
    4 * sin(0.043 * x + 0.018 * z) * sin(0.009 * z)
  );
}
export function gorge(x: number, z: number) {
  return 14 * smooth(1 - abs(x - 281) / 83) * smooth(1 - abs(z + 159) / 62);
}
export const bridge = (turns[3].end + turns[4].entry) * 0.5;
export const jump = turns[5].end + 47;
export function width(d: number) {
  return 5.25 - 1.6 * smooth((85 - abs(wrap(d) - bridge)) / 32);
}
export function frame(d: number, side = 0) {
  const q = geometry(d);
  const a = cos(q.angle),
    b = sin(q.angle);
  const height = (u: number, v: number) =>
    hills(q.x + a * u + b * v, q.z + b * u - a * v);
  const bank =
    clamp((height(1, 0) - height(-1, 0)) * 0.5, -0.105, 0.105) - q.bend * 0.047;
  const slope = Math.atan((height(0, 1) - height(0, -1)) * 0.5);
  return {
    ...q,
    x: q.x + a * side,
    z: q.z + b * side,
    y: height(0, 0) + side * bank + 0.32,
    bank: Math.atan(bank),
    slope,
  };
}
