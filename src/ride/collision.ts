import { type Stunts } from "./stunts";
import { type Rival } from "./brawl";

// Half extents to the outside of the fenders and bumpers, in metres.
// The motorcycle has a narrow front tyre and a wider middle section.
export const approach = 12.5;
export const carHalfLength = 2.35,
  carHalfWidth = 0.96;
const nose = 1.07,
  tail = 1.1;
export interface Car {
  lane: number;
  lead: number;
  style: number;
  warned: boolean;
  planned?: boolean;
}

export const flight = 1.32,
  endTime = 2.6;
const clamp = (x: number) => Math.max(0, Math.min(1, x));

export type Cause = "car" | "club" | "ram" | "gate" | "oil" | "shoulder";
export class Crash {
  age = 0;
  // Positive lateral displacement goes to the rider's right.
  readonly sign: number;
  readonly distance: number;
  get club() {
    return this.kind === "club";
  }
  constructor(
    readonly kind: Cause,
    side: number,
    speed: number,
    readonly height = 0,
    readonly rival?: Rival,
  ) {
    // Keep the landing and camera clear of the guardrail on either shoulder.
    this.sign = this.club
      ? side < -2
        ? 1
        : -1
      : Math.abs(side) > 0.42
        ? -Math.sign(side)
        : -(Math.sign(rival?.car?.lane ?? side) || 1);
    this.distance = this.slideOut
      ? 3 + speed * 0.19
      : this.club
        ? 2.4 + speed * 0.16
        : 4.2 + speed * 0.18;
  }
  get slideOut() {
    return this.kind === "oil" || this.kind === "shoulder";
  }
  get over() {
    return this.age >= endTime;
  }
  get travel() {
    // Freeze briefly at impact, then ramp out of slow motion as the rider falls.
    const u = clamp((this.age - 0.085) / (flight - 0.085));
    return (0.62 + 0.38 * u) * u;
  }
  get slide() {
    return clamp((this.age - flight) / 0.88);
  }
  get forward() {
    return this.distance * (this.travel + 0.39 * this.slide * (2 - this.slide));
  }
  get lateral() {
    return (
      this.sign * (1.67 * this.travel + 0.86 * this.slide * (2 - this.slide))
    );
  }
  get rise() {
    const t = this.travel,
      bounce = clamp(this.slide * 2.35);
    if (this.slideOut)
      return (1.12 + this.height) * (1 - t) ** 2 + 0.46 * bounce * (1 - bounce);
    return (
      (1.12 + this.height) * (1 - t) +
      (this.club ? 2.73 : 7.95) * t * (1 - t) +
      (this.club ? 0 : 8.8) * t * (1 - t) ** 4 +
      1.16 * bounce * (1 - bounce)
    );
  }
  get carTravel() {
    const t = Math.max(0, this.age - 0.085);
    return approach * (0.135 * t + 0.294 * t * t);
  }
  tick(dt: number, emit: (cue: string) => void) {
    const before = this.age;
    this.age = Math.min(endTime, before + dt);
    if (before < flight && this.age >= flight) emit("asphalt");
  }
}

export function checkCars(
  rivals: Rival[],
  side: number,
  speed: number,
  dt: number,
  emit: (cue: string) => void,
  stunts: Stunts,
) {
  for (const p of rivals) {
    const car = p.car;
    if (!car) continue;
    const gap = p.gap - car.lead,
      dx = Math.abs(car.lane - side);
    const closing = (speed + approach) * dt;
    if (
      !car.warned &&
      gap > 6 &&
      gap < 3.5 + 1.23 * (speed + approach) &&
      dx < 1.55
    ) {
      car.warned = true;
      emit("horn");
    }
    // Sweep both bumpers through this step, allowing a little extra room
    // alongside the narrow ends of the bike. Mirrors do not kill the player.
    const near = gap - closing - carHalfLength,
      far = gap + carHalfLength;
    const clear = stunts.height > [1.47, 1.98, 1.69][car.style];
    if (near <= nose && far >= -tail && !clear) {
      const tyre = Math.max(0, near, -far);
      if (dx < carHalfWidth + 0.34 - 0.24 * tyre) {
        emit("collision");
        return new Crash("car", side, speed, stunts.height, p);
      }
    }
    if (gap > 0 && gap <= closing && dx < 5.4) {
      if (clear && dx < carHalfWidth + 0.34 && stunts.airborne) {
        stunts.clears++;
        stunts.clearAge = 0;
        emit("vault");
      } else emit("pass");
    }
  }
}
