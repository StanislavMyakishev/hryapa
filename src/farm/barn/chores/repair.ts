import { clamp, smoothStep } from "../../../shared/math";
import type { Game } from "../../sim";

// The service panel faces the right aisle. Its local +X points to the tail.
export const panel = {
  x: 0.43,
  y: 1.04,
  z: -0.58,
  eye: 0.91,
  fov: 47,
  screws: [
    { x: -0.265, y: 0.09 },
    { x: 0.265, y: 0.09 },
  ],
  dial: { x: 0, y: -0.098 },
  holder: { x: 0, y: 0.087 },
  fuses: [5, 10, 15].map((amps, i) => ({
    amps,
    x: (i - 1) * 0.202,
    y: -0.122,
  })),
  tests: 3,
  low: 0.59,
  high: 0.735,
  hold: 1.15,
};
const leads = [
  { x: -0.144, y: -0.168, endX: -0.26, endY: 0.065, color: 0x39c4ed },
  { x: 0.144, y: -0.168, endX: 0.26, endY: 0.065, color: 0xff4828 },
];
const span = 2 * Math.tan((panel.fov * Math.PI) / 360);

export class Repair {
  readonly bolts = [0, 0];
  readonly wires = leads.map((lead) => ({
    ...lead,
    homeX: lead.x,
    homeY: lead.y,
    connected: false,
    snap: 0,
  }));
  opened = 0;
  readonly rating =
    panel.fuses[Math.floor(Math.random() * panel.fuses.length)].amps;
  removed = false;
  inserted = 0;
  passed = 0;
  kick = 0;
  private cycle = 0;
  private pulse?: boolean;
  get testing() {
    return this.steady === 1 && !this.done;
  }
  get socketDistance() {
    return Math.hypot(
      this.cursorX - panel.holder.x,
      this.cursorY - panel.holder.y,
    );
  }
  get rejected() {
    return this.wrong > 0;
  }
  dial = 0.08;
  needle = 0;
  steady = 0;
  power = 0;
  private speed = 0;
  private heldX = 0;
  private heldDial = 0;
  private tick = 0;
  private wrong = 0;
  private duration = 0;
  cursorX = 0;
  cursorY = -0.08;
  grabbed = -1;
  get done() {
    return this.power > 0;
  }
  get live() {
    return this.wires.every((w) => w.connected);
  }
  get inBand() {
    return this.needle >= panel.low && this.needle <= panel.high;
  }
  get lid() {
    return (
      smoothStep(this.opened / 0.75) *
      (1 - smoothStep((this.power - 0.18) / 0.67))
    );
  }
  get stage() {
    if (this.done) return "ready";
    if (this.opened < 0.75) return "cover";
    if (this.inserted < 0.54) return "fuse";
    if (this.testing) return "test";
    return this.live ? "dial" : "wires";
  }
  get target() {
    if (this.done || (this.opened > 0 && this.opened < 0.75)) return -1;
    const dist = (q: { x: number; y: number }) =>
      Math.hypot(this.cursorX - q.x, this.cursorY - q.y);
    if (this.stage === "fuse") {
      if (this.inserted) return -1;
      if (!this.removed) return this.socketDistance < 0.094 ? 0 : -1;
      return panel.fuses.findIndex((f) => dist(f) < 0.096);
    }
    if (this.live) return dist(panel.dial) < 0.137 ? 0 : -1;
    if (this.opened === 0)
      return panel.screws.findIndex(
        (q, i) => this.bolts[i] < 1 && dist(q) < 0.105,
      );
    return this.wires.findIndex((w) => !w.connected && dist(w) < 0.118);
  }
  aim(u: number, v: number) {
    const h = (panel.eye - (this.stage === "cover" ? 0.096 : 0.052)) * span;
    this.cursorX = clamp(u * h, -0.383, 0.383);
    this.cursorY = clamp((0.5 - v) * h, -0.258, 0.245);
    if (this.grabbed < 0) return;
    if (this.stage === "dial")
      this.dial = clamp(this.heldDial + (this.cursorX - this.heldX) * 2.6);
    if (this.stage === "wires") {
      const wire = this.wires[this.grabbed];
      wire.x = this.cursorX;
      wire.y = this.cursorY;
    }
  }
  press() {
    this.grabbed = this.target;
    if (this.testing && this.grabbed === 0 && this.kick <= 0)
      this.pulse = this.inBand;
    this.heldX = this.cursorX;
    this.heldDial = this.dial;
  }
  release(game: Game) {
    if (this.grabbed >= 0 && this.stage === "fuse") {
      if (!this.removed && this.cursorY > 0.18) {
        this.removed = true;
        game.event("unbolt");
      } else if (this.removed && this.socketDistance < 0.098) {
        if (panel.fuses[this.grabbed].amps === this.rating) {
          this.inserted = 0.001;
          this.wrong = 0;
          game.event("fuse");
        } else {
          this.wrong = 0.76;
          game.event("starter");
        }
      }
    }
    if (this.grabbed >= 0 && this.stage === "wires") {
      const w = this.wires[this.grabbed];
      if (Math.hypot(w.x - w.endX, w.y - w.endY) < 0.11) {
        w.connected = true;
        w.x = w.endX;
        w.y = w.endY;
        w.snap = 1;
        game.event("plug");
      } else if (w.y > 0 && Math.abs(w.x) > 0.15) {
        this.wrong = 0.32;
        game.event("starter");
      }
    }
    this.cancel();
  }
  cancel() {
    this.grabbed = -1;
  }
  get flicker() {
    return this.wrong > 0 && Math.sin(this.wrong * 48) > 0;
  }
  step(game: Game, dt: number) {
    this.wrong = Math.max(0, this.wrong - dt);
    if (this.done) {
      this.power += dt;
      return;
    }
    if (this.inserted > 0) this.inserted = Math.min(0.54, this.inserted + dt);
    if (this.bolts.every((n) => n === 1)) {
      this.opened = Math.min(0.75, this.opened + dt);
    } else if (this.grabbed !== -1) {
      const i = this.grabbed;
      const before = this.bolts[i];
      this.bolts[i] = clamp(before + dt / 0.76);
      if (this.bolts[i] === 1) {
        this.cancel();
        game.event("unbolt");
      } else if (Math.floor(before * 6) !== Math.floor(this.bolts[i] * 6))
        game.event("ratchet");
    }
    for (const [i, w] of this.wires.entries()) {
      w.snap = Math.max(0, w.snap - dt * 3.4);
      if (w.connected || this.grabbed === i) continue;
      w.x += (w.homeX - w.x) * 0.23;
      w.y += (w.homeY - w.y) * 0.23;
    }
    if (!this.live) return;
    if (this.testing) {
      this.kick = Math.max(0, this.kick - dt * 3.5);
      if (this.pulse !== undefined) {
        const hit = this.pulse;
        this.pulse = undefined;
        this.kick = 1;
        this.cycle = 0;
        this.needle = 0.045;
        if (hit) {
          this.passed++;
          game.event("plug");
          if (this.passed === panel.tests) {
            this.cancel();
            this.power = dt;
            game.event("ignition");
          }
        } else {
          this.wrong = 0.48;
          game.event("starter");
        }
        return;
      }
      // The relay cycles faster under each added load. One press per
      // stroke, with a fresh approach to green even after a missed test.
      this.cycle += dt;
      this.needle =
        0.387 - 0.342 * Math.cos(this.cycle * (2.65 + this.passed * 0.6));
      return;
    }
    this.duration += dt;
    const tick = Math.round(this.dial * 16);
    if (this.tick !== tick) game.event("ratchet");
    this.tick = tick;
    // A spring-loaded ammeter overshoots a quick turn. The small oscillation
    // dies away once the contacts settle.
    const voltage =
      this.dial + 0.026 * Math.sin(this.duration * 7) * (1 - this.steady);
    this.speed += ((voltage - this.needle) * 66 - 8.6 * this.speed) * dt;
    this.needle = clamp(this.needle + this.speed * dt);
    if (this.needle === 0 || this.needle === 1) this.speed = 0;
    this.steady = clamp(
      this.steady + ((this.inBand ? 1 : -3) * dt) / panel.hold,
    );
    if (this.steady === 1) {
      this.cancel();
      this.needle = 0.045;
      game.event("ratchet");
    }
  }
}
