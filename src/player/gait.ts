import type { Game } from "../farm/sim";
import { walkSpeed, sprint } from "./runner";
import { overTrough, trough } from "../farm/yard";

const limit = (v: number, max = 1) => Math.max(-max, Math.min(max, v));
const ease = (u: number) => u * u * (3 - 2 * u);
const tau = Math.PI * 2;
export const hipOffset = 0.12;

class Foot {
  x: number;
  z = 0;
  lift = 0;
  pitch = 0;
  yaw = 0;
  planted = false;
  anchorX = 0;
  anchorZ = 0;
  private facing = 0;
  private releaseX = 0;
  private releaseZ = 0;
  private releaseYaw = 0;
  private settling = 0;

  constructor(readonly side: number) {
    this.x = side * 0.18;
    this.z = side * 0.046;
  }

  private plant(g: Game, heading: number, toe: number) {
    const c = Math.cos(heading),
      s = Math.sin(heading);
    this.anchorX = g.p.x + c * this.x - s * (this.z + hipOffset);
    this.anchorZ = g.p.z + s * this.x + c * (this.z + hipOffset);
    this.facing = heading - toe;
    this.yaw = toe;
    this.pitch = this.lift = 0;
    this.planted = true;
  }

  // At rest the chest can turn over the planted boots. Step around a
  // supporting foot only once the ankle would twist or the legs would cross.
  private stand(
    g: Game,
    gait: Gait,
    dt: number,
    heading: number,
    home: number,
  ) {
    const toe = -0.085 * this.side;
    const mate = this.side < 0 ? gait.rightFoot : gait.leftFoot;
    if (this.planted) {
      const safe =
        this.follow(g, heading) &&
        this.x * this.side > 0.08 &&
        Math.abs(this.x - home) < 0.18 &&
        Math.abs(this.z) < 0.24;
      if (safe && (Math.abs(this.yaw - toe) < 0.4 || mate.settling)) return;
      this.x = home + limit(this.x - home, 0.1);
      this.z = limit(this.z, 0.27);
      this.planted = false;
    }
    if (
      !this.settling &&
      !this.lift &&
      Math.abs(this.x - home) < 0.02 &&
      Math.abs(this.z - 0.046 * this.side) < 0.02
    ) {
      this.plant(g, heading, toe);
      return;
    }
    const time = this.settling + dt / 0.15;
    const next = time >= 1 - 1e-8 ? 1 : time;
    const weight =
      (ease(next) - ease(this.settling)) / (1 - ease(this.settling));
    this.x += (home - this.x) * weight;
    this.z += (0.046 * this.side - this.z) * weight;
    this.pitch *= 1 - weight;
    this.yaw += (toe - this.yaw) * weight;
    this.lift = Math.max(
      this.lift * (1 - weight),
      0.052 * Math.sin(Math.PI * next),
    );
    this.settling = next < 1 ? next : 0;
    if (!this.settling) this.plant(g, heading, toe);
  }

  private follow(g: Game, heading: number) {
    const c = Math.cos(heading),
      s = Math.sin(heading);
    const dx = this.anchorX - g.p.x,
      dz = this.anchorZ - g.p.z;
    const x = c * dx + s * dz;
    const z = c * dz - s * dx - hipOffset;
    // Release from the last reachable pose on a fast turn or a shove.
    // Moving to the invalid anchor first would snap the knee across the body.
    if (x * this.side <= 0.048 || Math.hypot(x - this.side * 0.18, z) >= 0.386)
      return false;
    this.x = x;
    this.z = z;
    this.yaw = limit(
      Math.atan2(
        Math.sin(heading - this.facing),
        Math.cos(heading - this.facing),
      ),
      // Allow the 0.4 rad step threshold on either side of the toe-out.
      0.55,
    );
    this.pitch = this.lift = 0;
    return true;
  }

  support(g: Game, heading: number) {
    if (!this.planted) return false;
    if (this.follow(g, heading)) return true;
    this.release();
    return false;
  }

  private release() {
    this.releaseX = this.x - this.side * 0.18;
    this.releaseZ = this.z;
    this.releaseYaw = this.yaw;
    this.planted = false;
  }

  update(
    g: Game,
    gait: Gait,
    dt: number,
    heading: number,
    duty: number,
    reach: number,
  ) {
    const cycle = (gait.phase / tau + (this.side < 0 ? 0.5 : 0)) % 1;
    const across = limit(gait.right * reach, 0.109);
    const along = -gait.forward * reach;
    const home = this.side * 0.18;
    const toe = -0.085 * this.side - 0.25 * gait.right;
    const air = gait.airborne;
    if (gait.grounded && gait.speed < 0.015) {
      this.stand(g, gait, dt, heading, home);
      return;
    }
    this.settling = 0;
    if (!gait.grounded || gait.speed > 1 + sprint.bonus + 0.15) {
      const t = 1 - Math.exp(-18 * dt);
      this.x += (home - this.x) * t;
      // Extend the legs shortly before touchdown, including on the trough.
      const bend = gait.vy < 0 ? air * Math.min(1, gait.height / 1.15) : air;
      this.z += (this.side * (0.046 + 0.145 * bend) - this.z) * t;
      this.lift += ((0.19 - 0.045 * this.side) * bend - this.lift) * t;
      this.pitch += (-0.31 * bend - this.pitch) * t;
      this.yaw += (toe - this.yaw) * t;
      this.release();
      return;
    }
    const stance = cycle < duty;
    // Braking can widen the stance window halfway through a swing.
    // Wait for the next contact instead of planting behind the hip.
    if (stance && (gait.contact === this.side || gait.landing)) {
      // Capture the sole in the yard. Turning the camera cannot rotate it.
      const ahead = 1 - (2 * cycle) / duty;
      this.x = home + across * ahead;
      this.z = along * ahead;
      this.plant(g, heading, toe);
    }
    if (stance && this.support(g, heading)) return;
    if (this.planted) this.release();
    const u = Math.max(0, (cycle - duty) / (1 - duty));
    const arc = Math.sin(Math.PI * u);
    const advance = ease(Math.min(1, u * 1.14));
    const nextX =
      home +
      this.releaseX * (1 - advance) +
      across * advance +
      this.side * 0.026 * arc;
    const nextZ =
      this.releaseZ * (1 - advance) +
      along * advance +
      0.118 * gait.forward * arc * Math.cos(Math.PI * u);
    // A sudden slide on ice can move the target to the other end of the
    // swing. Let the free boot catch up at most as fast as a sprint.
    const stride = walkSpeed * (1 + sprint.bonus) * dt;
    this.x += limit(nextX - this.x, stride);
    this.z += limit(nextZ - this.z, stride);
    this.lift =
      (0.043 + 0.055 * gait.pace + 0.148 * gait.run) *
      arc *
      arc *
      (1 + 0.36 * Math.cos(Math.PI * u));
    this.pitch =
      arc *
      (-0.33 - 0.56 * Math.cos(Math.PI * u)) *
      gait.forward *
      (0.45 + 0.55 * gait.run);
    this.yaw = this.releaseYaw + (toe - this.releaseYaw) * advance;
  }
}

// One clock for foot contacts, pelvis, ribs, hands and the camera clip.
// Velocities are measured after collision resolution, including slides on ice.
export class Gait {
  readonly leftFoot = new Foot(-1);
  readonly rightFoot = new Foot(1);
  phase = 0;
  pace = 0;
  speed = 0;
  grounded = true;
  height = 0;
  airborne = 0;
  crouch = 0;
  vy = 0;
  landing = 0;
  contact = 0;
  right = 0;
  forward = 0;
  acceleration = 0;
  lateralAcceleration = 0;
  shift = 0;
  compression = 0;
  pelvisYaw = 0;
  pelvisRoll = 0;
  swing = 0;
  run = 0;
  private duty = 0.16;
  // A walk still has full footfalls, but the upper body absorbs most of them.
  get transmission() {
    return 0.22 + 0.78 * this.run;
  }
  get sway() {
    return this.shift * this.transmission;
  }
  get bob() {
    return this.compression * this.transmission;
  }
  get swingArm() {
    return this.swing * this.transmission;
  }
  get effort() {
    return this.pace * this.transmission;
  }
  correctSupport(g: Game) {
    const heading = g.p.yaw - g.hand.lead;
    this.leftFoot.support(g, heading);
    this.rightFoot.support(g, heading);
  }

  tick(g: Game, dt: number, dx: number, dz: number) {
    const p = g.p,
      h = g.hand,
      heading = p.yaw - h.lead;
    const c = Math.cos(heading),
      s = Math.sin(heading);
    const distance = Math.hypot(dx, dz);
    const floor =
      !g.night && p.y >= trough.height && overTrough(p, 0.38)
        ? trough.height
        : 0;
    this.height = p.y - floor;
    this.grounded = this.height <= 0.01;
    this.landing =
      this.grounded && this.vy < -2 ? Math.min(1, -this.vy / 9) : 0;
    this.vy = this.grounded ? 0 : p.vy;
    const response = 1 - Math.exp(-16 * dt);
    this.airborne += (Number(!this.grounded) - this.airborne) * response;
    this.crouch = Math.max(
      this.crouch * Math.exp(-12 * dt),
      0.115 * this.landing,
    );
    const speed = distance / dt;
    this.speed = speed / walkSpeed;
    this.run = g.runner.drive;
    const scale = 1 / Math.max(walkSpeed * dt, distance);
    this.lateralAcceleration = (dx * c + dz * s) * scale - this.right;
    this.acceleration = (dx * s - dz * c) * scale - this.forward;
    this.right += this.lateralAcceleration * response;
    this.forward += this.acceleration * response;
    const groundSpeed =
      this.grounded && this.speed <= 1 + sprint.bonus + 0.15
        ? Math.min(1, this.speed)
        : 0;
    this.pace += (groundSpeed - this.pace) * response;
    const cadence = Math.min(
      speed * 1.95,
      1.04 + (1.19 + 1.62 * this.run) * Math.sqrt(groundSpeed),
    );
    // Land on the leading foot instead of resuming halfway through a swing.
    if (this.landing && groundSpeed > 0.015)
      this.phase = this.forward >= 0 ? Math.PI : 0;
    const previous = this.phase;
    if (groundSpeed > 0.015)
      this.phase = (this.phase + Math.PI * cadence * dt) % tau;
    this.contact =
      this.phase < previous
        ? 1
        : previous < Math.PI && this.phase >= Math.PI
          ? -1
          : 0;
    if (this.landing > 0.45) g.event("land boot");
    else if (this.contact && this.pace > 0.24)
      g.event(g.night ? "crunch" : "boot", 0, this.contact < 0 ? 1 : 0, 0);
    // Cap the support interval by leg reach. A sideways step releases
    // earlier so the trailing boot cannot cross the other shin.
    if (groundSpeed > 0.015)
      this.duty = Math.min(
        0.53,
        ((0.34 - 0.18 * Math.abs(this.right)) * cadence) / speed,
      );
    const duty = this.duty;
    // Horizontal momentum survives a jump while ground cadence fades.
    // Bound the actual leg vector, independent of the cadence envelope.
    const reach = 0.34 / Math.max(0.34, Math.hypot(this.right, this.forward));
    this.leftFoot.update(g, this, dt, heading, duty, reach);
    this.rightFoot.update(g, this, dt, heading, duty, reach);
    const phase = this.phase - Math.PI * duty;
    this.shift = this.pace * Math.cos(phase);
    this.compression = this.pace * Math.cos(2 * phase);
    this.swing = this.pace * Math.sin(phase);
    this.pelvisYaw =
      limit((this.leftFoot.z - this.rightFoot.z) * 0.26, 0.165) * this.pace;
    this.pelvisRoll = 0.047 * this.shift - 0.04 * this.right;
  }
}
