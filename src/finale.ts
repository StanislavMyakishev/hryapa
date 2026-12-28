import type { Boss, Game } from "./sim";
import { blocked, distance, wall, width, depth, type Pt } from "./yard";

export const finale = {
  afterKill: 0.6,
  windup: 1,
  beat: 1.1,
  passes: 4,
  reach: 14,
  halfWidth: 0.65,
  clearance: 0.8,
  turn: 0.4,
  interval: 0.9,
  count: 3,
  flight: 1.7,
  returnTime: 0.42,
  radius: 0.82,
  blast: 3,
} as const;
export const spinEnd = finale.windup + finale.passes * finale.beat;
export const firstApple = spinEnd + finale.turn;
const lastImpact =
  firstApple + (finale.count - 1) * finale.interval + finale.flight;
const eps = 1e-8;
const angle = (b: Pt, p: Pt) => Math.atan2(p.x - b.x, p.z - b.z);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (u: number) => u * u * (3 - 2 * u);

export function appleKick(t: number) {
  const i = Math.round((t - firstApple) / finale.interval);
  if (i < 0 || i >= finale.count) return 0;
  return ease(
    Math.max(0, 1 - Math.abs(t - firstApple - i * finale.interval) / 0.28),
  );
}

type Point = Pt & { y: number };
export type Apple = Point & {
  state: "flying" | "returning" | "burst" | "splat";
  age: number;
  origin: Point;
  target: Pt;
  side: number;
  height: number;
};

function mouth(b: Boss): Point {
  return {
    x: b.x + 4.1 * Math.sin(b.face),
    y: b.i === 1 ? 2.75 : 2.92,
    z: b.z + 4.1 * Math.cos(b.face),
  };
}

// Both the spray meshes and the contact test end at the same obstacle.
export function streamLength(b: Boss, sign: number) {
  const x = Math.sin(b.face) * sign,
    z = Math.cos(b.face) * sign;
  return Math.min(
    wall(b, x, z, finale.reach),
    (width - Math.sign(x) * b.x) / Math.abs(x),
    (depth - Math.sign(z) * b.z) / Math.abs(z),
  );
}

function launch(b: Boss, p: Pt, index: number): Apple {
  const origin = mouth(b);
  const a = angle(b, p),
    dx = Math.sin(a),
    dz = Math.cos(a);
  // Snapshot the landing spot at launch. A player who ducks behind cover
  // can leave the blast on the near side of the barn.
  const length = wall(b, dx, dz, distance(b, p), 0.18);
  const target = { x: b.x + dx * length, z: b.z + dz * length };
  const span = distance(origin, target);
  // Against a fence the pig can't step back. Bend even the last shot
  // sideways so the snout won't absorb a bullet aimed up at the apple.
  const side = [-1.6, 1.6, span < 2 ? -1.6 : 0][index];
  const apex = {
    x: mix(origin.x, target.x, 0.25) + side * dz,
    z: mix(origin.z, target.z, 0.25) - side * dx,
  };
  const clear = !blocked(origin, apex, 0.18) && !blocked(apex, target, 0.18);
  return {
    ...origin,
    age: 0,
    state: "flying",
    origin,
    target,
    side: clear ? side : 0,
    height: Math.min(3.2, 0.24 + 0.21 * span),
  };
}

// The opening is spent only once. The normal boss scheduler takes over
// again once the last apple has either burst or reached the pig.
export class Finale {
  readonly apples: Apple[] = [];
  private passing = false;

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
      const u = Math.min(1, a.age / finale.flight),
        arc = 4 * u * (1 - u);
      // A slow rise above the snout, then a faster dive into the marked spot.
      const bearing = angle(o, q);
      a.x = mix(o.x, q.x, u * u) + a.side * Math.cos(bearing) * arc;
      a.z = mix(o.z, q.z, u * u) - a.side * Math.sin(bearing) * arc;
      // Detonate above eye level instead of passing through the camera.
      a.y = mix(o.y, 3.05, u) + arc * a.height;
      if (a.age + eps < finale.flight) return;
      a.state = "burst";
      a.age = 0;
      g.event("apple burst", a.x, b.i, a.z);
      if (distance(g.p, q) <= finale.blast && !blocked(g.p, q)) g.hurt(8);
    } else if (a.state === "returning") {
      const dest = mouth(b),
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
      const dx = p.x - b.x,
        dz = p.z - b.z,
        s = Math.sin(b.face),
        c = Math.cos(b.face);
      const along = dx * s + dz * c,
        sign = along >= 0 ? 1 : -1;
      const inside =
        Math.abs(dx * c - dz * s) < finale.halfWidth &&
        Math.abs(along) <= streamLength(b, sign) &&
        !blocked(b, p);
      if (inside && !this.passing && p.y < finale.clearance) {
        this.passing = true;
        g.hurt(6, sign > 0 ? "drenched" : "soiled");
      }
      if (!inside) this.passing = false;
      const beat = Math.floor((elapsed + eps) / finale.beat);
      if (prev < finale.windup + beat * finale.beat - eps)
        g.event("jet sweep", b.x, b.i, b.z);
    } else {
      if (prev < spinEnd - eps) b.from = b.face;
      if (t < firstApple - eps) {
        b.face =
          b.from +
          wrap(aim - b.from) * ease(Math.max(0, (t - spinEnd) / finale.turn));
      } else {
        b.face += wrap(aim - b.face);
      }
      for (const a of this.apples) {
        this.advanceApple(g, a, dt);
        if (!g.finale || g.phase !== "fight") return false;
      }
      const i = this.apples.length;
      if (i < finale.count && t + eps >= firstApple + i * finale.interval) {
        this.apples.push(launch(b, p, i));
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
