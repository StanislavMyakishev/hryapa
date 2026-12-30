import { clamp, smoothStep, wrapAngle } from "../../shared/math";
import type { Game } from "../sim";
import { dayTrough as tub, distance, pigBeds } from "../yard";
import { Gallery } from "../range/gallery";
import { Chores } from "../barn/chores/chores";
import { ApplePlacement } from "./apple-placement";

// The last apple starts the scramble. Bite times are local to each pig.
export const meal = {
  stepBack: 1.36,
  bites: [3.25, 4.77, 6.29],
  settle: 11.6,
  steps: [1.32, 1.75, 2.12, 2.48],
};

export const places = pigBeds.map((bed, i) => {
  const side = i - 1;
  const face = -side * 1.01;
  const x = tub.x + side * (tub.length / 2 - 0.55);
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
    return {
      dip: i ? dip * 0.42 : dip,
      side: i === 0 ? 0 : i === 1 ? -1 : 1,
      chew,
      t,
    };
  }
}

// Negative values cover sunrise. Noon through moonrise uses the existing
// Classic sky timeline. Night lasts as long as the player wants to stay.
export function farmLight(seconds: number) {
  return smoothStep((seconds - 40) / 78) - (1 - smoothStep(seconds / 26));
}

export const pickupTiming = { cut: 2, stop: 5.55, horn: 5.72, back: 6.95 };

export class DayOne {
  pickup = 0;
  readonly gallery = new Gallery();

  get showingCar() {
    return this.pickup >= pickupTiming.cut && this.pickup < pickupTiming.back;
  }

  get waiting() {
    return this.pickup >= pickupTiming.back;
  }

  callFriend(game: Game, dt: number) {
    // Let the last check mark clear and the pigs finish eating before the cutaway.
    if (
      !this.showingCar &&
      !this.waiting &&
      (this.busy || this.gallery.session || this.elapsed < 7 || game.p.y > 0)
    )
      return;
    const before = this.pickup;
    this.pickup += dt;
    if (before < pickupTiming.cut && this.pickup >= pickupTiming.cut)
      game.event("car arrives");
    if (before < pickupTiming.horn && this.pickup >= pickupTiming.horn)
      game.event("car horn");
  }

  readonly ages = pigBeds.map(() => -1);
  readonly placement = new ApplePlacement();
  readonly chores = new Chores();
  elapsed = -1;
  private firstX = 0;
  private start?: { x: number; z: number; yaw: number; pitch: number };

  get busy() {
    return (
      this.showingCar ||
      !!this.chores.active ||
      this.placement.busy ||
      (this.elapsed >= 0 && this.elapsed < meal.stepBack)
    );
  }

  awake(id: number) {
    return this.ages[id] >= 0.54 && this.ages[id] < meal.settle;
  }

  behindRail(p: Game["p"]) {
    return p.z < tub.z && Math.abs(p.x - tub.x) < tub.length / 2 + 0.38;
  }

  canServe(p: Game["p"]) {
    if (this.placement.active || this.elapsed >= 0 || p.y || this.behindRail(p))
      return false;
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

  serve(p: Game["p"]) {
    this.firstX = p.x;
    this.placement.begin(p);
  }

  private rush({ x, z, yaw, pitch }: Game["p"]) {
    this.elapsed = 0;
    this.start = { x, z, yaw, pitch };
    const order = places
      .map((_, i) => i)
      .sort(
        (a, b) =>
          Math.abs(places[a].x - this.firstX) -
          Math.abs(places[b].x - this.firstX),
      );
    order.forEach((id, rank) => (this.ages[id] = -0.21 * rank));
  }

  private backAway(game: Game, dt: number) {
    const { p } = game;
    const from = this.start!;
    const back = smoothStep(this.elapsed / meal.stepBack);
    const z = from.z + (tub.z + 5.75 - from.z) * back;
    game.travel(p, (tub.x - from.x) * back + from.x - p.x, z - p.z, 0.38, dt);
    p.yaw = from.yaw + back * wrapAngle(-from.yaw);
    p.pitch = from.pitch + back * (0.05 - from.pitch);
  }

  step(game: Game, dt: number) {
    this.chores.step(game, dt);
    if (this.placement.step(game, dt, places)) this.rush(game.p);
    if (!this.start || this.elapsed >= meal.settle + 0.5) return;
    this.elapsed += dt;
    if (this.elapsed <= meal.stepBack && !game.hand.reduced)
      this.backAway(game, dt);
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
      pig.x = bed.x + seat.dx * walk + (1 - id) * 0.19 * crowd;
      pig.z = bed.z + seat.dz * walk + (id === 1 ? -0.34 : 0.21) * crowd;
      pig.face = seat.face * (turn + 0.08 * crowd);
      pig.stride = seat.length * walk;
      if (p.z >= tub.z && Math.abs(p.x - seat.x) < 2.3) {
        const clearance = (2.65 - 0.5 * (p.x - seat.x) ** 2) * walk;
        p.z = Math.max(p.z, tub.z + clearance);
      }
      for (let i = 0; i < meal.bites.length; i++) {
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
