import { boss, controls, type Game } from "../sim";
import { barn, local, world } from "../yard";

export const descentDuration = 9;
export const bloodReach = 4;
export const bloodHeal = 2;
// This state belongs to one run. Rendering and sound only observe it.
export class Encounter {
  stage: "trio" | "quiet" | "santa" = "trio";
  deaths = 0;
  blend = 0;
  freeze = 0;
  timer = 0;
  private stepIn = 0;
  private signaled = false;
  descent = 0;
  entry?: { x: number; y: number; z: number; yaw: number; pitch: number };
  absorption?: { x: number; y: number; z: number; time: number };

  absorb(g: Game, x: number, y: number, z: number) {
    const p = g.p;
    if (
      p.hp <= 0 ||
      p.hp >= 100 ||
      Math.hypot(x - p.x, y - p.y - 1.85, z - p.z) > bloodReach + 1e-8
    )
      return;
    p.hp = Math.min(100, p.hp + bloodHeal);
    this.absorption = { x, y, z, time: g.t };
    g.event("absorb", x, y, z);
  }

  killed(g: Game) {
    if (this.stage !== "trio") return;
    this.deaths++;
    if (this.deaths !== 3) return;
    this.stage = "quiet";
    this.timer = 4.2;
    this.freeze = 0;
    g.event("blackout");
  }

  tick(g: Game, dt: number) {
    this.blend = Math.min(this.deaths, this.blend + dt / 0.6);
    this.freeze = Math.max(0, this.freeze - dt);
    if (this.stage === "quiet") {
      this.timer -= dt;
      if (!this.signaled && this.timer < 2.4) {
        this.signaled = true;
        g.event("HO… HO… HONK!");
      }
      if (this.timer <= 0) {
        this.stage = "santa";
        const q = world(2, 14.5);
        g.bs[1] = {
          ...boss(1),
          ...q,
          level: 2,
          hp: 320,
          wait: 1.6,
          face: Math.atan2(g.p.x - q.x, g.p.z - q.z),
        };
        g.nextJump = g.t + 7;
        g.nextRoll = g.t + 10;
        g.next = g.t + 1.6;
        g.event("SANTA HRYAPA");
      }
    } else if (!g.p.y && (g.input.x || g.input.z) && (this.stepIn -= dt) <= 0) {
      this.stepIn = 0.35;
      g.event("crunch");
    }
  }

  enter(g: Game) {
    const q = local(g.p);
    if (Math.abs(q.x) > barn.gate || q.z > barn.h || q.z < barn.h - 1) return;
    const { x, y, z, yaw, pitch } = g.p;
    this.entry = { x, y, z, yaw, pitch };
    g.phase = "descent";
    g.input = controls();
    g.event("descend");
  }

  descend(g: Game, dt: number) {
    const prev = this.descent;
    this.descent += dt;
    if (
      Math.floor(prev * 2) !== Math.floor(this.descent * 2) &&
      this.descent < 8
    )
      g.event("stair");
    if (prev < 5 && this.descent >= 5) g.event("feast");
    if (this.descent >= descentDuration - 1e-8) g.phase = "complete";
  }
}
