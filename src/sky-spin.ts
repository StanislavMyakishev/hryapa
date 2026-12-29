import type { Game } from "./sim";
import {
  blocked,
  distance,
  depth,
  width,
  inside,
  overTrough,
  type Pt,
} from "./yard";

export const skyRules = {
  fall: 1.15,
  ready: 7,
  sink: 0.6,
  symbol: 0.42,
  minigun: 7,
  disco: 8,
  stageOffset: 5.3,
  jackpot: 8,
  shot: 4 / 60,
  burst: 0.48,
  turretHeight: 5.15,
  playerClearance: 1.94,
  pigClearance: 5.5,
} as const;

export type Prize = "minigun" | "disco" | "jackpot";
export type Drop = Pt & { yaw: number; age: number; sink?: number };
type View = Pt & { yaw: number; y: number; pitch: number };

export function discoPosition(p: Pt, yaw: number) {
  return {
    x: p.x - skyRules.stageOffset * Math.sin(yaw),
    z: p.z - skyRules.stageOffset * Math.cos(yaw),
  };
}

// Prefer an open approach just to one side of the player's sight line.
// Check both the landing site and the walk from the player to the lever.
export function landing(
  p: View,
  random: () => number,
  unsafe: (point: Pt) => boolean,
) {
  const sign = random() < 0.5 ? 1 : -1;
  // Sprinting straight at the shadow must leave room for the landing.
  const radius = 12.5 + random() * 2;
  for (const turn of [
    0.35,
    -0.35,
    0,
    0.8,
    -0.8,
    1.3,
    -1.3,
    1.9,
    -1.9,
    2.5,
    -2.5,
    Math.PI,
  ]) {
    const yaw = -p.yaw + sign * turn;
    const point = {
      x: p.x - Math.sin(yaw) * radius,
      z: p.z - Math.cos(yaw) * radius,
    };
    if (
      Math.abs(point.x) > width - 3 ||
      Math.abs(point.z) > depth - 3 ||
      inside(point, 2.5) ||
      inside(discoPosition(point, yaw), 1.5) ||
      overTrough(point, 2) ||
      blocked(p, point, 0.38) ||
      unsafe(point)
    )
      continue;
    return { ...point, yaw, age: -skyRules.fall };
  }
}

// Check the whole casing for cover. Only the front plane can stop a reel.
export function faceHit(drop: Drop, p: View) {
  const s = Math.sin(drop.yaw),
    c = Math.cos(drop.yaw);
  const x = p.x - drop.x,
    z = p.z - drop.z;
  const u = x * c - z * s,
    v = x * s + z * c,
    y = 1.85 + p.y;
  const du = Math.sin(p.yaw + drop.yaw) || 1e-10;
  const dv = -Math.cos(p.yaw + drop.yaw) || 1e-10;
  const dy = Math.tan(p.pitch) || 1e-10;
  const left = (-1.23 - u) / du,
    right = (1.23 - u) / du;
  const back = (-1.02 - v) / dv,
    front = (0.83 - v) / dv;
  const floor = -y / dy,
    top = (4.02 - y) / dy;
  const d = Math.max(
    Math.min(left, right),
    Math.min(back, front),
    Math.min(floor, top),
  );
  if (
    d <= 0 ||
    d >
      Math.min(
        Math.max(left, right),
        Math.max(back, front),
        Math.max(floor, top),
      )
  )
    return;
  return {
    d,
    reel:
      d === front &&
      Math.abs(u + d * du - 0.595) <= 0.35 &&
      Math.abs(y + d * dy - 2.108) <= 0.5,
  };
}

export class Jackpot {
  cooldown = 0;
  target?: Pt & { y: number };

  tick(game: Game, drop: Drop, dt: number) {
    this.cooldown -= dt;
    if (this.cooldown > 1e-8) return;
    this.target = undefined;
    let closest = Infinity,
      victim;
    for (const pig of game.bs) {
      if (pig.dead || pig.act === "Finish" || game.bulletproof(pig)) continue;
      const d = distance(pig, drop);
      if (d >= closest || blocked(pig, drop)) continue;
      closest = d;
      victim = pig;
    }
    if (!victim) return;
    this.cooldown = 0.1;
    this.target = { x: victim.x, y: 3.37 + victim.lift, z: victim.z };
    game.slotSound("turret");
    game.damage(victim, 4);
  }
}
