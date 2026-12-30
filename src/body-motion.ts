import type { Game } from "./sim";
import { weaponClearance } from "./weapon-clearance";
import { overTrough, trough } from "./yard";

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
  right = 0;
  forward = 0;
  tuck = 0;
  crouch = 0;
  airborne = 0;
  clearance = 1.5;
  fold = 0;
  private lastX?: number;
  private lastZ = 0;
  private prevLead = 0;
  private prevLift = 0;
  private prevVy = 0;

  kick(sign: number, focus: number, heavy: boolean) {
    // At 15 shots per second the hands are still recovering from the last impulse.
    const impulse = heavy ? 0.34 : 1;
    this.depth.impulse((3.35 - 1.25 * focus) * impulse);
    this.rise.impulse((1.43 - 0.52 * focus) * impulse);
    this.side.impulse(sign * 0.82 * impulse);
  }
  tick(g: Game, dt: number) {
    const p = g.p,
      h = g.hand,
      m = h.mount,
      aim = h.focus;
    const yaw = p.yaw - h.lead,
      cs = Math.cos(yaw),
      sn = Math.sin(yaw);
    const x = this.lastX === undefined ? 0 : p.x - this.lastX;
    const z = this.lastX === undefined ? 0 : p.z - this.lastZ;
    this.lastX = p.x;
    this.lastZ = p.z;
    // Include shoves, strafing and abrupt stops, not just WASD intent.
    const k = Math.hypot(x, z) > 0.9 ? 0 : 1 / (8.8 * dt);
    const right = limit((x * cs + z * sn) * k),
      forward = limit((x * sn - z * cs) * k);
    const a = 1 - Math.exp(-15 * dt);
    this.right += (right - this.right) * a;
    this.forward += (forward - this.forward) * a;
    const floor =
      !g.night && p.y >= trough.height && overTrough(p, 0.38)
        ? trough.height
        : 0;
    const airborne = p.y > floor + 0.01;
    const vy = airborne ? p.vy : 0;
    this.airborne += (Number(airborne) - this.airborne) * a;
    if (this.prevVy < -2 && !airborne) {
      const impact = Math.min(1, -this.prevVy / 9);
      this.rise.impulse(-2.85 * impact);
      this.depth.impulse(1.1 * impact);
      this.crouch = 0.117 * impact;
    }
    this.prevVy = vy;
    this.crouch *= Math.exp(-11 * dt);
    const wristX = limit((h.lead - this.prevLead) / (dt * 2.7));
    const wristY = limit((h.lift - this.prevLift) / (dt * 2.7));
    this.prevLead = h.lead;
    this.prevLift = h.lift;
    this.clearance = weaponClearance(g);
    // Geometry is unilateral: stop immediately at the wall, ease back out
    // when the player steps away. No camera or aim rotation is accumulated.
    const heavy = g.slots.prize === "minigun";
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
    const step = m.phase;
    this.side.solve(
      dt,
      move *
        (0.026 * this.right -
          0.033 * h.shoulder.bank +
          0.023 * m.pace * Math.sin(step)),
      move *
        (-0.084 * (right - this.right) -
          0.062 * wristX -
          0.041 * h.shoulder.bank),
      aim,
    );
    this.rise.solve(
      dt,
      move *
        (m.clip * 0.44 -
          0.045 * Math.abs(this.right) -
          0.014 * m.pace * Math.cos(step * 2)),
      move * (-0.004 * vy - 0.047 * wristY),
      aim,
    );
    this.depth.solve(
      dt,
      move * (0.034 * this.forward + 0.024 * Math.abs(this.right)),
      move * (0.099 * (forward - this.forward) + 0.044 * this.airborne),
      aim,
    );
  }
}
