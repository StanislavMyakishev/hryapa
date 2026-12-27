import type { Edition } from "./edition";

export type Pt = { x: number; z: number };
export const width = 38,
  depth = 32;
export const bossSpawns = [
  { x: -8, z: 2 },
  { x: 0, z: 0 },
  { x: 8, z: 2 },
];
export const pigstyX = -4;
export const pigBeds = bossSpawns.map(({ x, z }) => ({ x: x + pigstyX, z }));
export const trough = {
  x: pigstyX - 4.7,
  z: 7.3,
  yaw: -0.14,
  length: 4.3,
  width: 1.15,
  height: 0.82,
};
const tc = Math.cos(trough.yaw),
  ts = Math.sin(trough.yaw);
const contactEpsilon = 1e-8;
function troughLocal(x: number, z: number) {
  x -= trough.x;
  z -= trough.z;
  return { x: x * tc - z * ts, z: x * ts + z * tc };
}
export function overTrough(p: Pt, r: number) {
  const q = troughLocal(p.x, p.z);
  return (
    Math.abs(q.x) < trough.length / 2 + r - contactEpsilon &&
    Math.abs(q.z) < trough.width / 2 + r - contactEpsilon
  );
}

// Sweep the whole player step, including a boss shove, in the trough's frame.
// Remove only the component through the first face and keep the tangential slide.
export function slideTrough(x: number, z: number, end: Pt, r: number) {
  const a = troughLocal(x, z),
    b = troughLocal(end.x, end.z);
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const w = trough.length / 2 + r,
    d = trough.width / 2 + r;
  const edgeX = dx > 0 ? -w : w,
    edgeZ = dz > 0 ? -d : d;
  const tx = dx ? (edgeX - a.x) / dx : Infinity;
  const tz = dz ? (edgeZ - a.z) / dz : Infinity;
  if (
    tx >= -contactEpsilon &&
    tx < 1 &&
    Math.abs(a.z + tx * dz) <= d + contactEpsilon
  )
    b.x = edgeX;
  else if (
    tz >= -contactEpsilon &&
    tz < 1 &&
    Math.abs(a.x + tz * dx) <= w + contactEpsilon
  )
    b.z = edgeZ;
  else return false;
  end.x = trough.x + b.x * tc + b.z * ts;
  end.z = trough.z - b.x * ts + b.z * tc;
  return true;
}
export const barn = {
  x: 17,
  z: -10,
  w: 7,
  h: 5.7,
  yaw: -0.31,
  eave: 7.6,
  ridge: 11.05,
  gate: 3.4, // half the clear opening
};
export const vehicle = {
  classic: { length: 2.08, width: 0.59 },
  winter: { length: 2.05, width: 0.92 },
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
export const photoSpot = { x: -0.35, z: -4.18 };
export const appleStand = { x: 0, z: 3.8 };
export const appleSpot = world(appleStand.x, appleStand.z);

// Keep the cabinet flush with the left jamb. Its handle and footrail need
// more walking clearance than the case that provides cover.
const side = -5.34,
  front = barn.h + 1.02;
export const cabinet = { ...world(side, front), yaw: barn.yaw, height: 4.02 };
const building = { left: -barn.w, right: barn.w, back: -barn.h, front: barn.h };
const machine = {
  left: side - 1.23,
  right: side + 1.23,
  back: barn.h,
  front: front + 0.83,
};
const rail = {
  left: side - 1.32,
  right: side + 1.55,
  back: barn.h,
  front: front + 1.56,
};
function contains(rect: typeof building, p: Pt, r: number) {
  return (
    p.x > rect.left - r &&
    p.x < rect.right + r &&
    p.z > rect.back - r &&
    p.z < rect.front + r
  );
}
// Slab test in the shared barn/cabinet frame.
function intersect(
  rect: typeof building,
  l: Pt,
  u: number,
  v: number,
  r: number,
) {
  const a = (rect.left - r - l.x) / u,
    b = (rect.right + r - l.x) / u,
    d = (rect.back - r - l.z) / v,
    e = (rect.front + r - l.z) / v;
  const enter = Math.max(0, Math.min(a, b), Math.min(d, e));
  return enter <= Math.min(Math.max(a, b), Math.max(d, e)) ? enter : Infinity;
}
export function cabinetRay(p: Pt, dx: number, dz: number) {
  return intersect(
    machine,
    local(p),
    dx * c - dz * s || 1e-10,
    dx * s + dz * c || 1e-10,
    0,
  );
}
export const distance = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
export function flight(a: Pt, b: Pt, u: number, height: number) {
  return {
    x: a.x + (b.x - a.x) * u,
    z: a.z + (b.z - a.z) * u,
    y: 3 * (1 - u) + 4 * height * u * (1 - u),
  };
}
// A separate collision profile per edition keeps simultaneous game instances independent.
function collisionProfile(machinePresent: boolean) {
  function inside(p: Pt, r = 0) {
    const l = local(p);
    return contains(building, l, r) || (machinePresent && contains(rail, l, r));
  }

  // Combat retains its solid cover. After the fight the two sliding doors,
  // stacked supplies and parked vehicle define the walkable aisle.
  function barnBlocked(p: Pt, radius: number, edition: Edition) {
    const q = local(p);
    if (edition === "classic" && contains(rail, q, radius)) return true;
    if (!contains(building, q, radius)) return false;
    if (q.z > barn.h - 0.45 - radius)
      return Math.abs(q.x) + radius >= barn.gate;
    if (Math.abs(q.x) + radius > 4.3 || q.z - radius < -3.85) return true;
    if (edition === "winter") return false;
    const { length, width } = vehicle[edition];
    return Math.abs(q.x) < width + radius && Math.abs(q.z) < length + radius;
  }
  function wall(p: Pt, dx: number, dz: number, limit = 90, r = 0) {
    const l = local(p),
      u = dx * c - dz * s || 1e-10,
      v = dx * s + dz * c || 1e-10;
    return Math.min(
      limit,
      intersect(building, l, u, v, r),
      machinePresent ? intersect(machine, l, u, v, r) : Infinity,
    );
  }
  function blocked(a: Pt, b: Pt, r = 0) {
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
  ].map(([x, z]) =>
    world(
      x * (barn.w + 5.4),
      z > 0 ? (machinePresent ? rail.front : barn.h) + 5.4 : -barn.h - 5.4,
    ),
  );
  function waypoint(a: Pt, b: Pt) {
    // A player can stand closer to cover than a boss. In that case the last
    // segment only needs line of sight; movement still enforces the boss radius.
    const tight = inside(b, 4.6);
    if (!blocked(a, b, tight ? 0 : 4.6)) return b;
    let best = Infinity,
      goal = b;
    for (const q of corners) {
      if (distance(q, a) < 0.6 || blocked(a, q, 4.55)) continue;
      for (const next of corners) {
        if (blocked(q, next, 4.55) || blocked(next, b, tight ? 0 : 4.55))
          continue;
        const length = distance(a, q) + distance(q, next) + distance(next, b);
        if (length < best) {
          best = length;
          goal = q;
        }
      }
    }
    return goal;
  }
  function acidPath(a: Pt, b: Pt, height: number) {
    const start = { x: a.x, z: a.z };
    for (let i = 1; i <= 128; i++) {
      const u = i / 128,
        p = flight(start, b, u, height),
        l = local(p);
      const roof =
        barn.ridge - ((barn.ridge - barn.eave) * Math.abs(l.x)) / barn.w;
      if (
        (contains(building, l, 0.18) && p.y <= roof + 0.18) ||
        (machinePresent &&
          contains(machine, l, 0.18) &&
          p.y <= cabinet.height + 0.18)
      )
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

  return { inside, wall, blocked, waypoint, acidPath, barnBlocked };
}
export const classicYard = collisionProfile(true);
export const feastYard = collisionProfile(false);
export const { inside, wall, blocked, waypoint, acidPath, barnBlocked } =
  classicYard;
