import { cabinet, cabinetRay, distance, type Pt } from "./yard";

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
type Result = { type: "heal" | "power" | "miss"; gained: number; left: number };
export type SlotSound =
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

  constructor(public random = Math.random) {
    this.coins = zones.map((_, i) => this.place(i));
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
    const dx = cabinet.x - p.x,
      dz = cabinet.z - p.z,
      dist = Math.hypot(dx, dz);
    const front = -dx * Math.sin(cabinet.yaw) - dz * Math.cos(cabinet.yaw);
    return (
      front > 1.08 &&
      front > dist * 0.38 &&
      dist <= slotRules.reach &&
      dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw) > dist * 0.74
    );
  }

  // The lever is easy to reach, but only hide the reticle over the cabinet.
  focused(p: Player) {
    if (!this.near(p)) return false;
    const d = cabinetRay(p, Math.sin(p.yaw), -Math.cos(p.yaw));
    if (d >= slotRules.reach + 1) return false;
    const y = 1.85 + p.y + Math.tan(p.pitch) * d;
    return y > 0.1 && y < cabinet.height;
  }

  start(p: Player, emit: SlotEmitter) {
    if (
      this.spin ||
      this.result ||
      this.wallet < slotRules.cost ||
      !this.near(p)
    )
      return false;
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
    const t = age / slotRules.stop[i];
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
    const type = a !== b || b !== c ? "miss" : a === 0 ? "heal" : "power";
    const gained =
      type === "heal" ? Math.max(0, Math.min(slotRules.heal, 100 - p.hp)) : 0;
    p.hp += gained;
    if (type === "power") this.power = slotRules.boost;
    this.result = { type, gained, left: slotRules.hold };
    this.spin = null;
    emit(type);
  }

  tick(dt: number, p: Player, emit: SlotEmitter, collect = true) {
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
    if (collect) this.collect(dt, p, emit);
    const spin = this.spin;
    if (!spin) return;
    spin.age += dt;
    if (spin.age >= spin.tick && spin.age < slotRules.stop[2] - 0.06) {
      spin.tick += 0.064 + 0.019 * spin.age * spin.age;
      emit("ratchet");
    }
    while (
      spin.stops < this.reels.length &&
      spin.age >= slotRules.stop[spin.stops]
    ) {
      this.reels[spin.stops] = spin.target[spin.stops];
      emit("clack", ++spin.stops);
    }
    if (spin.stops === this.reels.length) this.settle(p, emit);
  }
}
