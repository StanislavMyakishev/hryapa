import { smoothStep } from "../shared/math";
import { atTable } from "./range/gallery";
import { Gait } from "../player/gait";
import { Handheld } from "../player/camera/handheld";
import { Runner, walkSpeed } from "../player/runner";
import { Defeat } from "./combat/defeat";
import {
  CylinderReload,
  nutcrackerReload,
  type ReloadRequest,
} from "../player/weapon/reload";
import { type Corrida, corrida } from "./combat/corrida";
import { classicRevolverDamage, Duel, duelOutro } from "./duel/duel";
import { type Finale, finale } from "./combat/finale";
import { spin } from "./combat/spin";
import { Night } from "./winter/night";
import { Cigarette } from "../player/smoking/cigarette";
import {
  Feeding,
  feedingTiming,
  overnightTiming,
  type FeedingStart,
} from "./intro/feeding";
import { blast } from "./combat/roll";
import { Spray, type Packet } from "./combat/spray";
import { HogSlots, type SlotEmitter } from "./hog-spin/slots";
import { approachDistance, skyRules } from "./hog-spin/sky-spin";
import type { Edition } from "./edition";
import { Departure, farmExit, rideTiming } from "./barn/departure";
import {
  distance as dist,
  type Pt,
  local,
  barn,
  pigBeds,
  dayTrough,
  trough,
  slideTrough,
  overTrough,
  photoSpot,
  world,
  width,
  depth,
  coverFor,
} from "./yard";
import {
  type Action,
  type Boss,
  boss,
  player,
  controls,
  move,
  throatOpen,
  throatDamage,
  gravity,
  pullReach,
} from "./actors";
import { startAttack, planAttacks } from "./combat/attack-plan";
import { stepBoss } from "./combat/attacks";
import { fireShot } from "./combat/shooting";

export const reveal = { start: 0.4, open: 2.65, end: 4.3 };
export const keepDuration = 3.8;
const photo = world(photoSpot.x, photoSpot.z);
const vomit = { life: 8, radius: 1.2, damage: 4, interval: 1 };
type Pool = Pt & {
  kind: "acid" | "vomit";
  radius: number;
  life: number;
  owner: number;
};

export class Game {
  hand = new Handheld();
  runner = new Runner();
  gait = new Gait();
  night?: Night;
  spray: Spray;

  readonly slots?: HogSlots;
  slotSound: SlotEmitter = () => {};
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
  shove?: { x: number; z: number; age: number };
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
  overnight?: number;
  private drawAt = -Infinity;
  lastHit = { time: -Infinity, damage: 0 };

  constructor(readonly edition: Edition = "classic") {
    if (edition === "classic") this.slots = new HogSlots();
    this.spray = new Spray(edition);
    this.bs = [0, 1, 2].map((i) => boss(i, edition));
    if (edition === "winter") {
      this.night = new Night();
      // Keep weapon ammo and winter health visible by default.
      this.hand.mount.minimal = false;
    }
  }

  get practice() {
    return this.feeding?.day?.gallery.session;
  }
  get handlingGun() {
    return (
      this.phase === "fight" || (!!this.practice && !this.practice.mounting)
    );
  }
  get weaponTime() {
    return this.practice?.time ?? this.t;
  }
  get canPractice() {
    return (
      !!this.feeding?.day && this.canMove && !this.practice && atTable(this.p)
    );
  }
  toggleRange() {
    const gallery = this.feeding?.day?.gallery;
    if (!gallery) return false;
    if (gallery.session && !gallery.session.mounting) {
      gallery.session.leave();
      this.hand.cancel();
      this.input = controls();
      return true;
    }
    if (gallery.session) this.putAwayRevolver();
    else {
      if (!this.canPractice) return false;
      gallery.start(this.p);
      this.input = controls();
    }
    return true;
  }
  private putAwayRevolver() {
    const gallery = this.feeding?.day?.gallery;
    if (!gallery) return;
    gallery.session = undefined;
    // Recoil and hand springs use the practice clock. Keep user preferences.
    const { enabled, minimal, fisheye } = this.hand.mount;
    const reduced = this.hand.reduced;
    this.hand = new Handheld();
    Object.assign(this.hand.mount, { enabled, minimal, fisheye });
    this.hand.reduced = reduced;
    this.firing = false;
    this.input = controls();
    this.loading = undefined;
    Object.assign(this.p, { cd: 0, ammo: 6, reload: 0 });
    this.lastHit.time = -Infinity;
  }
  get drawTime() {
    if (this.practice) return this.practice.drawTime;
    return this.feeding ? -Infinity : this.t - this.drawAt;
  }
  beginFeeding(start: FeedingStart = "farm") {
    if (this.night || this.phase !== "fight" || this.t > 0) return;
    this.phase = "feeding";
    this.arrive(new Feeding(start));
  }
  private arrive(visit: Feeding) {
    this.feeding = visit;
    for (const pig of this.bs)
      Object.assign(pig, pigBeds[pig.i], { face: 0, stride: 0 });
    Object.assign(this.p, { x: 6, z: 29, yaw: 0.1, pitch: 0 });
  }
  get canGetIn() {
    return (
      !!this.feeding?.day?.waiting &&
      this.canMove &&
      !this.p.y &&
      Math.abs(this.p.x - farmExit.x) <= farmExit.halfWidth + 0.4 &&
      Math.abs(this.p.z - farmExit.z) <= 4.5
    );
  }
  getInCar() {
    if (!this.canGetIn) return false;
    this.overnight = 0;
    this.event("car door");
    this.input = controls();
    return true;
  }
  private stepOvernight(dt: number) {
    if (this.overnight === undefined) return;
    if (
      this.overnight < overnightTiming.drive &&
      this.overnight + dt >= overnightTiming.drive
    )
      this.event("drive home");
    this.overnight += dt;
    const visit = this.feeding;
    if (visit?.day && this.overnight >= overnightTiming.morning) {
      const morning = new Feeding("car", visit.day.chores);
      // Snoring and the feeding music share a continuous audio clock.
      morning.time = visit.time;
      this.cigarette = undefined;
      this.litAt = -Infinity;
      this.runner = new Runner();
      this.gait = new Gait();
      Object.assign(this.p, player());
      this.arrive(morning);
      this.overnight = undefined;
    }
  }
  get canTakeApples() {
    return this.overnight === undefined && !!this.feeding?.canTake(this.p);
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
  get canFeedPigs() {
    return (
      this.feeding?.stage === "carry" && !!this.feeding.day?.canServe(this.p)
    );
  }
  feedPigs() {
    if (!this.feeding?.day || !this.canFeedPigs) return false;
    this.input.jump = false;
    this.feeding.day.serve(this.p);
    return true;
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
      !!this.slots &&
      this.slots.start(this.p, this.slotSound)
    );
  }
  get canMove() {
    return (
      this.phase === "fight" ||
      this.phase === "explore" ||
      (this.phase === "feeding" &&
        this.overnight === undefined &&
        !this.feeding?.arrival &&
        !this.feeding?.day?.busy &&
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
    if (this.slots) {
      this.slots.clearDrop();
      this.slots.result = null;
      this.slots.shield = 0;
    }
    this.loading = undefined;
    this.p.ammo = 6;
    this.p.cd = this.p.ifr = this.p.reload = 0;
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
  confirmHit(damage: number) {
    // One blast can catch several pigs on the same tick.
    if (this.lastHit.time === this.weaponTime && this.lastHit.damage >= damage)
      return;
    this.lastHit.time = this.weaponTime;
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
        this.slots?.prize === "minigun"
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
    return fireShot(this, preview);
  }
  hurt(n: number, source = "ouch") {
    const p = this.p;
    if (p.ifr > 0 || this.phase !== "fight") return;
    const absorbed = Math.min(n, this.slots?.shield ?? 0);
    if (this.slots) this.slots.shield -= absorbed;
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
    startAttack(this, b, act, leap);
  }

  smoke() {
    if (this.duel || this.practice || this.feeding?.day?.placement.active)
      return;
    const available = this.feeding
      ? this.canMove
      : this.phase === "fight" && this.drawTime >= feedingTiming.draw;
    if (!available || this.t - this.wetAt < 0.6) return;
    if (
      this.slots?.spin ||
      this.slots?.result?.type === "heal" ||
      this.slots?.prize === "minigun"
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
    const done = cigarette.tick(
      dt,
      !this.practice && this.input.smoke,
      this.event,
    );
    if (cigarette.released && Number.isFinite(this.litAt)) {
      this.litAt = -Infinity;
      this.night?.flick(this);
    }
    if (done) this.cigarette = undefined;
  }

  travel(o: Pt, x: number, z: number, r: number, dt: number) {
    const intro = this.feeding;
    const fromX = o.x,
      fromZ = o.z;
    if (intro)
      move(o, x, z, r, this.edition, true, (p) => intro.blocks(p, this.bs));
    else if (this.phase === "explore") move(o, x, z, r, this.edition, true);
    else if (this.night && dt > 0) this.night.motion(o, x, z, dt, r);
    else if (this.slots?.drop) {
      // A shove can put the player inside the footprint during the flight.
      // Always allow movement out of an overlap.
      const slots = this.slots,
        drop = this.slots.drop,
        gap = dist(o, drop);
      move(
        o,
        x,
        z,
        r,
        this.edition,
        false,
        (p) => slots.blocks(p, o !== this.p) && dist(p, drop) < gap,
      );
    } else move(o, x, z, r, this.edition);
    if (o !== this.p || this.night || this.p.y >= trough.height) return;
    const slid = slideTrough(
      fromX,
      fromZ,
      o,
      r,
      intro?.day ? dayTrough : trough,
    );
    if (slid && intro?.blocks(o, this.bs)) {
      o.x = fromX;
      o.z = fromZ;
    }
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
      if (!d || d >= pullReach || coverFor(this.edition).blocked(b, p))
        continue;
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
    const site = this.feeding?.day ? dayTrough : trough;
    const grounded =
      p.y === 0 ||
      (!this.night && p.y === trough.height && overTrough(p, 0.38, site));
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
      !this.night && p.y >= trough.height && overTrough(p, 0.38, site)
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
    if (!slots || this.practice) return;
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

  // Keep the explosion, reload and any spin in progress moving after the last hit.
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
      !this.slots?.spin &&
      this.slots?.result?.type !== "heal"
    );
  }
  get gateOpening() {
    if (this.feeding) return this.feeding.gateOpening;
    return smoothStep(
      (this.barnTime - reveal.start) / (reveal.open - reveal.start),
    );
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
    if (this.overnight !== undefined) return this.stepOvernight(dt);
    if (this.feeding && this.practice) {
      const session = this.practice;
      session.step(this, dt);
      this.advanceCigarette(dt, 0);
      this.runner.advance(this, dt, 0);
      this.gait.tick(this, dt, 0, 0);
      if (session.leaving) {
        this.p.cd -= dt;
        this.hand.held = this.hand.latched = false;
        this.hand.stepAim(this, dt);
        if (session.fade >= 1) this.putAwayRevolver();
      } else if (session.drawTime >= 0) {
        const { pressed, reloading } = this.stepTrigger(dt);
        this.hand.stepAim(this, dt);
        this.advanceWeapon(pressed, reloading);
      } else {
        this.input.reload = false;
        this.firing = this.input.fire;
        this.input.firePressed = false;
      }
      this.feeding.step(this, dt);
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

    if (this.phase === "fight") this.stepFight(dt);
  }

  private stepFight(dt: number) {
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
    const c = this.input;
    const { pressed, reloading } = this.stepTrigger(dt);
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

    this.advanceWeapon(pressed, reloading);
    if (this.phase !== "fight" || this.duel) return;
    this.advanceBosses(dt);
  }

  private stepTrigger(dt: number) {
    const { p, input: c } = this;
    const reloading = p.reload > 0;
    const pressed = c.firePressed || (c.fire && !this.firing);
    this.firing = c.fire;
    c.firePressed = false;
    this.advanceTimers(dt, c.reload ? "reload" : pressed ? "fire" : undefined);
    return { pressed, reloading };
  }

  private advanceWeapon(pressed: boolean, reloading: boolean) {
    const p = this.p,
      c = this.input;
    const fire = this.hand.carry.trigger(this, pressed, reloading);
    if (this.slots?.prize === "minigun") {
      if (fire && p.cd <= 1e-8) this.shot();
    } else if (this.slots?.burst) {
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
  }

  private advanceBosses(dt: number) {
    const p = this.p;
    const beforeX = p.x,
      beforeZ = p.z;

    const plan = planAttacks(this, dt);
    if (!plan) return;
    for (const b of [...this.bs].sort((a, b) => a.wait - b.wait))
      stepBoss(this, b, dt, plan);
    // Pigs can push or pull the player after the voluntary movement step.
    if (p.x !== beforeX || p.z !== beforeZ) this.gait.correctSupport(this);

    this.advanceHazards(dt);
  }

  private advanceHazards(dt: number) {
    const p = this.p;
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
