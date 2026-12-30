import { clamp, smoothStep, wrapAngle } from "../../shared/math";
import { throatDamage } from "../actors";
import type { Game } from "../sim";
import type { Pt } from "../yard";

// All three boards face the table. Use the same dimensions for the wooden
// cutouts, bullet holes and collisions when walking behind the barn.
export const lane = {
  x: 21,
  table: -20.9,
  line: -19.2,
  width: 2.45,
  depth: 0.84,
};
export const strap = { click: 2.56, lens: 3.78, draw: 4.35 };
export const targets = [
  { x: 18.3, z: -26.65, y: 1.48, dummy: true },
  { x: 21, z: -29.45, y: 1.74, dummy: false },
  { x: 24.05, z: -27.82, y: 1.55, dummy: true },
];
export const radius = 0.87;
export const profile = [
  [-0.38, -0.83],
  [-0.56, 0.24],
  [-0.42, 0.43],
  [-0.235, 0.49],
  [-0.235, 0.92],
  [-0.15, 1.02],
];
export const holeLimit = 36;
type Hole = { board: number; x: number; y: number; at: number };

export function blocksLane(p: Pt) {
  return (
    (Math.abs(p.x - lane.x) < lane.width / 2 + 0.38 &&
      Math.abs(p.z - lane.table) < lane.depth / 2 + 0.38) ||
    targets.some(
      (q) =>
        Math.abs(p.x - q.x) < (q.dummy ? 0.56 : radius) + 0.38 &&
        Math.abs(p.z - q.z + 0.16) < 0.78,
    )
  );
}

export function atTable(p: Game["p"]) {
  return (
    !p.y &&
    Math.abs(p.x - lane.x) <= 1.85 &&
    p.z >= lane.table + lane.depth / 2 + 0.38 &&
    p.z < lane.table + 3 &&
    Math.cos(p.yaw) > 0.25
  );
}

function silhouette(x: number, y: number) {
  if (y < profile[0][1]) return false;
  for (let i = 1; i < profile.length; i++) {
    const [a, low] = profile[i - 1],
      [b, high] = profile[i];
    if (y <= high)
      return Math.abs(x) <= -a + ((a - b) * (y - low)) / (high - low);
  }
  return false;
}

export class Gallery {
  session?: Practice;
  readonly holes: Hole[] = [];
  mounted = false;
  start(p: Game["p"]) {
    this.session = new Practice(p, this);
  }
}

export class Practice {
  time = 0;
  private readonly start;
  readonly fitting: boolean;
  private leftAt?: number;
  leave() {
    this.leftAt ??= this.time;
  }
  get leaving() {
    return this.leftAt !== undefined;
  }
  get fade() {
    return this.leftAt === undefined
      ? 0
      : smoothStep((this.time - this.leftAt) / 0.6);
  }
  get mounting() {
    return this.fitting && this.time < strap.lens;
  }
  get drawTime() {
    return this.time - (this.fitting ? strap.draw : 0);
  }

  constructor(
    p: Game["p"],
    readonly gallery: Gallery,
  ) {
    this.fitting = !gallery.mounted;
    this.start = { x: p.x, z: p.z, yaw: wrapAngle(p.yaw), pitch: p.pitch };
  }
  step(g: Game, dt: number) {
    const before = this.time;
    this.time += dt;
    if (this.fitting && before < strap.click && this.time >= strap.click) {
      this.gallery.mounted = true;
      g.event("camera clip");
    }
    const p = g.p;
    if (this.time < 0.5 || this.mounting) {
      const t = g.hand.reduced ? 1 : smoothStep(this.time / 0.43);
      p.x = this.start.x + (lane.x - this.start.x) * t;
      p.z = this.start.z + (lane.line - this.start.z) * t;
      p.yaw = this.start.yaw * (1 - t);
      p.pitch = this.start.pitch * (1 - t) - 0.028 * t;
    } else {
      p.yaw = clamp(p.yaw, -0.83, 0.83);
      p.pitch = clamp(p.pitch, -0.45, 0.7);
    }
  }

  shoot(g: Game, p: Game["p"]) {
    if (Math.cos(p.yaw) <= 0) return;
    for (const [board, q] of targets.entries()) {
      const distance = (p.z - q.z) / Math.cos(p.yaw);
      const x = p.x + Math.sin(p.yaw) * distance - q.x;
      const y = 1.85 + p.y + Math.tan(p.pitch) * distance - q.y;
      if (q.dummy ? !silhouette(x, y) : Math.hypot(x, y) > radius) continue;
      const center = q.dummy ? y >= 0.49 : Math.hypot(x, y) <= radius * 0.23;
      const mark = { board, x, y, at: g.feeding!.farmTime };
      const { holes } = this.gallery;
      if (holes.length === holeLimit) holes.shift();
      holes.push(mark);
      g.confirmHit(center ? throatDamage : throatDamage / 3);
      g.event("wood hit");
      return;
    }
  }
}
