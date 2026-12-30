import type { Game } from "../../sim";
import { clamp, smoothStep } from "../../../shared/math";
import { barn, local } from "../../yard";
import { Repair } from "./repair";
import { bench, center } from "./bench";
import { Sweeping } from "./sweeping";

export type Job = "sweep" | "repair";
export const broomSpot = { x: -3.24, z: 4.26 };

export class Chores {
  readonly sweep = new Sweeping();
  readonly repair = new Repair();
  active?: Job;
  private u = 0;
  private v = 0.56;
  private leaving = false;
  fromBench = false;
  private finish = 0;
  blend = 0;
  get ready() {
    return this.blend === 1 && !this.leaving && !this.finish;
  }
  get camera() {
    return smoothStep(this.blend);
  }
  get atBench() {
    return this.active === "repair" && this.blend >= 0.5 && this.repair.onBench;
  }
  get cut() {
    if (this.active !== "repair") return 0;
    if (this.blend === 1) return this.repair.blackout;
    return this.repair.done && !this.fromBench
      ? 0
      : 1 - smoothStep((Math.abs(this.blend - 0.5) - 0.08) / 0.39);
  }
  get task() {
    return this.active && this[this.active];
  }
  nearby(g: Game): Job | undefined {
    if (this.active || !g.canMove || g.p.y || g.feeding?.day?.placement.active)
      return;
    const p = local(g.p);
    if (p.z > barn.h || Math.abs(p.x) > 4.4) return;
    const angle = g.p.yaw + barn.yaw;
    const faces = (x: number, z: number, r: number) => {
      const dx = x - p.x,
        dz = z - p.z;
      const d = Math.hypot(dx, dz);
      return (
        d < r &&
        (d < 0.7 || dx * Math.sin(angle) - dz * Math.cos(angle) > 0.21 * d)
      );
    };
    if (!this.sweep.done && faces(broomSpot.x, broomSpot.z, 2.52))
      return "sweep";
    if (this.repair.onBench && faces(bench.x + center.x, bench.z, 2.38))
      return "repair";
    if (!this.repair.done && p.x >= 0.92 && faces(0.42, 0, 3.38))
      return "repair";
  }
  begin(g: Game) {
    if (this.active) {
      if (!this.finish) this.leaving = true;
      this.cancel();
      return true;
    }
    const job = this.nearby(g);
    if (!job) return false;
    this.active = job;
    this.fromBench =
      job === "repair" && this.repair.onBench && local(g.p).z < -2.1;
    this.finish = 0;
    this.leaving = false;
    this.u = job === "sweep" ? 0.33 : 0;
    this.v = job === "sweep" ? 0.57 : 0.76;
    this[job].aim(this.u, this.v);
    if (job === "sweep") g.event("broom");
    else if (!this.repair.elapsed) g.event("starter");
    return true;
  }
  point(x: number, y: number, relative = false) {
    if (!this.active || this.leaving) return;
    this.u = clamp(x + (relative ? this.u : 0), -0.69, 0.69);
    this.v = clamp(y + (relative ? this.v : 0), 0.03, 0.97);
    this.task?.aim(this.u, this.v);
  }
  press() {
    if (this.ready) this.task?.press();
  }
  release(g: Game) {
    const stage = this.repair.stage;
    this.task?.release(g);
    if (stage !== this.repair.stage) this.point(0, 0.76);
  }
  cancel() {
    this.task?.cancel();
  }
  step(g: Game, dt: number) {
    const task = this.task;
    if (!task) return;
    const steps =
      this.active === "sweep"
        ? Math.min(this.sweep.row, this.sweep.rows.length - 1)
        : 0;
    const duration =
      this.active === "repair"
        ? 0.72
        : g.hand.reduced
          ? 0.12
          : 0.65 + 0.17 * steps;
    this.blend = clamp(this.blend + ((this.leaving ? -1 : 1) * dt) / duration);
    if (this.leaving && !this.blend) {
      this.active = undefined;
      return;
    }
    if (this.blend < 1) return;
    const stage = this.repair.stage;
    task.step(g, dt);
    if (stage !== this.repair.stage) this.point(0, 0.76);
    if (task.done) {
      this.finish += dt;
      if (this.finish > (this.active === "repair" ? 2.9 : 1.04))
        this.leaving = true;
    }
  }
  hint(touch: boolean) {
    if (this.active === "sweep") {
      if (this.sweep.done) return "Aisle cleared";
      if (this.sweep.moving)
        return this.sweep.row === this.sweep.rows.length - 1
          ? "Finishing up"
          : "Next patch";
      const direction = this.sweep.side < 0 ? "left" : "right";
      return (
        (touch ? "Swipe " : "Hold LMB · Sweep ") + direction + " into the pan"
      );
    }
    return this.repair.hint(touch);
  }
}
