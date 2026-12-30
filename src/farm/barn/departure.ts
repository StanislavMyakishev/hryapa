import { barn, depth, local, world, type Pt } from "../yard";

// Distance is measured down the barn's centre line, including the stretch
// beyond the south fence. The terrain, gate and rider share the same route.
export const gateDistance = (depth - barn.z) / Math.cos(barn.yaw);
export const farmExit = { ...world(0, gateDistance), halfWidth: 4.5 };
export function roadOffset(distance: number) {
  return -0.007 * Math.max(0, distance - gateDistance - 2) ** 2;
}
export function roadSide(p: Pt) {
  const q = local(p);
  return q.z < barn.h - 0.1 ? Infinity : Math.abs(q.x - roadOffset(q.z));
}

export const rideTiming = {
  seated: 0.83,
  start: 1.65,
  accelerate: 4.8,
  end: 9.05,
};
const acceleration = 3;

const ease = (n: number) => {
  const t = Math.max(0, Math.min(1, n));
  return t * t * (3 - 2 * t);
};
type Rider = Pt & { yaw: number; pitch: number };

export class Departure {
  time = 0;
  distance = 0;
  speed = 0;
  opening = 0;
  readonly from: Rider;

  constructor(p: Rider) {
    this.from = { x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch };
  }

  get boarding() {
    return this.time < rideTiming.seated;
  }

  get throttle() {
    return this.speed / (acceleration * rideTiming.accelerate);
  }

  get dashboard() {
    return ease((this.time - rideTiming.seated) / 0.63);
  }

  // Cut from the parked model to the hand-drawn handlebars as the rider
  // swings over the seat. The final fade happens well outside the fence.
  get blackout() {
    const cut = 1 - ease(Math.abs(this.time - rideTiming.seated) / 0.21);
    return Math.max(cut, ease((this.time - rideTiming.end + 0.75) / 0.7));
  }

  step(dt: number, p: Rider) {
    const { end, start, accelerate } = rideTiming;
    this.time = Math.min(end, this.time + dt);
    if (this.boarding) return;
    const t = Math.max(0, this.time - start);
    const ramp = Math.min(t, accelerate);
    this.speed = acceleration * ramp;
    this.distance = this.speed * (t - ramp / 2);
    this.opening = ease((this.distance - (gateDistance - 31)) / 25);
    const d = this.distance;
    const here = world(roadOffset(d), d);
    const ahead = world(roadOffset(d + 4), d + 4);
    p.x = here.x;
    p.z = here.z;
    p.yaw = Math.atan2(ahead.x - p.x, p.z - ahead.z);
    p.pitch = -0.08 - 0.38 * (1 - this.dashboard);
  }
}
