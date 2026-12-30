import type { Edition } from "./edition";
import {
  type Pt,
  acidPath,
  barnBlocked,
  bossSpawns,
  inside,
  width,
  depth,
  wall,
} from "./yard";
import { rollPose } from "./combat/roll";
import { cannonMouth, spinEnd } from "./combat/finale";

export const range = 14;
export const gravity = 22;
export const slam = { radius: 7, leap: 9 };
export const jumpMotion = { rise: 14.5, air: 2.38, crouch: 0.56 };
export const waveSpeed = 15;
export const pullReach = 26;
export const waveLags = (level: number) => (level ? [0, 1.1] : [0]);
export function landingKick(age: number, distance: number) {
  if (age < 0 || age >= 0.62) return 0;
  return (0.26 * (1 - age / 0.62) ** 2) / (1 + (distance / 17) ** 2);
}
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export { distance as dist } from "./yard";
export const clamp = (n: number, a: number, b: number) =>
  Math.max(a, Math.min(b, n));
export const names = ["Nastya", "Stas", "Dilyara"];
export const hues = [0xffad48, 0xff4444, 0xc0fa40];
export const specials = ["Shockwave", "Laser eyes", "Acid rain"];
export const player = () => ({
  x: 0,
  z: 28,
  y: 0,
  vy: 0,
  yaw: 0,
  pitch: 0.178,
  hp: 100,
  ammo: 6,
  cd: 0,
  reload: 0,
  ifr: 0,
});
export const controls = () => ({
  x: 0,
  z: 0,
  fire: false,
  firePressed: false,
  sprint: false,
  smoke: false,
  jump: false,
  reload: false,
});
export type Action =
  | "Finale"
  | "Charge"
  | "Watch"
  | "Brake"
  | "Dazed"
  | "Spin"
  | "Roll"
  | "Blast"
  | "Rear blast"
  | "Idle"
  | "Spray"
  | "Slam"
  | "Triple spray"
  | "Shockwave"
  | "Laser eyes"
  | "Acid rain"
  | "Finish";
export const bossHealth = 160;
export function boss(i: number, edition: Edition = "classic") {
  return {
    i,
    ...bossSpawns[i],
    hp: bossHealth,
    armor: edition === "winter" ? 3 : 0,
    gaspAt: -Infinity,
    chokeAt: -Infinity,
    face: 0,
    act: "Idle" as Action,
    time: 0,
    wait: 2 + i * 0.9,
    turn: i === 0 ? 0 : 1,
    angle: 0,
    aim: { x: 0, z: 0 },
    flash: 0,
    speed: 0,
    yawSpeed: 0,
    jumps: 0,
    jumpDelay: 6 + i * 3,
    takeoff: { x: 0, z: 0 },
    landing: { x: 0, z: 0 },
    paths: [] as ReturnType<typeof acidPath>[],
    from: 0,
    stride: 0,
    closeTime: 0,
    nextSpin: 0,
    crushed: false,
    rolls: 0,
    rollTurns: 1,
    dead: 0,
    level: 0,
    lift: 0,
  };
}
export type Boss = ReturnType<typeof boss>;
export const throatDuration = 1;
export const throatDamage = 30;
export const throatRadius = 0.49;
export function catchingBreath(b: Boss, t: number) {
  return t >= b.gaspAt && t - b.gaspAt < throatDuration - 1e-8;
}
export function throatOpen(b: Boss, t: number) {
  return !b.dead && b.chokeAt < b.gaspAt && catchingBreath(b, t);
}
export const zone = (b: Boss) => {
  if (b.act === "Finale" && b.time >= spinEnd - 1e-8) return cannonMouth(b);
  const finish = b.act === "Finish",
    back = b.act === "Rear blast",
    pose = rollPose(b),
    r = pose.angle + pose.lag;
  return {
    ...offset(
      offset(b, b.face, back ? -4.86 : finish ? 4.35 : 4.12),
      b.face + Math.PI / 2,
      pose.side + (b.i === 1 ? 0.76 : 0.59) * Math.sin(r),
    ),
    y:
      b.lift +
      3.37 -
      pose.drop -
      (finish ? 0.12 : back ? 0.25 : (b.i === 1 ? 0.76 : 0.59) * Math.cos(r)),
  };
};
export const offset = (o: Pt, a: number, d: number) => ({
  x: o.x + Math.sin(a) * d,
  z: o.z + Math.cos(a) * d,
});
export function move(
  o: Pt,
  dx: number,
  dz: number,
  r: number,
  exploring?: Edition,
  obstacle?: (p: Pt) => boolean,
) {
  const ok = () =>
    !(exploring ? barnBlocked(o, r, exploring) : inside(o, r)) &&
    !obstacle?.(o);
  const x = o.x,
    z = o.z;
  o.x = clamp(x + dx, -width + r, width - r);
  if (!ok()) o.x = x;
  o.z = clamp(z + dz, -depth + r, depth - r);
  if (!ok()) o.z = z;
}
export function beam(b: Boss, side: number) {
  const sweep = b.level ? 1.7 : 1.18;
  const a =
    b.angle + (clamp(b.time / (b.level ? 1.32 : 1.7), 0, 1) - 0.5) * sweep;
  const o = offset(offset(b, b.face, 4.02), b.face + Math.PI / 2, side * 0.61);
  const len = wall(o, Math.sin(a), Math.cos(a), 48);
  return { o, a, len, end: offset(o, a, len) };
}
