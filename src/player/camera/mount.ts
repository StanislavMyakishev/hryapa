import { BodyMotion } from "../body-motion";
import type { Game } from "../../farm/sim";
import type { Handheld } from "./handheld";

const approach = (a: number, b: number, k: number, dt: number) =>
  a + (b - a) * (1 - Math.exp(-dt * k));

// Compliance at the clip is faster than the torsion of the chest.
class Spring {
  p = 0;
  v = 0;
  solve(goal: number, frequency: number, damping: number, dt: number) {
    const w = 2 * Math.PI * frequency,
      a = 1 + 2 * dt * damping * w,
      b = dt * w * w;
    this.v = (this.v + b * (goal - this.p)) / (a + b * dt);
    this.p += this.v * dt;
    return this.p;
  }
}

export class Mount {
  body = new BodyMotion();
  enabled = true;
  minimal = true;
  fisheye = true;
  tilt = 0;
  roll = 0;
  bank = new Spring();
  rise = new Spring();
  sway = new Spring();
  pulse = new Spring();
  twist = new Spring();
  horizontal = 0;
  ahead = 0;
  vertical = -0.27;
  pan = 0;
  pitch = 0;
  spine = new Spring();
  private lensSide = new Spring();
  private lensRise = new Spring();
  lensX = 0;
  lensY = 0;
  lean = 0;
  clip = 0;
  firedAt = -10;
  u = 0;
  dx = 0;
  dz = 0;
  dy = 0;
  active(g: Game) {
    return this.enabled && g.handlingGun && !g.duel;
  }
  tick(g: Game, h: Handheld, dt: number) {
    const p = g.p,
      t = g.weaponTime;
    const reduced = h.reduced,
      free = h.active(g);
    this.u = free ? h.focus : 0;
    const strength = 1 - 0.76 * this.u;
    const motion = Number(!reduced);
    const gait = g.gait;
    const { phase: s, pace: w, acceleration: accel, contact, landing } = gait;
    this.lean = approach(this.lean, this.tilt, 11, dt);
    if (contact) {
      this.pulse.v -= 0.76 * gait.effort;
      this.twist.v += contact * 0.28 * gait.effort;
    }
    if (landing) {
      this.pulse.v -= 3.9 * landing;
      this.twist.v += 1.38 * landing;
    }
    const vault = this.pulse.solve(0, 5.25, 0.44, dt);
    const slap = this.twist.solve(0, 6.1, 0.42, dt);
    const breathing =
      Math.sin(2.42 * t + 0.24 * Math.cos(1.4 * t)) - 1.5 * g.runner.breath;
    const foot = gait.bob;
    const transverse = gait.sway;
    // The pelvis leads. The shoulder girdle counters the hip turn under load.
    const spine = this.spine.solve(
      -0.74 * gait.pelvisYaw * gait.transmission - 0.044 * gait.swingArm,
      4.7,
      0.74,
      dt,
    );
    this.clip = vault;
    const bodyRoll =
      -(0.034 + 0.045 * gait.run) * gait.right -
      0.104 * h.shoulder.bank +
      0.041 * transverse +
      0.005 * breathing;
    const rawBank = this.bank.solve(
      bodyRoll * strength - this.lean * 0.32,
      3.55,
      0.66,
      dt,
    );
    this.roll = motion * (rawBank + slap * strength);
    this.horizontal =
      motion *
      this.sway.solve(
        0.037 * transverse + 0.026 * gait.right + 0.185 * this.lean,
        4.35,
        0.8,
        dt,
      );
    this.vertical =
      -0.27 +
      0.055 * this.u +
      motion *
        (this.rise.solve(
          -0.054 * foot -
            0.036 * gait.run -
            0.05 * Math.abs(accel) * gait.transmission +
            0.009 * breathing -
            0.042 * Math.abs(this.lean),
          5.5,
          0.67,
          dt,
        ) +
          vault) *
        strength;
    // A landing compresses the legs before the load reaches the chest clip.
    if (free && !reduced) {
      this.vertical += 0.32 * this.body.rise.shoulder - 0.46 * gait.crouch;
    }
    const facing = p.yaw - h.lead;
    // Bending at the waist takes the lens forward over the shirt. Moving
    // the camera and its ray together leaves the soles planted in the yard.
    const down = Math.min(1, Math.max(0, (-p.pitch + h.lift - 0.14) / 1.18));
    this.ahead =
      0.195 * down * down * (3 - 2 * down) + 0.095 * motion * gait.run;
    this.dx =
      this.horizontal * Math.cos(facing) + this.ahead * Math.sin(facing);
    this.dz =
      this.horizontal * Math.sin(facing) - this.ahead * Math.cos(facing);
    this.dy = this.vertical;
    const shot = t - this.firedAt;
    const rapid = g.slots?.prize === "minigun";
    const recoil =
      shot >= 0
        ? (rapid ? 0.29 : 1) *
          Math.exp(-shot * 15) *
          Math.sin(shot * (rapid ? 91 : 49))
        : 0;
    const shake = motion * strength;
    this.pan =
      shake *
      (0.009 * transverse +
        0.19 * spine +
        0.0028 * Math.sin(1.66 * t + 0.51) +
        0.001 * w * Math.sin(s * 9.3) +
        slap * 0.32);
    this.pitch =
      shake *
        (0.016 * foot -
          0.017 * accel * gait.transmission +
          0.005 * breathing +
          0.0021 * Math.sin(t * 5.7) +
          0.39 * vault -
          0.0018 * gait.vy) +
      motion * 0.032 * recoil;
    this.roll += motion * 0.014 * recoil * h.side;
    // The lens moves in sensor coordinates. Keep the centre of aim stable.
    const tracking = free && !reduced && this.fisheye;
    const damp = tracking ? 1 - 0.82 * this.u : 0;
    const side = this.lensSide.solve(
      0.036 * transverse +
        0.14 * spine -
        0.063 * h.shoulder.bank -
        0.035 * gait.lateralAcceleration * gait.transmission +
        0.046 * this.lean +
        0.42 * slap,
      5,
      0.61,
      dt,
    );
    const up = this.lensRise.solve(
      -0.063 * foot +
        0.045 * accel * gait.transmission +
        1.15 * vault -
        0.05 * recoil +
        0.012 * gait.vy,
      6.4,
      0.58,
      dt,
    );
    this.lensX = damp * 0.066 * Math.tanh(side / 0.066);
    this.lensY = damp * 0.12 * Math.tanh(up / 0.12);
    if (g.slots?.spin || g.slots?.focused(p)) {
      this.lensX = this.lensY = 0;
      this.dx = this.dz = this.dy = this.pan = this.pitch = this.roll = 0;
    }
  }
}
