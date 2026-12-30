import { clamp, smoothStep } from "../../../shared/math";
import type { Game } from "../../sim";

// Coordinates on the floor, relative to the centre of the current strip.
export const aisle = {
  x: -2.37,
  first: 3.32,
  spacing: 2.02,
  count: 4,
  pan: 1.13,
  height: 1.77,
  back: 1.24,
  pitch: 0.96,
  fov: 64,
};
const sin = Math.sin(aisle.pitch),
  cos = Math.cos(aisle.pitch);
const span = 2 * Math.tan((aisle.fov * Math.PI) / 360);
export const stripZ = (i: number) => aisle.first - i * aisle.spacing;
const halfBrush = 0.44;
function scatter() {
  let seed = 1342;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: aisle.count }, (_, row) =>
    Array.from({ length: 54 }, (_, i) => {
      const t = rand();
      return {
        x: -0.81 + 1.82 * rand(),
        z: clamp(-0.74 + (i % 3) * 0.7 + 0.56 * (rand() - 0.45), -0.88, 0.88),
        yaw: t * 6.28,
        spin: rand() * 2 - 1,
        size: 0.68 + rand() * 0.55,
        kind: (i * 13 + row * 7) % 10,
        hop: 0,
        caught: false,
      };
    }),
  );
}

export class Sweeping {
  readonly rows = scatter();
  row = 0;
  x = 0.97;
  z = 0;
  lean = 0;
  pressure = 0;
  moving = 0;
  private hold = false;
  private pending = false;
  private toX = this.x;
  private toZ = this.z;
  private tapX = 0;
  private tapZ = 0;
  private swish = 0;
  private dustIndex = 0;
  readonly dust = Array.from({ length: 24 }, () => ({ x: 0, z: 0, age: 1 }));
  get done() {
    return this.row === aisle.count;
  }
  get side() {
    return Math.min(this.row, aisle.count - 1) % 2 ? 1 : -1;
  }
  get turning() {
    return this.row >= aisle.count - 1
      ? 0
      : smoothStep((this.moving - 0.44) / 0.67);
  }
  get floorZ() {
    const slide = this.moving ? smoothStep((this.moving - 0.34) / 0.82) : 0;
    return stripZ(Math.min(aisle.count - 1, this.row + slide));
  }
  aim(u: number, v: number) {
    // Intersect the actual camera ray with the boards. Cursor units are
    // viewport heights, centred horizontally, with v increasing downwards.
    const vertical = (0.5 - v) * span;
    const depth = aisle.height / Math.max(0.1, sin - vertical * cos);
    if (this.pending && !this.hold) return;
    this.toX = clamp(u * span * depth, -1.23, 1.33);
    this.toZ = clamp(aisle.back - (cos + vertical * sin) * depth, -0.87, 0.87);
  }
  press() {
    if (this.done || this.moving) return;
    this.hold = this.pending = true;
    this.pressure = 0;
    this.tapX = this.toX;
    this.tapZ = this.toZ;
  }
  release() {
    this.hold = false;
  }
  cancel() {
    this.pending = this.hold = false;
    this.pressure = 0;
    this.toX = this.x;
    this.toZ = this.z;
  }
  step(game: Game, dt: number) {
    if (this.done) return;
    for (const puff of this.dust) puff.age += dt;
    this.swish -= dt;
    const row = this.rows[this.row];
    for (const p of row) p.hop = Math.max(0, p.hop - dt * 3.1);
    if (this.moving) {
      this.moving += dt;
      const t = smoothStep((this.moving - 0.18) / 0.68);
      this.pressure = 0;
      this.lean *= 0.86;
      this.x +=
        ((this.row < aisle.count - 1 ? 1 : -1) * this.side * 0.96 - this.x) * t;
      this.z *= 1 - t;
      for (const p of row)
        if (!p.caught) {
          p.x += (this.side * (aisle.pan + 0.16) - p.x) * t;
          if (p.x * this.side >= aisle.pan) p.caught = true;
        }
      if (this.moving >= 1.16) {
        this.row++;
        this.moving = 0;
        this.cancel();
        if (this.done) game.event("sweep done");
      }
      return;
    }
    const landing = this.pending && this.pressure === 0;
    const dx = (landing ? this.tapX : this.toX) - this.x;
    const dz = (landing ? this.tapZ : this.toZ) - this.z;
    const len = Math.hypot(dx, dz);
    const f = Math.min(1, ((landing ? 13 : 7.6) * dt) / Math.max(1e-6, len));
    const oldX = this.x;
    this.x += dx * f;
    this.z += dz * f;
    if (landing && f === 1) this.pressure = 0.01;
    const down = this.hold || this.pending;
    if (!landing)
      this.pressure = clamp(this.pressure + (down ? 1 : -1) * dt * 10);
    if (!landing && f === 1) this.pending = false;
    this.lean += (clamp(dx * f * 7, -1, 1) - this.lean) * 0.23;
    if (landing || !down || Math.abs(dx * f) < 0.0001) return;
    const direction = Math.sign(dx);
    let stirred = false,
      landed = false;
    for (const p of row) {
      if (p.caught || Math.abs(p.z - this.z) > halfBrush) continue;
      if (
        (p.x - oldX) * direction < -0.083 ||
        (p.x - this.x) * direction > 0.085
      )
        continue;
      p.x = clamp(this.x + direction * (0.085 + 0.013 * p.size), -1.22, 1.22);
      p.z = clamp(
        p.z + dz * f * 0.4 + p.spin * Math.abs(dx * f) * 0.032,
        -0.91,
        0.91,
      );
      p.yaw += p.spin * dx * f * 2.7;
      p.hop = Math.max(p.hop, 0.24);
      stirred = true;
      if (p.x * this.side >= aisle.pan) {
        p.caught = true;
        p.hop = 1;
        landed = true;
      }
    }
    if (this.swish <= 0 && Math.abs(dx * f) > 0.009) {
      game.event("broom");
      this.swish = 0.26;
    }
    if (stirred) {
      const i = this.dustIndex++ % this.dust.length;
      const puff = this.dust[i];
      puff.x = this.x;
      puff.z = this.z + 0.35 * Math.sin(74 * i);
      puff.age = 0;
    }
    if (landed && row.filter((p) => p.caught).length >= row.length * 0.83) {
      this.moving = dt;
      this.cancel();
      game.event("dustpan");
    }
  }
}
