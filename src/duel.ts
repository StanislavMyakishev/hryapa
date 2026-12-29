import type { Boss, Game } from "./sim";
import { blocked, distance } from "./yard";

// Music and standoff cues share time zero at the cut to the eyes.
export const runTime = 5.4;
export const pickup = 4.42;
export const glareTime = 2.25;
export const tumbleStart = 3.67;
export const barStart = tumbleStart + 2.4;
export const hogInsert = barStart + 2.6;
export const lookUp = hogInsert + 1.45;
export const noon = 13.35;
export const craneStart = noon + 0.2;
export const drawTime = craneStart + 2.85;
export const impactTime = 1.18;
export const splitTime = 2.36;
export const gunCut = 4.18;
export const gunLanding = 5.6;
export const gunBounce = 0.42;
export const duelOutro = 7.1;
const salvo = [0, 2.15, 4.05, 6.4, 8.2, 10.4];
const duration = drawTime + 13.3;
const eps = 1e-8;

function ease(x: number) {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
}

// The hit window follows the same backbend that the camera sees.
function lean(age: number) {
  return ease(age / 0.25) * (1 - ease((age - 0.62) / 0.34));
}

type Round = {
  enemy: boolean;
  age: number;
  flight: number;
  fromLean: number;
  missed?: boolean;
};

export class Duel {
  time = -runTime;
  rounds: Round[] = [];
  private fired = 0;
  private dodge = -Infinity;
  private pigDodge = -Infinity;
  hit = -Infinity;
  lastShot = -Infinity;
  lastEnemy = -Infinity;

  constructor(readonly boss: Boss) {}

  static ready(g: Game, b: Boss) {
    return (
      !g.night &&
      b.level === 2 &&
      b.hp > 0 &&
      b.hp <= 36 &&
      !g.finale &&
      g.nextFinale === Infinity &&
      !g.corrida &&
      !b.lift &&
      !g.p.y &&
      !g.slots.prize &&
      !g.slots.spin &&
      !g.slots.burst &&
      !g.slots.result &&
      distance(g.p, b) <= 14 &&
      !blocked(g.p, b)
    );
  }

  get aiming() {
    return this.time >= drawTime - eps;
  }
  get canShoot() {
    return this.aiming && this.time < duration - 1.1;
  }
  get teaching() {
    if (this.fired !== 1 || this.dodge !== -Infinity) return false;
    return this.rounds.some((r) => r.enemy && r.age >= 0.8 && r.age < 1.18);
  }
  get lean() {
    return lean(this.time - this.dodge);
  }
  get pigLean() {
    return lean(this.time - this.pigDodge);
  }
  get canDodge() {
    return this.aiming && this.time - this.dodge >= 1.15 - eps;
  }

  shoot() {
    this.lastShot = this.time;
    this.rounds.push({
      enemy: false,
      age: 0,
      flight: 1.1,
      fromLean: this.lean,
    });
  }

  step(g: Game, dt: number) {
    this.time += dt;
    if (this.time - dt < -eps && this.time >= -eps) g.event("draw revolver");
    if (this.time - dt < 1.15 && this.time >= 1.15) g.event("angry snort");
    if (g.input.jump && this.canDodge) {
      this.dodge = this.time;
      g.event("lean");
    }
    g.input.jump = false;
    this.boss.flash -= dt;
    if (
      this.fired < salvo.length &&
      this.time - drawTime >= salvo[this.fired] - eps
    ) {
      this.fired++;
      this.lastEnemy = this.time;
      this.rounds.push({
        enemy: true,
        age: 0,
        flight: 1.35,
        fromLean: this.pigLean,
      });
      g.event("duel shot");
    }
    for (const r of this.rounds) {
      r.age += dt;
      if (r.missed !== undefined) continue;
      const left = r.flight - r.age;
      if (!r.enemy && left <= 0.34 && this.time - this.pigDodge >= 2.1) {
        this.pigDodge = this.time;
        g.event("lean");
      }
      if (left > eps) continue;
      r.missed = (r.enemy ? this.lean : this.pigLean) >= 0.6;
      if (r.missed) g.event("whistle past");
      else if (r.enemy) g.hurt(12);
      else {
        this.hit = this.time;
        if (this.boss.hp > 9) g.event("duel hit");
        g.damage(this.boss, 9);
      }
      if (g.phase !== "fight") return true;
    }
    this.rounds = this.rounds.filter(
      (r) => r.age < r.flight + (r.missed ? 0.65 : 0.19),
    );
    // Let the last round land before restoring the ordinary fight.
    return (
      this.time >= duration - eps &&
      this.rounds.every((r) => r.missed !== undefined)
    );
  }
}
