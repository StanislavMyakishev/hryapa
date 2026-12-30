import { clamp, smoothStep, wrapAngle } from "../../shared/math";
import type { Game } from "../sim";
import { dayTrough as tub } from "../yard";

export const pickup = {
  reach: 0.32,
  lift: 0.23,
  withdraw: 0.31,
  fall: 0.27,
  overRail: 0.62,
};

// Drag distances are fractions of the viewport height. Holding still lets
// the hand lift the apple, but never deposits it on the player's behalf.
class Grip {
  age = 0;
  x = 0;
  forward = 0;
  released = false;
  returning = false;
  withdraw = 0;
  placed = false;

  get overTrough() {
    return this.forward >= pickup.overRail;
  }

  move(dx: number, dy: number) {
    if (this.released) return;
    this.x = clamp(this.x + dx * 6.8, -1.65, 1.65);
    this.forward = clamp(this.forward - dy * 4.7);
  }
}

type Apple = { age: number; x: number; seat: number };

export class ApplePlacement {
  active = false;
  lift = 0;
  grip?: Grip;
  readonly apples: Apple[] = [];
  private approach?: {
    x: number;
    z: number;
    yaw: number;
    pitch: number;
    time: number;
    duration: number;
  };

  get busy() {
    return !!this.approach || !!this.grip;
  }

  begin(p: Game["p"]) {
    this.active = true;
    const { x, z, yaw, pitch } = p;
    const distance = Math.hypot(x - tub.x, z - tub.z - 1.65);
    this.approach = {
      x,
      z,
      yaw,
      pitch,
      time: 0,
      duration: clamp(distance / 6, 0.4, 1.08),
    };
  }

  grab() {
    if (!this.active || this.grip) return false;
    this.grip = new Grip();
    return true;
  }

  release() {
    if (this.grip) this.grip.released = true;
  }

  cancel() {
    // Losing pointer capture or pausing never consumes an unplaced apple.
    if (!this.grip?.placed) this.grip = undefined;
  }

  private lineUp(game: Game, dt: number) {
    const from = this.approach!;
    const p = game.p;
    const t = smoothStep((from.time += dt) / from.duration);
    const z = from.z + (tub.z + 1.65 - from.z) * t;
    // Come around the end board before sliding alongside the rail.
    const across =
      from.z < tub.z + 0.96 ? smoothStep((z - tub.z - 0.96) / 0.69) : t;
    const x = from.x + (tub.x - from.x) * across;
    game.travel(p, x - p.x, z - p.z, 0.38, dt);
    if (!game.hand.reduced || Math.abs(wrapAngle(from.yaw)) > 0.25)
      p.yaw = from.yaw + wrapAngle(-from.yaw) * t;
    if (!game.hand.reduced || Math.abs(from.pitch + 0.51) > 0.32)
      p.pitch = from.pitch + (-0.51 - from.pitch) * t;
    if (t >= 1) this.approach = undefined;
  }

  step(game: Game, dt: number, seats: readonly { x: number }[]) {
    this.lift = clamp(this.lift + (this.active ? dt : -dt) / 0.32);
    for (const fruit of this.apples) {
      if (fruit.age >= 1) continue;
      const before = fruit.age;
      fruit.age += dt;
      if (before < pickup.fall && fruit.age >= pickup.fall)
        game.event("apple plop", fruit.x, 0.8, tub.z);
    }
    if (!this.active) return false;
    if (this.approach) {
      this.lineUp(game, dt);
      return false;
    }
    const { p } = game;
    const hand = this.grip;
    if (!hand) {
      if (p.y || Math.hypot(p.x - tub.x, p.z - tub.z - 1.65) > 0.32)
        this.active = false;
      return false;
    }
    hand.age += dt;
    if (!hand.released || hand.age < pickup.reach + pickup.lift) return false;
    if (!hand.withdraw) {
      hand.returning = !hand.overTrough;
      if (!hand.returning) {
        const x = tub.x + hand.x;
        const free = seats
          .map((_, i) => i)
          .filter((i) => !this.apples.some((a) => a.seat === i));
        const seat = free.reduce((a, b) =>
          Math.abs(seats[a].x - x) <= Math.abs(seats[b].x - x) ? a : b,
        );
        this.apples.push({ x, age: 0, seat });
        hand.placed = true;
      }
    }
    hand.withdraw += dt;
    if (hand.withdraw < pickup.withdraw) return false;
    this.grip = undefined;
    if (this.apples.length < seats.length) return false;
    this.active = false;
    return true;
  }
}
