import type { Handheld } from "./camera/handheld";

const radians = Math.PI / 180;
const yawLimit = 10 * radians;
const pitchLimit = 6 * radians;

export class Shoulder {
  private turn = 0;
  bank = 0;

  reset() {
    this.turn = this.bank = 0;
  }

  move(h: Handheld, dx: number, dy: number) {
    // The full input goes to the shot direction. The camera subtracts the
    // wrist offset, so only movement beyond either stop turns the torso.
    const yaw = h.lead + dx;
    h.lead = Math.max(-yawLimit, Math.min(yawLimit, yaw));
    h.lift = Math.max(-pitchLimit, Math.min(pitchLimit, h.lift + dy));
    this.turn += yaw - h.lead;
  }

  step(dt: number) {
    // Only the mount's bank responds to angular speed. The wrist stays
    // where it was left, including when raising or lowering the sights.
    this.bank = Math.tanh(this.turn / (dt * 2.7));
    this.turn = 0;
  }
}
