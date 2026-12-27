import { approach, type Car } from "./collision";
import { type RunRandom } from "./random";

export const windup = 0.14;
export const followThrough = 0.34;
export const recovery = 0.65;
const reach = 2.54;
const approachDistance = 9.3;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
export class Rival {
  pass = 0;
  age = -1;
  distance = 0;
  lane: number;
  avoid = 0;
  car?: Car;
  chase = false;
  ram = false;
  assessed = false;
  face = 0;
  constructor(
    public id: number,
    public gap: number,
    public line: number,
  ) {
    this.lane = line;
  }
}
// A pursuer pulls up from behind on the right, commits to a line, then
// swings once. Its speed and lane are locked during the tell. The rider
// can brake, steer or counter, even if the player is already at full speed.
export class Pursuer extends Rival {
  closing = 9;
  deadline = 1.37;
  active = false;
  wind = -1;
  pacing = 0;
  leaving = false;
  constructor() {
    super(0, -10, 0);
    this.face = -1;
  }
  arrive(side: number, speed: number, random: RunRandom) {
    if (this.active || side > 3.32 || speed < 10) return;
    this.active = true;
    this.face = random.different(this.face);
    this.closing = random.range(7.6, 10.6);
    this.deadline = random.range(1.19, 1.59);
    this.lane = this.line = side + 1.82;
    this.gap = -random.range(6.6, approachDistance);
    this.pacing = speed + this.closing;
    this.wind = this.age = -1;
    this.leaving = false;
  }
  ready(side: number) {
    const dx = this.lane - side;
    return (
      this.active &&
      this.age < 0 &&
      !this.leaving &&
      this.gap >= -1.08 &&
      this.gap <= 1.52 &&
      dx >= 0.59 &&
      dx <= 2.54
    );
  }
  move(
    dt: number,
    step: number,
    side: number,
    speed: number,
    braking: boolean,
    emit: (name: string) => void,
  ) {
    if (!this.active) return;
    if (this.age >= 0) this.age += step;
    if (this.age >= 0 || this.leaving) {
      // A missed swing must not leave the rival parked in front of a
      // stopped player. A knocked-off bike can come to a complete stop.
      this.pacing = Math.max(this.age < 0 ? 10 : 0, this.pacing - dt * 20);
      if (this.age < 0) this.wind += step;
    } else if (this.wind < 0) {
      this.pacing = speed + this.closing;
      if (this.gap >= -1.06) {
        this.wind = 0;
        this.pacing = speed;
        emit("threat");
      }
    } else {
      const before = this.wind;
      this.wind += step;
      if (!braking)
        this.pacing += Math.max(-2 * dt, Math.min(7 * dt, speed - this.pacing));
      if (before < this.deadline - 0.15 && this.wind >= this.deadline - 0.15)
        emit("swipe");
      if (this.wind >= this.deadline + 0.09) this.leaving = true;
    }
    const surge = this.age < 0 && this.wind >= 0 && this.wind < 0.48 ? 2.45 : 0;
    this.gap += dt * (this.pacing + surge - speed);
    this.distance += dt * (this.pacing + surge);
    if (this.age < 0 && this.gap < 2.2 && this.gap > -3.6) {
      this.lane = Math.min(5.36, Math.max(this.line, side + 1.11));
    }
    // Keep the full random approach outside the rear despawn boundary.
    if (this.gap < -approachDistance || this.gap > 155 || this.age > 2.6)
      this.active = false;
  }
}
export class Brawl {
  readonly pursuer = new Pursuer();
  private score(p: Rival, emit: (name: string) => void) {
    this.swing = 0.238;
    this.hits++;
    this.spent = true;
    this.primed = undefined;
    this.impact = 0;
    p.age = 0;
    this.struck = p;
    emit("crack");
  }
  private get swinging() {
    return (
      !this.spent && this.swing >= windup + 0.035 && this.swing < followThrough
    );
  }
  rivals: Rival[] = [];
  private sequence = 0;
  private nextChase = 0;
  private lastFace = -1;
  private lastCar = -1;
  private lastLane = 0;
  constructor(private random: RunRandom) {
    // Sometimes a club rider opens the run. Leave enough distance for the
    // first duel to finish before the first head-on pass.
    const ambush = random.next() < 0.26;
    if (ambush) this.pursuer.arrive(2.43, 15, random);
    this.nextChase = ambush ? 1 + random.pick(3) : random.pick(2);
    let at = 0;
    for (let i = 0; i < 3; i++) {
      const p = new Rival(i, 0, 0);
      this.schedule(p, at, ambush);
      this.rivals.push(p);
      at = p.gap;
    }
  }
  private schedule(p: Rival, at: number, ambush = false) {
    const rng = this.random,
      prev = this.sequence - 1;
    const afterDuel = this.rivals.some((r) => r.pass === prev && r.chase);
    p.ram = p.assessed = false;
    p.pass = this.sequence++;
    const separation =
      p.pass === 0
        ? ambush
          ? rng.range(163, 189)
          : rng.range(79, 98)
        : Math.max(afterDuel ? 124 : 112, rng.range(112, 146));
    p.gap = at + separation;
    p.chase = p.pass === this.nextChase;
    if (p.chase) this.nextChase += 2 + rng.pick(3);
    p.face = this.lastFace = rng.different(this.lastFace);
    let lane = p.pass === 0 ? rng.range(3.54, 4.52) : rng.range(-3.39, 4.38);
    if (Math.abs(lane - this.lastLane) < 1.17)
      lane = lane < 0 ? rng.range(1.2, 4) : rng.range(-3.4, -1.2);
    p.line = p.lane = this.lastLane = lane;
    p.age = -1;
    p.avoid = 0;
    p.car = undefined;
    if (p.pass > 0 && rng.next() < (afterDuel ? 0.47 : 0.79)) {
      const lane = afterDuel ? rng.range(-3.05, -2.14) : rng.range(-3.03, 3.04);
      p.car = {
        lane,
        lead: separation * rng.range(0.45, 0.55),
        style: (this.lastCar = rng.different(this.lastCar)),
        warned: false,
      };
    }
  }
  private down = false;
  private primed?: Rival;
  private spent = false;
  swing = recovery;
  hits = 0;
  impact = Infinity;
  struck?: Rival;
  get charging() {
    return this.rivals.find((p) => p.ram && p.age < 0 && p.gap > 0);
  }
  get target() {
    return this.rivals.find((p) => p.age < 0 && p.gap > -0.4 && p.gap < 21);
  }
  available(side: number) {
    if (this.pursuer.ready(side)) return true;
    const p = this.target;
    return (
      !!p &&
      p.gap <= 12 &&
      p.gap > 1.62 &&
      p.lane - side >= (p.ram ? -0.18 : 0.74) &&
      p.lane - side <= reach
    );
  }
  // Focus the last few metres of a reachable pass. The windup, steering
  // response and hit reaction still run on the 60 Hz input clock.
  rate(side: number, speed: number) {
    if (this.impact < 0.64) {
      const blend = clamp((this.impact - 0.32) / 0.32);
      return this.impact < 0.1 ? 0.046 : 0.16 + 0.84 * blend * blend;
    }
    const p = this.rivals.find((p) => p.age < 0 && p.gap > -4 && p.gap < 16);
    if (!p) return 1;
    const dx = p.lane - side;
    const focus =
      clamp((16 - p.gap) / 5) *
      clamp((p.gap + 4) / 4) *
      clamp((dx + (p.ram ? 1.18 : 0.2)) / 0.9) *
      clamp((3.36 - dx) / 0.83);
    return 1 - focus * (1 - 10.6 / (speed + approach));
  }
  tick(
    step: number,
    dt: number,
    side: number,
    speed: number,
    attack: boolean,
    emit: (cue: string) => void,
    height = 0,
    braking = false,
    allowChase = true,
  ) {
    this.impact += step;
    if (attack && !this.down && this.swing >= recovery) {
      this.spent = false;
      const p = this.pursuer.ready(side) ? undefined : this.target;
      this.swing =
        this.available(side) && p
          ? Math.max(0, windup - (p.gap - 1.6) / 10.6)
          : 0;
      this.primed =
        p &&
        p.gap < 16 &&
        p.lane - side > (p.ram ? -0.18 : 0.3) &&
        p.lane - side < 3.12
          ? p
          : undefined;
    }
    this.down = attack;
    const before = this.swing;
    // Buffer an early tap during the approach. Release the swing as the
    // target reaches the tip. A tap out in the open always swings freely.
    const holding =
      this.primed &&
      this.primed.gap > 2.66 &&
      this.primed.lane - side > (this.primed.ram ? -0.19 : 0) &&
      this.primed.lane - side < 3.2;
    if (!holding) this.primed = undefined;
    if (this.impact >= 0.084) {
      this.swing = Math.min(holding ? windup : recovery, this.swing + step);
      if (before <= windup && this.swing > windup) emit("swing");
    }
    const chaser = this.pursuer;
    const wind = chaser.wind;
    chaser.move(dt, step, side, speed, braking, emit);
    if (!chaser.active && this.struck === chaser) this.struck = undefined;
    if (chaser.ready(side) && height < 0.79) {
      if (this.swinging) this.score(chaser, emit);
      else if (
        wind < chaser.deadline &&
        chaser.wind >= chaser.deadline &&
        chaser.lane - side < 2.42
      ) {
        emit("club-hit");
        return chaser;
      }
    }
    for (const p of this.rivals) {
      const gap = p.gap;
      const travelled =
        dt * approach * (p.age < 0 ? 1 : Math.max(0.09, 0.65 - p.age));
      p.gap -= speed * dt + travelled;
      p.distance += travelled;
      if (gap > 0 && p.gap <= 0 && p.chase && allowChase && height < 0.1) {
        const next = this.rivals.find((v) => v.pass === p.pass + 1);
        if (!next?.car || side - next.car.lane > 2.42)
          chaser.arrive(side, speed, this.random);
      }
      if (p.age >= 0) p.age += step;
      else {
        if (p.ram) {
          p.lane += Math.max(-8 * dt, Math.min(8 * dt, p.line - p.lane));
        }
        // On a direct collision course the other rider swerves past the
        // nearest shoulder. Commit to one side to avoid oscillation.
        if (
          !p.ram &&
          !p.avoid &&
          p.gap < 10 &&
          p.gap > 0 &&
          Math.abs(p.line - side) < 0.72
        ) {
          p.avoid = p.line >= side ? 1 : -1;
        }
        if (p.avoid) {
          const push = Math.max(0, 1.18 - p.avoid * (p.line - side));
          p.lane = Math.max(
            -5.43,
            Math.min(
              5.43,
              p.line + p.avoid * Math.min(push, 1.75) * clamp((10 - p.gap) / 6),
            ),
          );
        }
        const offset = p.lane - side;
        // Test the swept interval so an oncoming wheel cannot skip the
        // contact window between frames. Each swing scores at most once.
        if (
          this.swinging &&
          height < 0.79 &&
          gap >= -0.31 &&
          p.gap <= 1.62 &&
          offset >= (p.ram ? -0.18 : 0.67) &&
          offset <= reach
        ) {
          this.score(p, emit);
        } else if (
          p.ram &&
          height < 1.67 &&
          gap > -0.62 &&
          p.gap <= 1.19 &&
          Math.abs(offset) < 1.07
        ) {
          emit("collision");
          return p;
        }
      }
      if (p.gap < -16 && (p.age < 0 || p.age > 1)) {
        this.schedule(p, Math.max(...this.rivals.map((v) => v.gap)));
        if (this.struck === p) this.struck = undefined;
      }
    }
  }
}
