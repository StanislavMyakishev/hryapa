import type { Game } from "../../farm/sim";
import { Shoulder } from "../shoulder";
import { Mount } from "./mount";
import { Carry, handling } from "../weapon/handling";
const cap = (v: number, m: number) => Math.max(-m, Math.min(m, v));
const ease = (v: number) => v * v * (3 - 2 * v);

export class Handheld {
  mount = new Mount();
  readonly carry = new Carry();
  shoulder = new Shoulder();
  held = false;
  latched = false;
  reduced = false;
  raise = 0;
  lead = 0;
  lift = 0;
  roll = 0;
  x = 0;
  y = 0;
  lastTurn = -1;
  lastShot = -1;
  side = 0;
  chain = 0;
  markX = 0;
  markY = 0;
  markPitch = 0;
  markYaw = 0;
  markTime = -1;
  active(g: Game) {
    return (
      (!g.night || this.mount.enabled) &&
      !g.duel &&
      g.handlingGun &&
      !g.slots?.spin &&
      (this.mount.enabled ||
        (g.slots?.prize !== "minigun" && !g.slots?.burst)) &&
      g.canMove
    );
  }
  get focus() {
    return ease(this.raise);
  }
  equip(previous?: number) {
    this.carry.equip(previous);
    this.chain = 0;
    this.lastShot = this.mount.firedAt = -10;
  }
  cancel() {
    this.carry.reset();
    this.lower();
  }
  private lower() {
    this.held = this.latched = false;
    this.mount.tilt = 0;
  }
  turn(g: Game, dx: number, dy: number) {
    if (!this.active(g) || (!dx && !dy)) return;
    if (this.mount.enabled) {
      this.shoulder.move(this, dx, dy);
    } else if (!this.reduced && !g.loading) {
      const free = 1 - this.focus * 0.94;
      this.lead = cap(this.lead + 0.68 * dx, 0.108 * free);
      this.lift = cap(this.lift + 0.65 * dy, 0.065 * free);
      this.lastTurn = g.weaponTime;
    }
  }
  stepAim(g: Game, dt: number) {
    this.carry.step(g, dt);
    if (!this.active(g)) {
      if (this.mount.active(g)) this.mount.tick(g, this, dt);
      this.raise =
        this.x =
        this.y =
        this.lead =
        this.lift =
        this.roll =
        this.chain =
          0;
      this.shoulder.reset();
      this.lower();
      return;
    }
    const weapon = handling(g);
    const wish =
      (this.held || this.latched) && !g.loading && !g.p.reload ? 1 : 0;
    this.raise = this.reduced
      ? wish
      : Math.max(
          0,
          Math.min(1, this.raise + dt * (wish ? 1 / weapon.sights : -7)),
        );
    const focus = this.focus;
    const motion = this.reduced ? 0 : 1;
    if (this.mount.enabled) {
      this.shoulder.step(dt);
    } else if (this.reduced) {
      this.lead = this.lift = 0;
      this.shoulder.reset();
    } else {
      this.shoulder.reset();
      const follow =
        (g.weaponTime - this.lastTurn > 0.04 ? 12 : 6) + focus * 24;
      this.lead *= Math.exp(-follow * dt);
      this.lift *= Math.exp(-follow * dt);
    }
    const onGround = g.gait.grounded;
    const m = this.mount;
    if (m.active(g)) m.tick(g, this, dt);
    const s = g.gait.phase,
      w = g.gait.effort,
      t = g.weaponTime;
    const yawStep = m.enabled
      ? 0.022 * g.gait.swingArm + 0.06 * m.spine.p
      : w * (0.026 * Math.sin(s) + 0.006 * Math.sin(2 * s + 1));
    const pitchStep = m.enabled
      ? -0.021 * g.gait.bob
      : w * 0.022 * Math.sin(2 * s - 0.8);
    const effort = 1 - focus * 0.86;
    const age = t - this.lastShot;
    const settle =
      weapon.impulse *
      this.chain *
      Math.exp(-6 * age) *
      (1 - Math.exp(-25 * age));
    const jump = onGround ? 0 : cap(g.p.vy * 0.005, 0.034);
    this.roll =
      motion *
      effort *
      (-0.019 * g.gait.right + 0.012 * w * Math.sin(s) - 0.23 * this.lead);
    this.x =
      effort *
      (motion * (0.0028 * Math.sin(t * 2.7) + yawStep - 0.008 * g.gait.right) +
        this.side * 0.052 * settle);
    this.y =
      effort *
      (motion * (0.0038 * Math.sin(t * 3.3) + pitchStep - jump) +
        0.108 * settle);
    if (this.mount.enabled) this.mount.body.tick(g, dt);
  }
  fired(g: Game) {
    const gun = g.night?.gun ?? 0;
    const manual = gun === 1 || gun >= 4;
    if (!manual) this.mount.firedAt = g.weaponTime;
    this.markX = this.lead + this.x;
    this.markY = this.lift + this.y;
    this.markPitch = g.p.pitch + this.y;
    this.markYaw = g.p.yaw + this.x;
    this.markTime = g.weaponTime;
    if (manual) return;
    this.chain =
      1 +
      Math.min(
        0.85,
        this.chain *
          Math.max(0, (0.58 - (g.weaponTime - this.lastShot)) / 0.52),
      );
    this.lastShot = g.weaponTime;
    const heavy = g.slots?.prize === "minigun";
    this.side = [0.84, -0.63, 0.37, -0.92, 0.56, -0.39][
      (heavy ? g.shotsFired : g.p.ammo) % 6
    ];
    if (this.mount.enabled && !this.reduced)
      this.mount.body.kick(this.side, this.focus, handling(g).impulse);
  }
}
