import type { Game } from "../sim";

export const fallTime = 0.88;
export const gunTime = 1.07;
export const defeatDuration = 4.65;

// Combat has already ended. Only this clock advances before the retry screen.
export class Defeat {
  time = 0;
  readonly cast: number[];
  readonly armed: boolean;
  readonly fromDuel: boolean;

  constructor(g: Game) {
    const distance = (i: number) =>
      Math.hypot(g.bs[i].x - g.p.x, g.bs[i].z - g.p.z);
    this.cast = g.bs
      .filter((b) => !b.dead)
      .map((b) => b.i)
      .sort((a, b) => distance(a) - distance(b));
    this.fromDuel = !!g.duel;
    this.armed =
      g.slots?.prize !== "minigun" &&
      !g.slots?.burst &&
      !(g.duel && Number.isFinite(g.duel.thrown));
  }
  get done() {
    return this.time >= defeatDuration - 1e-8;
  }
  skip() {
    if (!this.fromDuel) this.time = defeatDuration;
  }
  step(g: Game, dt: number) {
    if (this.done) return;
    const before = this.time;
    this.time = Math.min(defeatDuration, before + dt);
    const crossed = (at: number) => before < at && this.time >= at;
    if (crossed(fallTime)) g.event("body fall");
    if (this.armed && crossed(gunTime)) g.event("fallen gun");
    if (crossed(1.48)) g.event("approach");
    if (crossed(3.21)) g.event("inspect");
  }
}
