import { Gait } from "./gait";
import { Handheld } from "./handheld";
import { Runner, walkSpeed } from "./runner";
import { Defeat } from "./defeat";
import { CylinderReload, nutcrackerReload, type ReloadRequest } from "./reload";
import { Corrida, corrida } from "./corrida";
import { classicRevolverDamage, Duel, duelOutro } from "./duel";
import { cannonMouth, Finale, finale, spinEnd, type Apple } from "./finale";
import { closeSpinner, escapeLane, spin, spinPose } from "./spin";
import { Night } from "./night";
import { Cigarette } from "./cigarette";
import { Feeding, feedingTiming } from "./feeding";
export { feedingTiming } from "./feeding";
import { rollPose, rollTime, blast } from "./roll";
export { rollTime } from "./roll";
import { Spray, spraying, type Packet } from "./spray";
import { HogSlots, type SlotEmitter } from "./slots";
import { approachDistance, skyRules } from "./sky-spin";
import type { Edition } from "./edition";
import { Departure, rideTiming } from "./departure";
import {
  type Pt,
  barnBlocked,
  local,
  barn,
  bossSpawns,
  pigBeds,
  trough,
  slideTrough,
  overTrough,
  photoSpot,
  world,
  width,
  depth,
  inside,
  wall,
  blocked,
  waypoint,
  acidPath,
} from "./yard";
export { type Pt, wall, width, depth } from "./yard";
export const range = 14;
export const reveal = { start: 0.4, open: 2.65, end: 4.3 };
export const keepDuration = 3.8;
const gravity = 22;
const photo = world(photoSpot.x, photoSpot.z);
const attackWindup = 1.18;
const slam = { radius: 7, leap: 9 };
const vomit = { life: 8, radius: 1.2, damage: 4, interval: 1 };
type Pool = Pt & {
  kind: "acid" | "vomit";
  radius: number;
  life: number;
  owner: number;
};
export const jumpMotion = { rise: 14.5, air: 2.38, crouch: 0.56 };
export const waveSpeed = 15;
export const pullReach = 26;
export const waveLags = (level: number) => (level ? [0, 1.1] : [0]);
export function landingKick(age: number, distance: number) {
  if (age < 0 || age >= 0.62) return 0;
  return (0.26 * (1 - age / 0.62) ** 2) / (1 + (distance / 17) ** 2);
}
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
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
function catchingBreath(b: Boss, t: number) {
  return t >= b.gaspAt && t - b.gaspAt < throatDuration - 1e-8;
}
export function throatOpen(b: Boss, t: number) {
  return !b.dead && b.chokeAt < b.gaspAt && catchingBreath(b, t);
}

// The snout sphere covers ordinary hits too. Only a front-facing shot
// through the plate earns a critical, with a little room for jaw travel.
function hitsThroat(
  face: number,
  mouth: Pt & { y: number },
  p: ReturnType<typeof player>,
  dx: number,
  dy: number,
  dz: number,
) {
  const s = Math.sin(face),
    c = Math.cos(face);
  const facing = -dx * s - dz * c;
  if (facing <= 0.32) return false;
  const depth = ((p.x - mouth.x) * s + (p.z - mouth.z) * c) / facing;
  const side =
    (p.x + dx * depth - mouth.x) * c - (p.z + dz * depth - mouth.z) * s;
  const height = 1.85 + p.y + dy * depth - mouth.y;
  return (
    depth > 0 &&
    (side / (throatRadius + 0.08)) ** 2 +
      (height / (throatRadius + 0.11)) ** 2 <=
      1
  );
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
export class Game {
  hand = new Handheld();
  readonly runner = new Runner();
  readonly gait = new Gait();
  night?: Night;
  spray: Spray;
  constructor(readonly edition: Edition = "classic") {
    this.slots = new HogSlots(Math.random, edition === "classic");
    this.spray = new Spray(edition);
    this.bs = [0, 1, 2].map((i) => boss(i, edition));
    if (edition === "winter") {
      this.night = new Night();
      // Keep weapon ammo, coin progress and winter health visible by default.
      this.hand.mount.minimal = false;
    }
  }
  travel(o: Pt, x: number, z: number, r: number, dt: number) {
    const intro = this.feeding;
    const fromX = o.x,
      fromZ = o.z;
    if (intro) move(o, x, z, r, this.edition, (p) => intro.blocks(p, this.bs));
    else if (this.phase === "explore") move(o, x, z, r, this.edition);
    else if (this.night && dt > 0) this.night.motion(o, x, z, dt, r);
    else if (this.slots.drop) {
      // A shove can put the player inside the footprint during the flight.
      // Always allow movement out of an overlap.
      const drop = this.slots.drop,
        gap = dist(o, drop);
      move(
        o,
        x,
        z,
        r,
        undefined,
        (p) => this.slots.blocks(p, o !== this.p) && dist(p, drop) < gap,
      );
    } else move(o, x, z, r);
    if (o !== this.p || this.night || this.p.y >= trough.height) return;
    const slid = slideTrough(fromX, fromZ, o, r);
    if (slid && intro?.blocks(o, this.bs)) {
      o.x = fromX;
      o.z = fromZ;
    }
  }
  slots: HogSlots;
  slotSound: SlotEmitter = () => {};
  powerShot: (Pt & { y: number; hit: boolean }) | null = null;
  p = player();
  bs: Boss[];
  input = controls();
  shotsFired = 0;
  loading?: CylinderReload;
  private firing = false;
  t = 0;
  outro = 0;
  phase:
    | "feeding"
    | "fight"
    | "won"
    | "lost"
    | "reveal"
    | "explore"
    | "photo"
    | "keep"
    | "ride"
    | "complete" = "fight";
  barnTime = 0;
  photoTaken = false;
  keepTime = 0;
  ride: Departure | null = null;
  litAt = -Infinity;
  wetAt = -Infinity;
  cigarette?: Cigarette;
  smoke() {
    if (this.duel) return;
    const available = this.feeding
      ? this.canMove
      : this.phase === "fight" && this.drawTime >= feedingTiming.draw;
    if (!available || this.t - this.wetAt < 0.6) return;
    if (
      this.slots.spin ||
      this.slots.result?.type === "heal" ||
      this.slots.prize === "minigun"
    )
      return;
    if (this.cigarette) return this.cigarette.draw();
    this.cigarette = new Cigarette(!!this.night);
    this.litAt = this.t;
  }
  private advanceCigarette(dt: number, distance: number) {
    const cigarette = this.cigarette;
    if (!cigarette) return;
    if (!cigarette.released && !Number.isFinite(this.litAt)) {
      if (this.t - this.wetAt >= 0.6) this.cigarette = undefined;
      return;
    }
    // At full walking speed the ember burns twice as fast. A blocked
    // step or a turn in place adds no airflow.
    cigarette.smoulder(dt + Math.min(dt, distance / walkSpeed));
    const done = cigarette.tick(dt, this.input.smoke, this.event);
    if (cigarette.released && Number.isFinite(this.litAt)) {
      this.litAt = -Infinity;
      this.night?.flick(this);
    }
    if (done) this.cigarette = undefined;
  }
  impact: { time: number; distance: number } | null = null;
  trio = 3.9;
  opening = true;
  scheduledJumps = 0;
  nextJump = 8;
  nextRoll = 7.25;
  corrida?: Corrida;
  nextCorrida = Infinity;
  finale?: Finale;
  duel?: Duel;
  victoryDuel?: Duel;
  defeat?: Defeat;
  fallenRevolver?: Pt;
  nextFinale = Infinity;
  private shove?: { x: number; z: number; age: number };
  next = 0;
  pools: Pool[] = [];
  private nextBurn = 0;
  event: (
    name: string,
    x?: number,
    y?: number,
    z?: number,
    id?: number,
  ) => void = () => {};
  feeding?: Feeding;
  private drawAt = -Infinity;
  get drawTime() {
    return this.feeding ? -Infinity : this.t - this.drawAt;
  }
  beginFeeding(start: "car" | "farm" = "farm") {
    if (this.night || this.phase !== "fight" || this.t > 0) return;
    this.phase = "feeding";
    this.feeding = new Feeding(start);
    for (const pig of this.bs) Object.assign(pig, pigBeds[pig.i]);
    Object.assign(this.p, { x: 6, z: 29, yaw: 0.1, pitch: 0 });
  }
  get canTakeApples() {
    return this.feeding?.canTake(this.p) ?? false;
  }
  takeApples() {
    if (!this.feeding || !this.canTakeApples) return false;
    this.feeding.stage = "carry";
    this.feeding.age = 0;
    this.event("apples");
    return true;
  }
  get feedTarget() {
    return this.feeding?.nearest(this) ?? -1;
  }
  startAmbush() {
    if (
      this.night ||
      Number.isFinite(this.drawAt) ||
      this.t > 0 ||
      (this.feeding && this.feeding.stage !== "wake")
    )
      return;
    const pig = this.bs[this.feeding?.target ?? 1];
    this.phase = "fight";
    this.feeding = undefined;
    // Keep held movement and a draw in progress, but discard queued actions.
    const { x, z, smoke, sprint } = this.input;
    this.input = { ...controls(), x, z, smoke, sprint };
    this.opening = false;
    this.drawAt = feedingTiming.windup;
    pig.face = Math.atan2(this.p.x - pig.x, this.p.z - pig.z) + Math.PI;
    this.start(pig, "Rear blast");
    pig.time = -feedingTiming.windup;
  }
  trySpin() {
    return (
      !this.duel &&
      this.phase === "fight" &&
      this.slots.start(this.p, this.slotSound)
    );
  }
  get canMove() {
    return (
      this.phase === "fight" ||
      this.phase === "explore" ||
      (this.phase === "feeding" &&
        !this.feeding?.arrival &&
        this.feeding?.stage !== "wake")
    );
  }
  get afterFight() {
    return (
      this.phase !== "feeding" &&
      this.phase !== "fight" &&
      this.phase !== "won" &&
      this.phase !== "lost"
    );
  }
  private inReach(target: Pt, range: number) {
    const p = this.p;
    if (this.phase !== "explore" || p.y || dist(p, target) > range)
      return false;
    // Allow mounting from the side, but never offer an action behind the player.
    return (
      (target.x - p.x) * Math.sin(p.yaw) - (target.z - p.z) * Math.cos(p.yaw) >=
      -0.05
    );
  }
  get canTakePhoto() {
    return !this.photoTaken && this.inReach(photo, 2.15);
  }
  takePhoto() {
    if (!this.canTakePhoto) return false;
    this.photoTaken = true;
    this.phase = "photo";
    this.input = controls();
    this.event("photo");
    return true;
  }
  keepPhoto() {
    if (this.phase !== "photo") return;
    this.phase = "keep";
    this.event("keep");
  }
  get canRide() {
    return !this.canTakePhoto && this.inReach(barn, 3.25);
  }
  tryRide() {
    if (!this.canRide) return false;
    this.ride = new Departure(this.p);
    this.phase = "ride";
    this.input = controls();
    this.event("mount");
    return true;
  }
  bulletproof(b: Boss) {
    return this.finale?.boss === b && this.finale.bulletproof;
  }
  gasp(b: Boss) {
    if (this.night || b.dead) return;
    b.gaspAt = this.t;
    this.event("gasp", b.x, b.i, b.z);
  }
  private beginDuel(b: Boss) {
    b.gaspAt = b.chokeAt = -Infinity;
    // Even an overkill triggers the draw. Only a landed duel round can
    // remove the last point, including when a prize or an apple did the hit.
    b.hp = Math.max(1, b.hp);
    b.act = "Idle";
    b.time = b.yawSpeed = b.speed = b.lift = 0;
    this.shove = this.corrida = this.finale = undefined;
    this.nextFinale = Infinity;
    this.spray.clear();
    this.pools = [];
    this.p.y =
      this.p.y >= trough.height && overTrough(this.p, 0.38) ? trough.height : 0;
    this.p.vy = 0;
    if (this.slots.classic) {
      this.slots.clearDrop();
      this.slots.result = null;
    }
    this.loading = undefined;
    this.p.ammo = 6;
    this.p.cd = this.p.ifr = this.p.reload = this.slots.shield = 0;
    this.duel = new Duel(b);
    this.event("run for gun");
  }
  private defeatLast(b: Boss) {
    b.hp = 0;
    if (this.duel) this.fallenRevolver = { x: b.x, z: b.z };
    this.victoryDuel = this.duel;
    this.duel = undefined;
    b.dead = 0.001;
    const surprise = this.night?.stage === "trio";
    if (!surprise) {
      this.phase = "won";
    }
    this.spray.clear();
    this.pools = [];
    this.event("gib", b.x, 3 + b.lift, b.z, b.i);
    if (surprise) this.night!.finale(this);
    else this.event("win");
  }
  lastHit = { time: -Infinity, damage: 0 };
  confirmHit(damage: number) {
    // One blast can catch several pigs on the same tick.
    if (this.lastHit.time === this.t && this.lastHit.damage >= damage) return;
    this.lastHit.time = this.t;
    this.lastHit.damage = damage;
  }
  damage(
    b: Boss,
    n: number,
    weak = false,
    source: "direct" | "apple" | "indirect" = "direct",
  ) {
    if (b.dead || this.phase !== "fight" || this.duel) return;
    if (source !== "apple" && this.bulletproof(b)) return;
    if (this.night && b.act === "Finish") {
      if (weak && b.time >= 0) this.defeatLast(b);
      return;
    }
    if (!this.night && weak && source === "direct" && throatOpen(b, this.t)) {
      b.chokeAt = this.t;
      n *=
        this.slots.prize === "minigun"
          ? 2
          : throatDamage / classicRevolverDamage;
    } else if (this.night && weak) {
      if (!b.armor) n *= 2;
      else if (!--b.armor) this.event("break");
    }
    if (source === "direct" && n > 0) this.confirmHit(n);
    b.hp = Math.max(0, b.hp - n);
    b.flash = 0.1;
    if (b.hp > classicRevolverDamage) return;
    const rest = this.bs.filter((v) => !v.dead && v !== b);
    if (!rest.length && !this.night) return this.beginDuel(b);
    if (b.hp) return;
    if (!rest.length) {
      this.shove = undefined;
      this.finale = undefined;
      this.nextFinale = Infinity;
      // Only Winter has the red target before the blackout and Santa's defeat.
      b.act = "Finish";
      b.time = -0.55;
      b.lift = 0;
      this.p.ifr = 0.8;
      this.pools = [];
      this.event("finish");
      return;
    }
    b.dead = 0.001;
    this.corrida = undefined;
    // The reaction cut freezes combat after the ten impact frames.
    this.nextCorrida =
      !this.night && rest.length === 2 ? this.t + corrida.afterKill : Infinity;
    this.nextFinale =
      !this.night && rest.length === 1 ? this.t + finale.afterKill : Infinity;
    this.event("gib", b.x, 3 + b.lift, b.z, b.i);
    this.night?.drops.push({ x: b.x, z: b.z });
    b.act = "Idle";
    for (const v of rest) {
      v.gaspAt = v.chokeAt = -Infinity;
      v.level = 3 - rest.length;
      v.act = "Idle";
      v.closeTime = 0;
      v.lift = 0;
      v.wait = 1 + v.i * 0.3;
      v.turn = 1;
    }
    this.event("rage");
  }
  shot(preview = false) {
    if (
      this.duel &&
      (preview ||
        !this.duel.aiming ||
        this.duel.stage !== "shoot" ||
        !this.p.ammo ||
        this.p.cd > 1e-8)
    )
      return false;
    if (this.drawTime < feedingTiming.draw || (!preview && this.loading))
      return false;
    const m = this.hand.mount;
    const p =
      m.active(this) && !this.slots.spin
        ? {
            ...this.p,
            x: this.p.x + m.dx,
            y: this.p.y + m.dy,
            z: this.p.z + m.dz,
          }
        : this.p;
    const rapid = this.slots.prize === "minigun";
    const hand = this.hand.active(this) ? this.hand : undefined;
    // Keep the round in the cylinder while the muzzle is folded up against cover.
    if (hand && m.active(this) && m.body.fold > 0.01) return false;
    const yaw = p.yaw + (hand?.x ?? 0),
      pitch = p.pitch + (hand?.y ?? 0);
    const aim = hand ? { ...p, yaw, pitch } : p;
    if (this.night?.gun) return preview ? false : this.night.fire(this, aim);
    if (!preview) hand?.fired(this);
    if (!preview) {
      if (this.night) this.night.lastGun = 0;
      if (!rapid) this.p.ammo--;
      this.shotsFired++;
      this.p.cd = rapid ? skyRules.shot : 0.31;
      this.event("shot");
      if (this.duel) {
        this.p.cd = 0.78;
        this.duel.shoot();
        return;
      }
    }
    const dx = Math.sin(yaw),
      dz = -Math.cos(yaw),
      dy = Math.tan(pitch);
    const cabinet = this.slots.hit(aim);
    let near = Math.min(
        wall(p, dx, dz),
        dy < 0 ? -(1.85 + p.y) / dy : 80,
        cabinet?.d ?? Infinity,
      ),
      solid = near,
      victim: Boss | undefined,
      weak = false;
    const test = (q: Pt & { y: number }, r: number) => {
      const x = q.x - p.x,
        y = q.y - 1.85 - p.y,
        z = q.z - p.z,
        h = x * dx + y * dy + z * dz,
        k = 1 + dy * dy,
        D = h * h - k * (x * x + y * y + z * z - r * r);
      if (D < 0 || h <= 0) return Infinity;
      // Jumping at the snout can put the eye inside the target sphere.
      // A forward shot is already touching it at the start of the ray.
      return Math.max(Number.EPSILON, (h - Math.sqrt(D)) / k);
    };
    for (const b of this.bs) {
      if (b.dead) continue;
      // Intersect a rotated ellipsoid in the boss frame so high shots miss
      // above the new low back and side shots can reach the haunches.
      const bodyHit = () => {
        const s = Math.sin(b.face),
          c = Math.cos(b.face),
          pose = rollPose(b),
          cr = Math.cos(pose.angle),
          sr = Math.sin(pose.angle),
          cp = Math.cos(pose.pitch),
          sp = Math.sin(pose.pitch);
        const local = (x: number, y: number, z: number) => {
          const u = x * c - z * s;
          const forward = x * s + z * c;
          const vertical = y * cp - forward * sp;
          return [
            (u * cr + vertical * sr) / 2.24,
            (vertical * cr - u * sr) / 2.17,
            (forward * cp + y * sp) / 4.31,
          ];
        };
        const o = local(
            p.x - b.x + s * 0.12 * cp - pose.side * c,
            1.85 + p.y - (3.37 + b.lift - pose.drop) + 0.12 * sp,
            p.z - b.z + c * 0.12 * cp + pose.side * s,
          ),
          v = local(dx, dy, dz);
        const dot = (a: number[], b: number[]) =>
          a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        const h = dot(o, v),
          a = dot(v, v),
          d = h * h - a * (dot(o, o) - 1);
        return d < 0 ? Infinity : (-h - Math.sqrt(d)) / a;
      };
      const cheek = (side: number) => {
        const pose = rollPose(b),
          x = side * 2.54;
        return test(
          {
            ...offset(
              offset(b, b.face, 1.28),
              b.face + Math.PI / 2,
              pose.side + x * Math.cos(pose.angle) - 0.4 * Math.sin(pose.angle),
            ),
            y:
              b.lift +
              3.37 -
              pose.drop +
              x * Math.sin(pose.angle) +
              0.4 * Math.cos(pose.angle),
          },
          1.49,
        );
      };
      const body =
          this.night?.stage === "santa"
            ? Math.min(bodyHit(), cheek(-1), cheek(1))
            : bodyHit(),
        mouth = zone(b),
        spot = test(mouth, b.act === "Finish" ? 0.95 : 0.76);
      // A steep shot at an apple may cross the snout sphere. Only the
      // physical body and cover can hide a flying apple.
      if (body > 0) solid = Math.min(solid, body);
      const hit = Math.min(body, spot);
      if (hit > 0 && hit < near) {
        near = hit;
        victim = b;
        weak =
          spot <= body + 0.05 &&
          isFinite(spot) &&
          (!!this.night ||
            (throatOpen(b, this.t) &&
              hitsThroat(b.face, mouth, p, dx, dy, dz)));
      }
    }
    if (this.finale) {
      let apple: Apple | undefined;
      for (const a of this.finale.apples) {
        if (a.state !== "flying") continue;
        const hit = test(a, finale.radius);
        if (hit > 0 && hit < solid) {
          solid = hit;
          apple = a;
        }
      }
      if (apple) {
        const far = dist(this.p, apple) > range;
        if (preview) return far;
        this.powerShot =
          this.slots.power > 0
            ? { x: apple.x, y: apple.y, z: apple.z, hit: !far }
            : null;
        if (!far) this.finale.reflect(this, apple);
        else this.event("far", apple.x, apple.y, apple.z);
        return;
      }
    }
    if (cabinet?.reel && near === cabinet.d && this.slots.aiming) {
      if (!preview) this.slots.stopReel(p, this.slotSound);
      return false;
    }
    const prop = this.night?.target(aim, near);
    if (prop) {
      if (!preview) this.night!.break(this, prop);
      return false;
    }
    const far = victim && dist(this.p, victim) > range;
    if (preview) return far;
    const x = p.x + dx * near,
      y = 1.85 + p.y + dy * near,
      z = p.z + dz * near;
    const charged = this.slots.power > 0;
    if (victim && !far && this.bulletproof(victim)) {
      this.powerShot = charged ? { x, y, z, hit: false } : null;
      this.event("ricochet", x, y, z, victim.i);
      return;
    }
    this.powerShot = charged ? { x, y, z, hit: !!victim && !far } : null;
    if (!victim && near >= 80) return;
    this.event(
      far ? "far" : victim ? (weak ? "crit" : "hit") : "dust",
      x,
      y,
      z,
      victim?.i,
    );
    if (victim && !far) {
      const revolver = this.night ? 10 : classicRevolverDamage;
      this.damage(
        victim,
        rapid ? skyRules.minigunDamage : revolver * (charged ? 2 : 1),
        weak,
      );
    }
  }
  hurt(n: number, source = "ouch") {
    const p = this.p;
    if (p.ifr > 0 || this.phase !== "fight") return;
    const absorbed = Math.min(n, this.slots.shield);
    this.slots.shield -= absorbed;
    p.hp = Math.max(0, p.hp - (n - absorbed));
    p.ifr = 0.72;
    this.event(source);
    if (!p.hp) {
      this.phase = "lost";
      if (!this.night) this.defeat = new Defeat(this);
      this.duel = undefined;
      this.finale = undefined;
      this.spray.clear();
      this.pools = [];
      this.event("lose");
    }
  }
  start(b: Boss, act: Action, leap = false) {
    // Let a finished gulp settle through the next windup.
    if (catchingBreath(b, this.t)) b.gaspAt = b.chokeAt = -Infinity;
    b.act = act;
    if (act === "Spin") {
      b.crushed = false;
      b.yawSpeed = 0;
      b.nextSpin = this.t + spin.cooldown;
    }
    if (act === "Roll") {
      b.crushed = false;
      b.rolls++;
      b.rollTurns = this.night ? 1 : blast.turns;
      // Keep about ten seconds for other attacks after either roll ends.
      this.nextRoll = this.t + (this.night ? 12.5 : 16);
    }
    const jump = act === "Slam" || act === "Shockwave";
    b.time =
      act === "Blast"
        ? -blast.windup
        : act === "Spin"
          ? -spin.windup
          : jump
            ? -(jumpMotion.air + jumpMotion.crouch)
            : act === "Rear blast"
              ? -2.65
              : act === "Triple spray"
                ? -1.65
                : -attackWindup;
    b.angle = b.face + (act === "Rear blast" ? Math.PI : 0);
    b.from = b.face;
    b.speed = 0;
    b.aim = { x: this.p.x, z: this.p.z };
    if (jump) {
      this.nextJump = this.t + 7.5;
      b.jumps++;
      b.jumpDelay = 7 + b.i * 1.35;
      b.takeoff = { x: b.x, z: b.z };
      b.landing = b.takeoff;
      const d = dist(b, this.p),
        a = Math.atan2(this.p.x - b.x, this.p.z - b.z);
      if (
        leap &&
        d > slam.radius &&
        this.hasExit(b, act) &&
        // A distant pig can still close the gap without landing in hit range.
        ((!this.night && d > slam.leap + slam.radius) ||
          !this.pools.some((q) => q.kind === "acid")) &&
        !blocked(b, this.p)
      ) {
        const length = Math.min(slam.leap, d - 3);
        for (const skew of [0, 0.38, -0.38, 0.68, -0.68]) {
          const target = offset(b, a + skew, length);
          if (
            Math.abs(target.x) > width - 5 ||
            Math.abs(target.z) > depth - 5 ||
            this.slots.blocks(target, true) ||
            blocked(b, target, 4.7) ||
            inside(target, 4.7)
          )
            continue;
          if (
            this.bs.some(
              (o) =>
                o !== b &&
                !o.dead &&
                [0.25, 0.5, 0.75, 1].some(
                  (u) => dist(o, offset(b, a + skew, u * length)) < 6.45,
                ),
            )
          )
            continue;
          b.landing = target;
          break;
        }
      }
    }
    if (act === "Acid rain") this.aimAcid(b);
    this.event(act, b.x, b.i, b.z);
  }
  aimAcid(b: Boss) {
    const high = blocked(b, b.aim) || b.level > 0;
    b.paths = [-1, 0, 1].map((k) =>
      acidPath(b, offset(b.aim, b.face + Math.PI / 2, k * 4), high ? 14 : 6),
    );
  }
  private spill(q: Packet) {
    // The finale owns a single continuous flood outside its safe circle.
    if (
      this.night ||
      q.rear ||
      q.skim !== undefined ||
      Math.abs(q.x) >= width - 1e-8 ||
      Math.abs(q.z) >= depth - 1e-8
    )
      return;
    // A stream lands in clusters. Refresh the wet patch under each impact.
    const wet = this.pools.find((o) => o.kind === "vomit" && dist(o, q) < 0.8);
    if (wet) wet.life = vomit.life;
    else
      this.pools.push({
        kind: "vomit",
        x: q.x,
        z: q.z,
        owner: q.owner,
        radius: vomit.radius,
        life: vomit.life,
      });
  }
  // Sample reachable lanes before combining a special with lingering hazards.
  hasExit(b: Boss, act: Action) {
    const p = this.p;
    // Acid follows the player during windup. A patch that dries before
    // aim locks leaves the entire flight time available to cross it.
    const pools =
      act === "Acid rain"
        ? this.pools.filter((q) => q.kind === "acid" || q.life > attackWindup)
        : this.pools;
    for (let i = 0; i < 16; i++) {
      const yaw = (i * Math.PI) / 8;
      let safe = true;
      for (let j = 1; j <= 7; j++) {
        const q = offset(p, yaw, j);
        if (
          Math.abs(q.x) > width - 0.5 ||
          q.z > depth - 0.5 ||
          q.z < 0.5 - depth ||
          inside(q, 0.4) ||
          this.bs.some((o) => !o.dead && dist(o, q) < 3.45) ||
          pools.some(
            (o) => dist(o, q) < o.radius + 0.15 && dist(o, q) < dist(o, p),
          )
        ) {
          safe = false;
          break;
        }
        if (j >= 4) {
          if (this.spray.threatens(q, j / 8.8)) continue;
          const angle = Math.atan2(q.x - b.x, q.z - b.z);
          const behind = wall(b, Math.sin(angle), Math.cos(angle)) < dist(q, b);
          const delta = Math.atan2(p.x - b.x, p.z - b.z) - angle;
          if (
            !behind &&
            (act === "Spray" || act === "Rear blast") &&
            Math.abs(Math.sin(delta)) * dist(b, q) < 1.9
          )
            continue;
          if (act === "Laser eyes" && !behind && Math.sin(delta) > 0.28)
            continue;
          if (act === "Acid rain" && Math.abs(Math.cos(yaw - angle)) < 0.6)
            continue;
          if (pools.every((o) => dist(o, q) > o.radius + 0.3) && safe)
            return true;
        }
      }
    }
    return false;
  }
  private advanceTimers(dt: number, request?: ReloadRequest) {
    const p = this.p;
    p.ifr -= dt;
    p.cd -= dt;
    if (this.loading) {
      const load = this.loading;
      load.advance(dt, request);
      p.reload = load.remaining;
      if (p.ammo !== load.seated) {
        p.ammo = load.seated;
        this.event("seat round");
      }
      if (!p.reload) {
        this.loading = undefined;
        this.event("lock cylinder");
      }
    } else if (p.reload > 0) {
      p.reload = Math.max(0, p.reload - dt);
      if (!p.reload && this.night) this.night.barrels = 2;
    }
    const slots = this.slots;
    const rapid = slots.prize === "minigun";
    slots.tick(
      dt,
      p,
      this.slotSound,
      this.phase === "fight" && !this.duel,
      (point) =>
        this.bs.some(
          (b) =>
            !b.dead &&
            (dist(b, point) < skyRules.pigClearance ||
              approachDistance(p, point, b) < 3 ||
              ((b.act === "Slam" || b.act === "Shockwave") &&
                dist(b.landing, point) < skyRules.pigClearance)),
        ) ||
        this.pools.some(
          (pool) =>
            dist(pool, point) < pool.radius + 2 ||
            approachDistance(p, point, pool) < pool.radius + 0.38,
        ),
      !!this.duel ||
        !!this.corrida ||
        !!this.finale ||
        !!this.shove ||
        this.bs.some((b) => !b.dead && (b.act === "Roll" || b.act === "Blast")),
    );
    if ((slots.prize === "minigun") !== rapid) this.hand.equip();
    if (slots.prize === "minigun" && !rapid) {
      // Holster the cylinder with only the rounds already seated.
      this.loading = undefined;
      p.reload = 0;
      p.cd = 0.2;
    }
    if (slots.turret && slots.drop && slots.remaining <= skyRules.jackpot - 0.5)
      slots.turret.tick(this, slots.drop, dt);
  }
  // A sprint can beat the vortex early. As it builds, only the extra
  // speed directed away from the pig meets resistance. Keep that pressure
  // until the blast so waiting at the snout for the fuse cannot skip the pull.
  private sprintDrag(x: number, z: number) {
    for (const b of this.bs) {
      if (b.dead) continue;
      const pulling = b.act === "Roll" && b.time >= 0;
      const charging = b.act === "Blast" && b.time < 0;
      if (!pulling && !charging) continue;
      const p = this.p;
      const d = dist(b, p);
      if (!d || d >= pullReach || blocked(b, p)) continue;
      const away = ((p.x - b.x) * x + (p.z - b.z) * z) / d;
      const pressure = charging ? 1 : Math.min(1, b.time / blast.pullTime);
      const falloff = Math.min(1, (pullReach - d) / (pullReach - blast.radius));
      return Math.max(0, away) * pressure * falloff;
    }
    return 0;
  }
  private walk(dt: number) {
    const p = this.p,
      c = this.input,
      facing = p.yaw - (this.hand.mount.active(this) ? this.hand.lead : 0),
      s = Math.sin(facing),
      f = Math.cos(facing);
    const { x, y, z } = p;
    let speed = this.phase === "fight" && this.night?.freeze ? 4 : walkSpeed;
    if (this.phase !== "fight") {
      const pos = local(p);
      if (Math.abs(pos.x) < barn.w && Math.abs(pos.z) < barn.h + 1) speed = 3.9;
    }
    if (this.shove) {
      // Decelerate into the landing, returning steering continuously.
      const k = this.shove;
      const old = k.age / spin.flight;
      k.age = Math.min(spin.flight, k.age + dt);
      const u = k.age / spin.flight;
      const step = (1 - old) ** 2 - (1 - u) ** 2;
      this.travel(p, k.x * step, k.z * step, 0.38, dt);
      speed *= u * u;
      if (u >= 1) this.shove = undefined;
    }
    const grounded =
      p.y === 0 ||
      (!this.night && p.y === trough.height && overTrough(p, 0.38));
    const moveX = f * c.x + s * c.z,
      moveZ = s * c.x - f * c.z;
    const requested = this.runner.speed(
      this,
      dt,
      speed,
      grounded,
      moveX,
      moveZ,
    );
    const length = Math.max(1, Math.hypot(c.x, c.z));
    const drag =
      !this.night && requested > speed
        ? (requested - speed) * this.sprintDrag(moveX / length, moveZ / length)
        : 0;
    const stride = (requested - drag) * dt;
    const v = stride / length;
    const startX = p.x,
      startZ = p.z;
    this.travel(p, moveX * v, moveZ * v, 0.38, dt);
    const progress =
      ((p.x - startX) * moveX + (p.z - startZ) * moveZ) /
      Math.max(1e-8, stride * Math.hypot(c.x, c.z));
    this.runner.advance(this, dt, progress);
    const floor =
      !this.night && p.y >= trough.height && overTrough(p, 0.38)
        ? trough.height
        : 0;
    if (c.jump && p.y === floor) p.vy = 9;
    c.jump = false;
    p.vy -= gravity * dt;
    p.y = Math.max(floor, p.y + p.vy * dt);
    if (floor && p.y === floor) p.vy = 0;
    this.gait.tick(this, dt, p.x - x, p.z - z);
    return this.cigarette ? Math.hypot(p.x - x, p.y - y, p.z - z) : 0;
  }
  // Keep the explosion, reload and any paid spin moving after the last hit.
  // No input, pickups or AI run while the score clock is frozen.
  stepVictory(dt: number) {
    if (this.phase !== "won") return;
    this.outro += dt;
    for (const b of this.bs) b.dead += dt;
    this.advanceTimers(dt);
  }
  get victoryComplete() {
    return (
      this.phase === "won" &&
      this.outro >= (this.victoryDuel ? duelOutro : 2.8) - 1e-8 &&
      !this.loading &&
      !this.slots.spin &&
      this.slots.result?.type !== "heal"
    );
  }
  get gateOpening() {
    if (this.feeding) return this.feeding.gateOpening;
    const u = clamp(
      (this.barnTime - reveal.start) / (reveal.open - reveal.start),
      0,
      1,
    );
    return u * u * (3 - 2 * u);
  }
  step(dt: number) {
    if (this.phase === "lost") {
      this.defeat?.step(this, dt);
      return;
    }
    if (this.phase === "won") {
      this.stepVictory(dt);
      if (this.victoryComplete) {
        this.victoryDuel = undefined;
        this.phase = "reveal";
        this.event("barn");
      }
      return;
    }
    if (this.phase === "reveal") {
      this.barnTime += dt;
      if (this.barnTime >= reveal.end) this.phase = "explore";
      return;
    }
    if (this.phase === "keep") {
      this.keepTime = Math.min(keepDuration, this.keepTime + dt);
      if (this.keepTime >= keepDuration - 1e-8) this.phase = "explore";
      return;
    }
    if (this.phase === "ride" && this.ride) {
      const { opening } = this.ride;
      this.ride.step(dt, this.p);
      if (!opening && this.ride.opening) this.event("exit-gate");
      if (this.ride.time >= rideTiming.end) this.phase = "complete";
      return;
    }
    if (this.feeding) {
      const distance = this.canMove ? this.walk(dt) : 0;
      this.advanceCigarette(dt, distance);
      this.feeding.step(this, dt);
      return;
    }
    if (this.phase === "explore") {
      this.barnTime += dt;
      this.walk(dt);
      return;
    }
    if (this.phase !== "fight") return;
    // Keep the gun and both sets of bullets on the same slowed clock.
    if (this.duel?.teaching && !this.input.jump) dt *= 0.2;
    // The standoff has its own clock. Score only the playable exchange.
    if (!this.duel || this.duel.aiming) this.t += dt;
    this.pools = this.pools.filter((q) => (q.life -= dt) > 1e-8);
    this.night?.tick(this, dt);
    if (this.phase !== "fight") return;
    // The second kill may leave a pig already below the threshold.
    if (!this.duel && !this.night) {
      const last = this.bs.find(
        (b) => !b.dead && b.level === 2 && b.hp <= classicRevolverDamage,
      );
      if (last) this.beginDuel(last);
    }
    const distance = this.duel ? 0 : this.walk(dt);
    const p = this.p,
      c = this.input;
    const reloading = p.reload > 0;
    const pressed = c.firePressed || (c.fire && !this.firing);
    this.firing = c.fire;
    c.firePressed = false;
    this.advanceTimers(dt, c.reload ? "reload" : pressed ? "fire" : undefined);
    if (this.phase !== "fight") return; // A jackpot shot can end combat.
    this.advanceCigarette(dt, distance);
    this.hand.stepAim(this, dt);
    const duel = this.duel;
    if (duel) {
      c.reload = false;
      if (c.fire || pressed) this.shot();
      for (const b of this.bs) if (b.dead) b.dead += dt;
      if (duel.step(this, dt, pressed)) this.defeatLast(duel.boss);
      return;
    }
    const fire = this.hand.carry.trigger(this, pressed, reloading);
    if (this.slots.prize === "minigun") {
      if (fire && p.cd <= 1e-8) this.shot();
    } else if (this.slots.burst > 0) {
      p.cd = 0;
    } else if (!reloading) {
      if (
        this.night?.gun === 2
          ? this.night.barrels < 2 &&
            (c.reload || (!this.night.barrels && p.cd <= 0))
          : !this.night?.gun &&
            (c.reload || (!p.ammo && p.cd <= 0)) &&
            p.ammo < 6
      ) {
        if (this.night?.gun === 2) {
          p.reload = nutcrackerReload;
        } else {
          this.loading = new CylinderReload(p.ammo);
          p.reload = this.loading.duration;
        }
        this.event("load");
      } else if (fire && p.cd <= 0 && (p.ammo || this.night?.gun)) this.shot();
    }
    c.reload = false;
    if (this.phase !== "fight") return;
    if (this.duel) return;
    const beforeX = p.x,
      beforeZ = p.z;
    const live = this.bs.filter((b) => !b.dead);
    for (const b of live) {
      if (throatOpen(b, this.t - dt) && !throatOpen(b, this.t))
        this.event("gulp", b.x, b.i, b.z);
    }
    if (
      this.opening &&
      this.t >= 0.85 &&
      live.length === 3 &&
      live.every((b) => b.act === "Idle")
    ) {
      this.opening = false;
      this.start(this.bs[1], "Slam");
    }
    // Do not steal the recovery after spraying for a scheduled move.
    const ready = (b: Boss) => b.act === "Idle" && !catchingBreath(b, this.t);
    const due = live.length === 2 && this.t >= this.nextCorrida - 1e-8;
    // A distant patch can outlast the opening for the next phase.
    const clear =
      !this.shove &&
      !this.spray.packets.length &&
      !this.pools.some((q) => q.kind === "acid" || dist(q, p) < q.radius + 0.3);
    if (this.finale) {
      if (this.finale.step(this, dt)) this.finale = undefined;
      if (this.phase !== "fight" || this.duel) return;
    } else if (
      live.length === 1 &&
      this.t >= this.nextFinale - 1e-8 &&
      clear &&
      ready(live[0]) &&
      // Start within revolver range so the jets can catch a late retreat.
      dist(live[0], p) <= range &&
      !blocked(live[0], p)
    ) {
      this.finale = new Finale(this, live[0]);
      this.nextFinale = Infinity;
    } else if (this.corrida) {
      if (this.corrida.step(this, dt)) this.corrida = undefined;
    } else if (due && clear && live.every(ready)) {
      this.corrida = Corrida.begin(this, live);
      if (this.corrida) this.nextCorrida = this.t + corrida.cooldown;
    }
    // Preserve the first opening after a kill and let idle pigs reposition
    // when the player is behind cover. Resume normal attacks if still boxed in.
    const reserved =
      !!this.finale ||
      (live.length === 1 &&
        Number.isFinite(this.nextFinale) &&
        this.t < this.nextFinale + 2) ||
      !!this.corrida ||
      (live.length === 2 &&
        this.t >= this.nextCorrida - corrida.afterKill - 1e-8 &&
        this.t < this.nextCorrida + 2);
    // Reserve the next safe opening. Recheck distance and the escape lane
    // every tick so leaving the pig immediately releases its turn.
    const pendingSpin =
      !this.night && !reserved && closeSpinner(this, live, dt);
    const spinner =
      pendingSpin && !this.spray.packets.length && live.every(ready)
        ? pendingSpin
        : undefined;
    if (spinner) this.start(spinner, "Spin");
    const spinning = live.find((o) => o.act === "Spin");
    const clearing =
      spinning && spinning.time < spin.active
        ? spinning
        : live.find((o) => o.act === "Blast");
    this.trio -= dt;
    if (
      !pendingSpin &&
      live.length === 3 &&
      this.trio <= 0 &&
      live.every(ready)
    ) {
      for (const b of live) this.start(b, "Triple spray");
      this.trio = 17;
    }
    // Give suction a guaranteed turn when a clear, escapable lane opens.
    const roller =
      !reserved &&
      !pendingSpin &&
      this.t >= this.nextRoll &&
      !this.pools.some((q) => q.kind === "acid")
        ? live
            .filter(
              (o) =>
                !o.dead &&
                o.act !== "Finish" &&
                dist(o, p) < pullReach &&
                !blocked(o, p) &&
                this.hasExit(o, "Roll"),
            )
            .sort((a, b) => a.rolls - b.rolls || dist(a, p) - dist(b, p))[0]
        : undefined;
    if (roller && live.every(ready)) this.start(roller, "Roll");
    // Reserve a clear takeoff and landing for the least recent jumper.
    const jumper =
      !reserved &&
      !pendingSpin &&
      this.t >= this.nextJump &&
      (this.trio > 0 || live.length !== 3) &&
      live.every(ready)
        ? live
            .filter((o) => !blocked(o, p))
            .sort((a, b) => a.jumpDelay - b.jumpDelay)[0]
        : undefined;
    if (jumper)
      this.start(
        jumper,
        jumper.i === 0 ? "Shockwave" : "Slam",
        jumper.i !== 0 && this.scheduledJumps++ % 3 === 0,
      );
    for (const b of [...this.bs].sort((a, b) => a.wait - b.wait)) {
      b.flash -= dt;
      if (b === spinner) continue; // Show the entire windup before contact.
      if (b.dead) {
        b.dead += dt;
        continue;
      }
      const d = dist(b, p),
        a = Math.atan2(p.x - b.x, p.z - b.z);
      if (
        b.act === "Roll" &&
        b.time >= 0 &&
        b.time < (this.night ? rollTime : blast.pullTime) &&
        d < pullReach &&
        wall(b, Math.sin(a), Math.cos(a)) >= d
      ) {
        // A full retreat gains ground early. By the end suction wins
        // against walking speed, so a last-second sidestep is too late.
        const stop = this.night ? 4.8 : blast.pullStop;
        const pull =
          dt *
          (this.night
            ? 6.45 + 0.45 * b.level
            : blast.startSpeed +
              ((blast.endSpeed - blast.startSpeed) * b.time) / blast.pullTime);
        if (d > stop + pull) {
          this.travel(p, -pull * Math.sin(a), -pull * Math.cos(a), 0.38, 0);
        } else if (this.night && !b.crushed) {
          this.hurt(16);
          b.crushed = true;
        }
      }
      if (d < 4.8 && b.lift < 2.1 && !blocked(b, p))
        this.travel(
          p,
          Math.sin(a) * (4.8 - d),
          Math.cos(a) * (4.8 - d),
          0.38,
          0,
        );
      if (this.corrida || this.finale) continue;
      const hidden = blocked(b, p),
        goal = waypoint(b, p);
      const idle = b.act === "Idle" || b.act === "Finish",
        jump = b.act === "Shockwave" || b.act === "Slam";
      const rear = b.act === "Rear blast";
      const bearing = idle ? Math.atan2(goal.x - b.x, goal.z - b.z) : a;
      const delta = wrap(bearing + (rear ? Math.PI : 0) - b.face);
      const limit = idle ? 1.12 : b.time < 0 ? (rear ? 1.62 : 0.91) : 0.235;
      const canAim =
        idle ||
        (!hidden &&
          b.act !== "Roll" &&
          b.act !== "Blast" &&
          b.act !== "Spin" &&
          // The ambush is already aimed when control returns. Leave a dodge window.
          !(rear && this.drawTime <= 0) &&
          (!jump || b.time < -jumpMotion.air));
      const wanted = canAim ? clamp(delta * 4, -limit, limit) : 0;
      b.yawSpeed += clamp(wanted - b.yawSpeed, -dt * 3.1, dt * 3.1);
      if (canAim && !(spraying(b) && b.time >= 0)) b.face += b.yawSpeed * dt;
      b.angle = b.face + (rear ? Math.PI : 0);
      if (b.time < 0 && !hidden && b.act === "Acid rain") {
        b.aim = offset(b, b.face, d);
        this.aimAcid(b);
      }
      if (b.act === "Finish") {
        b.time += dt;
        continue;
      }
      b.jumpDelay -= dt;
      if (b.act === "Idle") {
        b.wait -= dt;
        // Hold the feet still after spraying, while turning to face the player.
        if (catchingBreath(b, this.t)) continue;
        const old = { x: b.x, z: b.z };
        // Leave the player room to back away from a spin or a blast.
        if (clearing) {
          const gap = dist(b, clearing);
          const step = Math.min(3.2 * dt, Math.max(0, 10.5 - gap));
          b.speed = 0;
          if (step && gap) {
            move(
              b,
              ((b.x - clearing.x) * step) / gap,
              ((b.z - clearing.z) * step) / gap,
              4.6,
            );
            b.stride += dist(old, b);
          }
          continue;
        }
        const targetSpeed =
          (goal !== p || d > 8.5 ? 1.88 : d < 5.9 ? -0.68 : 0) *
          Math.max(0, Math.cos(delta));
        b.speed += clamp(targetSpeed - b.speed, -dt * 2.7, dt * 1.7);
        this.travel(
          b,
          dt * b.speed * Math.sin(b.face),
          dt * b.speed * Math.cos(b.face),
          4.6,
          dt,
        );
        const stride = b.stride;
        b.stride += dist(old, b) + 0.55 * Math.abs(b.yawSpeed) * dt;
        if (Math.floor(stride / 1.21) !== Math.floor(b.stride / 1.21))
          this.event("hoof", b.x, b.i, b.z);
        for (const o of live)
          if (o !== b && dist(o, b) < 7) {
            const u = Math.atan2(b.x - o.x, b.z - o.z);
            move(b, Math.sin(u) * dt * 1.4, Math.cos(u) * dt * 1.4, 4.6);
          }
        if (
          !reserved &&
          !pendingSpin &&
          !spinning &&
          !roller &&
          b.wait <= 0 &&
          (this.t < this.nextJump || live.every((o) => blocked(o, p))) &&
          this.t > 4 &&
          (!hidden || b.i === 2) &&
          Math.abs(delta) < 0.72 &&
          this.t > this.next &&
          (this.trio > 0 || live.length !== 3) &&
          live.filter((x) => x.act !== "Idle").length < 2
        ) {
          const choice = b.turn++ % 5;
          let act: Action =
            choice === 3
              ? "Rear blast"
              : choice === 1 || (choice === 4 && b.level)
                ? (specials[b.i] as Action)
                : d < 7 && choice === 4
                  ? "Slam"
                  : "Spray";
          if (this.night?.stage === "santa")
            act = (
              [
                "Laser eyes",
                "Acid rain",
                "Shockwave",
                "Rear blast",
                "Spray",
              ] as Action[]
            )[(b.turn - 1) % 5];
          if (hidden) act = "Acid rain";

          if (
            live.some(
              (o) =>
                o.act === "Roll" ||
                o.act === "Blast" ||
                o.act === "Slam" ||
                o.act === "Shockwave",
            ) ||
            ((act === "Slam" || act === "Shockwave") &&
              live.some((o) => o.act !== "Idle"))
          ) {
            b.turn--;
            continue;
          }
          if (
            (act === "Laser eyes" ||
              act === "Acid rain" ||
              act === "Spray" ||
              act === "Rear blast" ||
              this.pools.length > 0 ||
              this.spray.packets.length > 0) &&
            !this.hasExit(b, act) &&
            this.t - this.next < 2
          ) {
            b.wait = 0.42;
            b.turn--;
            continue;
          }
          this.start(b, act, act === "Slam" && b.jumps % 2 === 1);
          this.next = this.t + 1.55;
        }
        continue;
      }
      const prev = b.time;
      b.time += dt;
      if (b.act === "Blast" && Math.abs(b.time) < 1e-8) b.time = 0;
      const t = b.time;
      if (b.act === "Spin") {
        const pose = spinPose(t);
        b.face = b.from + pose.yaw;
        b.lift = pose.lift;
      }
      if (jump) {
        const u = clamp(1 + t / jumpMotion.air, 0, 1);
        if (prev < -jumpMotion.air && t >= -jumpMotion.air)
          this.event("launch", b.x, b.i, b.z);
        b.lift = jumpMotion.rise * 4 * u * (1 - u);
        b.x = b.takeoff.x + (b.landing.x - b.takeoff.x) * u;
        b.z = b.takeoff.z + (b.landing.z - b.takeoff.z) * u;
      }
      if (t < 0) continue;
      if (b.act !== "Spin") b.lift = 0;
      let end = 1.05;
      if (prev < 0 && (jump || b.act === "Blast"))
        this.impact = { time: this.t, distance: dist(p, b) };
      if (prev < 0) this.night?.release(this, b);
      if (prev < 0) this.event("release " + b.act, b.x, b.i, b.z);
      if (b.act === "Spin") {
        end = spin.active + spin.settle;
        if (t < spin.active && !b.crushed && !hidden && d < spin.radius) {
          b.crushed = true;
          const lane = escapeLane(this, b, spin.push, spin.radius);
          this.shove = {
            x: lane.x * lane.length,
            z: lane.z * lane.length,
            age: 0,
          };
          // Match the arc to the horizontal shove under the same gravity as a jump.
          if (p.y === 0) p.vy = (gravity * (spin.flight + dt)) / 2;
          this.hurt(spin.damage);
        }
        if (prev < spin.active && t >= spin.active) {
          this.impact = { time: this.t, distance: d };
          this.event("spin land", b.x, b.i, b.z);
          this.gasp(b);
        }
        if (t > end) b.face = b.from;
      } else if (b.act === "Roll") {
        end = this.night ? rollTime : blast.pullTime - 1e-8;
        // Check the route from the closest possible position. The
        // player has to fight the pull before the fuse starts.
        if (
          !this.night &&
          t > end &&
          (dist(b, p) >= blast.radius ||
            hidden ||
            escapeLane(this, b, 7, blast.radius).length > 0)
        ) {
          this.start(b, "Blast");
          // Give ordinary attacks a turn before the next scheduled jump.
          this.nextJump = Math.max(
            this.nextJump,
            this.t + blast.windup + blast.settle + 2,
          );
          continue;
        }
      } else if (b.act === "Blast") {
        end = blast.settle;
        if (prev < 0.12 && t >= 0.12) this.gasp(b);
        if (prev < 0 && d < blast.radius && !hidden) this.hurt(blast.damage);
      } else if (spraying(b)) {
        if (prev < 0) b.aim = { x: p.x, z: p.z };
        this.spray.emit(b, prev, this.t);
      } else if (b.act === "Shockwave") {
        end = b.level ? 3.5 : 2.4;
        for (const lag of waveLags(b.level))
          if (
            t >= lag &&
            Math.abs((t - lag) * waveSpeed - d) < 0.65 &&
            p.y < 0.68
          ) {
            this.hurt(13);
            if (this.night) this.night.freeze = 1.5;
          }
      } else if (b.act === "Slam") {
        if (t < 0.2 && dist(b, p) < slam.radius && !blocked(b, p))
          this.hurt(17);
      } else if (b.act === "Acid rain") {
        end = 1.48;
        if (prev < 1.23 && t >= 1.23)
          for (const path of b.paths) {
            if (path.blocked) continue;
            const life = b.level ? 6 : 3.4;
            this.pools.push({
              ...path.impact,
              kind: "acid",
              radius: 2.05,
              life,
              owner: b.i,
            });
          }
      } else if (b.act === "Laser eyes") {
        end = b.level ? 1.32 : 1.7;
        for (const side of [-1, 1]) {
          const { o, a, len } = beam(b, side),
            x = p.x - o.x,
            z = p.z - o.z,
            r = x * Math.sin(a) + z * Math.cos(a);
          if (
            !hidden &&
            r >= 0 &&
            r < len &&
            Math.abs(x * Math.cos(a) - z * Math.sin(a)) < 0.6
          )
            this.hurt(13);
        }
      }
      if (t > end) {
        b.wait = (b.level === 2 ? 0.55 : 1.45) + b.i * 0.23;
        if (b.act === "Spray" || b.act === "Triple spray") this.gasp(b);
        b.act = "Idle";
      }
    }
    // Pigs can push or pull the player after the voluntary movement step.
    if (p.x !== beforeX || p.z !== beforeZ) this.gait.correctSupport(this);
    if (this.phase === "fight")
      this.spray.advance(
        dt,
        this.t,
        p,
        (rear, sweep) => {
          if (sweep && this.finale && dist(p, this.finale.boss) > finale.reach)
            return;
          // Contact matters even while the player's damage cooldown is active.
          if (Number.isFinite(this.litAt)) {
            this.litAt = -Infinity;
            this.wetAt = this.t;
            this.event("hiss");
          }
          this.hurt(sweep ? 6 : rear ? 15 : 10, rear ? "soiled" : "drenched");
        },
        (q, surface, audible) => {
          if (surface === "ground") this.spill(q);
          if (audible) this.event("splash", q.x, 0, q.z);
        },
      );
    this.finale?.burnOutside(this, dt);
    if (p.y || p.ifr > 0) return;
    // Acid takes priority. All vomit patches share one damage timer.
    if (this.pools.some((q) => q.kind === "acid" && dist(q, p) < q.radius))
      this.hurt(8);
    else if (
      this.t >= this.nextBurn - 1e-8 &&
      this.pools.some((q) => q.kind === "vomit" && dist(q, p) < q.radius)
    ) {
      this.nextBurn = this.t + vomit.interval;
      this.hurt(vomit.damage);
    }
  }
}
