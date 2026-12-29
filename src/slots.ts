import { blocked, cabinet, cabinetRay, distance, type Pt } from "./yard";
import {
  faceHit,
  Jackpot,
  landing,
  skyRules,
  type Drop,
  type Prize,
} from "./sky-spin";

export const slotRules = {
  ...cabinet,
  cost: 3,
  heal: 40,
  boost: 10,
  reach: 5.4,
  stop: [1.22, 1.72, 2.22],
  hold: 1.8,
} as const;

// Centers of six-unit spawn squares. The raised coins require a jump.
const zones = [
  { x: -17, z: 14, high: false },
  { x: 18, z: 13, high: true },
  { x: -30, z: 1, high: false },
  { x: 31, z: -6, high: false },
  { x: -22, z: -20, high: true },
  { x: -1, z: -23, high: false },
  { x: -1, z: -5, high: true },
];
type Coin = Pt & { high: boolean; cool: number };
type Player = Pt & { yaw: number; pitch: number; hp: number; y: number };
type Spin = {
  age: number;
  target: number[];
  from: number[];
  stops: number;
  tick: number;
};
type Result = {
  type: "heal" | "power" | "miss" | Prize;
  gained: number;
  left: number;
};
export type SlotSound =
  | "whistle"
  | "land"
  | "shatter"
  | "burst"
  | "turret"
  | "coin"
  | "pull"
  | "ratchet"
  | "clack"
  | "uncork"
  | "gulp"
  | Result["type"];
export type SlotEmitter = (kind: SlotSound, index?: number) => void;

export class HogSlots {
  wallet = 0;
  collected = 0;
  power = 0;
  flash = 0;
  spin: Spin | null = null;
  result: Result | null = null;
  reels = [0, 2, 1];
  coins: Coin[];
  drop?: Drop;
  nextDrop = 0;
  shield = 0;
  prize?: Prize;
  remaining = 0;
  burst = 0;
  turret?: Jackpot;
  spins = 0;

  constructor(
    public random = Math.random,
    readonly classic = false,
  ) {
    this.coins = classic ? [] : zones.map((_, i) => this.place(i));
    // The first timer counts down to the whistle, 1.25 s before impact.
    if (classic) this.nextDrop = 12 + this.random() * 3 - skyRules.fall;
  }

  get ready() {
    return this.classic
      ? !!this.drop &&
          this.drop.age >= skyRules.boot &&
          this.drop.breakAge === undefined &&
          !this.prize
      : this.wallet >= slotRules.cost;
  }

  get aiming() {
    return this.classic && this.spin?.stops === 2;
  }

  get stopTime() {
    return this.classic
      ? slotRules.stop[1] + 8 * skyRules.symbol
      : slotRules.stop[2];
  }

  // Pigs steer around the reserved site as soon as the whistle sounds.
  // A player can still cross the shadow until the cabinet touches down.
  blocks(p: Pt, pig = false) {
    return (
      !!this.drop &&
      (this.drop.age >= 0 || pig) &&
      (this.drop.breakAge ?? 0) < skyRules.rattle &&
      distance(p, this.drop) <
        (pig ? skyRules.pigClearance : skyRules.playerClearance)
    );
  }

  hit(p: Player) {
    if (
      this.drop &&
      this.drop.age >= 0 &&
      (this.drop.breakAge ?? 0) < skyRules.rattle
    )
      return faceHit(this.drop, p);
  }

  stopReel(p: Player, emit: SlotEmitter) {
    if (!this.aiming) return;
    this.reels[2] = Math.round(this.reel(2)) % 4;
    emit("clack", 3);
    this.settle(p, emit);
  }

  private updateDrop(
    dt: number,
    p: Player,
    emit: SlotEmitter,
    unsafe: (point: Pt) => boolean,
    defer: boolean,
  ) {
    this.nextDrop -= dt;
    this.burst = Math.max(0, this.burst - dt);
    if (this.prize) {
      this.remaining -= dt;
      if (this.remaining <= 1e-8) {
        if (this.prize === "minigun") {
          this.burst = skyRules.burst;
          emit("burst");
        }
        this.prize = undefined;
        this.remaining = 0;
        this.turret = undefined;
      }
    }
    const drop = this.drop;
    if (!drop) {
      if (
        this.nextDrop > 1e-8 ||
        defer ||
        this.prize ||
        this.spin ||
        this.result
      )
        return;
      this.drop = landing(p, this.random, unsafe);
      if (!this.drop) {
        this.nextDrop = 0.5;
        return;
      }
      this.nextDrop = 22 + this.random() * 6;
      emit("whistle");
      return;
    }
    const previous = drop.age;
    drop.age += dt;
    if (previous < 0 && drop.age >= -1e-8) {
      drop.age = Math.max(0, drop.age);
      emit("land");
    }
    if (previous < skyRules.boot && drop.age >= skyRules.boot - 1e-8) {
      drop.age = Math.max(skyRules.boot, drop.age);
      emit("coin");
    }
    if (this.spin || this.turret) return;
    if (drop.breakAge !== undefined) {
      const intact = drop.breakAge < skyRules.rattle;
      drop.breakAge += dt;
      if (intact && drop.breakAge >= skyRules.rattle - 1e-8) {
        drop.breakAge = Math.max(skyRules.rattle, drop.breakAge);
        emit("shatter");
      }
      if (drop.breakAge >= skyRules.breakup - 1e-8) this.drop = undefined;
    } else if (
      this.result
        ? this.result.left <= 0.8
        : drop.age >= skyRules.boot + skyRules.ready - 1e-8
    )
      drop.breakAge = 0;
  }

  private place(i: number, player?: Pt): Coin {
    const { x, z, high } = zones[i];
    for (let n = 0; n < 16; n++) {
      const coin = {
        x: x + (this.random() - 0.5) * 6,
        z: z + (this.random() - 0.5) * 6,
        high,
        cool: 0,
      };
      if (!player || distance(player, coin) >= 9) return coin;
    }
    // Retry later if the player is still camping in this zone.
    return { x, z, high, cool: 2 };
  }

  private collect(dt: number, p: Player, emit: SlotEmitter) {
    for (const [i, coin] of this.coins.entries()) {
      if (coin.cool > 0) {
        coin.cool -= dt;
        if (coin.cool <= 0) this.coins[i] = this.place(i, p);
      } else if (
        distance(p, coin) < (coin.high ? 1.18 : 1.04) &&
        (!coin.high || p.y >= 0.88)
      ) {
        this.wallet++;
        this.collected++;
        this.flash = 0.48;
        coin.cool = 22 + this.random() * 8;
        emit("coin");
      }
    }
  }

  near(p: Player) {
    const machine = this.drop ?? cabinet;
    if (this.classic && !this.ready) return false;
    const dx = machine.x - p.x,
      dz = machine.z - p.z,
      dist = Math.hypot(dx, dz);
    const front = -dx * Math.sin(machine.yaw) - dz * Math.cos(machine.yaw);
    return (
      front > 1.08 &&
      front > dist * 0.38 &&
      dist <= slotRules.reach &&
      (!this.drop || !blocked(p, machine)) &&
      dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw) > dist * 0.74
    );
  }

  // The lever is easy to reach, but only hide the reticle over the cabinet.
  focused(p: Player) {
    if (!this.near(p)) return false;
    if (this.classic) return !this.spin && !this.result && !!this.hit(p);
    const d = cabinetRay(p, Math.sin(p.yaw), -Math.cos(p.yaw));
    if (d >= slotRules.reach + 1) return false;
    const y = 1.85 + p.y + Math.tan(p.pitch) * d;
    return y > 0.1 && y < cabinet.height;
  }

  start(p: Player, emit: SlotEmitter) {
    if (this.spin || this.result || !this.ready || !this.near(p)) return false;
    this.spins++;
    if (this.classic) {
      const roll = this.random();
      const first = roll < 0.3 ? 0 : roll < 0.6 ? 1 : roll < 0.9 ? 2 : 3;
      const target = [first, first, Math.floor(4 * this.random())];
      this.spin = { age: 0, target, stops: 0, tick: 0, from: [...this.reels] };
      emit("pull");
      return true;
    }
    this.wallet -= slotRules.cost;
    const roll = this.random();
    // Hearts and lightning pay. A miss must never display a winning line.
    const target =
      roll < 0.3
        ? [0, 0, 0]
        : roll < 0.55
          ? [1, 1, 1]
          : this.reels.map(() => Math.floor(this.random() * 4));
    if (roll >= 0.55 && target.every((v) => v === target[0]))
      target[2] = (target[0] + 1 + Math.floor(this.random() * 3)) % 4;
    this.spin = { age: 0, target, stops: 0, tick: 0, from: [...this.reels] };
    emit("pull");
    return true;
  }

  // Both the HUD and the 3D drums use this position in symbol units.
  reel(i: number) {
    if (!this.spin) return this.reels[i];
    const { age, target, from } = this.spin;
    // Two full rotations on the right after the pair locks. The automatic
    // stop and a bullet both resolve the symbol under the same payline.
    const skill = this.classic && i === 2;
    if (skill && age >= slotRules.stop[1])
      return target[i] + (age - slotRules.stop[1]) / skyRules.symbol;
    const t = age / slotRules.stop[skill ? 1 : i];
    if (t >= 1) return target[i];
    const dist = (i + 3) * 4 + ((target[i] - from[i] + 4) % 4);
    // Constant roll, followed by a quadratic brake and a mechanical catch.
    const f = t < 0.63 ? t / 0.815 : 1 - (1 - t) ** 2 / (0.37 * 1.63);
    return (
      from[i] +
      dist * f +
      (t > 0.9 ? 0.09 * Math.sin((t - 0.9) * 10 * Math.PI) : 0)
    );
  }

  private settle(p: Player, emit: SlotEmitter) {
    const [a, b, c] = this.reels;
    const type =
      a !== b || b !== c
        ? "miss"
        : this.classic
          ? (["heal", "minigun", "disco", "jackpot"] as const)[a]
          : a === 0
            ? "heal"
            : "power";
    const gained =
      type === "heal" ? Math.max(0, Math.min(slotRules.heal, 100 - p.hp)) : 0;
    p.hp += gained;
    if (type === "heal" && this.classic)
      this.shield = Math.min(
        slotRules.heal,
        this.shield + slotRules.heal - gained,
      );
    if (type === "minigun" || type === "disco" || type === "jackpot") {
      this.prize = type;
      this.remaining = skyRules[type];
      if (type === "minigun" && this.drop) this.drop.breakAge = 0;
      if (type === "jackpot") this.turret = new Jackpot();
    }
    if (type === "power") this.power = slotRules.boost;
    this.result = { type, gained, left: slotRules.hold };
    this.spin = null;
    emit(type);
  }

  clearDrop() {
    this.drop = this.prize = this.turret = undefined;
    this.spin = null;
    this.remaining = this.burst = 0;
  }

  tick(
    dt: number,
    p: Player,
    emit: SlotEmitter,
    collect = true,
    unsafe: (point: Pt) => boolean = () => false,
    defer = false,
  ) {
    if (this.classic) {
      if (collect) this.updateDrop(dt, p, emit, unsafe, defer);
      else this.clearDrop();
    }
    this.flash = Math.max(0, this.flash - dt);
    this.power -= dt;
    if (this.power < 1e-8) this.power = 0;
    if (this.result) {
      const prev = slotRules.hold - this.result.left;
      this.result.left -= dt;
      if (this.result.type === "heal") {
        if (prev < 0.28 && prev + dt >= 0.28) emit("uncork");
        if (prev < 0.73 && prev + dt >= 0.73) emit("gulp", 1);
        if (prev < 1.01 && prev + dt >= 1.01) emit("gulp", 2);
      }
      if (this.result.left <= 1e-8) this.result = null;
    }
    if (collect && !this.classic) this.collect(dt, p, emit);
    const spin = this.spin;
    if (!spin) return;
    spin.age += dt;
    if (spin.age >= spin.tick && spin.age < this.stopTime - 0.06) {
      spin.tick += 0.064 + 0.019 * spin.age * spin.age;
      emit("ratchet");
    }
    while (
      spin.stops < this.reels.length &&
      spin.age >=
        (spin.stops === 2 ? this.stopTime : slotRules.stop[spin.stops])
    ) {
      this.reels[spin.stops] = spin.target[spin.stops];
      emit("clack", ++spin.stops);
    }
    if (spin.stops === this.reels.length) this.settle(p, emit);
  }
}
