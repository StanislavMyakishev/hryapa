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
  fall: 1.25,
  boot: 0.25,
  buried: 0.4,
  ready: 7,
  rattle: 0.2,
  breakup: 1.6,
  symbol: 0.42,
  minigun: 7,
  disco: 8,
  stageOffset: 5.3,
  jackpot: 8,
  shot: 4 / 60,
  minigunDamage: 1,
  turretDamage: 2,
  burst: 0.48,
  turretHeight: 5.15,
  playerClearance: 1.94,
  pigClearance: 5.5,
} as const;

export type Prize = "minigun" | "disco" | "jackpot";
export type Drop = Pt & {
  yaw: number;
  tilt: number;
  age: number;
  breakAge?: number;
};
type View = Pt & { yaw: number; y: number; pitch: number };

export function discoPosition(p: Pt, yaw: number) {
  return {
    x: p.x - skyRules.stageOffset * Math.sin(yaw),
    z: p.z - skyRules.stageOffset * Math.cos(yaw),
  };
}

// Minimum clearance along the straight approach, including both endpoints.
export function approachDistance(a: Pt, b: Pt, obstacle: Pt) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const x = obstacle.x - a.x,
    z = obstacle.z - a.z;
  const t = Math.min(1, Math.max(0, (x * dx + z * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - dx * t, z - dz * t);
}

// Try both sides of the reticle. If both sectors are blocked, wait for
// the view to change before whistling. The flight never tracks the player.
export function landing(
  p: View,
  random: () => number,
  unsafe: (point: Pt) => boolean,
) {
  const first = random() < 0.5 ? 1 : -1;
  const degree = Math.PI / 180;
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? -first : first;
    const yaw = -p.yaw + side * (22 + random() * 13) * degree;
    const radius = 14 + random() * 4;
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
    let clear = true;
    for (let d = 0.25; d < radius; d += 0.25) {
      if (
        overTrough(
          { x: p.x - Math.sin(yaw) * d, z: p.z - Math.cos(yaw) * d },
          0.38,
        )
      ) {
        clear = false;
        break;
      }
    }
    if (clear) {
      const tilt = side * (8 + 4 * random()) * degree;
      return { ...point, yaw, tilt, age: -skyRules.fall };
    }
  }
}

// Check the whole casing for cover. Only the front plane can stop a reel.
export function faceHit(drop: Drop, p: View) {
  const s = Math.sin(drop.yaw),
    c = Math.cos(drop.yaw);
  const x = p.x - drop.x,
    z = p.z - drop.z;
  // Undo the yaw, burial and roll of the cabinet before the slab test.
  const horizontal = x * c - z * s,
    vertical = 1.85 + p.y + skyRules.buried;
  const ct = Math.cos(drop.tilt),
    st = Math.sin(drop.tilt);
  const u = horizontal * ct + vertical * st,
    v = x * s + z * c,
    y = vertical * ct - horizontal * st;
  const dx = Math.sin(p.yaw + drop.yaw),
    rise = Math.tan(p.pitch);
  const du = dx * ct + rise * st || 1e-10;
  const dv = -Math.cos(p.yaw + drop.yaw) || 1e-10;
  const dy = rise * ct - dx * st || 1e-10;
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
    game.damage(victim, skyRules.turretDamage);
  }
}
