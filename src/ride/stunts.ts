import { type RunRandom } from "./random";
export const plans = [
  { length: 11.5, width: 2.82, rise: 2.55, boost: 1, hoops: [21] },
  { length: 8.6, width: 2.51, rise: 1.54, boost: 0.72, hoops: [] },
  { length: 14.5, width: 3.26, rise: 3.22, boost: 1.14, hoops: [20, 38] },
];
export type Ramp = { at: number; lane: number; kind: number };
export const deck = (u: number) => u * (0.4 + 0.6 * u);
export function ringY(kind: number, offset: number) {
  return kind === 2 ? (offset === 20 ? 8.7 : 8.3) : 7.12;
}
const gravity = 13.6;
export class Stunts {
  private nextSite(previous: Ramp): Ramp {
    const lane = this.random.pick(3);
    return {
      at: previous.at + this.random.range(174, 240),
      lane: (lane - 1) * 2.46 + this.random.range(-0.61, 0.61),
      kind: this.random.different(previous.kind),
    };
  }
  // The sites stay put once visible. Generate the next one only after
  // passing a ramp, so the order changes even across a lap boundary.
  previous?: Ramp;
  ramp: Ramp;
  following: Ramp;
  constructor(private random: RunRandom) {
    this.ramp = {
      at: random.range(137, 151),
      lane:
        random.next() < 0.63
          ? random.range(1.9, 2.77)
          : random.range(-2.87, -0.85),
      kind: random.next() < 0.73 ? 0 : 2,
    };
    this.following = this.nextSite(this.ramp);
  }
  private advance() {
    this.previous = this.ramp;
    this.ramp = this.following;
    this.following = this.nextSite(this.ramp);
  }
  height = 0;
  pitch = 0;
  private lift = 0;
  private rolling = false;
  airborne = false;
  private launch = 0;
  private flightKind = 0;
  landing = Infinity;
  jumps = 0;
  rings = 0;
  clears = 0;
  metres = 0;
  ringAge = Infinity;
  clearAge = Infinity;
  get lip() {
    return this.ramp.at;
  }
  get rate() {
    return this.airborne ? 1 - 0.37 * Math.min(1, this.height / 4.5) : 1;
  }
  tick(
    distance: number,
    side: number,
    speed: number,
    dt: number,
    step: number,
    emit: (name: string) => void,
  ) {
    this.landing += step;
    this.ringAge += step;
    this.clearAge += step;
    while (distance > this.lip + 1 && !this.rolling) this.advance();
    if (this.airborne) {
      const last = this.metres;
      this.metres = distance - this.launch;
      this.height += dt * (this.lift - gravity * dt * 0.5);
      this.lift -= gravity * dt;
      this.pitch +=
        0.14 * (Math.atan2(this.lift, Math.max(14, speed)) * 0.79 - this.pitch);
      if (this.previous) {
        const site = this.previous;
        for (const offset of plans[this.flightKind].hoops) {
          if (
            last < offset &&
            this.metres >= offset &&
            Math.hypot(
              side - site.lane,
              this.height + 1 - ringY(this.flightKind, offset),
            ) < 2.17
          ) {
            this.rings++;
            this.ringAge = 0;
            emit("ring");
          }
        }
      }
      if (this.height <= 0) {
        this.airborne = false;
        this.height = 0;
        this.lift = 0;
        this.landing = 0;
        if (this.metres > 3) this.jumps++;
        emit("land");
      }
      return;
    }
    const ramp = this.ramp,
      plan = plans[ramp.kind];
    const u = 1 + (distance - this.lip) / plan.length;
    const aligned = Math.abs(side - ramp.lane) <= plan.width * 0.47;
    // Capture only at the toe. Cutting across the vertical side cannot
    // teleport a rider onto the high end of a deck.
    if (!this.rolling && aligned && u >= 0 && u < 0.1) this.rolling = true;
    if (this.rolling && aligned) {
      const f = Math.min(1, Math.max(0, u));
      this.height = plan.rise * deck(f);
      this.pitch = Math.atan((plan.rise * (0.4 + 1.2 * f)) / plan.length);
      if (u < 1) return;
    }
    if (this.rolling) {
      this.rolling = false;
      this.airborne = this.height > 0;
      this.launch = distance;
      this.flightKind = ramp.kind;
      this.metres = 0;
      this.lift = aligned
        ? Math.min(speed * 0.46, 6 + speed * 0.16) * plan.boost
        : 0;
      this.advance();
      if (aligned) emit("launch");
    } else {
      this.pitch *= 0.72;
    }
  }
}
