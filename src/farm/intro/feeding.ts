import { smoothStep } from "../../shared/math";
import type { Game } from "../sim";
import { blocksLane } from "../range/gallery";
import { Arrival } from "./arrival";
import type { Chores } from "../barn/chores/chores";
import { DayOne, farmLight } from "./day-one";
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

function facing(p: Game["p"], q: Pt) {
  return (q.x - p.x) * Math.sin(p.yaw) - (q.z - p.z) * Math.cos(p.yaw);
}

// The scene switches under black between the two visits.
export const overnightTiming = {
  seat: 0.42,
  drive: 1.1,
  fade: 4.65,
  dark: 5.3,
  morning: 6.42,
};

export type FeedingStart = "car" | "farm" | "day-one";

export class Feeding {
  arrival?: Arrival;
  readonly day?: DayOne;
  constructor(
    start: FeedingStart,
    readonly previousWork?: Chores,
  ) {
    if (start !== "farm") this.arrival = new Arrival(!!previousWork);
    if (start === "day-one") this.day = new DayOne();
  }
  stage: "fetch" | "carry" | "fed" | "wake" = "fetch";
  age = 0;
  time = 0;
  farmTime = 0; // Excludes the drive and continues across the basket pickup.
  target = -1;
  private yaw = 0;
  private pitch = 0;

  get readyToLeave() {
    return this.stage === "fed" && !!this.day?.chores.repair.done;
  }

  get daylight() {
    return this.day ? farmLight(this.farmTime) : undefined;
  }

  get gateOpening() {
    return this.stage === "wake"
      ? 1 - smoothStep(this.age / feedingTiming.wake)
      : 1;
  }

  canTake(p: Game["p"]) {
    return (
      !this.arrival &&
      !this.day?.chores.active &&
      this.stage === "fetch" &&
      !p.y &&
      local(p).z < barn.h &&
      distance(p, appleSpot) <= 2.15 &&
      facing(p, appleSpot) > 0
    );
  }

  blocks(point: Pt, pigs: Pt[]) {
    return (
      (!!this.day && blocksLane(point)) ||
      distance(point, appleSpot) < 0.95 ||
      pigs.some((pig) => distance(point, pig) < 4.8)
    );
  }

  nearest({ p, bs }: Game) {
    if (this.day) return -1;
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
    if (this.day) {
      this.day.step(game, dt);
      if (this.readyToLeave) this.day.callFriend(game, dt);
      if (this.stage === "carry" && this.day.elapsed >= 0 && !this.day.busy) {
        this.stage = "fed";
        this.age = 0;
      }
      return;
    }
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
    const up = smoothStep(this.age / rise);
    const turn = smoothStep((this.age - rise) / (wake - rise));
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
