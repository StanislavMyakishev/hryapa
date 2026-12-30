import type { Game } from "../farm/sim";
import { weaponClearance } from "./weapon/weapon-clearance";
import { handling } from "./weapon/handling";

const limit = (v: number) => Math.max(-1, Math.min(1, v));
const unit = (v: number) => Math.max(0, Math.min(1, v));

// Two coupled masses per axis. Shoulder is attached to the chest, hands to
// shoulder. A force on the hands also loads the shoulder in the opposite direction.
class Link {
  shoulder = 0;
  grip = 0;
  private elbowSpeed = 0;
  private gripSpeed = 0;
  impulse(speed: number) {
    this.gripSpeed += speed;
  }
  solve(dt: number, chest: number, target: number, brace: number) {
    const k = 680 + brace * 510;
    const c = 36 + brace * 19;
    const n = Math.ceil(dt * 180);
    const step = dt / n;
    for (let i = 0; i < n; i++) {
      const force =
        k * (this.grip - this.shoulder - target) +
        c * (this.gripSpeed - this.elbowSpeed);
      this.elbowSpeed +=
        step *
        (510 * (chest - this.shoulder) - 33 * this.elbowSpeed + force * 0.36);
      this.gripSpeed -= step * force;
      this.shoulder += step * this.elbowSpeed;
      this.grip += step * this.gripSpeed;
    }
  }
}

export class BodyMotion {
  side = new Link();
  rise = new Link();
  depth = new Link();
  tuck = 0;
  clearance = 1.5;
  fold = 0;
  private prevLead = 0;
  private prevLift = 0;

  kick(sign: number, focus: number, impulse: number) {
    this.depth.impulse((3.35 - 1.25 * focus) * impulse);
    this.rise.impulse((1.43 - 0.52 * focus) * impulse);
    this.side.impulse(sign * 0.82 * impulse);
  }
  tick(g: Game, dt: number) {
    const h = g.hand,
      m = h.mount,
      aim = h.focus;
    const { right, forward, lateralAcceleration, acceleration, vy, landing } =
      g.gait;
    if (landing) {
      this.rise.impulse(-2.85 * landing);
      this.depth.impulse(1.1 * landing);
    }
    const wristX = limit((h.lead - this.prevLead) / (dt * 2.7));
    const wristY = limit((h.lift - this.prevLift) / (dt * 2.7));
    this.prevLead = h.lead;
    this.prevLift = h.lift;
    this.clearance = weaponClearance(g);
    // Geometry is unilateral: stop immediately at the wall, ease back out
    // when the player steps away. No camera or aim rotation is accumulated.
    const heavy = g.slots?.prize === "minigun";
    const gun = g.night?.gun;
    const reach = gun === 2 || gun === 3 ? 1.52 : gun ? 0.85 : 1.2;
    const stop = heavy
      ? unit((1.96 - this.clearance) / 1.71)
      : unit((reach - this.clearance) / (reach - 0.25));
    this.tuck = Math.max(
      stop,
      this.tuck + (stop - this.tuck) * (1 - Math.exp(-21 * dt)),
    );
    this.fold = heavy
      ? unit((this.tuck - 0.15) / 0.85)
      : unit((this.tuck - 0.32) / 0.68);
    const move = Number(!h.reduced);
    const stride = g.gait;
    const brace = aim + (1 - aim) * handling(g).brace;
    this.side.solve(
      dt,
      move *
        (0.026 * right -
          0.033 * h.shoulder.bank +
          0.025 * stride.sway +
          0.15 * m.spine.p),
      move *
        (-0.084 * lateralAcceleration * stride.transmission -
          0.062 * wristX -
          0.041 * h.shoulder.bank +
          0.032 * stride.swingArm),
      brace,
    );
    this.rise.solve(
      dt,
      move *
        (m.clip * 0.44 -
          0.045 * Math.abs(right) -
          0.025 * stride.bob +
          0.009 * g.runner.breath),
      move * (-0.004 * vy - 0.047 * wristY - 0.022 * stride.run),
      brace,
    );
    this.depth.solve(
      dt,
      move * (0.034 * forward + 0.024 * Math.abs(right)),
      move *
        (0.099 * acceleration * stride.transmission +
          0.044 * stride.airborne +
          0.02 * stride.swingArm),
      brace,
    );
  }
}
