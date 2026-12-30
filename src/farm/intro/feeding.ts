import type { Game } from "../sim";
import { Arrival } from "./arrival";
import {
  appleSpot,
  barn,
  blocked,
  distance,
  inside,
  local,
  type Pt,
} from "../yard";

// The player regains movement for the windup. The gun comes up on release.
export const feedingTiming = { rise: 0.6, wake: 1.5, windup: 0.55, draw: 0.5 };

// Each pig inhales for the first half of its own breathing cycle.
export function sleepCycle(index: number, time: number) {
  return (time / (3.6 - 0.3 * index) + index / 3) % 1;
}

function ease(u: number) {
  const t = Math.max(0, Math.min(1, u));
  return t * t * (3 - 2 * t);
}

function facing(p: Game["p"], q: Pt) {
  return (q.x - p.x) * Math.sin(p.yaw) - (q.z - p.z) * Math.cos(p.yaw);
}

export class Feeding {
  arrival?: Arrival;
  constructor(start: "car" | "farm") {
    if (start === "car") this.arrival = new Arrival();
  }
  stage: "fetch" | "carry" | "wake" = "fetch";
  age = 0;
  time = 0;
  farmTime = 0; // Excludes the drive and continues across the basket pickup.
  target = -1;
  private yaw = 0;
  private pitch = 0;

  get gateOpening() {
    return this.stage === "wake" ? 1 - ease(this.age / feedingTiming.wake) : 1;
  }

  canTake(p: Game["p"]) {
    return (
      !this.arrival &&
      this.stage === "fetch" &&
      !p.y &&
      local(p).z < barn.h &&
      distance(p, appleSpot) <= 2.15 &&
      facing(p, appleSpot) > 0
    );
  }

  blocks(point: Pt, pigs: Pt[]) {
    return (
      distance(point, appleSpot) < 0.95 ||
      pigs.some((pig) => distance(point, pig) < 4.8)
    );
  }

  nearest({ p, bs }: Game) {
    // Leave room to shut the doors without trapping the player at the sill.
    if (this.stage !== "carry" || p.y || inside(p, 2)) return -1;
    let target = -1,
      nearest = 9;
    for (const pig of bs) {
      const d = distance(p, pig);
      if (d <= nearest && facing(p, pig) >= 0.5 * d && !blocked(p, pig)) {
        target = pig.i;
        nearest = d;
      }
    }
    return target;
  }

  step(game: Game, dt: number) {
    this.time += dt;
    if (this.arrival) {
      if (this.arrival.step(dt)) {
        this.arrival = undefined;
        game.event("farm");
      }
      return;
    }
    this.farmTime += dt;
    this.age += dt;
    const { p, bs } = game;
    if (this.stage !== "wake") {
      this.target = this.nearest(game);
      if (this.target < 0) return;
      this.stage = "wake";
      this.age = 0;
      this.yaw = p.yaw;
      this.pitch = p.pitch;
      game.event("wake");
    }

    const { rise, wake } = feedingTiming;
    const up = ease(this.age / rise);
    const turn = ease((this.age - rise) / (wake - rise));
    const target = bs[this.target];
    const delta = Math.atan2(target.x - p.x, p.z - target.z) - this.yaw;
    p.yaw = this.yaw + up * Math.atan2(Math.sin(delta), Math.cos(delta));
    p.pitch = this.pitch + up * (0.13 - this.pitch);
    for (const pig of bs) {
      const angle = Math.atan2(p.x - pig.x, p.z - pig.z);
      pig.face = up * angle + (pig === target ? turn * Math.PI : 0);
    }
    if (this.age >= wake - 1e-8) game.startAmbush();
  }
}
