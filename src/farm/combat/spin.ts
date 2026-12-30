import type { Boss } from "../actors";
import type { Game } from "../sim";
import { blocked, depth, distance, inside, overTrough, width } from "../yard";

export const spin = {
  reach: 6.5,
  dwell: 0.5,
  windup: 0.7,
  active: 1,
  settle: 1,
  turns: 2,
  radius: 7,
  damage: 10,
  push: 13,
  flight: 0.75,
  cooldown: 12,
} as const;

function smooth(from: number, to: number, t: number) {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
}

// The body, ray tests and mouth share the same yaw and vertical motion.
export function spinPose(t: number) {
  const u = Math.min(1, Math.max(0, t / spin.active));
  const brace = smooth(-spin.windup, -0.15, t) * (1 - smooth(-0.15, 0, t));
  const spread = smooth(-0.05, 0.14, t) * (1 - smooth(0.86, 1, t));
  const landing = t - spin.active;
  const impact = smooth(0, 0.09, landing) * (1 - smooth(0.09, 0.26, landing));
  const wobble =
    Math.sin(landing * 15) *
    (1 - smooth(0, spin.settle, landing)) *
    smooth(0, 0.08, landing);
  const turn =
    spin.turns *
    2 *
    Math.PI *
    (u - (0.11 * Math.sin(2 * Math.PI * u)) / (2 * Math.PI));
  return {
    yaw: turn - 0.42 * brace + 0.23 * wobble,
    lift: 3.6 * u * (1 - u),
    brace,
    spread,
    impact,
    wobble,
  };
}

// Prefer straight out. If a fence, a pig or the trough is in the way,
// fan out toward either side, retaining the longest safe run if boxed in.
export function escapeLane(g: Game, b: Boss, length: number, radius: number) {
  const p = g.p;
  const outward = Math.atan2(p.x - b.x, p.z - b.z);
  // Keep the probe spacing at most a quarter meter, even for long throws.
  const steps = Math.max(24, Math.ceil(length / 0.25));
  let best = { x: 0, z: 0, length: 0 };
  for (let i = 0; i <= 12; i++) {
    const a = outward + (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI) / 12;
    const x = Math.sin(a),
      z = Math.cos(a);
    for (let j = 1; j <= steps; j++) {
      const d = (length * j) / steps;
      const q = { x: p.x + x * d, z: p.z + z * d };
      if (
        Math.abs(q.x) > width - 0.38 ||
        Math.abs(q.z) > depth - 0.38 ||
        inside(q, 0.38) ||
        g.slots?.blocks(q) ||
        overTrough(q, 0.38) ||
        g.bs.some((o) => o !== b && !o.dead && distance(o, q) < 4.8) ||
        g.pools.some((o) => distance(o, q) < o.radius + 0.3)
      )
        break;
      if (d > best.length && distance(b, q) > radius + 0.1) {
        best = { x, z, length: d };
        if (j === steps) return best;
      }
    }
  }
  return best;
}

export function closeSpinner(g: Game, live: Boss[], dt: number) {
  // Count time at the snout even while other attacks are finishing.
  // A roll can pull the player in, and a spin can throw them at a neighbor.
  const tracking =
    !g.opening &&
    !live.some(
      (b) =>
        b.act === "Roll" ||
        b.act === "Blast" ||
        (b.act === "Spin" && b.time < spin.active),
    );
  let nearest: Boss | undefined;
  for (const b of live) {
    const d = distance(b, g.p);
    b.closeTime =
      tracking && d <= spin.reach && !blocked(b, g.p) ? b.closeTime + dt : 0;
    if (
      g.t >= g.next &&
      g.t >= b.nextSpin &&
      b.closeTime >= spin.dwell - 1e-8 &&
      (!nearest || d < distance(nearest, g.p))
    )
      nearest = b;
  }
  // 3.25 m at 8.8 m/s leaves 0.33 s to notice the warning.
  if (nearest && escapeLane(g, nearest, 3.25, spin.radius).length > 0)
    return nearest;
}
