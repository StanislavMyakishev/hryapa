import type { Boss } from "../actors";
import type { Game } from "../sim";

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
export const classicRevolverDamage = 12;
export const regrip = 1.65;
export const hogThrow = 1.78;
export const barShot = 4.1;
export const farmerX = -6.2,
  hipX = 6.5,
  size = 0.46;
export const barrelY = 2.84,
  hogScale = 3.14,
  playerScale = 2.1;
const eps = 1e-8;

function ease(x: number) {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
}

// The hit window follows the same backbend that the camera sees.
function lean(age: number) {
  return ease(age / 0.25) * (1 - ease((age - 0.62) / 0.34));
}

// Share the rig's grip with the simulation. A shot from a full backbend
// has farther to travel before it can intercept an incoming round.
export function pigPose(lean: number, draw = 1) {
  const pitch = 1.16 + 1.69 * lean,
    recoil = 2.28 * lean;
  const reach = 3.54 * Math.cos(0.23);
  const height = 3.54 + 4.58 * Math.sin(pitch) - 0.5 * recoil;
  const ready = Math.acos(
    Math.max(
      -1,
      Math.min(1, (height - (barrelY - 0.151 * hogScale) / size) / reach),
    ),
  );
  const arm = 0.05 + (ready - 0.05) * draw;
  return {
    pitch,
    recoil,
    arm,
    x: hipX - size * (4.58 * Math.cos(pitch) + reach * Math.sin(arm)) + 0.17,
    y: size * (height - reach * Math.cos(arm)),
    z: size * (1.27 + 3.54 * Math.sin(0.23)),
  };
}

export function gripX(lean: number, draw = 1) {
  return farmerX + 0.22 + 0.99 * draw - 1.77 * lean;
}

export type Round = {
  enemy: boolean;
  age: number;
  flight: number;
  fromLean: number;
  x: number;
  speed: number;
  missed?: boolean;
};

export class Duel {
  time = -runTime;
  stage: "shoot" | "throw" | "bar" = "shoot";
  age = 0;
  rounds: Round[] = [];
  clashes: { x: number; age: number; incoming: Round }[] = [];
  private salvo = [0, 1.8, 2, 4.65, 6.25, 7.6];
  private fired = 0;
  private tutorial?: Round;
  private dodge = -Infinity;
  private pigDodge = -Infinity;
  lastShot = -Infinity;
  lastEnemy = -Infinity;
  thrown = Infinity;
  panic?: "pig" | "player";

  constructor(readonly boss: Boss) {}

  get pigAmmo() {
    return this.salvo.length - this.fired;
  }
  get aiming() {
    return this.time >= drawTime - eps && this.stage !== "bar";
  }
  get teaching() {
    if (this.stage !== "shoot" || this.dodge !== -Infinity) return false;
    const r = this.tutorial;
    return !!r && this.rounds.includes(r) && r.age < 1.18;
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
  get canThrow() {
    return (
      this.stage === "throw" &&
      this.age >= hogThrow + 0.02 - eps &&
      !isFinite(this.thrown)
    );
  }

  private launch(enemy: boolean, flight: number, muzzle: number) {
    const fromLean = enemy ? this.pigLean : this.lean;
    const x = enemy ? pigPose(fromLean).x - muzzle : gripX(fromLean) + muzzle;
    const target = enemy ? farmerX : hipX - 0.95;
    this.rounds.push({
      enemy,
      age: 0,
      flight,
      fromLean,
      x,
      speed: (target - x) / flight,
    });
  }

  shoot() {
    this.lastShot = this.time;
    this.launch(false, 1.1, 0.416 * playerScale);
  }

  // The opening single and double are fixed. A cornered pig can spend
  // a later chamber early to block a shot while recovering from a dodge.
  private counter(t: number) {
    if (this.fired < 3 || !this.pigAmmo || this.time - this.lastEnemy < 0.5)
      return;
    const threat = this.rounds.find(
      (r) => !r.enemy && !r.missed && r.age >= 0.3 && r.age <= 0.7,
    );
    if (
      !threat ||
      this.time - this.pigDodge + 0.76 - threat.age >= 2.1 ||
      this.salvo[this.fired] <= t + 0.8 - threat.age ||
      this.rounds.some((r) => r.enemy && !r.missed && r.x >= threat.x)
    )
      return;
    this.salvo[this.fired] = t;
    for (let i = this.fired + 1; i < this.salvo.length; i++)
      this.salvo[i] = Math.min(this.salvo[i], this.salvo[i - 1] + 1.7);
  }

  private intercept(g: Game, dt: number) {
    for (const a of this.rounds) {
      if (a.enemy || a.missed) continue;
      const b = this.rounds.find(
        (b) =>
          b.enemy &&
          !b.missed &&
          b.x >= a.x &&
          b.x - a.x <= (a.speed - b.speed) * dt,
      );
      if (!b) continue;
      this.clashes.push({
        incoming: a.age > b.age ? a : b,
        x: a.x + (a.speed * (b.x - a.x)) / (a.speed - b.speed),
        age: 0,
      });
      this.rounds = this.rounds.filter((r) => r !== a && r !== b);
      g.event("ricochet");
    }
  }

  private toss(g: Game, pressed: boolean, crossed: (t: number) => boolean) {
    if (crossed(0.87)) g.event("flip gun");
    if (crossed(hogThrow)) {
      this.launch(true, 1.55, 0);
      g.event("throw gun");
    }
    if (this.canThrow && pressed) {
      this.thrown = this.age;
      this.launch(false, 1.45, 0);
      g.event("throw gun");
    }
    // A single, committed duck after release. A late counterthrow catches
    // the pig on the way up. The two guns travel on separate arcs.
    if (crossed(2.98)) {
      this.pigDodge = this.time;
      g.event("lean");
    }
  }

  step(g: Game, dt: number, pressed: boolean) {
    this.time += dt;
    this.age += dt;
    const crossed = (t: number) =>
      this.age - dt < t - eps && this.age >= t - eps;
    if (this.time - dt < -eps && this.time >= -eps) g.event("draw revolver");
    if (this.time - dt < 1.15 && this.time >= 1.15) g.event("angry snort");
    if (this.time - dt < craneStart - eps && this.time >= craneStart - eps)
      g.event("six bullets");
    if (g.input.jump && this.canDodge) {
      this.dodge = this.time;
      g.event("lean");
    }
    g.input.jump = false;
    this.boss.flash -= dt;
    if (this.stage === "bar") {
      if (crossed(2.06)) g.event("exhale");
      if (crossed(barShot)) g.event("duel shot");
      return this.age >= barShot + 0.45;
    }
    for (const clash of this.clashes) clash.age += dt;
    this.clashes = this.clashes.filter((c) => c.age < 0.3);
    if (this.stage === "throw") this.toss(g, pressed, crossed);
    else {
      const t = this.time - drawTime;
      this.counter(t);
      if (this.pigAmmo && t >= this.salvo[this.fired] - eps) {
        this.fired++;
        this.lastEnemy = this.time;
        this.launch(true, 1.35, 0.416 * hogScale);
        g.event("duel shot");
      }
      const panic =
        !g.p.ammo && this.pigAmmo
          ? "player"
          : !this.pigAmmo && g.p.ammo
            ? "pig"
            : undefined;
      if (panic && !this.panic) g.event("empty gun");
      this.panic = panic;
      this.intercept(g, dt);
    }
    // Resolve in arrival order, including a last shot still in flight
    // when the second cylinder empties.
    this.rounds.sort((a, b) => a.flight - a.age - (b.flight - b.age));
    for (const r of this.rounds) {
      r.age += dt;
      r.x += r.speed * dt;
      if (r.missed) continue;
      if (this.stage === "shoot" && r.enemy && r.age >= 0.8)
        this.tutorial ??= r;
      const left = r.flight - r.age;
      if (
        this.stage === "shoot" &&
        !r.enemy &&
        left <= 0.34 &&
        this.time - this.pigDodge >= (this.pigAmmo ? 2.1 : 2.8)
      ) {
        this.pigDodge = this.time;
        g.event("lean");
      }
      if (left > eps) continue;
      r.missed = (r.enemy ? this.lean : this.pigLean) >= 0.6;
      if (r.missed) g.event("whistle past");
      else if (!r.enemy) return true;
      else {
        g.hurt(g.p.hp + (g.slots?.shield ?? 0));
        return false;
      }
    }
    this.rounds = this.rounds.filter((r) => r.age < r.flight + 0.65);
    if (!this.pigAmmo && !g.p.ammo && !this.rounds.length) {
      if (this.stage === "shoot") {
        this.stage = "throw";
        this.age = 0;
        g.event("empty gun");
      } else if (isFinite(this.thrown)) {
        this.stage = "bar";
        this.age = 0;
      }
    }
    return false;
  }
}
