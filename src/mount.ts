import { BodyMotion } from "./body-motion";
import type { Game } from "./sim";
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
  vertical = -0.27;
  pan = 0;
  pitch = 0;
  lastVy = 0;
  forward = 0;
  phase = 0;
  pace = 0;
  lean = 0;
  lastStep = 0;
  clip = 0;
  firedAt = -10;
  u = 0;
  dx = 0;
  dz = 0;
  dy = 0;
  active(g: Game) {
    return (
      this.enabled &&
      g.hand.enabled &&
      !g.night &&
      g.phase === "fight" &&
      !g.duel
    );
  }
  tick(g: Game, h: Handheld, dt: number, distance: number) {
    const p = g.p,
      t = g.t;
    const reduced = h.reduced,
      free = h.active(g);
    this.u = free ? h.focus : 0;
    const strength = 1 - 0.76 * this.u;
    const motion = Number(!reduced);
    const standing = p.y < 0.025 || p.vy === 0;
    const v = standing ? Math.min(distance / dt / 8.8, 1) : 0;
    this.pace = approach(this.pace, v, standing ? 12 : 19, dt);
    const accel = g.input.z - this.forward;
    this.forward = approach(this.forward, g.input.z, 10, dt);
    this.lean = approach(this.lean, this.tilt, 11, dt);
    if (standing) this.phase += Math.min(0.178, distance * 1.135);
    const s = this.phase,
      w = this.pace,
      step = Math.floor(s / Math.PI);
    if (step !== this.lastStep) {
      if (w > 0.35) g.event("boot", 0, step % 2, 0);
      this.lastStep = step;
      this.pulse.v -= 0.61 * w;
      this.twist.v += (step % 2 ? -1 : 1) * 0.19 * w;
    }
    if (standing && this.lastVy < -2) {
      const load = Math.min(1, -this.lastVy / 8.8);
      if (load > 0.45) g.event("land boot");
      this.pulse.v -= 3.9 * load;
      this.twist.v += 1.38 * load;
    }
    // The ground clamps player height, but velocity can keep accumulating.
    // Only the transition from flight to contact should kick the camera.
    this.lastVy = standing ? 0 : p.vy;
    const vault = this.pulse.solve(0, 5.25, 0.44, dt);
    const slap = this.twist.solve(0, 6.1, 0.42, dt);
    const breathing = Math.sin(2.42 * t + 0.24 * Math.cos(1.4 * t));
    const foot = w * (Math.cos(2 * s - 0.52) + 0.24 * Math.sin(3 * s + 0.4));
    const transverse = w * (Math.sin(s - 0.55) + 0.15 * Math.sin(2 * s));
    this.clip = vault;
    const bodyRoll =
      -0.079 * h.strafe -
      0.104 * h.shoulder.bank +
      0.027 * transverse +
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
        0.044 * transverse + 0.026 * h.strafe + 0.185 * this.lean,
        4.35,
        0.8,
        dt,
      );
    this.vertical =
      -0.27 +
      0.055 * this.u +
      motion *
        (this.rise.solve(
          -0.043 * foot -
            0.05 * Math.abs(accel) +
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
      this.vertical += 0.32 * this.body.rise.shoulder - 0.46 * this.body.crouch;
    }
    const facing = p.yaw - h.lead;
    this.dx = this.horizontal * Math.cos(facing);
    this.dz = this.horizontal * Math.sin(facing);
    this.dy = this.vertical;
    const shot = t - this.firedAt;
    const rapid = g.slots.prize === "minigun";
    const recoil =
      shot >= 0
        ? (rapid ? 0.29 : 1) *
          Math.exp(-shot * 15) *
          Math.sin(shot * (rapid ? 91 : 49))
        : 0;
    const shake = motion * strength;
    this.pan =
      shake *
      (0.011 * transverse +
        0.0028 * Math.sin(1.66 * t + 0.51) +
        0.001 * w * Math.sin(s * 9.3) +
        slap * 0.32);
    this.pitch =
      shake *
        (0.0115 * foot -
          0.017 * accel +
          0.005 * breathing +
          0.0021 * Math.sin(t * 5.7) +
          0.39 * vault -
          0.0018 * this.lastVy) +
      motion * 0.032 * recoil;
    this.roll += motion * 0.014 * recoil * h.side;
    if (g.slots.spin || g.slots.focused(p)) {
      this.dx = this.dz = this.dy = this.pan = this.pitch = this.roll = 0;
    }
  }
}
