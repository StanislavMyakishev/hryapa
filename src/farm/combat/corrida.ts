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

export const corrida = {
  afterKill: 0.2,
  track: 1.5,
  lock: 0.9,
  speed: 20,
  past: 6,
  radius: 4.8,
  clash: 7,
  brake: 9,
  damage: 14,
  rest: 1.6,
  stun: 4,
  cooldown: 14,
} as const;

export function pawStroke(t: number) {
  return t < -corrida.lock
    ? Math.max(0, Math.sin((t + corrida.track + corrida.lock) * Math.PI * 4))
    : 0;
}

const eps = 1e-8;
const bearing = (a: Pt, b: Pt) => Math.atan2(b.x - a.x, b.z - a.z);
const offset = (b: Boss, p: Pt, yaw = b.face) =>
  (p.x - b.x) * Math.cos(yaw) - (p.z - b.z) * Math.sin(yaw);
const point = (a: Pt, yaw: number, d: number) => ({
  x: a.x + Math.sin(yaw) * d,
  z: a.z + Math.cos(yaw) * d,
});
const solid = (p: Pt, r: number) =>
  Math.abs(p.x) > width - r || Math.abs(p.z) > depth - r || inside(p, r);

// A 0.3 s reaction leaves 5.28 m of sidestep before the charge starts.
// Recheck at commitment, including the other pig and the trough.
function route(g: Game, b: Boss, other: Boss, baited = false) {
  const { p } = g;
  if (blocked(b, p)) return;
  const yaw = bearing(b, p);
  const escape = [-1, 1].some((side) => {
    for (let i = 1; i <= 21; i++) {
      const q = point(p, yaw + (side * Math.PI) / 2, i * 0.25);
      if (
        solid(q, 0.38) ||
        overTrough(q, 0.38) ||
        g.pools.some((o) => distance(q, o) < o.radius + 0.3) ||
        distance(other, q) < corrida.radius - eps
      )
        return false;
    }
    return true;
  });
  if (!escape) return;
  // Clip the center line to the same expanded cover used by boss movement.
  const range = distance(b, p);
  const length = range + corrida.past;
  // After a hit, shorten the warning to the braking point. Do not
  // advertise a charge if the waiting pig blocks it from the outset.
  const brake = !baited && Math.abs(offset(b, other, yaw)) < corrida.clash;
  let end = { x: b.x, z: b.z };
  for (let i = 1; i <= Math.ceil(length * 5); i++) {
    const q = point(b, yaw, Math.min(i / 5, length));
    if (solid(q, 4.6)) break;
    if (
      brake &&
      distance(q, other) < Math.min(corrida.brake, distance(b, other))
    )
      break;
    end = q;
  }
  if (distance(b, end) >= Math.max(1, range - corrida.radius)) return end;
}

function track(g: Game, b: Boss) {
  b.act = "Charge";
  b.time = -corrida.track - corrida.lock;
  b.from = b.face;
  g.event("Charge", b.x, b.i, b.z);
}

// A single controller owns both pigs so neither the turn order nor the
// identity of the first casualty can change the damage budget or timing.
export class Corrida {
  private hit = false;
  private readonly dodged = new Set<Boss>();
  private remaining = 0;

  private constructor(
    readonly first: Boss,
    readonly second: Boss,
  ) {}

  static begin(g: Game, live: Boss[]) {
    const [a, b] = live;
    const [first, second] =
      distance(a, g.p) <= distance(b, g.p) ? [a, b] : [b, a];
    if (!route(g, first, second)) return;
    for (const pig of live) {
      pig.speed = pig.yawSpeed = pig.closeTime = 0;
      pig.time = 0;
    }
    second.act = "Watch";
    track(g, first);
    return new Corrida(first, second);
  }

  private finish(g: Game, clash: boolean) {
    this.remaining = clash ? corrida.stun : corrida.rest;
    for (const b of [this.first, this.second]) {
      b.act = clash ? "Dazed" : "Brake";
      b.time = 0;
    }
    if (clash) {
      const x = (this.first.x + this.second.x) / 2,
        z = (this.first.z + this.second.z) / 2;
      g.impact = { time: g.t, distance: distance(g.p, { x, z }) };
      g.event("clash", x, this.second.i, z);
    }
  }

  private skid(g: Game, b: Boss) {
    g.event("skid", b.x, b.i, b.z);
    b.act = "Brake";
    b.time = 0;
    if (b === this.second) this.finish(g, false);
  }

  // Slide a caught player around the shoulder instead of carrying them
  // along the full length of the charge.
  private deflect(g: Game, b: Boss, other: Boss, step: number) {
    const x = Math.cos(b.face),
      z = -Math.sin(b.face);
    const side = offset(b, g.p);
    const sign =
      Math.abs(side) > 0.01 ? Math.sign(side) : offset(b, other) > 0 ? -1 : 1;
    const shift = Math.min(corrida.radius - Math.abs(side), step * 1.6) * sign;
    g.travel(g.p, x * shift, z * shift, 0.38, 0);
  }

  // Return true after the shared recovery. Tracking for the second pig
  // starts at the first launch, never while the first is still aiming.
  step(g: Game, dt: number) {
    if (this.remaining > 0) {
      this.remaining -= dt;
      if (this.remaining < eps) {
        for (const b of [this.first, this.second]) {
          b.act = "Idle";
          b.wait = Math.max(b.wait, 0.4);
          b.time = 0;
        }
        return true;
      }
    }
    for (const b of [this.second, this.first]) {
      const prev = b.time;
      b.time += dt;
      const aim = bearing(b, g.p);
      if (b.act !== "Charge") {
        // Give both snouts time to turn back toward the player after impact.
        if (b.act === "Dazed" && prev < 0.4 && b.time >= 0.4) g.gasp(b);
        const d = aim - b.face;
        b.face += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 3);
        continue;
      }
      const other = b === this.first ? this.second : this.first;
      if (prev < -corrida.lock - eps) {
        const d = aim - b.from;
        b.face =
          b.from +
          Math.atan2(Math.sin(d), Math.cos(d)) *
            Math.min(1, (b.time + corrida.track + corrida.lock) / 0.42);
        if (b.time < -corrida.lock - eps) continue;
        // A long first run must still leave time to bait the second pig.
        if (
          b === this.second &&
          (other.act !== "Brake" || other.time < 0.5 - eps)
        ) {
          b.time = prev;
          continue;
        }
        const end = route(g, b, other, !this.hit && this.dodged.has(other));
        if (!end) {
          this.finish(g, false);
          break;
        }
        b.takeoff = { x: b.x, z: b.z };
        b.landing = end;
        b.face = aim;
        b.time = -corrida.lock;
        g.event("lock charge", b.x, b.i, b.z);
        continue;
      }
      // Only leaving a locked lane under your own control counts. A shove
      // can put the player on the exact same line as a successful dodge.
      if (!this.hit && Math.abs(offset(b, g.p)) >= corrida.radius)
        this.dodged.add(b);
      if (b.time < -eps) continue;
      if (prev < 0) {
        b.time = 0;
        g.event("release Charge", b.x, b.i, b.z);
        if (b === this.first) track(g, this.second);
        continue;
      }
      const step = Math.min(corrida.speed * dt, distance(b, b.landing));
      const q = point(b, b.face, step);
      const gap = distance(q, other);
      const canClash = !this.hit && this.dodged.size === 2;
      if (
        gap < (canClash ? corrida.clash : corrida.brake) &&
        gap < distance(b, other) &&
        Math.abs(offset(b, other)) < corrida.clash
      ) {
        // Brake short of the other pig on a failed dodge. Parallel runs
        // can pass at close range without either pig stopping early.
        if (canClash) this.finish(g, true);
        else this.skid(g, b);
        break;
      }
      b.x = q.x;
      b.z = q.z;
      b.stride += step * 0.4;
      if (Math.floor(b.time * 7) > Math.floor(prev * 7))
        g.event("hoof", b.x, b.i, b.z);
      if (distance(b, g.p) < corrida.radius && !blocked(b, g.p)) {
        this.deflect(g, b, other, step);
        if (!this.hit) {
          this.hit = true;
          g.hurt(corrida.damage);
        }
      }
      if (distance(b, b.landing) < eps) this.skid(g, b);
    }
    return false;
  }
}
