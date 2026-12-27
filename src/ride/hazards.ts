import { type Ride } from "./course";
import { approach } from "./collision";
import { type RunRandom } from "./random";
import { plans, type Ramp } from "./stunts";

export const openingWidth = 4.18,
  oilRadius = 2.63,
  oilHalfLength = 10;
export const shoulder = 4.05;
export type Site = {
  at: number;
  kind: "gate" | "oil";
  // Centre of the clear opening or of the spill.
  lane: number;
  jump: boolean;
};
type Cue = (name: string) => void;

// A work zone belongs to a ramp, never to the camera. It can sit in the
// jump arc or beyond the landing, with time to change lanes after landing.
export class Hazards {
  site: Site;
  gap: number;
  shoulderRisk = 0;
  slip = 0;
  gateAge = Infinity;
  wet = false;
  private warned = false;
  private lastGate = 0;
  private lastOil = false;
  private nextRam = 1;
  constructor(
    private random: RunRandom,
    ramp: Ramp,
  ) {
    this.site = this.plan(ramp);
    this.nextRam = random.next() < 0.35 ? 2 : 1;
    this.gap = this.site.at;
  }
  private plan(ramp: Ramp): Site {
    const rnd = this.random;
    const roll = rnd.next();
    const oil = roll < 0.34 && !this.lastOil;
    this.lastOil = oil;
    const jump = !oil && roll < 0.72;
    const at =
      ramp.at + (jump ? (ramp.kind === 1 ? 16 : 23) : rnd.range(99, 113));
    if (oil) {
      return { at, kind: "oil", lane: (rnd.pick(3) - 1) * 2.12, jump: false };
    }
    const sign = ramp.lane > 0 ? -1 : 1;
    let lane = jump ? sign * 2.52 : (rnd.pick(3) - 1) * 2.52;
    if (!jump && lane === this.lastGate)
      lane = lane === 0 ? sign * 2.52 : -lane;
    this.lastGate = lane;
    return { at, kind: "gate", lane, jump };
  }
  // Distant traffic funnels through the opening. Close to the player
  // always use the precise simulation lane, including during a charge.
  laneAt(gap: number, lane: number) {
    if (this.site.kind !== "gate" || gap < 16) return lane;
    const blend = Math.max(
      0,
      Math.min(1, (gap - 16) / 20, (19 - Math.abs(gap - this.gap)) / 16),
    );
    const delta = this.site.lane - lane;
    return lane + Math.sign(delta) * Math.max(0, Math.abs(delta) - 0.7) * blend;
  }
  get near() {
    return (
      this.gap < 78 &&
      this.gap > -(this.site.kind === "oil" ? oilHalfLength : 1)
    );
  }
  get busy() {
    return this.gap < 84 && this.gap > -13;
  }
  get risk() {
    return Math.max(this.slip, this.shoulderRisk);
  }
  // Reserve the approach to a narrowing before a car enters the draw
  // distance. Do not retarget, teleport or remove a visible vehicle.
  traffic(ride: Ride, emit: Cue) {
    const { brawl: b, side, speed, stunts: air } = ride;
    for (const p of b.rivals) {
      if (p.car && !p.car.planned) {
        const ahead = p.gap - p.car.lead;
        if (ahead <= 158) {
          p.car.planned = true;
          if (this.gap > ahead * 0.5 - 13 && this.gap < ahead * 0.73 + 18)
            p.car = undefined;
        }
      }
      if (p.gap > 70 || p.gap <= 0 || p.assessed) continue;
      p.assessed = true;
      const pursuit = b.pursuer;
      if (
        air.airborne ||
        air.height > 0 ||
        p.pass < this.nextRam ||
        this.busy ||
        speed < 9 ||
        (pursuit.active && pursuit.age < 0 && !pursuit.leaving)
      )
        continue;
      if (p.car && p.gap - p.car.lead > -4 && Math.abs(p.car.lane - side) < 1.9)
        continue;
      // No head-on contact halfway up a ramp where a rider already
      // committed to the deck could neither hit back nor jump clear.
      const toLip =
        air.lip - ride.distance - (p.gap * speed) / (speed + approach);
      const deck = plans[air.ramp.kind];
      if (
        toLip > -6 &&
        toLip < deck.length + 5 &&
        Math.abs(side - air.ramp.lane) < deck.width * 0.62
      )
        continue;
      this.nextRam = p.pass + 2 + this.random.pick(3);
      // One commitment, no homing after the warning. A slight offset
      // towards the club makes a timed strike a viable alternative.
      p.ram = true;
      p.line = Math.min(4.57, side + 0.33);
      p.chase = false;
      emit("charge");
    }
  }
  tick(
    distance: number,
    side: number,
    speed: number,
    height: number,
    loaded: boolean,
    dt: number,
    ramp: Ramp,
    emit: Cue,
  ) {
    if (distance > this.site.at + 18) {
      this.site = this.plan(ramp);
      this.warned = false;
    }
    this.gateAge += dt;
    const s = this.site;
    this.gap = s.at - distance;
    if (this.near && !this.warned) {
      this.warned = true;
      emit(s.kind === "gate" ? "barricade" : "slick");
    }
    const outside = Math.abs(side) > shoulder && height < 0.1 && speed > 11.5;
    if (outside && this.shoulderRisk === 0) emit("gravel");
    this.shoulderRisk = outside
      ? this.shoulderRisk + (dt * speed) / 34
      : Math.max(0, this.shoulderRisk - 2.6 * dt);
    if (this.shoulderRisk >= 1) return "shoulder";
    const dx = Math.abs(side - s.lane);
    if (
      s.kind === "gate" &&
      Math.abs(this.gap) < 1.17 &&
      height < 1.48 &&
      dx > openingWidth * 0.5 - 0.28
    )
      return "gate";
    // On oil, release the throttle and keep the wheel straight. A slow
    // entry is safe even if the player needs to turn or brake on the patch.
    this.wet =
      s.kind === "oil" &&
      height < 0.12 &&
      Math.abs(this.gap) <= oilHalfLength &&
      dx < oilRadius;
    const skid = this.wet && speed > 15.5 && loaded;
    if (skid && this.slip === 0) emit("slide");
    this.slip = skid
      ? this.slip + dt * 2.31
      : Math.max(0, this.slip - dt * 3.1);
    if (this.slip >= 1) return "oil";
    if (
      s.kind === "gate" &&
      height >= 1.48 &&
      this.gap <= 0 &&
      this.gap > -dt * speed &&
      dx > openingWidth * 0.5 - 0.28
    ) {
      this.gateAge = 0;
      emit("clear-gate");
    }
  }
}
