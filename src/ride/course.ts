import { Hazards } from "./hazards";
import { RunRandom } from "./random";
import { Stunts } from "./stunts";
import { checkCars, Crash } from "./collision";
import { Brawl } from "./brawl";
import { Cigarette } from "../player/smoking/cigarette";

// The stream repeats on the longitudinal axis. All wavelengths divide the
// period, so the position, tangent, bank and pitch match at the seam.
export const period = 1920;
const tau = Math.PI * 2;
const { sin, cos, hypot } = Math;
export function bend(s: number) {
  const t = (tau * s) / period;
  return (
    -17 * cos(8 * t) +
    22 * sin(4 * t + 1.3) -
    35 * cos(3 * t + 0.32) +
    8 * sin(12 * t) * (0.5 - 0.5 * cos(2 * t))
  );
}
export function elevation(s: number) {
  const t = (tau * s) / period;
  return (
    7 * cos(6 * t + 0.55) +
    7 * cos(4 * t + 0.48) +
    2 * sin(12 * t + 0.94) +
    4 * sin(3 * t + 0.31)
  );
}
export function section(s: number) {
  const x = bend(s),
    y = elevation(s);
  const dx = (bend(s + 1) - bend(s - 1)) / 2;
  const dy = (elevation(s + 1) - elevation(s - 1)) / 2;
  const width = hypot(1, dx);
  const curve = (bend(s + 3) + bend(s - 3) - 2 * x) / (9 * width ** 3);
  const bank = -Math.max(-0.063, Math.min(0.063, curve * 4.8));
  return { x, y, dx, dy, width, curve, bank };
}

export type Controls = {
  gas: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  smoke: boolean;
  attack?: boolean;
};
export const step = 1 / 60;
const limit = 114 / 3.6;
export class Ride {
  crash?: Crash;
  readonly hazards: Hazards;
  readonly stunts: Stunts;
  readonly brawl: Brawl;
  constructor(readonly seed = Math.floor(Math.random() * 4294967296)) {
    this.brawl = new Brawl(new RunRandom(seed));
    this.stunts = new Stunts(new RunRandom(seed ^ 0x427535af));
    this.hazards = new Hazards(
      new RunRandom(seed ^ 0xc8333ab),
      this.stunts.ramp,
    );
    this.hazards.traffic(this, () => {});
  }
  restart(seed?: number) {
    Object.assign(this, new Ride(seed));
  }
  time = 0;

  distance = 0;
  s = 0;
  side = 2.43;
  speed = 15;
  braking = false;
  lean = 0;
  steering = 0;
  readonly opening = 1; // The barn gates are already open in free ride.
  cigarette?: Cigarette;
  private cruising = true;
  private held = false;

  get throttle() {
    return this.speed / limit;
  }

  tick(keys: Controls, emit: (cue: string) => void) {
    if (this.crash) {
      this.crash.tick(step, emit);
      return;
    }
    const air = this.stunts;
    const dt =
      step * (air.airborne ? air.rate : this.brawl.rate(this.side, this.speed));
    this.time += dt;
    const here = section(this.s);
    this.braking = keys.brake;
    if (keys.brake) this.cruising = false;
    else if (keys.gas) this.cruising = true;
    const target = keys.brake ? 0 : keys.gas ? limit : this.cruising ? 18.7 : 0;
    const rate = keys.brake ? 15 : keys.gas ? 7.4 : 1.75;
    const acceleration =
      Math.max(-rate, Math.min(rate, (target - this.speed) * 1.8)) -
      (this.cruising ? (5.1 * here.dy) / here.width : 0);
    this.speed = Math.max(
      0,
      Math.min(
        limit,
        this.speed + dt * acceleration * (air.airborne ? 0.12 : 1),
      ),
    );
    if (!this.cruising && this.speed < 0.1) this.speed = 0;
    // The keys steer regardless of what either hand is holding.
    const turn = Number(keys.right) - Number(keys.left);
    this.steering += (turn - this.steering) * 0.105;
    this.side = Math.min(
      4.85,
      Math.max(
        -4.85,
        this.side +
          dt * this.speed * 0.222 * this.steering * (air.airborne ? 0.42 : 1),
      ),
    );
    const bank = 0.55 * Math.atan((this.speed ** 2 * here.curve) / 12);
    this.lean +=
      (Math.max(
        -0.71,
        Math.min(0.71, bank + this.steering * 0.53 * this.throttle),
      ) -
        this.lean) *
      0.084;
    const ds = (this.speed * dt) / Math.hypot(here.width, here.dy);
    this.distance += this.speed * dt;
    air.tick(this.distance, this.side, this.speed, dt, step, emit);
    const zone = this.hazards;
    const hazard = zone.tick(
      this.distance,
      this.side,
      this.speed,
      air.height,
      keys.gas || keys.brake || keys.left || keys.right,
      dt,
      air.ramp,
      emit,
    );
    if (hazard) emit(hazard === "gate" ? "smash" : "spin");
    else zone.traffic(this, emit);
    this.crash = hazard
      ? new Crash(hazard, this.side, this.speed, air.height)
      : checkCars(this.brawl.rivals, this.side, this.speed, dt, emit, air);
    if (!this.crash) {
      const blow = this.brawl.tick(
        step,
        dt,
        this.side,
        this.speed,
        !!keys.attack,
        emit,
        air.height,
        keys.brake,
        !zone.busy,
      );
      if (blow)
        this.crash = new Crash(
          blow.ram ? "ram" : "club",
          this.side,
          this.speed,
          air.height,
          blow,
        );
    }
    if (this.crash) {
      this.speed = 0;
      this.cigarette = undefined;
      return;
    }

    this.s = (this.s + ds) % period;
    if (keys.smoke && !this.held) {
      if (this.cigarette) this.cigarette.draw();
      else this.cigarette = new Cigarette();
    }
    this.held = keys.smoke;
    if (this.cigarette?.tick(step, keys.smoke, emit))
      this.cigarette = undefined;
  }
}
