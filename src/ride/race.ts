import { clamp } from "../shared/math";
import { Cigarette } from "../player/smoking/cigarette";
import { Ride, step, type Controls } from "./course";
import { Pursuer, recovery } from "./brawl";
import { RunRandom } from "./random";
import {
  geometry,
  frame,
  width,
  length,
  line,
  laps,
  finish,
  jump,
  wrap,
  smooth,
} from "./circuit";

type Emit = (name: string) => void;
const { abs, min, max, sign, sqrt, sin, PI } = Math;
export const teams = [
  { name: "RUSTY", color: "#ff583b", top: 39.5, grip: 0.939, drive: 9.16 },
  { name: "TURBO", color: "#3de3e1", top: 35.8, grip: 1.006, drive: 9.65 },
  { name: "CHOPS", color: "#ffbd31", top: 37.5, grip: 0.967, drive: 10.1 },
];
const approach = (a: number, b: number, by: number) =>
  a + clamp(b - a, -by, by);
export const grid = [
  [0, -1.34],
  [3.3, 2.38],
  [6, -3.04],
  [8.65, 0.43],
];
const launch = 180,
  maxSpeed = 38;
export const recoveryTime = 3.55;

// The bike slides along the inside of the guardrail. Timing stays attached
// to the bike, never the airborne rider. Use the same path for all four.
export class Spill {
  age = 0;
  readonly dir: number;
  readonly rail: boolean;
  readonly stop: number;
  readonly lane: number;
  constructor(
    readonly start: number,
    readonly side: number,
    speed: number,
    blow: -1 | 0 | 1,
  ) {
    this.dir = blow || sign(side) || 1;
    this.rail = !blow || side * this.dir > width(start) - 2.5;
    this.stop = min(finish - 0.01, start + 3.1 + speed * 0.16);
    this.lane = clamp(side * 0.64, -width(this.stop) + 1, width(this.stop) - 1);
  }
  get slide() {
    return 1 - (1 - clamp(this.age / 1.26)) ** 2;
  }
  get distance() {
    return this.start + (this.stop - this.start) * this.slide;
  }
  get edge() {
    return this.side + (this.lane - this.side) * this.slide;
  }
  get pose() {
    const t = this.age,
      fly = clamp(t / 0.94),
      rise = smooth((t - 1.19) / 0.63),
      run = smooth((t - 1.76) / 1.22),
      mount = smooth((t - 2.8) / 0.72);
    const landing = this.rail
      ? this.dir * (width(this.start) + 2.37)
      : this.side + this.dir * 2.1;
    const back = this.lane + this.dir * 0.68;
    const d =
      this.start +
      (this.stop + 2.25 - this.start) * (1 - (1 - fly) ** 1.55) -
      2.25 * run;
    const u =
      this.side +
      (landing - this.side) * fly +
      (back - landing) * run +
      (this.lane - back) * mount;
    const hop = this.rail ? max(0, 1 - ((t - 2.42) / 0.386) ** 2) * 1.13 : 0;
    return {
      d,
      u,
      fly,
      rise,
      run,
      mount,
      dir: this.dir,
      lift: fly * (1 - fly) * 9.6 + hop,
      tip: smooth(t / 0.46) * (1 - mount),
      stride: sin(run * PI * 6) * sin(run * PI),
    };
  }
}
export type RecoveryPose = Spill["pose"];

export class Competitor extends Pursuer {
  speed = 0;
  lean = 0;
  finishAt?: number;
  spill?: Spill;
  immune = 0;
  cooldown = 0;
  pace: number[];
  height = 0;
  constructor(id: number, slot: number, random: RunRandom) {
    super();
    this.id = this.face = id;
    [this.distance, this.lane] = grid[slot];
    this.gap = this.distance;
    this.line = this.lane * 0.83;
    this.active = this.leaving = true;
    this.deadline = 0.88;
    this.pace = Array.from({ length: 64 }, () => random.range(0.953, 1.035));
  }
}
const difference = (a: number, b: number) =>
  wrap(a - b + length * 0.5) - length * 0.5;
function crossing(time: number, old: number, now: number) {
  if (now >= finish && old < finish)
    return time - (step * (now - finish)) / (now - old);
}
export function jumpHeight(d: number) {
  const u = clamp((wrap(d) - jump) / 34);
  return 7.6 * u * (1 - u);
}
export class Race extends Ride {
  racers: Competitor[];
  started = false;
  countdown = launch;
  finishAt?: number;
  spill?: Spill;
  immune = 0;
  draft = 0;
  rubbing = 0;
  private smokeHeld = false;
  private hitHeld = false;
  private connected = false;
  private inTow = false;
  constructor(seed?: number) {
    super(seed);
    this.speed = 0;
    this.side = grid[0][1];
    const random = new RunRandom(this.seed);
    const slots = [1, 2, 3];
    this.racers = teams.map(
      (_, i) =>
        new Competitor(
          i,
          slots.splice(random.pick(slots.length), 1)[0],
          random,
        ),
    );
  }
  override restart(seed?: number) {
    Object.assign(this, new Race(seed));
  }
  override get throttle() {
    return min(1, this.speed / maxSpeed);
  }
  get lap() {
    return clamp(1 + Math.floor((this.distance - line) / length), 1, laps);
  }
  get standings(): (Competitor | Race)[] {
    return [...this.racers, this].sort(
      (a, b) =>
        (a.finishAt ?? Infinity) - (b.finishAt ?? Infinity) ||
        b.distance - a.distance,
    );
  }
  get position(): number {
    return this.standings.indexOf(this) + 1;
  }
  get target() {
    return this.racers.find(
      (p) =>
        !p.spill &&
        !p.immune &&
        !p.finishAt &&
        abs(p.gap) < 2.06 &&
        p.lane - this.side > 0.23 &&
        p.lane - this.side < 2.77,
    );
  }
  private fall(club: boolean, emit: Emit) {
    this.spill = new Spill(this.distance, this.side, this.speed, club ? -1 : 0);
    this.speed = this.lean = this.steering = this.draft = 0;
    this.brawl.swing = recovery;
    this.braking = false;
    emit(club ? "club-hit" : "collision");
  }
  private player(k: Controls, emit: Emit) {
    const prev = this.distance;
    const q = frame(prev),
      w = width(prev);
    this.immune = max(0, this.immune - step);
    this.rubbing = max(0, this.rubbing - step);
    if (this.spill) {
      const f = this.spill;
      f.age += step;
      this.distance = f.distance;
      this.side = f.edge;
      if (f.age >= 0.94 && f.age - step < 0.94) emit("asphalt");
      if (f.age >= recoveryTime) {
        this.spill = undefined;
        this.immune = 2;
        this.speed = 4;
        emit("pass");
      }
      return;
    }
    const tow =
      this.speed > 11 &&
      this.racers.some(
        (p) =>
          !p.spill &&
          !p.finishAt &&
          p.gap > 2 &&
          p.gap < 17 &&
          abs(p.lane - this.side) < 1.32,
      );
    this.draft = approach(this.draft, tow ? 1 : 0, step * (tow ? 1.55 : 0.77));
    if (this.draft > 0.93 && !this.inTow) emit("vault");
    this.inTow = this.draft > 0.93;
    this.braking = k.brake;
    const air = this.stunts;
    const force = k.brake ? -18.7 : k.gas ? 9.15 + this.draft * 4.8 : -4.9;
    this.speed = clamp(
      this.speed + step * (air.airborne ? 0 : force - q.slope * 7),
      0,
      maxSpeed + this.draft * 4.5,
    );
    const input = Number(k.right) - Number(k.left);
    this.steering += (input - this.steering) * 0.13;
    const pull = q.bend * min(1.93, 0.84 * (this.speed / q.turn.pace) ** 2);
    const move = (this.steering * (air.airborne ? 0.27 : 1) - pull) * 0.237;
    this.side += step * this.speed * move;
    this.lean +=
      (clamp(
        ((this.steering * 0.54 + q.bend * 0.31) * this.speed) / 29,
        -0.83,
        0.83,
      ) -
        this.lean) *
      0.114;
    if (abs(this.side) >= w - 0.12) {
      const impact = this.speed * abs(move);
      if (
        !this.immune &&
        !air.airborne &&
        this.speed > 16 &&
        (impact > 3.32 ||
          (this.speed > q.turn.pace * 1.14 && abs(q.bend) > 0.42))
      ) {
        this.fall(false, emit);
        return;
      }
      this.side = sign(this.side) * (w - 0.28);
      if (!this.rubbing) {
        if (this.speed > 7) emit("gravel");
        this.speed *= 0.68;
        this.rubbing = 0.55;
      }
    }
    this.distance +=
      (this.speed * step * Math.cos(q.slope)) /
      (1 - q.curve * this.side) /
      Math.hypot(1, move);
    const u = wrap(this.distance) - jump;
    if (u >= 0 && u < this.distance - prev && this.speed > 16) {
      air.airborne = true;
      emit("launch");
    }
    if (air.airborne) {
      air.height = jumpHeight(this.distance);
      air.pitch = 0.15 * (1 - u / 17);
      if (u >= 34) {
        air.airborne = false;
        air.pitch = 0;
        emit("land");
      }
    }
    this.finishAt = crossing(this.time, prev, this.distance);
    if (this.finishAt !== undefined) emit("flag");
    else if (prev < line + length && this.distance >= line + length) emit("go");
  }
  private drive(p: Competitor) {
    const was = p.distance;
    p.immune = max(0, p.immune - step);
    if (p.finishAt !== undefined) return;
    if (p.spill) {
      const f = p.spill;
      f.age += step;
      p.distance = f.distance;
      p.lane = f.edge;
      if (f.age >= recoveryTime) {
        p.spill = undefined;
        p.immune = 2;
        p.speed = 4;
      }
      return;
    }
    const team = teams[p.id],
      q = geometry(was);
    // Spend more of the available grip when chasing. The adjustment
    // fades before the final sector, and never modifies distance or time.
    const delta = this.distance - was;
    const battle = smooth((finish - Math.max(was, this.distance) - 180) / 200);
    const chase =
      battle *
      (delta > 0
        ? 0.086 * smooth(delta / 24) + 0.097 * smooth(delta / 76)
        : -0.13 * smooth((-delta - 6) / 66));
    const pace = p.pace[Math.floor(was / 94) % p.pace.length] * (1 + chase);
    const cap = min(43, team.top * pace);
    const cornerSpeed = q.turn.pace * team.grip * pace;
    const target = min(
      cap,
      sqrt(cornerSpeed ** 2 + 2 * 13 * max(0, q.gap - 2)),
    );
    p.speed = approach(
      p.speed,
      target,
      (p.speed > target ? 16 : team.drive) * step,
    );
    const bend =
      q.turn.sign *
      smooth((42 - q.gap) / 51) *
      smooth((q.turn.end - wrap(was)) / 24);
    let offset = p.line + (0.94 + p.id * 0.37) * bend;
    const pursuit = smooth((p.gap + 20) / 10) * (1 - smooth((p.gap - 1) / 3));
    if (
      p.gap < 4 &&
      !p.cooldown &&
      !this.spill &&
      !this.immune &&
      this.time > 5 &&
      this.side < width(was) - 2.4
    )
      offset += (this.side + 1.73 - offset) * pursuit;
    // Leave room for an actual pass. The trailing racer chooses a free
    // side while the leading racer keeps its line through the corner.
    for (const other of [...this.racers, this]) {
      if (other === p || other.spill || other.finishAt) continue;
      const gap = difference(other.distance, was);
      if (gap < -1.7 || gap > 8.6) continue;
      const lane = other === this ? this.side : (other as Competitor).lane;
      if (abs(offset - lane) < 1.55) {
        const dir =
          abs(lane) > width(was) - 2.2 ? -sign(lane) : sign(p.lane - lane) || 1;
        offset = lane + dir * 1.78;
      }
    }
    const bound = width(was) - 0.67;
    const velocity = clamp(
      (clamp(offset, -bound, bound) - p.lane) * 2.65,
      -4.75,
      4.75,
    );
    p.lane += velocity * step * min(1, p.speed / 12);
    p.lean += (q.bend * 0.54 + velocity * 0.063 - p.lean) * 0.12;
    p.distance += (p.speed * step) / (1 - q.curve * p.lane);
    p.height = jumpHeight(p.distance);
    p.finishAt = crossing(this.time, was, p.distance);
  }
  private combat(attack: boolean, emit: Emit) {
    const b = this.brawl;
    if (!this.spill && attack && !this.hitHeld && b.swing >= recovery) {
      b.swing = 0;
      this.connected = false;
      emit("swing");
    }
    this.hitHeld = attack;
    b.swing = min(recovery, b.swing + step);
    b.impact += step;
    const target = this.target;
    if (
      !this.spill &&
      target &&
      !this.connected &&
      b.swing > 0.164 &&
      b.swing < 0.345 &&
      this.stunts.height < 0.5
    ) {
      this.connected = true;
      b.struck = target;
      b.impact = 0;
      b.hits++;
      target.spill = new Spill(target.distance, target.lane, target.speed, 1);
      target.speed = target.lean = 0;
      target.wind = -1;
      target.leaving = true;
      emit("crack");
    }
    for (const p of this.racers) {
      p.cooldown = max(0, p.cooldown - step);
      const near =
        p.lane > this.side + 0.23 &&
        p.lane < this.side + 2.74 &&
        abs(p.gap) < 2.2;
      if (
        this.spill ||
        this.immune ||
        p.finishAt ||
        p.spill ||
        p.immune ||
        p.height > 0.1 ||
        this.stunts.height > 0.1
      ) {
        p.wind = -1;
        p.leaving = true;
        continue;
      }
      if (
        p.wind < 0 &&
        near &&
        !p.cooldown &&
        this.speed > 12 &&
        this.time > 3
      ) {
        p.wind = 0;
        p.leaving = false;
        emit("threat");
      }
      if (p.wind >= 0) {
        p.wind += step;
        if (p.wind >= p.deadline && !p.leaving) {
          p.leaving = true;
          if (near) this.fall(true, emit);
          else emit("swipe");
        }
        if (p.wind > 1.55) {
          p.wind = -1;
          p.cooldown = 3.6;
        }
      }
    }
  }
  override tick(keys: Controls, emit: Emit) {
    if (this.finishAt !== undefined) return;
    if (!this.started && keys.gas) this.started = true;
    if (!this.started) return;
    if (this.countdown) {
      if (this.countdown % 60 === 0) emit("count");
      if (!--this.countdown) emit("go");
      return;
    }
    this.time += step;
    if (!this.spill) {
      if (keys.smoke && !this.smokeHeld) {
        if (this.cigarette) this.cigarette.draw();
        else this.cigarette = new Cigarette();
      }
      if (this.cigarette?.tick(step, keys.smoke, emit))
        this.cigarette = undefined;
    }
    this.smokeHeld = keys.smoke;
    this.player(keys, emit);
    for (const p of this.racers) {
      this.drive(p);
      p.gap = difference(p.distance, this.distance);
    }
    if (this.finishAt === undefined) this.combat(!!keys.attack, emit);
    // Keep wheels apart even if the player cuts across a passing line.
    for (const p of this.racers) {
      if (p.spill || p.finishAt || this.spill || abs(p.gap) > 1.8) continue;
      const dx = p.lane - this.side,
        overlap = 0.99 - abs(dx);
      if (overlap <= 0) continue;
      const edge = width(p.distance) - 0.28;
      const shift = (sign(dx) || 1) * overlap;
      const space = clamp(p.lane + shift, -edge, edge) - p.lane;
      p.lane += space;
      this.side += space - shift;
    }
  }
}
