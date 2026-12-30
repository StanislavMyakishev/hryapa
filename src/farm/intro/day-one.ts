import { clamp, smoothStep, wrapAngle } from "../../shared/math";
import type { Game } from "../sim";
import { dayTrough as tub, distance, pigBeds } from "../yard";

// One pour starts the whole scramble. Apples arrive in a fan before the
// first snout reaches the boards. Bite times are local to each pig.
export const meal = {
  pour: 1.94,
  release: 0.38,
  stagger: 0.074,
  flight: 0.44,
  bites: [3.25, 4.77, 6.29],
  settle: 11.6,
  steps: [1.32, 1.75, 2.12, 2.48],
};

export function tossTime(pig: number, bite: number) {
  return meal.release + meal.stagger * (pigBeds.length * bite + pig);
}

export const places = pigBeds.map((bed, i) => {
  const side = i - 1;
  const face = -side * 0.7;
  const x = tub.x + side * 3.02;
  const z = tub.z;
  // Fan the bodies out behind their faces. A bowed head reaches 3.7 m
  // ahead of the shoulders, including the tilt of the mouth.
  const dx = x - 3.7 * Math.sin(face) - bed.x;
  const dz = z - 3.7 * Math.cos(face) - bed.z;
  return { x, z, face, dx, dz, length: Math.hypot(dx, dz) };
});

export function bitePose(age: number) {
  for (let i = 0; i < meal.bites.length; i++) {
    const t = age - meal.bites[i];
    if (t < -0.65 || t > 0.87) continue;
    const dip = smoothStep((t + 0.65) / 0.6) - smoothStep((t - 0.07) / 0.66);
    const chew = Math.sin(Math.PI * clamp(t / 0.87));
    return { dip, side: i - 1, chew, t };
  }
}

// Negative values cover sunrise. Noon through moonrise uses the existing
// Classic sky timeline. Night lasts as long as the player wants to stay.
export function farmLight(seconds: number) {
  return smoothStep((seconds - 40) / 78) - (1 - smoothStep(seconds / 26));
}

export class DayOne {
  readonly ages = pigBeds.map(() => -1);
  elapsed = -1;
  private start?: { x: number; z: number; yaw: number; pitch: number };

  get pouring() {
    return this.elapsed >= 0 && this.elapsed < meal.pour;
  }

  awake(id: number) {
    return this.ages[id] >= 0.54 && this.ages[id] < meal.settle;
  }

  behindRail(p: Game["p"]) {
    return p.z < tub.z && Math.abs(p.x - tub.x) < tub.length / 2 + 0.38;
  }

  canServe(p: Game["p"]) {
    if (this.elapsed >= 0 || p.y || this.behindRail(p)) return false;
    const dx =
      clamp(p.x - tub.x, -tub.length / 2, tub.length / 2) + tub.x - p.x;
    const dz = tub.z - p.z;
    const d = Math.hypot(dx, dz);
    // Accept the nearest board or a glance down the length of the trough.
    const facing = (x: number) => x * Math.sin(p.yaw) - dz * Math.cos(p.yaw);
    return (
      d <= 3.6 &&
      (facing(dx) > 0.28 * d || facing(tub.x - p.x) > 0.5 * distance(tub, p))
    );
  }

  serve({ x, z, yaw, pitch }: Game["p"]) {
    this.elapsed = 0;
    this.start = { x, z, yaw, pitch };
    const order = places
      .map((_, i) => i)
      .sort((a, b) => Math.abs(places[a].x - x) - Math.abs(places[b].x - x));
    order.forEach((id, rank) => (this.ages[id] = -0.21 * rank));
  }

  private pour(game: Game, dt: number) {
    const { p } = game;
    const from = this.start!;
    // Step back from the rail as the basket empties, keeping the charge in view.
    const back = smoothStep((this.elapsed - 0.52) / (meal.pour - 0.52));
    const dx = from.x - tub.x;
    const endX = tub.x + dx * 0.46;
    const endZ = tub.z + 5.85;
    const z = from.z + (endZ - from.z) * back;
    const across = smoothStep((z - tub.z - 1) / (endZ - tub.z - 1));
    const x = from.x + (endX - from.x) * back * across;
    game.travel(p, x - p.x, z - p.z, 0.38, dt);
    const turn = smoothStep(this.elapsed / 0.46);
    const look = Math.atan2(tub.x - p.x, p.z - tub.z);
    const down = -Math.atan2(1.05, distance(p, tub));
    const up = smoothStep((this.elapsed - 1.08) / (meal.pour - 1.08));
    p.yaw = from.yaw + turn * wrapAngle(look - from.yaw);
    p.pitch = from.pitch + turn * (down - from.pitch) + up * (0.05 - down);
  }

  step(game: Game, dt: number) {
    if (!this.start || this.elapsed >= meal.settle + 0.5) return;
    const prev = this.elapsed;
    this.elapsed += dt;
    if (prev < meal.pour && !game.hand.reduced) this.pour(game, dt);
    const { p } = game;
    for (const pig of game.bs) {
      const id = pig.i,
        bed = pigBeds[id],
        seat = places[id];
      const before = this.ages[id];
      const age = (this.ages[id] += dt);
      const rush = smoothStep((age - 1.25) / 1.4);
      const retreat = smoothStep((age - 8.53) / 1.85);
      const walk = rush - retreat;
      const crowd =
        age > 2.32 && age < 3.04
          ? Math.sin((Math.PI * (age - 2.32)) / 0.72)
          : 0;
      const turn =
        smoothStep((age - 0.96) / 1.56) - smoothStep((age - 8.7) / 1.56);
      // The outside two squeeze in. Stas gives ground between them.
      pig.x = bed.x + seat.dx * walk + (1 - id) * 0.38 * crowd;
      pig.z = bed.z + seat.dz * walk + (id === 1 ? -0.34 : 0.21) * crowd;
      pig.face = seat.face * (turn + 0.16 * crowd);
      pig.stride = seat.length * walk;
      if (p.z >= tub.z && Math.abs(p.x - seat.x) < 2.3) {
        const clearance = (2.65 - 0.5 * (p.x - seat.x) ** 2) * walk;
        p.z = Math.max(p.z, tub.z + clearance);
      }
      for (let i = 0; i < meal.bites.length; i++) {
        const land = tossTime(id, i) + meal.flight;
        if (prev < land && this.elapsed >= land)
          game.event("apple plop", seat.x, 0.8, seat.z);
        if (before < meal.bites[i] && age >= meal.bites[i])
          game.event("crunch", seat.x, 1, seat.z, id);
      }
      for (const beat of meal.steps) {
        if (before < beat && age >= beat)
          game.event("trot", pig.x, 0, pig.z, id);
      }
    }
  }
}
