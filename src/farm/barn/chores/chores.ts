import type { Game } from "../../sim";
import { clamp, smoothStep } from "../../../shared/math";
import { barn, local } from "../../yard";
import { panel, Repair } from "./repair";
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
  private finish = 0;
  blend = 0;
  get ready() {
    return this.blend === 1 && !this.leaving && !this.finish;
  }
  get camera() {
    return smoothStep(this.blend);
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
    this.finish = 0;
    this.leaving = false;
    this.u = job === "sweep" ? 0.33 : 0;
    this.v = 0.57;
    this[job].aim(this.u, this.v);
    g.event(job === "sweep" ? "broom" : "starter");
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
    this.task?.release(g);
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
    const duration = g.hand.reduced ? 0.12 : 0.65 + 0.17 * steps;
    this.blend = clamp(this.blend + ((this.leaving ? -1 : 1) * dt) / duration);
    if (this.leaving && !this.blend) {
      this.active = undefined;
      return;
    }
    if (this.blend < 1) return;
    const before = task === this.repair ? this.repair.stage : undefined;
    task.step(g, dt);
    // Let go of the lid below the meter, clear of both loose hose ends.
    if (before === "cover" && this.repair.stage === "hoses")
      this.point(0, 0.63);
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
    const bike = this.repair;
    switch (bike.stage) {
      case "cover":
        return bike.opened ? "Opening cover" : "Hold each brass screw";
      case "hoses":
        if (bike.grabbed >= 0)
          return bike.aligned ? "Release to lock" : "Match the fitting above";
        if (bike.rejected) return "Match the color and shape";
        return (
          "Drag each hose up · " +
          bike.hoses.filter((h) => h.connected).length +
          "/2"
        );
      case "test":
        return (
          (bike.rejected ? "Missed · " : "") +
          "Press the button on green · " +
          bike.passed +
          "/" +
          panel.tests
        );
      case "dial":
        return bike.inBand
          ? "Hold steady"
          : "Drag dial left or right · Aim for green";
      case "ready":
        return "Charging overnight";
    }
  }
}
