import { glassForOrder, heightForVolume } from "./cream-glass";

export const shiftLength = 45;
export const serviceTime = 2.15;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const targets = [0.62, 0.35, 0.81, 0.48, 0.72, 0.26, 0.56, 0.88, 0.42, 0.67];

export class CreamShift {
  private ticksLeft = shiftLength * 60;
  get time() {
    return this.ticksLeft / 60;
  }
  orders = 0;
  tips = 0;
  private volume = 0;
  amount = 0;
  get glass() {
    return glassForOrder(this.orders);
  }
  flow = 0;
  pressing = false;
  idle = 0;
  reaction = 0;
  earned = 0;
  get target() {
    return targets[this.orders % targets.length];
  }
  get verdict() {
    if (this.amount >= 1) return "SPILLED!";
    if (this.earned === 10) return "PERFECT!";
    if (this.earned === 5) return "NICE!";
    return this.amount < this.target ? "TOO LITTLE!" : "TOO MUCH!";
  }
  step() {
    const dt = 1 / 60;
    if (!this.time) return;
    this.ticksLeft--;
    if (this.reaction > 0) {
      this.reaction = Math.max(0, this.reaction - dt);
      if (!this.reaction) {
        this.orders++;
        this.volume = this.amount = this.idle = 0;
      }
      return;
    }
    // Pressure builds while held and a small amount keeps falling after release.
    this.flow = clamp(this.flow + (this.pressing ? 2.7 : -5.5) * dt);
    this.volume += this.flow * dt * (0.5 + 0.035 * (this.orders % 4));
    this.amount = heightForVolume(this.glass, this.volume);
    this.idle = this.pressing ? 0 : this.idle + dt;
    if (
      this.amount >= 1 ||
      (this.amount > 0 && (this.idle >= 0.55 || !this.time))
    ) {
      const error = Math.abs(this.target - this.amount);
      this.earned = error <= 0.035 ? 10 : error <= 0.08 ? 5 : 0;
      this.tips += this.earned;
      this.flow = 0;
      this.reaction = serviceTime;
      this.pressing = false;
    }
  }
}
