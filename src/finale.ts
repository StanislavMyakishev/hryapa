import type { Boss, Game } from "./sim";
import { blocked, depth, distance, inside, wall, width, type Pt } from "./yard";

export const finale = {
  afterKill: 0.6,
  windup: 1,
  beat: 0.95,
  passes: 4,
  reach: 22,
  turn: 0.6,
  interval: 0.75,
  count: 3,
  flight: 1.1,
  peak: 22,
  returnTime: 0.42,
  radius: 0.82,
  blast: 3,
} as const;
export const spinEnd = finale.windup + finale.passes * finale.beat;
export const firstApple = spinEnd + finale.turn;
const lastApple = firstApple + (finale.count - 1) * finale.interval;
const lastImpact = lastApple + finale.flight;
const eps = 1e-8;
const angle = (b: Pt, p: Pt) => Math.atan2(p.x - b.x, p.z - b.z);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (u: number) => u * u * (3 - 2 * u);
const ramp = (u: number) => ease(Math.max(0, Math.min(1, u)));

// Rotate the back legs down as the spine turns up. The hip joint is
// 2.91 m behind the pivot and 0.17 m above it in the bind pose.
export function cannonPose(t: number) {
  const up = ramp((t - spinEnd - 0.08) / 0.43);
  const down = ramp((t - lastApple - 0.45) / 0.58);
  const pitch = (Math.PI / 2) * up * (1 - down);
  const shot = Math.min(
    finale.count - 1,
    Math.floor((t - firstApple + eps) / finale.interval),
  );
  const age = t - firstApple - shot * finale.interval;
  const recoil =
    shot < 0 ? 0 : ramp(age / 0.09) * (1 - ramp((age - 0.09) / 0.32));
  const drop =
    0.5 * recoil - 2.91 * Math.sin(pitch) - 0.17 * (1 - Math.cos(pitch));
  return { pitch, recoil, drop };
}

export function appleKick(t: number) {
  const i = Math.round((t - firstApple) / finale.interval);
  if (i < 0 || i >= finale.count) return 0;
  return ease(
    Math.max(0, 1 - Math.abs(t - firstApple - i * finale.interval) / 0.28),
  );
}

type Point = Pt & { y: number };
// The feeding apple's base is 0.86 model units below its center.
export const contactHeight = 0.86 * finale.radius;
const fallRoot = Math.sqrt(finale.peak - contactHeight);
export type Apple = Point & {
  state: "flying" | "returning" | "burst" | "splat";
  age: number;
  origin: Point;
  target: Pt;
};

export function cannonMouth(b: Boss): Point {
  const { pitch, drop } = cannonPose(b.time);
  const height = b.i === 1 ? 0.76 : 0.59;
  const forward = 4.12 * Math.cos(pitch) + height * Math.sin(pitch);
  return {
    x: b.x + forward * Math.sin(b.face),
    y: 3.37 - drop + 4.12 * Math.sin(pitch) - height * Math.cos(pitch),
    z: b.z + forward * Math.cos(b.face),
  };
}

// Pick the entire volley before the first toss. Keep one blast near the
// old position and spread the others into different parts of the yard.
export function bombTargets(b: Pt, p: Pt, random = Math.random) {
  const a = angle(b, p),
    dx = Math.sin(a),
    dz = Math.cos(a);
  const length = wall(b, dx, dz, distance(b, p), 0.5);
  const center = { x: b.x + dx * length, z: b.z + dz * length };
  const targets: Pt[] = [];
  const start = random() * Math.PI * 2;
  const radii = [1.9 + random() * 0.9, 2.4 + random() * 1.8, 4.3 + random()];
  for (let i = 0; i < finale.count; i++) {
    const radius = radii[i];
    const bearing = start + (i * 2 * Math.PI) / finale.count + random() * 0.6;
    // At a fence or behind cover, try nearby headings on the same ring.
    let best: Pt | undefined,
      gap = -Infinity;
    for (let j = 0; j < 32; j++) {
      const t = bearing + ((j % 2 ? j + 1 : -j) * Math.PI) / 32;
      const q = {
        x: center.x + radius * Math.sin(t),
        z: center.z + radius * Math.cos(t),
      };
      if (
        Math.abs(q.x) > width - 0.4 ||
        Math.abs(q.z) > depth - 0.4 ||
        inside(q, 0.4) ||
        blocked(b, q, 0.4)
      )
        continue;
      // Avoid piling bombs on the pig or on top of each other.
      const separation = Math.min(
        distance(b, q) - 2,
        ...targets.map((other) => distance(q, other)),
      );
      if (separation > gap) {
        best = q;
        gap = separation;
        if (gap >= finale.blast) break;
      }
    }
    if (best) targets.push(best);
  }
  // Vary which throw lands closest without changing the pattern midair.
  const offset = Math.floor(random() * targets.length);
  return targets.slice(offset).concat(targets.slice(0, offset));
}

function launch(b: Boss, target: Pt): Apple {
  const origin = cannonMouth(b);
  return {
    ...origin,
    age: 0,
    state: "flying",
    origin,
    target,
  };
}

// The opening is spent only once. The normal boss scheduler takes over
// again once the last apple has either burst or reached the pig.
export class Finale {
  readonly apples: Apple[] = [];
  private targets: Pt[] = [];

  constructor(
    g: Game,
    readonly boss: Boss,
  ) {
    boss.act = "Finale";
    boss.time = 0;
    boss.from = boss.face;
    boss.speed = boss.yawSpeed = boss.closeTime = 0;
    g.event("wind up jets", boss.x, boss.i, boss.z);
  }

  reflect(g: Game, a: Apple) {
    a.state = "returning";
    a.age = 0;
    a.origin = { x: a.x, y: a.y, z: a.z };
    g.event("return apple", a.x, this.boss.i, a.z);
  }

  private advanceApple(g: Game, a: Apple, dt: number) {
    a.age += dt;
    const b = this.boss;
    const { origin: o, target: q } = a;
    if (a.state === "flying") {
      const u = Math.min(1, a.age / finale.flight);
      // Interpolating the signed square root gives a parabola through the
      // muzzle, the exact peak and the ground at the prescribed flight time.
      const riseRoot = Math.sqrt(finale.peak - o.y);
      const height = mix(riseRoot, -fallRoot, u);
      a.y = finale.peak - height * height;
      // The initial column is vertical. Fan out near the apex, then dive.
      const fall = Math.max(0, -height / fallRoot);
      const travel = fall * fall * (2 - fall);
      a.x = mix(o.x, q.x, travel);
      a.z = mix(o.z, q.z, travel);
      if (a.age + eps < finale.flight) return;
      a.state = "burst";
      a.age = 0;
      a.x = q.x;
      a.y = 0;
      a.z = q.z;
      g.event("apple burst", a.x, a.y, a.z, b.i);
      if (distance(g.p, q) <= finale.blast && !blocked(g.p, q)) g.hurt(8);
    } else if (a.state === "returning") {
      const dest = cannonMouth(b),
        u = Math.min(1, a.age / finale.returnTime);
      a.x = mix(o.x, dest.x, u);
      a.z = mix(o.z, dest.z, u);
      a.y = mix(o.y, dest.y, u) + 2 * u * (1 - u);
      if (a.age + eps < finale.returnTime) return;
      a.state = "splat";
      a.age = 0;
      g.event("apple smack", a.x, b.i, a.z);
      g.damage(b, 20);
    }
  }

  step(g: Game, dt: number) {
    const b = this.boss,
      p = g.p;
    const prev = b.time;
    const t = (b.time += dt);
    const aim = angle(b, p);
    if (t < finale.windup - eps) {
      b.face =
        b.from + wrap(aim - Math.PI / 2 - b.from) * ease(t / finale.windup);
    } else if (t < spinEnd - eps) {
      if (prev < finale.windup - eps) b.angle = aim - Math.PI / 2;
      const elapsed = t - finale.windup;
      b.face = b.angle + (Math.PI * elapsed) / finale.beat;
      b.stride += dt * 6;
      // Back out of point-blank range to make room for the airborne targets.
      if (distance(b, p) < 10.5) {
        g.travel(b, -Math.sin(aim) * 2 * dt, -Math.cos(aim) * 2 * dt, 4.6, 0);
      }
      g.spray.sweep(b, g.t);
      const beat = Math.floor((elapsed + eps) / finale.beat);
      if (prev < finale.windup + beat * finale.beat - eps)
        g.event("jet sweep", b.x, b.i, b.z);
    } else {
      if (prev < spinEnd - eps) {
        this.targets = bombTargets(b, p);
        b.from = b.face;
        b.angle = aim;
      }
      b.face = b.from + wrap(b.angle - b.from) * ramp((t - spinEnd) / 0.32);
      for (const a of this.apples) {
        this.advanceApple(g, a, dt);
        if (!g.finale || g.phase !== "fight") return false;
      }
      const i = this.apples.length;
      const target = this.targets[i];
      if (target && t + eps >= firstApple + i * finale.interval) {
        this.apples.push(launch(b, target));
        g.event("launch apple", b.x, b.i, b.z);
      }
      if (t + eps >= lastImpact + 1) {
        b.act = "Idle";
        b.time = 0;
        b.wait = Math.max(b.wait, 0.55);
        return true;
      }
    }
    return false;
  }
}
