import type { Game } from "../farm/sim";

export const walkSpeed = 8.8;
export const sprint = {
  bonus: 0.48,
  seconds: 2.5,
  recoveryDelay: 0.7,
  recoverySeconds: 4.2,
  catchBreath: 0.52,
} as const;

// Runs on the same clock as movement. A sprint is paid for only when
// the player's own movement gets through collision resolution.
export class Runner {
  energy = 1;
  winded = false;
  running = false;
  drive = 0;
  breath = 0;
  private recoverIn = 0;
  private nextBreath = 0;
  private breathIndex = 0;
  private readyTime = 0;
  private boost = 0;
  private headingX = 0;
  private headingZ = 0;
  private brake = 0;

  speed(
    g: Game,
    dt: number,
    base: number,
    grounded: boolean,
    x: number,
    z: number,
  ) {
    const { input, hand, p } = g;
    const action =
      input.fire ||
      input.firePressed ||
      input.reload ||
      p.reload > 0 ||
      (hand.active(g) && (hand.held || hand.latched));
    this.readyTime = action ? 0.26 : Math.max(0, this.readyTime - dt);
    const length = Math.hypot(x, z);
    const moving = length > 0.4;
    // Spend momentum on sharp cuts. Slow the first step into a reversal,
    // without pushing the player in the old direction or delaying a walk.
    this.brake = Math.max(0, this.brake - dt / 0.11);
    if (moving) {
      const alignment = (x * this.headingX + z * this.headingZ) / length;
      const cut = Math.max(0, (0.8 - alignment) / 1.8);
      this.brake = Math.max(this.brake, this.boost * cut * cut * 0.78);
      this.boost *= 1 - cut;
      this.headingX = x / length;
      this.headingZ = z / length;
    }
    this.running =
      input.sprint &&
      moving &&
      !this.winded &&
      !this.readyTime &&
      base === walkSpeed &&
      (grounded || this.running) &&
      !g.slots?.spin &&
      !g.duel &&
      g.canMove;
    const response = this.running ? 1 / 0.18 : -1 / (action ? 0.067 : 0.13);
    this.boost = Math.max(0, Math.min(1, this.boost + dt * response));
    if (!moving || base !== walkSpeed || g.slots?.spin)
      this.brake = this.boost = 0;
    const forward = Math.max(0, input.z) / Math.max(1, length);
    const bonus = sprint.bonus * (0.57 + 0.43 * forward);
    return (
      base *
      (1 - this.brake) *
      (1 + bonus * this.boost * this.boost * (3 - 2 * this.boost))
    );
  }

  advance(g: Game, dt: number, progress: number) {
    if (progress <= 0.08) {
      this.boost = 0;
      this.running = false;
    }
    if (this.running) {
      this.energy = Math.max(0, this.energy - dt / sprint.seconds);
      this.recoverIn = sprint.recoveryDelay;
      if (this.energy < 1e-8) {
        this.energy = 0;
        this.winded = true;
        this.running = false;
      }
    } else if (this.recoverIn > 0)
      this.recoverIn = Math.max(0, this.recoverIn - dt);
    else {
      this.energy = Math.min(1, this.energy + dt / sprint.recoverySeconds);
      if (this.energy >= sprint.catchBreath) this.winded = false;
    }
    const target = this.running ? this.boost * Math.min(1, progress) : 0;
    this.drive +=
      (target - this.drive) * (1 - Math.exp(-(this.readyTime ? 34 : 16) * dt));

    // The exhale also drives the ribs. Stop panting as the pulse settles.
    const effort = 1 - this.energy;
    this.breath *= Math.exp(-dt * 5.2);
    this.nextBreath = Math.max(0, this.nextBreath - dt);
    if (effort > 0.2 && !this.nextBreath) {
      this.breath = effort;
      this.nextBreath = 1.28 - 0.54 * effort;
      g.event("pant", effort, this.breathIndex);
      this.breathIndex = (this.breathIndex + 1) % 4;
    }
  }
}
