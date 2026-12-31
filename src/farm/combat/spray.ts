import { clamp } from "../../shared/math";
import { depth, coverFor, width, type Pt } from "../yard";
import { finale, spinEnd } from "./finale";
import { rollPose } from "./roll";
import type { Boss } from "../actors";
import type { Edition } from "../edition";

export const spraying = (b: Boss) =>
  b.act === "Spray" || b.act === "Triple spray" || b.act === "Rear blast";
export const sweeping = (b: Boss) =>
  b.act === "Finale" && b.time < spinEnd - 1e-8;
export const sprayTime = (b: Boss) =>
  b.act === "Finale" ? b.time - finale.windup : b.time;
export function pressure(t: number) {
  const u = clamp((t - 0.4) / 0.57, 0, 1);
  return 1 - u * u * (3 - 2 * u);
}
export function outlet(b: Boss, rear = b.act === "Rear blast") {
  const drop = b.act === "Finale" ? rollPose(b).drop : 0;
  if (rear) {
    const reach = 4.18 + 0.68 * clamp((sprayTime(b) + 1.1) * 1.6, 0.15, 1.25);
    const angle = b.act === "Finale" ? b.face + Math.PI : b.angle;
    return {
      x: b.x + reach * Math.sin(angle),
      y: 3.12 - drop,
      z: b.z + reach * Math.cos(angle),
    };
  }
  return {
    x: b.x + 4.08 * Math.sin(b.face),
    y: (b.i === 1 ? 2.61 : 2.78) - drop,
    z: b.z + 4.08 * Math.cos(b.face),
  };
}
type Point = Pt & { y: number };
export type Packet = Point & {
  rear: boolean;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  owner: number;
  born: number;
  seed: number;
  distance: number;
  skim?: number;
};
export type Contact = Point & {
  rear: boolean;
  sweep: boolean;
  kind: "ground" | "barn" | "player";
  time: number;
  life: number;
  seed: number;
  angle: number;
  r: number;
};
export const splashLife = 1.3;
const droppingsLife = 8;
const gravity = 16;
const skimHeight = 0.35;
// Intersect the swept packet with the player's vertical cylinder. Return the
// earliest fraction of this simulation step, including an initial overlap.
function intercept(q: Packet, p: Point, dx: number, dy: number, dz: number) {
  const x = q.x - p.x,
    z = q.z - p.z,
    rr = 0.39 + q.r;
  const a = dx * dx + dz * dz,
    h = x * dx + z * dz,
    disc = h * h - a * (x * x + z * z - rr * rr);
  if (disc < 0) return Infinity;
  const root = Math.sqrt(disc);
  const bottom = (p.y - q.r - q.y) / (dy || 1e-10),
    top = (p.y + 2.03 + q.r - q.y) / (dy || 1e-10);
  const enter = Math.max(0, (-h - root) / a, Math.min(bottom, top));
  return enter <= Math.min(1, (-h + root) / a, Math.max(bottom, top))
    ? enter
    : Infinity;
}

export class Spray {
  constructor(private readonly edition: Edition) {}
  packets: Packet[] = [];
  contacts: Contact[] = [];
  private nextSound = 0;
  private serial = 0;
  // Both outlets feed low jets. Each drop keeps its release bearing as
  // the pig rotates, so the trailing arcs are also the actual hit paths.
  sweep(b: Boss, now: number) {
    for (const rear of [false, true]) {
      const m = outlet(b, rear);
      const a = b.face + (rear ? Math.PI : 0);
      const x = Math.sin(a),
        z = Math.cos(a);
      const pulse = Math.sin(sprayTime(b) * (rear ? 26 : 17));
      const r = rear ? 0.32 + 0.05 * pulse : 0.34 + 0.1 * pulse;
      const skim = Math.min(
        finale.reach - Math.hypot(m.x - b.x, m.z - b.z),
        (width - Math.sign(x) * m.x) / Math.abs(x),
        (depth - Math.sign(z) * m.z) / Math.abs(z),
      );
      if (skim <= 0) continue;
      const speed = rear ? 44.3 : 40;
      this.packets.push({
        ...m,
        rear,
        owner: b.i,
        born: now,
        seed: this.serial++,
        distance: 0,
        skim,
        r,
        vx: speed * x,
        vz: speed * z,
        vy: (skimHeight - m.y) / 0.05,
      });
    }
  }
  // Three distinct heaves. Aim is sampled once at release, never in flight.
  emit(b: Boss, previous: number, now: number, teamAngle?: number) {
    const rear = b.act === "Rear blast",
      hz = rear ? 60 : 30;
    const index = Math.floor(b.time * hz + 1e-6);
    if (index === Math.floor(previous * hz + 1e-6) || index > hz) return;
    const phase = index % 11;
    if (!rear && phase >= 9) return;
    const origin = outlet(b);
    const pulse = rear
      ? pressure(b.time)
      : Math.sin((Math.PI * (phase + 0.5)) / 9);
    // A waning jet sputters before the last heavy drops leave the outlet.
    if (rear && pulse < 0.29 && index % 5 !== 0 && index % 5 !== 1) return;
    const k = index + 17 * b.i;
    const spread =
      (rear ? 0.022 + 0.095 * (1 - pulse) : 0.046) *
        Math.sin(k * (rear ? 0.34 : 0.73)) +
      0.009 * Math.sin(k * 3.1);
    const angle =
      teamAngle === undefined ? b.angle + spread : teamAngle + spread * 0.4;
    const target = clamp(
      Math.hypot(b.aim.x - origin.x, b.aim.z - origin.z),
      1,
      30,
    );
    const speed =
      teamAngle !== undefined
        ? rear
          ? 26 + 5 * pulse
          : 24 + 4 * pulse
        : rear
          ? 2.3 + 42 * pulse
          : Math.min(22, 14 + target * 0.32) +
            4 * pulse +
            0.65 * Math.cos(k * 1.35);
    // Keep the rear nozzle's pitch fixed as pressure falls. Aiming again at
    // lower speed would lift the tail back up and artificially preserve range.
    const flight = target / (rear ? 44.3 : speed);
    const launch = clamp(
      (1.22 - origin.y) / flight + gravity * flight * 0.5,
      rear ? -23 : -15,
      7.6,
    );
    // In the lineup, aim at face height instead of the player's waist.
    const vy =
      teamAngle !== undefined
        ? 2.15 + 0.3 * Math.sin(k)
        : Math.min(
            (gravity * 16) / speed - (origin.y * speed) / 32,
            rear
              ? (launch * speed) / 44.3 -
                  3.4 * (1 - pulse) +
                  0.52 * Math.sin(k * 0.39)
              : launch + 0.74 * Math.sin(k * 0.88),
          );
    // Keep the first heave on target. Reduce horizontal speed after aiming
    // so the next two fall short instead of arcing back to the same spot.
    const horizontal =
      this.edition === "classic" && !rear && teamAngle === undefined
        ? speed * (1 - 0.35 * Math.floor(index / 11))
        : speed;
    this.packets.push({
      ...origin,
      rear,
      owner: b.i,
      born: now,
      seed: this.serial++,
      distance: 0,
      vx: horizontal * Math.sin(angle),
      vz: horizontal * Math.cos(angle),
      vy,
      r: rear
        ? 0.09 + 0.205 * pulse + 0.052 * Math.sin(k * 0.75)
        : 0.165 + 0.265 * pulse + 0.025 * Math.sin(k),
    });
  }
  // Sample the packets at the time the player would reach an escape point.
  threatens(p: Pt, after: number) {
    return this.packets.some((q) => {
      const dx = q.vx * after,
        dz = q.vz * after,
        d = Math.hypot(dx, dz);
      if (d === 0 || q.distance + d > 32) return false;
      const height = q.y + q.vy * after - gravity * after * after * 0.5;
      return (
        height > 0 &&
        height < 2.03 + q.r &&
        Math.hypot(p.x - q.x - dx, p.z - q.z - dz) < 0.98 + q.r &&
        coverFor(this.edition).wall(q, dx / d, dz / d, 90, q.r * 0.65) > d
      );
    });
  }
  clear() {
    this.packets.length = this.contacts.length = 0;
  }
  advance(
    dt: number,
    now: number,
    p: Point,
    hit: (rear: boolean, sweep: boolean) => void,
    splash: (q: Packet, surface: "ground" | "barn", audible: boolean) => void,
    catchDrop?: (
      q: Packet,
      dx: number,
      dy: number,
      dz: number,
      now: number,
    ) => boolean,
  ) {
    // A later splash can dry before an earlier rear impact.
    let kept = 0;
    for (const q of this.contacts)
      if (now - q.time < q.life - 1e-8) this.contacts[kept++] = q;
    this.contacts.length = kept;
    for (let i = this.packets.length - 1; i >= 0; i--) {
      const q = this.packets[i];
      // The sweep pours down before spreading across the dirt. Only the
      // low, outward part can hit, even at point-blank range.
      const pouring = q.skim !== undefined && q.y > skimHeight + 1e-8;
      const travel = pouring ? dt * (q.rear ? 0.12 : 0.55) : dt;
      const dx = q.vx * travel,
        dz = q.vz * travel,
        dy =
          q.skim === undefined
            ? (q.vy - gravity * dt * 0.5) * dt
            : Math.max(skimHeight - q.y, q.vy * dt);
      if (catchDrop?.(q, dx, dy, dz, now)) {
        this.packets.splice(i, 1);
        continue;
      }
      const length = Math.hypot(dx, dz);
      // Peak height stays below the lowest eave even on the longest shot.
      const building =
        coverFor(this.edition).wall(
          q,
          dx / length,
          dz / length,
          90,
          q.r * 0.65,
        ) / length;
      const floor =
        q.skim !== undefined
          ? (q.skim - q.distance) / length
          : dy < 0
            ? (q.y - 0.045) / -dy
            : Infinity;
      const player = pouring ? Infinity : intercept(q, p, dx, dy, dz);
      const stop = Math.min(floor, building, player);
      const fraction = Math.min(stop, 1);
      q.x += dx * fraction;
      q.z += dz * fraction;
      q.y += dy * fraction;
      if (q.skim === undefined) q.vy -= gravity * dt;
      else if (q.y <= skimHeight + 1e-8) q.vy = 0;
      q.distance += length * fraction;
      if (stop <= 1) {
        const kind =
          building === stop ? "barn" : floor === stop ? "ground" : "player";
        // The team lineup catches drops on the other pigs and has no yard.
        const linger =
          this.edition === "classic" &&
          !catchDrop &&
          q.rear &&
          kind === "ground";
        this.contacts.push({
          kind,
          rear: q.rear,
          sweep: q.skim !== undefined,
          life: linger ? droppingsLife : splashLife,
          x: q.x,
          y: q.y,
          z: q.z,
          r: q.r,
          angle: Math.atan2(dx, dz),
          seed: q.seed,
          time: now,
        });
        if (kind === "player") {
          hit(q.rear, q.skim !== undefined);
          if (!this.packets.length) return;
        } else {
          // Throttle the sound, never the ground impacts.
          const audible = now >= this.nextSound;
          if (audible) this.nextSound = now + 0.115;
          splash(q, kind, audible);
        }
      }
      if (stop <= 1 || q.distance >= 32) this.packets.splice(i, 1);
    }
  }
}
