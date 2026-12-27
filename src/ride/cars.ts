import type * as T from "three";
import { section, type Ride } from "./course";

// Sample the same banked road as the player's wheels. Do not wrap s here:
// the visible chunks already straddle the lap boundary.
export function roadPoint(
  r: Ride,
  forward: number,
  lane: number,
  position: T.Vector3,
) {
  const start = section(r.s);
  const s =
    r.s +
    (forward - (lane - r.side) * start.dx) / Math.hypot(start.width, start.dy);
  const q = section(s);
  position.set(q.x + lane * q.width, q.y + lane * q.bank, -s);
  return q;
}
