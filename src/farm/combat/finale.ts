import type { Boss } from "../actors";
import type { Game } from "../sim";
import {
  blocked,
  depth,
  distance,
  inside,
  overTrough,
  width,
  type Pt,
} from "../yard";

const perTurn = 10;
const sector = (2 * Math.PI) / perTurn;

export const finale = {
  afterKill: 0.6,
  windup: 1,
  beat: 0.95,
  passes: 4,
  reach: 22,
  turn: 0.9,
  interval: 7 / 60,
  perTurn,
  count: 5 * perTurn,
  flight: 1.1,
  peak: 22,
  returnTime: 0.42,
  returnDamage: 20,
  radius: 0.74,
  blast: 3,
} as const;
const spinDuration = finale.passes * finale.beat;
export const spinEnd = finale.windup + spinDuration;
const riseStart = spinEnd + 0.08;
export const firstApple = spinEnd + finale.turn;
export const lastApple = firstApple + (finale.count - 1) * finale.interval;
export const lastImpact = lastApple + finale.flight;
const eps = 1e-8;
const angle = (b: Pt, p: Pt) => Math.atan2(p.x - b.x, p.z - b.z);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (u: number) => u * u * (3 - 2 * u);
const ramp = (u: number) => ease(Math.max(0, Math.min(1, u)));

// Accelerate for one interval before the first shot and coast to a stop
// over one more after the last. Each release advances exactly one sector.
function barrageTurn(t: number) {
  const u = (t - firstApple) / finale.interval;
  if (u < 0) return 0.5 * sector * Math.max(0, 1 + u) ** 2;
  if (u < finale.count - 1) return sector * (u + 0.5);
  return sector * (finale.count - 0.5 * Math.max(0, finale.count - u) ** 2);
}

// Rotate the back legs down as the spine turns up. The hip joint is
// 2.91 m behind the pivot and 0.17 m above it in the bind pose.
export function cannonPose(t: number) {
  const up = ramp((t - riseStart) / 0.43);
  const down = ramp((t - lastImpact) / 0.58);
  const pitch = (Math.PI / 2) * up * (1 - down);
  const shot = Math.min(
    finale.count - 1,
    Math.floor((t - firstApple + eps) / finale.interval),
  );
  const age = t - firstApple - shot * finale.interval;
  const recoil =
    shot < 0
      ? 0
      : 0.38 *
        ramp(age / 0.05) *
        (1 - ramp((age - 0.05) / (finale.interval - 0.05)));
  const drop =
    0.5 * recoil - 2.91 * Math.sin(pitch) - 0.17 * (1 - Math.cos(pitch));
  return { pitch, recoil, drop };
}

export function appleKick(t: number) {
  const i = Math.round((t - firstApple) / finale.interval);
  if (i < 0 || i >= finale.count) return 0;
  // Keep the mouth open between rapid shots.
  return (
    0.8 + 0.2 * Math.cos(((t - firstApple) * 2 * Math.PI) / finale.interval)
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

function offset(center: Pt, bearing: number, radius: number) {
  return {
    x: center.x + radius * Math.sin(bearing),
    z: center.z + radius * Math.cos(bearing),
  };
}

// Lock the barrage as the jets stop. Each turn keeps one shot near the
// player's old position. Sample the other landings by area around the snout.
export function bombTargets(b: Pt, p: Pt, random = Math.random) {
  const start = angle(b, p);
  const targets: Pt[] = [];
  const reach = finale.reach - finale.radius;
  const minRadius = 5;
  const sectorAttempts = 12;
  for (let i = 0; i < finale.count; i++) {
    const bearing = start + i * sector;
    const nearPlayer = i % perTurn === 0;
    let best: Pt | undefined;
    let gap = -1;
    for (let attempt = 0; attempt < 48; attempt++) {
      // Overlap neighboring sectors. Widen the search for obstructed lanes.
      const local = attempt < sectorAttempts;
      if (
        attempt === sectorAttempts &&
        best &&
        (nearPlayer || gap >= finale.blast + 0.6)
      )
        break;
      const turn = local ? 0 : (attempt - sectorAttempts + 1) * 2.4;
      const q =
        nearPlayer && local
          ? offset(p, random() * Math.PI * 2, 1.7 + random())
          : offset(
              b,
              bearing + turn + (random() - 0.5) * sector * 2,
              Math.sqrt(mix(minRadius ** 2, reach ** 2, random())),
            );
      const radius = distance(b, q);
      if (
        radius < minRadius ||
        radius > reach ||
        (!nearPlayer && distance(p, q) <= finale.blast) ||
        Math.abs(q.x) > width - finale.radius ||
        Math.abs(q.z) > depth - finale.radius ||
        inside(q, finale.radius) ||
        overTrough(q, finale.radius) ||
        blocked(b, q, finale.radius)
      )
        continue;
      // Seek 5.6 m between live shadows and 4 m from older impacts.
      let spacing = Infinity;
      for (let j = targets.length - 1; j >= 0; j--) {
        const weight = (i - j) * finale.interval < finale.flight ? 1 : 1.4;
        spacing = Math.min(spacing, distance(q, targets[j]) * weight);
      }
      if (spacing > gap) {
        best = q;
        gap = spacing;
        if (gap >= 5.6) break;
      }
    }
    if (best) targets.push(best);
  }
  return targets;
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
  private exposure = 0;
  private burns = 0;

  get bulletproof() {
    return (
      this.boss.time + eps >= riseStart &&
      (this.apples.length < this.targets.length ||
        this.apples.some(
          (a) => a.state === "flying" || a.state === "returning",
        ))
    );
  }

  // Keep the windup dry and close the circle as the jets stop.
  get floodProgress() {
    const elapsed = this.boss.time - finale.windup;
    return elapsed <= eps ? 0 : ramp(elapsed / spinDuration);
  }

  flooded(p: Pt) {
    // Blend signed distances so all four fence lines flood at once,
    // even when the pig is off center. The shader uses the same boundary.
    const fence = Math.min(width - Math.abs(p.x), depth - Math.abs(p.z));
    const outside = distance(this.boss, p) - finale.reach;
    return (
      outside > 0 &&
      this.floodProgress > 0 &&
      mix(-fence, outside, this.floodProgress) >= 0
    );
  }

  burnOutside(g: Game, dt: number) {
    const p = g.p;
    if (!this.flooded(p)) {
      this.exposure = this.burns = 0;
      return;
    }
    // Jumping delays a hit until landing. Only returning inside resets the burn.
    this.exposure += dt;
    if (
      (p.y > 0 && p.vy !== 0) ||
      p.ifr > 0 ||
      this.exposure + eps < 0.6 + this.burns * 0.8
    )
      return;
    this.burns++;
    g.hurt(4 * this.burns);
  }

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
    // Confirm the shot immediately. The guaranteed return deals damage later.
    g.confirmHit(finale.returnDamage);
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
      // Spread out from the muzzle so successive arcs separate on the rise.
      a.x = mix(o.x, q.x, u);
      a.z = mix(o.z, q.z, u);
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
      g.damage(b, finale.returnDamage, false, "apple");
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
        b.angle = aim - sector * 0.5;
      }
      b.face =
        b.from +
        wrap(b.angle - b.from) * ramp((t - spinEnd) / 0.51) +
        barrageTurn(t);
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
