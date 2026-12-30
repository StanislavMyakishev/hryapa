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
export const dayTrough = {
  ...trough,
  x: pigstyX,
  z: 10.45,
  yaw: 0,
  length: 5.4,
};
const contactEpsilon = 1e-8;
function troughLocal(x: number, z: number, site: typeof trough) {
  x -= site.x;
  z -= site.z;
  if (!site.yaw) return { x, z };
  const tc = Math.cos(site.yaw),
    ts = Math.sin(site.yaw);
  return { x: x * tc - z * ts, z: x * ts + z * tc };
}
export function overTrough(p: Pt, r: number, site: typeof trough = trough) {
  const q = troughLocal(p.x, p.z, site);
  return (
    Math.abs(q.x) < site.length / 2 + r - contactEpsilon &&
    Math.abs(q.z) < site.width / 2 + r - contactEpsilon
  );
}

// Sweep the whole player step, including a boss shove, in the trough's frame.
// Remove only the component through the first face and keep the tangential slide.
export function slideTrough(
  x: number,
  z: number,
  end: Pt,
  r: number,
  site: typeof trough = trough,
) {
  const a = troughLocal(x, z, site),
    b = troughLocal(end.x, end.z, site);
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const w = site.length / 2 + r,
    d = site.width / 2 + r;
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
  const tc = Math.cos(site.yaw),
    ts = Math.sin(site.yaw);
  end.x = site.x + b.x * tc + b.z * ts;
  end.z = site.z - b.x * ts + b.z * tc;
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
export const photoSpot = { x: -3.55, y: 1.247, z: -4.25 };
export const appleStand = { x: 0, z: 3.8 };
export const appleSpot = world(appleStand.x, appleStand.z);

// The wider pallet needs more walking clearance than the stacked crates.
const side = -5.34,
  front = barn.h + 1.02;
export const feedStack = { ...world(side, front), yaw: barn.yaw, height: 4.02 };
// The other three stacks are beyond the fence. This pair of columns
// sits flush against the east wall in Classic only.
export const hayStack = {
  x: 8.06,
  z: 4.49,
  layers: 3,
  spacing: 2,
  stagger: 0.1,
  halfDepth: 0.755,
  halfWidth: 1,
};
const hay = {
  left: barn.w,
  right: hayStack.x + hayStack.spacing + hayStack.halfWidth,
  back: hayStack.z - hayStack.halfDepth,
  front: hayStack.z + hayStack.stagger + hayStack.halfDepth,
};
const building = { left: -barn.w, right: barn.w, back: -barn.h, front: barn.h };
const stack = {
  left: side - 1.23,
  right: side + 1.23,
  back: barn.h,
  front: front + 0.83,
};
const pallet = {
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
// Combat retains its solid cover. After the fight the two sliding doors,
// stacked supplies and parked vehicle define the walkable aisle.
export function barnBlocked(p: Pt, radius: number, edition: Edition) {
  const q = local(p);
  if (
    contains(pallet, q, radius) ||
    (edition === "classic" && contains(hay, q, radius))
  )
    return true;
  if (!contains(building, q, radius)) return false;
  if (q.z > barn.h - 0.45 - radius) return Math.abs(q.x) + radius >= barn.gate;
  if (Math.abs(q.x) + radius > 4.3 || q.z - radius < -3.85) return true;
  const { length, width } = vehicle[edition];
  return Math.abs(q.x) < width + radius && Math.abs(q.z) < length + radius;
}
// Slab test in the shared barn/crates frame.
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
export const distance = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
function cover(withHay: boolean) {
  function inside(p: Pt, r = 0) {
    const l = local(p);
    return (
      contains(building, l, r) ||
      contains(pallet, l, r) ||
      (withHay && contains(hay, l, r))
    );
  }
  function wall(p: Pt, dx: number, dz: number, limit = 90, r = 0) {
    const l = local(p),
      u = dx * c - dz * s || 1e-10,
      v = dx * s + dz * c || 1e-10;
    return Math.min(
      limit,
      intersect(building, l, u, v, r),
      intersect(stack, l, u, v, r),
      withHay ? intersect(hay, l, u, v, r) : Infinity,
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
      x * ((withHay && x > 0 ? hay.right : barn.w) + 5.4),
      z > 0 ? pallet.front + 5.4 : -barn.h - 5.4,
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
        (contains(stack, l, 0.18) && p.y <= feedStack.height + 0.18) ||
        (withHay &&
          contains(hay, l, 0.18) &&
          p.y <=
            0.18 +
              0.92 *
                (hayStack.layers -
                  Number(l.x > hayStack.x + hayStack.halfWidth)))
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

  return { inside, wall, blocked, waypoint, acidPath };
}

const classicCover = cover(true);
export const winterCover = cover(false);
export const { inside, wall, blocked, waypoint, acidPath } = classicCover;
export const coverFor = (edition: Edition) =>
  edition === "winter" ? winterCover : classicCover;

export function flight(a: Pt, b: Pt, u: number, height: number) {
  return {
    x: a.x + (b.x - a.x) * u,
    z: a.z + (b.z - a.z) * u,
    y: 3 * (1 - u) + 4 * height * u * (1 - u),
  };
}
