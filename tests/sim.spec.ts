import { finishDraw, incoming } from "./draw";
import { rollPose, rollTime, contacts } from "../src/farm/combat/roll";
import {
  bombTargets,
  finale,
  firstApple,
  lastApple,
  lastImpact,
  spinEnd,
} from "../src/farm/combat/finale";
import { deflect } from "../src/farm/combat/remains";
import { Vector3 } from "three";
import {
  world,
  local,
  barn,
  inside,
  depth,
  overTrough,
  blocked,
  acidPath,
  pigBeds,
  trough,
  width,
} from "../src/farm/yard";
import { farmExit, roadSide } from "../src/farm/barn/departure";
import type { Edition } from "../src/farm/edition";
import { test, expect } from "@playwright/test";
import { landingKick, zone, dist, throatOpen } from "../src/farm/actors";
import { keepDuration, Game, wall } from "../src/farm/sim";
for (const order of ["012", "021", "102", "120", "201", "210"])
  test("boss order " + order, () => {
    const g = new Game();
    const deaths: number[] = [];
    g.event = (name, x, y, z, id = -1) => {
      if (name === "gib") {
        deaths.push(id);
        expect(g.bs.filter((b) => b.dead)).toHaveLength(deaths.length);
      }
    };
    for (let n = 0; n < 3; n++) {
      const b = g.bs[+order[n]];
      g.damage(b, 160);
      if (n === 2) {
        expect(g.duel?.boss).toBe(b);
        expect(b.hp).toBe(1);
        expect(deaths).toHaveLength(2);
        winDuel(g);
      }
      expect(
        g.bs
          .filter((o) => !o.dead)
          .every((o) => o.level === Math.min(n + 1, 2)),
      ).toBe(true);
      expect(g.phase).toBe(n === 2 ? "won" : "fight");
      expect(deaths.join("")).toBe(order.slice(0, n + 1));
    }
  });
test("A body shot starts the duel as soon as one more would be lethal", () => {
  const { g, b, step } = showdown(24);
  Object.assign(b, { face: Math.PI });
  Object.assign(g.p, { z: 10, yaw: 0, pitch: 0.1 });
  expect(g.duel).toBeUndefined();
  g.input.fire = true;
  step(60);
  expect(g.duel?.boss).toBe(b);
  expect(b.hp).toBe(12);
  expect(g.shotsFired).toBe(1);
  expect(g.phase).toBe("fight");
});
test("A lethal jump shot from inside the open mouth cannot skip the duel", () => {
  const { g, b } = showdown(24);
  g.gasp(b);
  Object.assign(g.p, { z: 4.8, yaw: 0, y: 0.5, pitch: 0.365 });
  g.shot();
  expect(b.hp).toBe(1);
  expect(g.duel?.boss).toBe(b);
  expect(g.phase).toBe("fight");
  g.damage(b, 160);
  g.damage(b, 20, false, "apple");
  expect(b.hp).toBe(1);
  expect(b.dead).toBe(0);
});
test("A wounded survivor draws even if the second kill leaves it behind the barn", () => {
  const g = new Game(),
    b = g.bs[1];
  Object.assign(b, world(0, -14));
  Object.assign(g.p, world(0, 14));
  g.damage(b, 159);
  g.damage(g.bs[0], 160);
  expect(g.duel).toBeUndefined();
  g.damage(g.bs[2], 160);
  g.step(1 / 60);
  expect(g.duel?.boss).toBe(b);
  expect(g.finale).toBeUndefined();
});
const drawFrames = Math.round((5.4 + 16.4) * 60);
function winDuel(g: Game) {
  finishDraw(g);
  expect(g.phase).toBe("won");
  expect(g.victoryDuel).toBeDefined();
}
function showdown(hp = 9) {
  const g = new Game(),
    b = g.bs[1];
  g.damage(g.bs[0], 160);
  g.damage(g.bs[2], 160);
  g.nextFinale = Infinity;
  g.p.z = 10;
  g.damage(b, 160 - hp);
  const step = (frames: number) => {
    for (let i = 0; i < frames; i++) g.step(1 / 60);
  };
  step(1);
  return { g, b, step };
}
test("The draw cancels a partial farm reload and deals six fresh rounds", () => {
  const { g, b, step } = showdown(14);
  g.p.ammo = 2;
  g.input.reload = true;
  step(10);
  expect(g.loading).toBeDefined();
  g.damage(b, 9);
  expect(g.loading).toBeUndefined();
  expect(g.p.reload).toBe(0);
  expect(g.p.ammo).toBe(6);
  expect(g.duel!.pigAmmo).toBe(6);
  step(drawFrames + 1);
  g.input.fire = true;
  step(1);
  g.input.fire = false;
  g.input.reload = true;
  step(5);
  expect(g.loading).toBeUndefined();
  expect(g.p.ammo).toBe(5);
});

test("The standoff freezes the farm, and opposing bullets shatter in the lane", () => {
  const { g, b, step } = showdown();
  const events: string[] = [];
  g.event = (name) => events.push(name);
  const scoreTime = g.t;
  g.input.fire = true;
  g.input.z = 1;
  step(drawFrames - 12);
  expect(g.t).toBe(scoreTime);
  expect(g.p.z).toBe(10);
  expect(g.shotsFired).toBe(0);
  expect(events.filter((e) => e === "six bullets")).toHaveLength(1);
  step(45);
  expect(g.p.ammo).toBe(5);
  expect(g.duel!.pigAmmo).toBe(5);
  expect(g.duel!.rounds).toHaveLength(0);
  expect(events).toContain("ricochet");
  expect(g.p.hp).toBe(100);
  expect(b.hp).toBe(9);
  expect(g.t).toBeGreaterThan(scoreTime);
});

test("The first unblocked hit kills even at full health with a shield", () => {
  const { g, step } = showdown();
  step(drawFrames + 52);
  expect(g.duel!.teaching).toBe(true);
  g.slots.shield = 50;
  step(150);
  expect(g.phase).toBe("lost");
  expect(g.p.hp).toBe(0);
  expect(g.duel).toBeUndefined();
  expect(g.victoryDuel).toBeUndefined();
  expect(g.fallenRevolver).toBeUndefined();
  const elapsed = g.defeat!.time;
  g.defeat!.skip();
  expect(g.defeat!.time).toBe(elapsed);
  expect(g.defeat!.done).toBe(false);
  step(300);
  expect(g.defeat!.done).toBe(true);
});

test("Fire stays live in a backbend", () => {
  const { g, step } = showdown();
  step(drawFrames + 52);
  g.input.jump = true;
  step(18);
  expect(g.duel!.lean).toBeGreaterThan(0.8);
  expect(g.duel!.teaching).toBe(false);
  g.input.fire = true;
  step(1);
  expect(g.duel!.rounds.find((r) => !r.enemy)?.fromLean).toBeGreaterThan(0.8);
  g.input.fire = false;
  winDuel(g);
});

test("Both rounds of the double shot miss during a single backbend", () => {
  const { g, step } = showdown();
  const shots: number[] = [];
  let dodges = 0,
    misses = 0;
  g.event = (name) => {
    if (name === "duel shot") shots.push(g.duel!.time);
    if (name === "lean") dodges++;
    if (name === "whistle past") misses++;
  };
  step(drawFrames);
  for (let i = 0; i < 60 * 4; i++) {
    g.input.jump = incoming(g);
    step(1);
  }
  expect(shots).toHaveLength(3);
  expect(shots[2] - shots[1]).toBeCloseTo(0.2);
  expect(misses).toBe(3);
  expect(dodges).toBe(2);
});

test("The empty pig panics and cannot reload, even after a long wait", () => {
  const { g, b, step } = showdown();
  const events: string[] = [];
  g.event = (name) => events.push(name);
  step(drawFrames);
  for (let i = 0; i < 60 * 15; i++) {
    g.input.jump = incoming(g);
    step(1);
  }
  expect(g.duel!.pigAmmo).toBe(0);
  expect(g.duel!.panic).toBe("pig");
  expect(g.p.ammo).toBe(6);
  expect(events.filter((e) => e === "duel shot")).toHaveLength(6);
  expect(g.duel!.stage).toBe("shoot");
  winDuel(g);
  expect(g.victoryDuel?.boss).toBe(b);
  const scoreTime = g.t;
  step(428);
  expect(g.phase).toBe("reveal");
  expect(g.fallenRevolver).toEqual({ x: b.x, z: b.z });
  expect(g.victoryDuel).toBeUndefined();
  expect(g.t).toBe(scoreTime);
});

test("The last live round can still kill with both guns empty", () => {
  const { g, step } = showdown();
  g.input.fire = true;
  step(drawFrames + 60 * 10);
  expect(g.p.ammo).toBe(0);
  expect(g.duel).toBeUndefined();
  expect(g.phase).toBe("lost");
});

function emptyBoth() {
  const { g, step } = showdown();
  g.input.fire = true;
  step(drawFrames);
  let panic = false;
  for (let i = 0; i < 60 * 12 && g.duel?.stage === "shoot"; i++) {
    g.input.jump = incoming(g);
    if (g.duel.panic === "player") panic = true;
    if (!g.p.ammo) g.input.reload = true;
    step(1);
  }
  expect(panic).toBe(true);
  expect(g.loading).toBeUndefined();
  expect(g.p.ammo).toBe(0);
  expect(g.shotsFired).toBe(6);
  expect(g.duel?.stage).toBe("throw");
  expect(g.duel?.rounds.some((r) => !r.missed)).toBe(false);
  return { g, step };
}

test("A held trigger does not throw, and the last dodge matters", () => {
  const { g, step } = emptyBoth();
  step(130);
  expect(g.duel!.canThrow).toBe(true);
  step(120);
  expect(g.phase).toBe("lost");
});

for (const early of [false, true])
  test(
    early
      ? "Two missed throws summon the bartender"
      : "A delayed throw hits after the pig straightens",
    () => {
      const { g, step } = emptyBoth();
      g.input.fire = false;
      const release = early ? 112 : 156;
      step(release);
      expect(g.duel!.rounds.some((r) => r.enemy)).toBe(true);
      g.input.firePressed = true;
      step(174 - release);
      g.input.jump = true;
      step(92);
      if (early) {
        expect(g.duel?.stage).toBe("bar");
        const start = g.t;
        step(300);
        expect(g.t).toBe(start);
      }
      expect(g.phase).toBe("won");
      expect(g.victoryDuel?.stage).toBe(early ? "bar" : "throw");
    },
  );
test("Only living Classic pigs inspect the fallen player and the score is frozen", () => {
  const g = new Game();
  g.damage(g.bs[1], 160);
  const cues: string[] = [];
  g.event = (name) => cues.push(name);
  g.hurt(100);
  expect(g.phase).toBe("lost");
  expect(g.defeat?.cast.slice().sort()).toEqual([0, 2]);
  expect(g.defeat?.armed).toBe(true);
  const score = g.t;
  for (let i = 0; i < 300; i++) g.step(1 / 60);
  expect(g.t).toBe(score);
  expect(g.defeat?.done).toBe(true);
  expect(cues.filter((v) => v === "fallen gun")).toHaveLength(1);
  expect(cues.filter((v) => v === "inspect")).toHaveLength(1);
  const winter = new Game("winter");
  winter.hurt(100);
  expect(winter.defeat).toBeUndefined();
});

test("The farm defeat can still be skipped with one pig left before the duel", () => {
  const { g } = showdown(40);
  g.hurt(100);
  expect(g.defeat!.done).toBe(false);
  g.defeat!.skip();
  expect(g.defeat!.done).toBe(true);
});

test("An already thrown revolver never falls out of the farmer's hand again", () => {
  const { g, step } = emptyBoth();
  const cues: string[] = [];
  g.event = (name) => cues.push(name);
  g.input.fire = false;
  step(116);
  g.input.firePressed = true;
  step(205);
  expect(g.phase).toBe("lost");
  expect(g.defeat?.cast).toEqual([1]);
  expect(g.defeat?.armed).toBe(false);
  expect(cues).not.toContain("fallen gun");
  g.defeat!.skip();
  expect(g.defeat!.done).toBe(false);
  step(300);
  expect(cues).toContain("inspect");
  expect(g.defeat!.done).toBe(true);
});

test("Only a surviving Classic pig within one body shot draws", () => {
  expect(showdown(13).g.duel).toBeUndefined();
  expect(showdown(12).g.duel).toBeDefined();
  expect(showdown(1).g.duel).toBeDefined();
  expect(showdown(0).g.duel).toBeDefined();
  const winter = lastPig(1, "winter");
  winter.g.damage(winter.b, 159);
  winter.step(1);
  expect(winter.g.duel).toBeUndefined();
});
test("open yard and solid barn", () => {
  const g = new Game(),
    b = g.bs[1];
  expect(wall({ x: 8, z: 15 }, 0, -1)).toBe(90);
  Object.assign(g.p, world(0, 10));
  Object.assign(b, world(0, -11));
  b.face = barn.yaw;
  expect(wall(g.p, -Math.sin(barn.yaw), -Math.cos(barn.yaw))).toBeCloseTo(
    10 - barn.h,
  );
  g.p.yaw = -barn.yaw;
  g.shot();
  expect(b.hp).toBe(160);
  g.start(b, "Laser eyes");
  b.time = 0.85;
  g.step(1 / 60);
  expect(g.p.hp).toBe(100);
  expect(blocked(world(7.1, 10), world(7.1, -10))).toBe(false);
  expect(blocked(world(6.99, 10), world(6.99, -10))).toBe(true);
});

function winAtBarn(edition: Edition = "winter") {
  const g = new Game(edition);
  Object.assign(g.p, world(0, barn.h + 3), { yaw: -barn.yaw, pitch: -0.19 });
  for (const boss of g.bs) g.damage(boss, boss.hp);
  let last = g.bs[2];
  if (edition === "winter") {
    last.time = 0;
    g.damage(last, 1, true);
    expect(g.night?.stage).toBe("quiet");
    for (let i = 0; i < 300 && g.night?.stage === "quiet"; i++) g.step(1 / 60);
    expect(g.night?.stage).toBe("santa");
    expect(g.gateOpening).toBe(0);
    last = g.bs[1];
    g.damage(last, last.hp);
  }
  if (edition === "classic") winDuel(g);
  g.t = 42;
  if (edition === "winter") {
    last.time = 0;
    g.damage(last, 1, true);
  }
  return g;
}

function waitForExplore(g: Game) {
  const phases = [g.phase];
  const pose = () => [g.p.x, g.p.y, g.p.z, g.p.yaw, g.p.pitch];
  const original = pose();
  for (let i = 0; i < 900 && g.phase !== "explore"; i++) {
    g.step(1 / 60);
    if (phases.at(-1) !== g.phase) phases.push(g.phase);
    if (pose().some((v, j) => v !== original[j]))
      throw Error(`Player moved during ${g.phase} on frame ${i}`);
  }
  expect(phases).toEqual(["won", "reveal", "explore"]);
}

test("the barn opens automatically without moving the player or restarting combat", () => {
  const g = winAtBarn();
  const { ammo } = g.p;
  g.event = (name) => {
    expect(name).not.toBe("shot");
  };
  Object.assign(g.input, { fire: true, z: 1, jump: true });
  expect(g.gateOpening).toBe(0);
  waitForExplore(g);
  expect(g.gateOpening).toBe(1);
  g.input.z = 0;
  g.input.fire = true;
  for (let i = 0; i < 120; i++) g.step(1 / 60);
  expect(g.t).toBe(42);
  expect(g.slots).toBeUndefined();
  expect(g.p.ammo).toBe(ammo);
});

// Follow a barn-local route with the same forward input as a human player.
function walkTo(g: Game, x: number, z: number) {
  const target = world(x, z);
  g.input.z = 1;
  for (let i = 0; i < 240; i++) {
    const dx = target.x - g.p.x,
      dz = target.z - g.p.z;
    if (Math.hypot(dx, dz) < 0.1) break;
    g.p.yaw = Math.atan2(dx, -dz);
    g.step(1 / 60);
  }
  g.input.z = 0;
  return local(g.p);
}

function followRoute(g: Game, route: [number, number][]) {
  for (const [x, z] of route) {
    const p = walkTo(g, x, z);
    expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.1);
  }
}

function deliverApples() {
  const g = new Game("classic");
  g.beginFeeding();
  const events: string[] = [];
  g.event = (name) => events.push(name);
  expect(g.gateOpening).toBe(1);
  expect(g.afterFight).toBe(false);
  expect(g.takeApples()).toBe(false);
  followRoute(g, [
    [0, 8.5],
    [0, 5.85],
  ]);
  // The basket is in reach, but the player is still outside the doors.
  expect(g.takeApples()).toBe(false);
  followRoute(g, [[0, 5.05]]);
  g.p.yaw = Math.PI - barn.yaw;
  expect(g.takeApples()).toBe(false);
  g.p.yaw = -barn.yaw;
  expect(g.canTakeApples).toBe(true);
  expect(g.takeApples()).toBe(true);
  expect(g.takeApples()).toBe(false);
  expect(g.feeding?.stage).toBe("carry");
  followRoute(g, [[0, 6.7]]);
  expect(g.feedTarget).toBe(-1);
  const pig = g.bs[2];
  g.p.yaw = Math.atan2(pig.x - g.p.x, g.p.z - pig.z);
  g.input.z = 1;
  for (let i = 0; i < 60 && g.feeding?.stage === "carry"; i++) g.step(1 / 60);
  expect(g.feeding?.stage).toBe("wake");
  expect(g.feeding?.target).toBe(pig.i);
  expect(g.canMove).toBe(false);
  g.input.z = 0;
  expect(inside(g.p, 1)).toBe(false);
  const { x, z } = g.p;
  for (let i = 0; i < 45; i++) g.step(1 / 60);
  expect(g.gateOpening).toBeCloseTo(0.5);
  for (let i = 0; i < 45; i++) g.step(1 / 60);
  expect(g.p).toMatchObject({ x, z, hp: 100, ammo: 6 });
  expect(g.gateOpening).toBe(0);
  expect(g.t).toBe(0);
  expect(g.phase).toBe("fight");
  expect(g.feeding).toBeUndefined();
  expect(events).toContain("boot");
  expect(events.filter((name) => name !== "boot")).toEqual([
    "apples",
    "wake",
    "Rear blast",
  ]);
  expect(pig.act).toBe("Rear blast");
  expect(g.drawTime).toBeLessThan(0);
  return { g, events };
}

test("Only the Classic introduction moves the pigs onto the straw", () => {
  const classic = new Game("classic");
  const winter = new Game("winter");
  const spawns = classic.bs.map(({ x, z }) => ({ x, z }));
  classic.beginFeeding("car");
  winter.beginFeeding("car");
  expect(winter.bs).toMatchObject(spawns);
  expect(classic.bs).toMatchObject(pigBeds);
  for (const pig of classic.bs) expect(pig.x).toBeLessThan(spawns[pig.i].x);
});

test("Classic · no combat, casino drops or timer while the pigs sleep", () => {
  const g = new Game();
  g.beginFeeding();
  const pig = g.bs[1];
  g.damage(pig, 50);
  g.hurt(25);
  g.shot();
  expect(g.trySpin()).toBe(false);
  expect(g.takePhoto()).toBe(false);
  expect(g.tryRide()).toBe(false);
  g.p.yaw = Math.atan2(pig.x - g.p.x, g.p.z - pig.z);
  Object.assign(g.input, { fire: true, z: 1 });
  for (let i = 0; i < 600; i++) g.step(1 / 60);
  expect(Math.hypot(g.p.x - pig.x, g.p.z - pig.z)).toBeGreaterThanOrEqual(4.8);
  expect(g.feeding?.stage).toBe("fetch");
  expect(g.t).toBe(0);
  expect(g.p.hp).toBe(100);
  expect(g.shotsFired).toBe(0);
  expect(g.slots?.drop).toBeUndefined();
  for (const b of g.bs)
    expect(b).toMatchObject({ act: "Idle", hp: 160, time: 0 });
});

test("Classic · keep a cigarette through apple pickup until the opening jet puts it out", () => {
  const g = new Game("classic");
  g.beginFeeding();
  const events: string[] = [];
  g.event = (type) => events.push(type);
  const advance = (n: number) => {
    for (let i = 0; i < n; i++) g.step(1 / 60);
  };
  g.smoke();
  advance(170);
  const cigarette = g.cigarette;
  expect(cigarette).toMatchObject({ phase: "hold", left: 3 });
  Object.assign(g.p, world(0, 5.05), { yaw: -barn.yaw });
  expect(g.takeApples()).toBe(true);
  g.smoke();
  g.input.smoke = true;
  advance(50);
  g.input.smoke = false;
  advance(40);
  expect(cigarette).toMatchObject({ phase: "hold", left: 2 });
  expect(g.t).toBe(0);
  Object.assign(g.p, { x: g.bs[1].x, z: g.bs[1].z + 8.9, yaw: 0 });
  advance(1);
  expect(g.feeding?.stage).toBe("wake");
  g.smoke();
  expect(cigarette?.phase).toBe("hold");
  advance(90);
  expect(g.phase).toBe("fight");
  expect(g.cigarette).toBe(cigarette);
  expect(cigarette?.left).toBe(2);
  advance(100);
  expect(events.filter((type) => type === "hiss")).toHaveLength(1);
  expect(g.cigarette).toBeUndefined();
});

test("Classic · the first jet precedes the draw and hits a stationary player", () => {
  const { g, events } = deliverApples();
  g.input.fire = true;
  for (let i = 0; i < 45; i++) g.step(1 / 60);
  expect(events).toContain("release Rear blast");
  expect(g.p.hp).toBe(85);
  expect(g.shotsFired).toBe(0);
  for (let i = 0; i < 20; i++) g.step(1 / 60);
  expect(g.shotsFired).toBe(1);
  expect(g.p.ammo).toBe(5);
  expect(events).not.toContain("Slam");
});

test("Classic · sidestep the first jet during the windup", () => {
  const { g, events } = deliverApples();
  for (let i = 0; i < 15; i++) g.step(1 / 60);
  g.input.x = 1;
  for (let i = 0; i < 120; i++) g.step(1 / 60);
  expect(events).toContain("release Rear blast");
  expect(g.p.hp).toBe(100);
});

test("Classic retry skips the errand, Winter retains its original opening", () => {
  const retry = new Game("classic");
  retry.startAmbush();
  expect(retry.phase).toBe("fight");
  expect(retry.bs[1].act).toBe("Rear blast");
  const winter = new Game("winter");
  winter.beginFeeding();
  winter.startAmbush();
  expect(winter.drawTime).toBe(Infinity);
  for (let i = 0; i < 60; i++) winter.step(1 / 60);
  expect(winter.bs[1].act).toBe("Slam");
});

for (const edition of ["classic", "winter"] as const) {
  test(`${edition} · walk around the vehicle, keep the photo and leave on foot`, () => {
    const g = winAtBarn(edition);
    waitForExplore(g);
    expect(g.photoTaken).toBe(false);
    expect(g.takePhoto()).toBe(false);
    followRoute(g, [
      [0, 2.85],
      [-3.2, 2.85],
      [-3.2, -2.85],
      [-0.35, -3.1],
    ]);
    // Both the frame and vehicle are in reach when facing along the bench.
    g.p.yaw = Math.PI / 2 - barn.yaw;
    expect(g.canTakePhoto).toBe(true);
    expect(g.canRide).toBe(false);
    expect(g.tryRide()).toBe(false);
    expect(g.takePhoto()).toBe(true);
    expect(g.phase).toBe("photo");
    const { x, y, z, yaw, pitch } = g.p;
    g.input.z = 1;
    for (let i = 0; i < 60; i++) g.step(1 / 60);
    expect(g.p).toMatchObject({ x, z });
    expect(g.takePhoto()).toBe(false);
    g.keepPhoto();
    expect(g.phase).toBe("keep");
    expect(g.keepTime).toBe(0);
    expect(g.canMove).toBe(false);
    g.input.z = 1;
    for (let i = 0; i < 60; i++) g.step(1 / 60);
    g.keepPhoto();
    expect(g.tryRide()).toBe(false);
    expect(g.takePhoto()).toBe(false);
    expect(g.keepTime).toBeCloseTo(1);
    const lastFrame = Math.ceil(keepDuration * 60) - 1;
    for (let i = 60; i < lastFrame; i++) g.step(1 / 60);
    expect(g.keepTime).toBeCloseTo(lastFrame / 60);
    expect(g.phase).toBe("keep");
    expect(g.p).toMatchObject({ x, y, z, yaw, pitch });
    expect(g.ride).toBeNull();
    g.input.z = 0;
    g.step(1 / 60);
    expect(g.phase).toBe("explore");
    expect(g.canMove).toBe(true);
    expect(g.photoTaken).toBe(true);
    expect(g.canTakePhoto).toBe(false);
    expect(g.canRide).toBe(true);
    g.p.yaw = -barn.yaw;
    expect(g.canRide).toBe(false);
    g.p.yaw += Math.PI;
    expect(g.canRide).toBe(true);
    followRoute(g, [
      [3.2, -2.85],
      [3.2, 2.85],
      [0, 2.85],
      [0, barn.h + 2],
    ]);
    expect(g.t).toBe(42);
    expect(new Game(edition)).toMatchObject({ photoTaken: false, keepTime: 0 });
  });

  test(`${edition} · board from the ground and ride through the open farm gate`, () => {
    const g = winAtBarn(edition);
    waitForExplore(g);
    expect(g.tryRide()).toBe(false);
    followRoute(g, [[0, 2.85]]);
    expect(g.canRide).toBe(true);
    g.input.jump = true;
    g.step(1 / 60);
    expect(g.tryRide()).toBe(false);
    for (let i = 0; i < 90 && g.p.y > 0; i++) g.step(1 / 60);

    const events: string[] = [];
    g.event = (name) => {
      if (name === "mount" || name === "exit-gate") events.push(name);
    };
    const { x, z, ammo } = g.p;
    expect(g.tryRide()).toBe(true);
    expect(g.phase).toBe("ride");
    expect(g.tryRide()).toBe(false);
    const ride = g.ride!;
    expect(ride.boarding).toBe(true);
    expect(ride.opening).toBe(0);
    g.step(1 / 60);
    expect(g.p).toMatchObject({ x, z });

    let opening = false,
      crossed = false,
      offRoad = 0;
    Object.assign(g.input, { x: 1, fire: true });
    for (let i = 0; i < 900 && g.phase === "ride"; i++) {
      g.step(1 / 60);
      if (ride.opening > 0 && ride.opening < 1) opening = true;
      if (!crossed && g.p.z >= farmExit.z) {
        expect(ride.opening).toBe(1);
        expect(Math.abs(g.p.x - farmExit.x)).toBeLessThan(farmExit.halfWidth);
        crossed = true;
      }
      if (crossed) offRoad = Math.max(offRoad, roadSide(g.p));
    }
    expect(opening).toBe(true);
    expect(crossed).toBe(true);
    expect(offRoad).toBeLessThan(0.1);
    expect(g.p.z).toBeGreaterThan(farmExit.z + 10);
    expect(events).toEqual(["mount", "exit-gate"]);
    expect(g.phase).toBe("complete");
    expect(g.t).toBe(42);
    expect(g.p.ammo).toBe(ammo);
    expect(new Game(edition).ride).toBeNull();
  });
}

test("the motorcycle and walls stay solid and a new fight closes the barn", () => {
  const g = winAtBarn("classic");
  waitForExplore(g);
  const front = walkTo(g, 0, 0);
  expect(front.z).toBeLessThan(barn.h);
  expect(front.z).toBeGreaterThan(0.5);
  walkTo(g, 3.2, 2.4);
  expect(walkTo(g, barn.w + 1, 2.4).x).toBeLessThan(barn.w);
  walkTo(g, 3.2, -2.4);
  expect(walkTo(g, 0, -barn.h - 1).z).toBeGreaterThan(-barn.h);
  const replay = new Game();
  expect(replay.phase).toBe("fight");
  expect(replay.gateOpening).toBe(0);
  Object.assign(replay.p, world(0, barn.h + 3));
  expect(walkTo(replay, 0, 2.4).z).toBeGreaterThan(barn.h);
});

test("roof intercepts low acid while a high lob clears the ridge", () => {
  const a = world(0, -16),
    b = world(0, 16);
  expect(acidPath(a, b, 6).blocked).toBe(true);
  expect(acidPath(a, b, 14).blocked).toBe(false);
  const g = new Game(),
    pig = g.bs[2];
  Object.assign(pig, a);
  Object.assign(g.p, b);
  g.start(pig, "Acid rain");
  pig.paths = [acidPath(a, b, 6)];
  pig.time = 1.22;
  g.step(1 / 60);
  expect(g.pools).toHaveLength(0);
});
test("ordinary opening includes one full jump before the spray", () => {
  const g = new Game();
  let apex = 0,
    land = false;
  for (let i = 0; i < 240; i++) {
    g.step(1 / 60);
    apex = Math.max(apex, g.bs[1].lift);
    if (apex > 14 && g.bs[1].lift === 0) land = true;
  }
  expect(land).toBe(true);
  expect(g.bs[1].jumps).toBe(1);
});
test("limited tracking and no snap at transitions", () => {
  const g = new Game(),
    b = g.bs[1];
  g.p.z = -14;
  g.start(b, "Spray");
  expect(b.face).toBe(0);
  for (let j = 0; j < 90; j++) {
    const f = b.face;
    g.step(1 / 60);
    expect(Math.abs(b.face - f)).toBeLessThan(0.02);
  }
  expect(Math.abs(b.face)).toBeLessThan(1.6);
});
test("forward jump lands on the marked spot, never through barn", () => {
  const g = new Game(),
    b = g.bs[1];
  g.start(b, "Slam", true);
  expect(b.landing.z).toBeGreaterThan(5);
  const target = b.landing.z;
  g.p.x += 7;
  for (let i = 0; i < 184; i++) g.step(1 / 60);
  expect(b.z).toBeCloseTo(target);
  Object.assign(g.p, world(0, -12));
  Object.assign(b, world(0, 12));
  g.start(b, "Slam", true);
  expect(b.landing).toEqual(b.takeoff);
});
test("barn blocks direct damage but ground wave propagates", () => {
  const g = new Game(),
    b = g.bs[0];
  Object.assign(g.p, world(0, 7));
  Object.assign(b, world(0, -11));
  g.start(b, "Shockwave");
  b.time = 1.18;
  g.step(1 / 60);
  expect(g.p.hp).toBe(87);
});
test("only fired rounds count towards the level total", () => {
  const g = new Game();
  g.p.pitch = 1.3;
  g.input.fire = true;
  for (let i = 0; i < 10; i++) {
    g.shot(true);
    g.step(1 / 60);
  }
  expect(g.shotsFired).toBe(1);
  g.input.reload = true;
  for (let i = 0; i < 24; i++) g.step(1 / 60);
  expect(g.p.reload).toBeGreaterThan(0);
  expect(g.shotsFired).toBe(1);
  expect(new Game().shotsFired).toBe(0);
});
test("Winter still breaks the gold spot on hit three and doubles hit four", () => {
  const { g, b, step } = spinFixture("winter");
  g.p.z = 8;
  g.start(b, "Spray");
  step(140);
  expect(throatOpen(b, g.t)).toBe(false);
  g.p.pitch = 0.16;
  for (let i = 1; i <= 4; i++) {
    g.shot();
    expect(b.armor).toBe(Math.max(0, 3 - i));
    expect(b.hp).toBe(i === 4 ? 110 : 160 - 10 * i);
  }
});
test("A closed mouth takes body damage on every shot before reloading", () => {
  const g = new Game(),
    b = g.bs[1];
  g.p.z = 8;
  for (let j = 0; j < 4; j++) {
    g.p.pitch = 0.08;
    g.shot();
  }
  expect(b.armor).toBe(0);
  expect(b.hp).toBe(112);
  g.p.ammo = 0;
  // Recover from the shot, open the cylinder, then seat two rounds.
  for (let j = 0; j < 19 + 33 + 2 * 29; j++) g.step(1 / 60);
  expect(g.p.ammo).toBe(2);
  for (let j = 0; j < 4 * 29 + 21; j++) g.step(1 / 60);
  expect(g.p.ammo).toBe(6);
  expect(g.p.reload).toBe(0);
});
test("taking damage, defeat and reset", () => {
  const g = new Game();
  g.hurt(10);
  g.hurt(10);
  expect(g.p.hp).toBe(90);
  for (let j = 0; j < 7200; j++) g.step(1 / 60);
  expect(g.phase).toBe("lost");
  expect(new Game().p.hp).toBe(100);
});
test("ordinary aimed fire reaches the mandatory showdown", () => {
  const g = new Game();
  g.input.fire = true;
  for (let i = 0; i < 60 * 90 && g.phase === "fight"; i++) {
    if (g.duel) {
      winDuel(g);
      break;
    }
    const b = g.bs
        .filter((b) => !b.dead)
        .sort(
          (a, b) =>
            Math.hypot(a.x - g.p.x, a.z - g.p.z) -
            Math.hypot(b.x - g.p.x, b.z - g.p.z),
        )[0],
      q = zone(b),
      p = g.p;
    // Back away while filling the cylinder, then close to shoot.
    const distance = Math.hypot(p.x - b.x, p.z - b.z);
    g.input.z = g.loading ? (distance < 13 ? -1 : 0) : distance > 7 ? 1 : 0;
    p.yaw = Math.atan2(q.x - p.x, p.z - q.z);
    p.pitch = Math.atan2(q.y - 1.85 - p.y, Math.hypot(q.x - p.x, q.z - p.z));
    g.input.x = g.pools.some((o) => Math.hypot(p.x - o.x, p.z - o.z) < 2.4)
      ? 1
      : 0;
    // Let the low spray travel a few steps after each audible sweep.
    g.input.jump = g.bs.some(
      (o) =>
        (o.act === "Shockwave" && o.time > 0 && o.time % 1.1 < 0.15) ||
        (o.act === "Finale" &&
          o.time >= finale.windup + 0.15 &&
          o.time < spinEnd &&
          (o.time - finale.windup - 0.15) % finale.beat < 0.15),
    );
    g.step(1 / 60);
  }
  expect(g.phase).toBe("won");
});
test("trio attack cancels on first defeat", () => {
  const g = new Game();
  for (let n = 0; n < 304; n++) g.step(1 / 60);
  expect(g.bs.every((b) => b.act === "Triple spray")).toBe(true);
  g.damage(g.bs[1], 160);
  expect(g.bs.every((b) => b.act === "Idle")).toBe(true);
});
test("all attacks fire and acid eventually clears", () => {
  const g = new Game(),
    attacks = new Set<string>();
  g.event = (a) => attacks.add(a);
  for (let i = 0; i < 2400; i++) {
    g.p.hp = 100;
    g.step(1 / 60);
  }
  for (const a of [
    "Roll",
    "Blast",
    "Laser eyes",
    "Shockwave",
    "Acid rain",
    "Triple spray",
    "Spray",
  ])
    expect(attacks.has(a), a).toBe(true);
  const b = g.bs[0];
  g.start(b, "Slam");
  expect(attacks.has("Slam")).toBe(true);
  g.damage(g.bs[2], 200);
  for (let i = 0; i < 420; i++) g.step(1 / 60);
  expect(g.pools.filter((q) => q.kind === "acid")).toHaveLength(0);
  // Mouth spray can outlast the longest acid pool.
  for (let i = 0; i < 60; i++) g.step(1 / 60);
  expect(g.pools.length).toBe(0);
});
test("jump clears a traveling wave", () => {
  for (const y of [0, 1.5]) {
    const g = new Game(),
      b = g.bs[0];
    b.x = 0;
    g.p.z = 16;
    b.z = 1;
    g.start(b, "Shockwave");
    b.time = 0.99;
    g.p.y = y;
    g.step(1 / 60);
    expect(g.p.hp).toBe(y ? 100 : 87);
  }
});
test("14 m range applies to aim feedback, throat damage and the last Classic shot", () => {
  for (const z of [13.99, 14, 14.01]) {
    const g = new Game(),
      b = g.bs[1];
    g.p.z = z;
    expect(g.p.pitch).toBe(0.178);
    g.p.pitch = 0.055;
    g.gasp(b);
    expect(g.shot(true)).toBe(z > 14);
    g.shot();
    expect(b.hp).toBe(z <= 14 ? 130 : 160);
    expect(g.lastHit.damage).toBe(z > 14 ? 0 : 30);
    expect(throatOpen(b, g.t)).toBe(z > 14);
    expect(g.p.ammo).toBe(5);
    g.damage(g.bs[0], 160);
    g.damage(g.bs[2], 160);
    b.hp = 24;
    g.shot();
    expect(!!g.duel).toBe(z <= 14);
  }
});
test("Classic suction pulls without damage, then explodes once after 24 frames", () => {
  for (const distance of [8, 25.9]) {
    const { g, b, step } = spinFixture();
    g.p.z = distance;
    g.start(b, "Roll");
    b.time = 0;
    step(111);
    expect(b.act).toBe("Roll");
    step(111);
    expect(b.act).toBe("Blast");
    expect(b.time).toBeCloseTo(-0.4);
    expect(g.p.z).toBeGreaterThan(6.5);
    expect(g.p.z).toBeLessThan(7);
    const stop = g.p.z;
    step(23);
    expect(rollPose(b).brace).toBeGreaterThan(0.9);
    expect(g.p.z).toBe(stop);
    expect(g.p.hp).toBe(100);
    step(1);
    expect(b.lift).toBe(0);
    expect(g.p.hp).toBe(84);
    step(70);
    expect(b.act).toBe("Idle");
    expect(g.p.hp).toBe(84);
    expect(b.jumps).toBe(0);
    expect(g.nextJump).toBe(100);
  }
});
test("Holding retreat against suction saves HP and re-entering after the explosion is safe", () => {
  const { g, b, step } = spinFixture();
  g.p.z = 4.8;
  g.start(b, "Roll");
  b.time = 0;
  g.input.z = -1;
  step(160);
  g.p.ammo = 0;
  g.input.reload = true;
  step(86);
  expect(g.p.z).toBeGreaterThan(11);
  expect(g.p.reload).toBeGreaterThan(0);
  expect(g.p.hp).toBe(100);
  g.input.z = 1;
  step(32);
  expect(g.p.z).toBeLessThan(11);
  expect(g.p.hp).toBe(100);
});
test("Waiting until halfway through suction is too late at the snout", () => {
  const { g, b, step } = spinFixture();
  g.p.z = 8;
  g.start(b, "Roll");
  b.time = 0;
  step(111);
  g.input.z = -1;
  step(111 + 24);
  expect(g.p.z).toBeLessThan(11);
  expect(g.p.hp).toBe(84);
});
test("saving a sprint buys time against suction but cannot skip the pull", () => {
  for (const turn of [false, true]) {
    for (const wait of [111, 185, 222]) {
      const { g, b, step } = spinFixture();
      g.p.z = 8;
      g.start(b, "Roll");
      b.time = 0;
      step(wait);
      g.p.yaw = turn ? Math.PI : 0;
      g.input.z = turn ? 1 : -1;
      g.input.sprint = true;
      step(246 - wait);
      expect(g.runner.energy).toBeLessThan(1);
      expect(g.p.hp).toBe(wait === 111 ? 100 : 84);
    }
  }
});

test("the barn shields a sprint from the vortex", () => {
  const run = (pull: boolean) => {
    const { g, b, step } = spinFixture();
    Object.assign(g.p, world(0, 7));
    Object.assign(b, world(0, -7));
    if (pull) {
      g.start(b, "Roll");
      b.time = 2;
    }
    g.input.sprint = true;
    g.input.z = -1;
    step(24);
    expect(g.runner.running).toBe(true);
    return g.p.z;
  };
  expect(run(true)).toBeCloseTo(run(false));
});

test("Cover stops suction, and the blast is skipped in a boxed corner", () => {
  const { g, b, step } = spinFixture();
  Object.assign(g.p, world(0, 7));
  Object.assign(b, world(0, -7));
  g.start(b, "Roll");
  b.time = 0;
  step(246);
  expect(g.p.z).toBe(world(0, 7).z);
  expect(g.p.hp).toBe(100);
  Object.assign(b, { x: 33.25, z: 27.25 });
  Object.assign(g.p, { x: 37.5, z: 31.5 });
  g.start(b, "Roll");
  b.time = 0;
  step(223);
  expect(b.act).toBe("Idle");
  expect(g.p.hp).toBe(100);
});
test("Killing the pig as it braces cancels the explosion", () => {
  const { g, b, step } = spinFixture();
  g.start(b, "Roll");
  b.time = 0;
  step(234);
  expect(b.act).toBe("Blast");
  g.damage(b, 160);
  step(30);
  expect(g.p.hp).toBe(100);
  expect(g.impact).toBeNull();
});
test("Winter still hurts on roll contact and skips the blast", () => {
  const { g, b, step } = spinFixture("winter");
  g.p.z = 8;
  g.start(b, "Roll");
  b.time = 0;
  step(70);
  expect(g.p.hp).toBe(84);
  step(42);
  expect(b.act).toBe("Idle");
  expect(g.p.hp).toBe(84);
});
test("rear blast locks direction and jump clears body height", () => {
  const g = new Game(),
    b = g.bs[1];
  g.p.z = 8;
  g.start(b, "Rear blast");
  for (let j = 0; j < 164; j++) g.step(1 / 60);
  expect(Math.cos(b.face)).toBeCloseTo(-1);
  expect(g.p.hp).toBe(85);
  g.start(b, "Slam");
  for (let j = 0; j < 82; j++) g.step(1 / 60);
  expect(b.lift).toBeGreaterThan(4.8);
});
test("all three jump and each gets a special without overlapping jumps", () => {
  const g = new Game();
  // Strafe toward the fence to leave room for a forward leap.
  g.input.x = 1;
  let leaps = 0;
  const moves = new Set<string>();
  g.event = (name, x, i = -1) => {
    moves.add(name);
    if (name === "Slam" && g.bs[i].landing !== g.bs[i].takeoff) leaps++;
  };
  let simultaneous = 0;
  for (let n = 0; n < 60 * 70; n++) {
    g.p.hp = 100;
    g.step(1 / 60);
    simultaneous = Math.max(
      simultaneous,
      g.bs.filter((o) => o.lift > 0).length,
    );
  }
  expect(simultaneous).toBe(1);
  expect(g.bs.every((b) => b.jumps > 0)).toBe(true);
  expect(leaps).toBeGreaterThan(0);
  for (const act of ["Laser eyes", "Acid rain", "Shockwave"])
    expect(moves.has(act), act).toBe(true);
});
test("boss navigates around closed barn to reacquire the player", () => {
  const g = new Game(),
    b = g.bs[1];
  g.bs[0].dead = g.bs[2].dead = 1;
  Object.assign(b, world(0, -14));
  Object.assign(g.p, world(0, 12));
  b.wait = 90;
  g.nextJump = 90;
  for (let n = 0; n < 60 * 35; n++) {
    g.step(1 / 60);
    if (inside(b, 4.59)) throw Error("barn penetration");
  }
  expect(blocked(b, g.p)).toBe(false);
});
test("impact is attached to touchdown, diminishes with distance and decays", () => {
  const g = new Game();
  g.opening = false;
  const b = g.bs[1];
  g.start(b, "Slam");
  while (b.time < -0.017) {
    g.step(1 / 60);
    expect(g.impact).toBeNull();
  }
  g.step(1 / 60);
  g.step(1 / 60);
  expect(b.lift).toBe(0);
  expect(g.impact?.time).toBeCloseTo(g.t, 1);
  expect(landingKick(0, 5)).toBeGreaterThan(landingKick(0, 20));
  expect(landingKick(0.63, 1)).toBe(0);
  expect(landingKick(-0.1, 1)).toBe(0);
});
test("opening roll draws the player in and all three bosses take turns", () => {
  const g = new Game(),
    ids = new Set<number>();
  let release = Infinity,
    z = 0,
    pulled = 0;
  g.event = (name, x, i = -1) => {
    if (name === "release Roll") {
      if (!ids.size) {
        release = g.t;
        z = g.p.z;
      }
      ids.add(i);
    }
  };
  for (let n = 0; n < 60 * 60; n++) {
    g.p.hp = 100;
    g.step(1 / 60);
    if (g.t - release < 1) pulled = Math.max(pulled, z - g.p.z);
  }
  expect(release).toBeLessThan(10);
  expect(pulled).toBeGreaterThan(3);
  expect(ids.size).toBe(3);
});

test("debris bounces off rotated barn walls and roof", () => {
  const side = world(barn.w + 0.05, 0);
  const p = new Vector3(side.x, 2, side.z);
  const v = new Vector3(-8, 0, 0);
  deflect(p, v, 0.24);
  expect(v.x).toBeGreaterThan(0);
  expect(inside(p, 0.23)).toBe(false);
  p.set(barn.x, barn.ridge + 0.05, barn.z);
  v.set(0, -10, 0);
  deflect(p, v, 0.24);
  expect(p.y).toBeCloseTo(barn.ridge + 0.24);
  expect(v.y).toBeGreaterThan(0);
});

function sprayFixture(rear = false, edition: Edition = "classic") {
  const g = new Game(edition),
    b = g.bs[1];
  g.opening = false;
  g.next = g.trio = g.nextJump = g.nextRoll = 100;
  g.p.z = 19;
  b.face = rear ? Math.PI : 0;
  g.start(b, rear ? "Rear blast" : "Spray");
  b.time = -0.01;
  const step = (frames: number) => {
    for (let j = 0; j < frames; j++) g.step(1 / 60);
  };
  return { g, b, step };
}
test("vomit travels before dealing contact damage", () => {
  const { g, step } = sprayFixture();
  step(20);
  expect(g.spray.packets.length).toBeGreaterThan(0);
  expect(g.p.hp).toBe(100);
  step(32);
  expect(g.p.hp).toBe(90);
  expect(g.spray.contacts.some((q) => q.kind === "player")).toBe(true);
});
test("sidestepping after release dodges the locked trajectory", () => {
  const { g, b, step } = sprayFixture();
  step(5);
  const heading = b.face;
  g.input.x = 1;
  step(45);
  expect(b.face).toBe(heading);
  g.input.x = 0;
  step(90);
  expect(g.p.hp).toBe(100);
  expect(g.spray.contacts.some((q) => q.kind === "ground")).toBe(true);
  expect(g.spray.packets).toHaveLength(0);
});

function missedVomit() {
  const { g, b, step } = sprayFixture();
  // Keep just one real packet so a later impact cannot refresh its lifetime.
  step(1);
  b.act = "Idle";
  b.wait = 100;
  g.p.x = 9;
  for (let i = 0; i < 100 && !g.pools.length; i++) step(1);
  expect(g.pools).toHaveLength(1);
  const pool = g.pools[0];
  const landing = g.spray.contacts.find((q) => q.kind === "ground")!;
  expect(pool).toMatchObject({ kind: "vomit", x: landing.x, z: landing.z });
  return { g, pool, step };
}

test("Classic vomit lands at three ranges along the locked aim", () => {
  const { g, step } = sprayFixture();
  step(2);
  g.p.x = 10;
  step(130);
  for (const z of [9.5, 15.5, 21.5])
    expect(g.pools.some((q) => Math.abs(q.z - z) < q.radius)).toBe(true);
  expect(g.pools.every((q) => Math.abs(q.x) < 1.5)).toBe(true);
});

test("Classic vomit burns on entry, once per second, and dries after eight seconds", () => {
  const { g, pool, step } = missedVomit();
  Object.assign(g.p, { x: pool.x + pool.radius + 0.02, z: pool.z });
  step(1);
  expect(g.p.hp).toBe(100);
  g.p.x = pool.x;
  step(1);
  expect(g.p.hp).toBe(96);
  step(59);
  expect(g.p.hp).toBe(96);
  step(1);
  expect(g.p.hp).toBe(92);
  step(417);
  expect(g.p.hp).toBe(68);
  expect(g.pools).toHaveLength(1);
  step(1);
  expect(g.pools).toHaveLength(0);
  step(90);
  expect(g.p.hp).toBe(68);
});

test("Jumping clears vomit and leaving stops the burn, even across overlapping splashes", () => {
  const { g, pool, step } = missedVomit();
  g.pools.push({ ...pool, x: pool.x + 0.3 });
  Object.assign(g.p, { x: pool.x, z: pool.z });
  g.input.jump = true;
  step(40);
  expect(g.p.hp).toBe(100);
  step(12);
  expect(g.p.hp).toBe(96);
  g.p.x += 5;
  step(90);
  expect(g.p.hp).toBe(96);
  g.p.x = pool.x;
  step(1);
  expect(g.p.hp).toBe(92);
});

test("A fresh splash renews the patch without stacking burns or hiding stronger acid", () => {
  const { g, pool, step } = missedVomit();
  step(120);
  const b = g.bs[1];
  g.spray.emit(b, -0.01, g.t);
  Object.assign(g.spray.packets[0], {
    x: pool.x,
    y: 0.05,
    z: pool.z,
    vx: 0,
    vy: -2,
    vz: 1,
  });
  step(1);
  expect(g.pools).toHaveLength(1);
  expect(pool.life).toBeCloseTo(8);
  Object.assign(g.p, { x: pool.x, z: pool.z });
  g.pools.push({ ...pool, kind: "acid" });
  step(1);
  expect(g.p.hp).toBe(92);
});

test("Only Classic mouth spray leaves toxic puddles", () => {
  for (const [rear, edition] of [
    [true, "classic"],
    [false, "winter"],
  ] as const) {
    const { g, step } = sprayFixture(rear, edition);
    step(2);
    g.p.x = 10;
    step(115);
    expect(g.spray.contacts.some((q) => q.kind === "ground")).toBe(true);
    expect(g.pools).toHaveLength(0);
  }
});

for (const rear of [false, true])
  test((rear ? "rear jet" : "mouth spray") + " splashes against cover", () => {
    const { g, b, step } = sprayFixture(rear);
    g.smoke();
    Object.assign(b, world(0, -12));
    Object.assign(g.p, world(0, 9));
    b.face = barn.yaw + (rear ? Math.PI : 0);
    step(66);
    expect(g.litAt).toBe(0);
    expect(g.spray.contacts.some((q) => q.kind === "barn")).toBe(true);
    expect(g.pools).toHaveLength(0);
    expect(g.p.hp).toBe(100);
  });
test("rear pressure drops without slowing liquid already in flight", () => {
  const { g, step } = sprayFixture(true);
  g.p.z = 29;
  step(23);
  const fast = g.spray.packets.at(-1)!;
  const v = fast.vz;
  expect(v).toBeGreaterThan(40);
  g.p.x = 6;
  step(33);
  const last = g.spray.packets.at(-1)!;
  expect(last.vz).toBeLessThan(6);
  expect(fast.vz).toEqual(v);
  expect(last.r).toBeLessThan(fast.r);
  expect(g.spray.packets.length).toBeLessThanOrEqual(64);
  step(34);
  expect(g.spray.contacts.some((q) => q.kind === "ground" && q.z < 8)).toBe(
    true,
  );
});
test("killing the source stops emission but launched fluid falls", () => {
  const { g, b, step } = sprayFixture();
  step(8);
  const count = g.spray.packets.length;
  expect(count).toBeGreaterThan(0);
  g.damage(b, 160);
  step(5);
  expect(g.spray.packets).toHaveLength(count);
  step(75);
  expect(g.spray.packets).toHaveLength(0);
});
test("a lethal spray clears all packets without further hits", () => {
  const { g, step } = sprayFixture();
  g.p.hp = 10;
  step(80);
  expect(g.phase).toBe("lost");
  expect(g.spray.packets.length + g.spray.contacts.length).toBe(0);
});
test("a low glob passes under a jumping player", () => {
  for (const y of [0, 1.8]) {
    const { g } = sprayFixture();
    const b = g.bs[1];
    b.time = 0.001;
    b.aim = { x: g.p.x, z: g.p.z };
    g.spray.emit(b, -0.01, 0);
    // Isolate height from the random-looking lateral wobble and launch angle.
    Object.assign(g.spray.packets[0], { vx: 0, vz: 20, vy: 3.6, r: 0.23 });
    let hits = 0;
    for (let i = 1; i <= 110; i++)
      g.spray.advance(
        1 / 60,
        i / 60,
        { x: g.p.x, z: g.p.z, y },
        () => hits++,
        () => {},
      );
    expect(hits).toBe(y ? 0 : 1);
  }
});

test("Classic spins eight times without resetting the body or unfolding the legs", () => {
  const g = new Game();
  for (const b of g.bs) {
    g.start(b, "Roll");
    let previous = 0;
    for (let frame = 1; frame <= 222; frame++) {
      b.time = frame / 60;
      const pose = rollPose(b);
      const angle = pose.angle * pose.direction;
      expect(angle).toBeGreaterThan(previous);
      if (frame >= 24 && frame <= 206) {
        expect(angle - previous).toBeGreaterThan(0.15);
        expect(pose.tuck).toBe(1);
        expect(pose.side).toBe(0);
      }
      previous = angle;
    }
    expect(previous).toBeCloseTo(16 * Math.PI);
    expect(rollPose(b).tuck).toBe(0);
    expect(rollPose(b).drop).toBeCloseTo(0);
  }
});
test("Winter roll alternates shoulders and settles upright", () => {
  const g = new Game("winter"),
    b = g.bs[1];
  g.start(b, "Roll");
  expect(rollPose(b).angle).toBe(0);
  b.time = contacts[0];
  const first = rollPose(b);
  expect(first.tuck).toBe(1);
  b.rolls++;
  expect(rollPose(b).angle).toBeCloseTo(-first.angle);
  b.time = rollTime;
  const end = rollPose(b);
  expect(Math.abs(end.angle)).toBeCloseTo(Math.PI * 2);
  for (const v of [end.tuck, end.drop, end.side, end.lag])
    expect(v).toBeCloseTo(0);
});
test("mouth remains hittable throughout Classic rotation and all four Winter contacts", () => {
  for (const edition of ["classic", "winter"] as const) {
    for (const t of edition === "winter"
      ? contacts
      : [0.26, 0.82, 1.56, 1.85, 2.67, 3.51]) {
      const g = new Game(edition),
        b = g.bs[1];
      g.p.z = 9;
      g.start(b, "Roll");
      b.time = t;
      const q = zone(b),
        x = q.x - g.p.x,
        z = q.z - g.p.z;
      g.p.yaw = Math.atan2(x, -z);
      g.p.pitch = Math.atan2(q.y - 1.85, Math.hypot(x, z));
      g.shot();
      expect(b.hp).toBe(edition === "classic" ? 148 : 150);
      expect(b.armor).toBe(edition === "classic" ? 0 : 2);
    }
  }
});

test("smouldering follows travel, not the movement keys or camera", () => {
  const g = new Game("classic");
  g.beginFeeding();
  g.smoke();
  const c = g.cigarette!;
  const step = (frames: number) => {
    for (let i = 0; i < frames; i++) g.step(1 / 60);
  };
  step(165);
  expect(c.spent).toBe(0);
  step(61);
  const idle = c.spent;
  expect(idle).toBeCloseTo(1 / 15, 2);
  g.input.x = 1;
  const start = c.spent;
  step(60);
  expect(c.spent - start).toBeCloseTo(2 / 15);
  g.p.x = width - 0.38;
  g.p.yaw = 0;
  const blocked = c.spent;
  step(60);
  expect(c.spent - blocked).toBeCloseTo(1 / 15);
  g.input.x = 0;
  const still = c.spent;
  for (let i = 0; i < 60; i++) {
    g.p.yaw += 0.1;
    step(1);
  }
  expect(c.spent - still).toBeCloseTo(1 / 15);
});

test("a cigarette left alone loses draws and is tossed once without a puff", () => {
  const g = new Game("classic");
  g.beginFeeding();
  const events: string[] = [];
  g.event = (name) => events.push(name);
  g.smoke();
  const c = g.cigarette!;
  const step = (frames: number) => {
    for (let i = 0; i < frames; i++) g.step(1 / 60);
  };
  step(170);
  events.length = 0;
  for (const left of [2, 1, 0]) {
    step(15 * 60);
    expect(c.left).toBe(left);
  }
  expect(c.phase).toBe("toss");
  step(80);
  expect(events.filter((e) => ["puff", "exhale", "flick"].includes(e))).toEqual(
    ["flick"],
  );
  expect(g.cigarette).toBeUndefined();
  expect(g.litAt).toBe(-Infinity);
});

test("Classic lights once, draws on hold and flicks after three manual draws", () => {
  const g = new Game("classic");
  g.opening = false;
  g.next = g.trio = g.nextJump = g.nextRoll = 100;
  for (const b of g.bs) b.wait = 100;
  const sounds: string[] = [];
  g.event = (name) => {
    if (/^lighter|^(puff|exhale|flick)$/.test(name)) sounds.push(name);
  };
  function step(frames: number, held = false) {
    g.input.smoke = held;
    for (let j = 0; j < frames; j++) g.step(1 / 60);
  }
  g.smoke();
  g.smoke();
  step(175, true);
  const c = g.cigarette!;
  expect(sounds).toEqual([
    "lighter-open",
    "lighter-strike",
    "puff",
    "lighter-close",
    "exhale",
  ]);
  expect(c.phase).toBe("hold");
  expect(c.left).toBe(3);
  g.smoke();
  step(8, true);
  step(40);
  expect(c.phase).toBe("hold");
  expect(c.left).toBe(3);

  g.smoke();
  step(44, true);
  expect(c.phase).toBe("puff");
  expect(c.left).toBe(2);
  expect(sounds.at(-1)).toBe("puff");
  step(1);
  expect(sounds.at(-1)).toBe("exhale");
  const short = c.duration;
  step(36);
  g.smoke();
  step(210, true);
  expect(c.phase).toBe("hold");
  expect(c.left).toBe(1);
  expect(c.duration).toBeGreaterThan(short);
  step(1);
  g.smoke();
  step(50, true);
  step(39);
  expect(c.phase).toBe("toss");
  expect(c.left).toBe(0);
  g.smoke();
  step(70);
  expect(sounds.slice(5)).toEqual([
    "puff",
    "exhale",
    "puff",
    "exhale",
    "puff",
    "exhale",
    "flick",
  ]);
  expect(g.cigarette).toBeUndefined();
  expect(g.litAt).toBe(-Infinity);
  g.smoke();
  expect(g.cigarette?.phase).toBe("lighting");
  expect(g.cigarette?.left).toBe(3);
});

for (const edition of ["classic", "winter"] as const)
  for (const rear of [false, true])
    test(`${edition} ${rear ? "rear jet" : "vomit"} puts out a cigarette once during damage immunity`, () => {
      const { g, b, step } = sprayFixture(rear, edition);
      const events: string[] = [];
      g.event = (name) => events.push(name);
      // Start the jet once the player has finished lighting up.
      b.time -= 3;
      g.p.ifr = 6;
      g.smoke();
      g.smoke();
      step(180);
      expect(g.cigarette?.phase).toBe("hold");
      step(65);
      expect(events.filter((n) => n === "lighter-open")).toHaveLength(1);
      expect(events.filter((n) => n === "hiss")).toHaveLength(1);
      expect(g.litAt).toBe(-Infinity);
      expect(g.p.hp).toBe(100);
      step(45);
      expect(g.cigarette).toBeUndefined();
      expect(
        g.night?.shots.filter((s) => s.kind === "ember") ?? [],
      ).toHaveLength(0);
      g.smoke();
      expect(g.litAt).toBe(g.t);
      expect(g.cigarette?.left).toBe(3);
    });

function winterFixture() {
  const g = new Game("winter");
  g.opening = false;
  g.next = g.trio = g.nextJump = g.nextRoll = g.night!.next = 200;
  for (const b of g.bs) b.wait = 200;
  const step = (count: number) => {
    for (let j = 0; j < count; j++) g.step(1 / 60);
  };
  return { g, n: g.night!, step };
}
test("Winter revolver deals ten damage through 14 m and none beyond", () => {
  const { g } = winterFixture();
  const fire = (z: number) => {
    Object.assign(g.p, { x: 0, z, yaw: 0, pitch: 0 });
    g.shot();
    return g.bs[1].hp;
  };
  expect(fire(8)).toBe(150);
  expect(fire(14.01)).toBe(150);
  expect(fire(14)).toBe(140);
  expect(g.lastHit.damage).toBe(10);
});

test("Winter requires a fourth kill outside the barn", () => {
  const { g, n, step } = winterFixture();
  for (const b of g.bs) g.damage(b, 500);
  g.damage(g.bs[2], 1, true);
  expect(n.stage).toBe("trio");
  step(36);
  g.damage(g.bs[2], 1, true);
  expect(n.stage).toBe("quiet");
  expect(g.phase).toBe("fight");
  step(258);
  expect(n.stage).toBe("santa");
  const santa = g.bs[1];
  expect(inside(santa, 4.6)).toBe(false);
  expect(santa.armor).toBe(3);
  g.damage(santa, 320);
  step(40);
  g.damage(santa, 1, true);
  expect(g.phase).toBe("won");
  expect(new Game().night).toBeUndefined();
});
for (const gun of [1, 2, 3, 4, 5])
  test("winter weapon " + gun + " damages pig", () => {
    const { g, n, step } = winterFixture();
    g.p.z = 6;
    g.p.pitch = 0.08;
    n.meat = 1;
    n.cycle(g, gun);
    g.input.fire = true;
    step(1);
    g.input.fire = false;
    step(24);
    expect(g.bs[1].hp).toBeLessThan(160);
    expect(g.shotsFired).toBe(gun === 2 || gun === 3 ? 1 : 0);
    expect(g.p.ammo).toBe(6);
    if (gun === 2) expect(n.barrels).toBe(1);
    if (gun === 3) expect(n.meat).toBe(0);
    if (gun === 5) expect(g.bs[1].z).toBeLessThan(-2);
  });
for (const quick of [true, false])
  test(`Winter lights fuel on landing after ${quick ? "a quick tap" : "three held draws"}`, () => {
    const { g, n, step } = winterFixture();
    const fuel = n.props.find((o) => o.kind === "fuel")!;
    const embers = () => n.shots.filter((s) => s.kind === "ember");
    // Keep pigs out of the flight path while the player takes three draws.
    for (const b of g.bs) b.z = -18;
    Object.assign(g.p, { x: fuel.x, z: fuel.z + 5 });
    g.smoke();
    expect(g.cigarette?.phase).toBe("lighting");
    step(164);
    expect(g.cigarette?.phase).toBe("lighting");
    step(2);
    const c = g.cigarette!;
    expect(c.phase).toBe("hold");
    expect(c.left).toBe(3);
    if (quick) {
      g.smoke();
    } else {
      for (let left = 2; left >= 0; left--) {
        g.smoke();
        g.input.smoke = true;
        step(50);
        expect(c.phase).toBe("puff");
        expect(c.left).toBe(left);
        expect(embers()).toHaveLength(0);
        expect(g.litAt).toBe(0);
        expect(fuel.fire).toBe(0);
        g.input.smoke = false;
        if (left) {
          step(40);
          expect(c.phase).toBe("hold");
        }
      }
    }

    for (let i = 0; i < 40 && c.phase !== "toss"; i++) step(1);
    expect(c.phase).toBe("toss");
    // The butt stays in the fingers until the 0.3 s release cue.
    step(17);
    expect(c.released).toBe(false);
    expect(g.litAt).toBe(0);
    expect(embers()).toHaveLength(0);
    expect(fuel.fire).toBe(0);
    step(1);
    expect(c.released).toBe(true);
    expect(g.litAt).toBe(-Infinity);
    expect(embers()).toHaveLength(1);
    const [ember] = embers();
    for (let i = 0; i < 60 && ember.y > 0; i++) {
      expect(embers()).toEqual([ember]);
      expect(fuel.fire).toBe(0);
      step(1);
    }
    expect(ember.y).toBeLessThanOrEqual(0);
    expect(embers()).toHaveLength(0);
    expect(fuel.fire).toBeGreaterThan(0);
    step(60);
    expect(g.cigarette).toBeUndefined();
    expect(embers()).toHaveLength(0);
  });

test("Winter props and cover", () => {
  const { g, n, step } = winterFixture();
  const tree = n.props[0];
  Object.assign(g.bs[0], { x: tree.x + 5, z: tree.z });
  n.break(g, tree);
  step(56);
  expect(g.bs[0].dead).toBeTruthy();
  const tank = n.props.find((o) => o.kind === "tank")!;
  Object.assign(g.bs[1], { x: tank.x, z: tank.z + 1 });
  n.break(g, tank);
  expect(g.bs[1].hp).toBe(82);
});
test("Winter special attacks spawn distinct projectiles", () => {
  const { g, n } = winterFixture();
  for (const [a, k] of [
    ["Shockwave", "snow"],
    ["Acid rain", "gift"],
    ["Slam", "hail"],
    ["Rear blast", "ice"],
  ] as const) {
    const b = g.bs[1];
    b.act = a;
    n.shots = [];
    n.release(g, b);
    expect(n.shots.some((s) => s.kind === k)).toBe(true);
  }
});
test("wet cable shorts, a rolling pig hits the grinder and ice preserves momentum", () => {
  const { g, n, step } = winterFixture();
  const wire = n.props.find((o) => o.kind === "wire")!;
  g.spray.contacts.push({
    ...wire,
    kind: "ground",
    rear: false,
    sweep: false,
    life: 1.3,
    seed: 1,
    time: g.t,
    angle: 0,
  });
  step(1);
  expect(wire.fire).toBeGreaterThan(0);
  const grinder = n.props.find((o) => o.kind === "grinder")!;
  const b = g.bs[2];
  b.x = grinder.x;
  b.z = grinder.z;
  g.start(b, "Roll");
  b.time = 0;
  step(12);
  expect(b.hp).toBe(50);
  const pond = n.props.find((o) => o.kind === "ice")!;
  Object.assign(g.p, { x: pond.x, z: pond.z });
  g.input.x = 1;
  step(10);
  g.input.x = 0;
  const at = g.p.x;
  step(6);
  expect(g.p.x).toBeGreaterThan(at + 0.1);
});
test("winter lasso pulls, indigestion bursts and hiccups emit liquid", () => {
  const { g, n, step } = winterFixture();
  g.p.z = 13;
  n.caster = 1;
  n.turn = 1;
  n.wind = 0.01;
  step(45);
  expect(g.p.z).toBeLessThan(12);
  n.turn = 2;
  n.wind = 0.01;
  step(1);
  expect(n.shots.filter((q) => q.kind === "hail")).toHaveLength(16);
  n.turn = 3;
  n.wind = 0.01;
  step(1);
  expect(g.spray.packets.length).toBeGreaterThan(0);
});

function atTrough(x: number, z: number) {
  const c = Math.cos(trough.yaw),
    s = Math.sin(trough.yaw);
  return { x: trough.x + x * c + z * s, z: trough.z - x * s + z * c };
}

test("Classic trough blocks all four faces and lets diagonal motion slide", () => {
  const g = new Game("classic");
  const w = trough.length / 2 + 0.38,
    d = trough.width / 2 + 0.38;
  for (const [x, z] of [
    [w, 0],
    [-w, 0],
    [0, d],
    [0, -d],
  ]) {
    Object.assign(g.p, atTrough(x * 2, z * 2));
    const goal = atTrough(-x * 2, -z * 2);
    g.travel(g.p, goal.x - g.p.x, goal.z - g.p.z, 0.38, 0);
    const hit = atTrough(x, z);
    expect(g.p.x).toBeCloseTo(hit.x);
    expect(g.p.z).toBeCloseTo(hit.z);
  }
  Object.assign(g.p, atTrough(0, d), { yaw: -trough.yaw });
  Object.assign(g.input, { x: 1, z: 1 });
  for (let i = 0; i < 15; i++) g.step(1 / 60);
  const slide = atTrough(8.8 / Math.SQRT2 / 4, d);
  expect(g.p.x).toBeCloseTo(slide.x);
  expect(g.p.z).toBeCloseTo(slide.z);
});

test("Classic trough stays solid before and after combat and supports a jump", () => {
  const feeding = new Game("classic"),
    explore = winAtBarn("classic");
  feeding.beginFeeding();
  waitForExplore(explore);
  for (const g of [feeding, explore]) {
    Object.assign(g.p, atTrough(0, 2), { yaw: -trough.yaw });
    g.input.z = 1;
    for (let i = 0; i < 45; i++) g.step(1 / 60);
    const edge = atTrough(0, trough.width / 2 + 0.38);
    expect(g.p.x).toBeCloseTo(edge.x);
    expect(g.p.z).toBeCloseTo(edge.z);
    g.input.jump = true;
    for (let i = 0; i < 15; i++) g.step(1 / 60);
    g.input.z = 0;
    for (let i = 0; i < 45; i++) g.step(1 / 60);
    expect(g.p.y).toBeCloseTo(trough.height);
    g.input.z = 1;
    for (let i = 0; i < 35; i++) g.step(1 / 60);
    expect(g.p.y).toBe(0);
    expect(g.p.z).toBeLessThan(trough.z - 1);
  }
});

test("Classic roll suction stops at the trough but Winter has no invisible obstacle", () => {
  const g = new Game("classic");
  Object.assign(g.p, atTrough(0, 2));
  const pig = g.bs[1];
  Object.assign(pig, atTrough(0, -7));
  g.start(pig, "Roll");
  pig.time = 0;
  for (let i = 0; i < 20; i++) g.step(1 / 60);
  const edge = atTrough(0, trough.width / 2 + 0.38);
  expect(g.p.x).toBeCloseTo(edge.x);
  expect(g.p.z).toBeCloseTo(edge.z);
  const winter = new Game("winter");
  // Cross lengthwise, clear of the Winter tank and the left pig.
  Object.assign(winter.p, atTrough(-3, 0), { yaw: Math.PI / 2 - trough.yaw });
  winter.input.z = 1;
  for (let i = 0; i < 41; i++) winter.step(1 / 60);
  const beyond = atTrough((41 * 8.8) / 60 - 3, 0);
  expect(winter.p.x).toBeCloseTo(beyond.x);
  expect(winter.p.z).toBeCloseTo(beyond.z);
});

function spinFixture(edition: Edition = "classic") {
  const g = new Game(edition);
  g.opening = false;
  g.nextJump = g.trio = g.nextRoll = 100;
  for (const pig of g.bs) pig.wait = 100;
  g.bs[0].x = -26;
  g.bs[2].x = 26;
  const b = g.bs[1];
  Object.assign(g.p, { z: 6, yaw: 0 });
  const step = (frames: number) => {
    for (let i = 0; i < frames; i++) g.step(1 / 60);
  };
  return { g, b, step };
}

test("Landing, a blast and both mouth sprays give exactly 60 ticks to shoot", () => {
  for (const act of ["Spin", "Blast", "Spray", "Triple spray"] as const) {
    const { g, b, step } = spinFixture();
    g.p.z = 10;
    const calls: string[] = [];
    g.event = (name) => calls.push(name);
    g.start(b, act);
    const start = act === "Spin" ? 1 : act === "Blast" ? 0.12 : 1.05;
    b.time = start - 0.025;
    step(1);
    expect(throatOpen(b, g.t), act).toBe(false);
    step(1);
    expect(throatOpen(b, g.t), act).toBe(true);
    step(59);
    expect(throatOpen(b, g.t), act).toBe(true);
    step(1);
    expect(throatOpen(b, g.t), act).toBe(false);
    step(20);
    expect(calls.filter((name) => name === "gasp")).toHaveLength(1);
    expect(calls.filter((name) => name === "gulp")).toHaveLength(1);
  }
});

test("The first accurate shot closes the throat, previews and cheek shots leave it open", () => {
  const { g, b, step } = spinFixture();
  Object.assign(g.p, { z: 10, pitch: 0.13 });
  const calls: string[] = [];
  g.event = (name) => calls.push(name);
  g.start(b, "Spin");
  step(102);
  expect(throatOpen(b, g.t)).toBe(true);
  expect(g.shot(true)).toBe(false);
  expect(g.lastHit.damage).toBe(0);
  g.p.pitch = 0.31;
  g.shot();
  expect(b.hp).toBe(148);
  expect(g.lastHit).toEqual({ time: g.t, damage: 12 });
  expect(throatOpen(b, g.t)).toBe(true);
  step(19);
  // Follow the snout as the pig wobbles on landing.
  const q = zone(b);
  g.p.yaw = Math.atan2(q.x - g.p.x, g.p.z - q.z);
  g.p.pitch = Math.atan2(q.y - 1.85, dist(g.p, q));
  g.shot();
  expect(b.hp).toBe(118);
  expect(g.lastHit).toEqual({ time: g.t, damage: 30 });
  expect(throatOpen(b, g.t)).toBe(false);
  step(19);
  g.p.pitch = 0.13;
  g.shot();
  expect(b.hp).toBe(106);
  expect(g.lastHit.damage).toBe(12);
  step(40);
  expect(calls).not.toContain("gulp");
});

test("A shot from the side or behind cannot use the opening", () => {
  for (const face of [Math.PI / 2, Math.PI]) {
    const { g, b } = spinFixture();
    g.gasp(b);
    b.face = face;
    const q = zone(b);
    g.p.yaw = Math.atan2(q.x, g.p.z - q.z);
    g.p.pitch = Math.atan2(q.y - 1.85, dist(g.p, q));
    g.shot();
    expect(b.hp).toBe(148);
    expect(throatOpen(b, g.t)).toBe(true);
  }
});

test("Classic spin waits for a close player and gives 42 frames to escape", () => {
  const { g, b, step } = spinFixture();
  step(29);
  expect(b.act).toBe("Idle");
  g.p.z = 8;
  step(1);
  g.p.z = 6;
  step(29);
  expect(b.act).toBe("Idle");
  step(1);
  expect(b.act).toBe("Spin");
  expect(b.time).toBeCloseTo(-0.7);
  expect(b.nextSpin - g.t).toBeCloseTo(12);
  step(41);
  expect(g.p.hp).toBe(100);
  step(1);
  expect(g.p.hp).toBe(90);
  expect(g.p.z).toBeCloseTo(6);
  step(27);
  expect(b.lift).toBeGreaterThan(0.8);
  expect(g.p.y).toBeGreaterThan(1);
  step(18);
  expect(g.p.z).toBeCloseTo(19);
  expect(g.p.y).toBeCloseTo(0);
  expect(g.p.yaw).toBe(0);
  Object.assign(g.p, { z: 6, ifr: 0 });
  step(15);
  expect(g.p.hp).toBe(90);
  expect(b.face - b.from).toBeCloseTo(4 * Math.PI);
  expect(b.lift).toBeCloseTo(0);
  expect(b.act).toBe("Spin");
  step(61);
  expect(b.act).toBe("Idle");
  expect(b.face).toBeCloseTo(b.from);
});

test("holding Shift into a spin cannot cancel the shove or drain stamina mid-flight", () => {
  const landing = (sprint: boolean) => {
    const { g, b, step } = spinFixture();
    g.start(b, "Spin");
    step(42);
    expect(g.p.hp).toBe(90);
    g.input.z = 1;
    g.input.sprint = sprint;
    step(45);
    expect(g.runner.energy).toBe(1);
    expect(g.runner.running).toBe(false);
    const z = g.p.z;
    step(15);
    expect(g.runner.running).toBe(sprint);
    return z;
  };
  expect(landing(true)).toBeCloseTo(landing(false));
});

test("Classic spin can be dodged, hits late entries once and leaves reload running", () => {
  const { g, b, step } = spinFixture();
  step(30);
  g.p.ammo = 2;
  g.input.reload = true;
  g.input.z = -1;
  step(21);
  g.input.z = 0;
  step(29);
  expect(g.p.hp).toBe(100);
  g.p.z = -6;
  step(1);
  expect(g.p.hp).toBe(90);
  expect(g.p.reload).toBeGreaterThan(0);
  step(45);
  expect(g.p.ammo).toBe(4);
  expect(g.p.z).toBeCloseTo(-19);
  expect(b.act).toBe("Spin");
  step(74);
  expect(g.p.reload).toBeCloseTo(1 / 60);
  step(1);
  expect(g.p.ammo).toBe(6);
  expect(g.p.reload).toBe(0);
});

test("A late approach to Stas during triple spray gets the next safe spin", () => {
  const g = new Game("classic");
  g.startAmbush();
  const stas = g.bs[1];
  for (let i = 0; i < 180; i++) g.step(1 / 60);
  g.input.z = 1;
  for (let i = 0; i < 210; i++) g.step(1 / 60);
  expect(stas.act).toBe("Triple spray");
  expect(Math.hypot(g.p.x - stas.x, g.p.z - stas.z)).toBeCloseTo(4.8, 1);
  for (let i = 0; i < 60 && g.spray.packets.length; i++) {
    g.step(1 / 60);
    expect(stas.nextSpin).toBe(0);
  }
  expect(g.spray.packets).toHaveLength(0);
  expect(g.bs.every((b) => throatOpen(b, g.t))).toBe(true);
  const gaspAt = stas.gaspAt;
  for (let i = 0; i < 60 && throatOpen(stas, g.t); i++) {
    expect(stas.act).toBe("Idle");
    g.step(1 / 60);
  }
  expect(g.t - gaspAt).toBeCloseTo(1);
  expect(stas.act).toBe("Spin");
  expect(stas.time).toBeCloseTo(-0.7);
  expect(g.bs.every((b) => b === stas || b.act === "Idle")).toBe(true);
});

test("Leaving during another pig's attack cancels the spin, and a roll never primes it", () => {
  const { g, b, step } = spinFixture();
  g.start(g.bs[0], "Laser eyes");
  step(40);
  expect(b.act).toBe("Idle");
  g.p.z = 12;
  step(150);
  expect(b.nextSpin).toBe(0);
  g.bs[0].wait = 100;
  g.p.z = b.z + 5;
  g.start(b, "Roll");
  for (let i = 0; i < 310 && b.act === "Roll"; i++) step(1);
  expect(b.act).toBe("Blast");
  for (let i = 0; i < 120 && b.act === "Blast"; i++) step(1);
  expect(b.closeTime).toBe(0);
  expect(b.act).toBe("Idle");
  step(29);
  expect(b.nextSpin).toBe(0);
  step(1);
  expect(b.act).toBe("Spin");
});

test("Holding forward takes nearly two seconds to reach Stas after a spin", () => {
  const g = new Game("classic");
  g.startAmbush();
  g.input.z = 1;
  const b = g.bs[1];
  for (let i = 0; i < 240 && !b.crushed; i++) g.step(1 / 60);
  expect(b.act).toBe("Spin");
  expect(b.crushed).toBe(true);
  for (let frame = 1; frame <= 120; frame++) {
    g.step(1 / 60);
    const d = Math.hypot(g.p.x - b.x, g.p.z - b.z);
    if (frame === 40) expect(d).toBeGreaterThan(16);
    if (frame === 60) expect(d).toBeGreaterThan(12);
    if (frame === 110) expect(d).toBeGreaterThan(5.5);
    if (frame === 120) expect(d).toBeCloseTo(4.8);
  }
  expect(g.p.hp).toBe(60);
});

test("Switching snouts allows a fresh spin only after Stas recovers", () => {
  for (const id of [0, 2]) {
    const g = new Game("classic");
    g.startAmbush();
    g.input.z = 1;
    const stas = g.bs[1],
      neighbor = g.bs[id];
    for (let i = 0; i < 360 && !neighbor.nextSpin; i++) {
      if (stas.crushed)
        g.p.yaw = Math.atan2(neighbor.x - g.p.x, g.p.z - neighbor.z);
      g.step(1 / 60);
      expect(g.bs.filter((b) => b.act === "Spin").length).toBeLessThan(2);
    }
    expect(stas.act).toBe("Idle");
    expect(stas.nextSpin).toBeGreaterThan(g.t);
    expect(neighbor.act).toBe("Spin");
    expect(neighbor.nextSpin - stas.nextSpin).toBeGreaterThanOrEqual(2.7);
    expect(neighbor.time).toBeCloseTo(-0.7);
  }
});

test("A pig's cooldown survives another kill and stays out of Winter", () => {
  const { g, b, step } = spinFixture();
  step(31);
  expect(b.act).toBe("Spin");
  const until = b.nextSpin;
  g.damage(g.bs[0], 160);
  b.wait = g.bs[2].wait = 100;
  for (let i = 0; i < 700; i++) {
    g.p.z = b.z + 5.5;
    step(1);
  }
  expect(b.act).toBe("Idle");
  expect(b.nextSpin).toBe(until);
  step(21);
  expect(b.act).toBe("Spin");
  expect(b.nextSpin - until).toBeCloseTo(12, 1);
  const winter = spinFixture("winter");
  winter.step(75);
  expect(winter.b.nextSpin).toBe(0);
  expect(winter.b.act).not.toBe("Spin");
});

test("Spin keeps an exit at the trough, crates and fence and skips a boxed corner", () => {
  for (const [pig, player] of [
    [atTrough(0, -8), atTrough(0, -2)],
    [world(-5, 16), world(-5, 10)],
    [
      { x: 30, z: 18 },
      { x: 36, z: 18 },
    ],
  ]) {
    const { g, b, step } = spinFixture();
    Object.assign(b, pig);
    Object.assign(g.p, player);
    step(30);
    expect(b.act).toBe("Spin");
    for (let i = 0; i < 90; i++) {
      step(1);
      expect(Math.abs(g.p.x)).toBeLessThanOrEqual(37.62);
      expect(inside(g.p, 0.38)).toBe(false);
      expect(overTrough(g.p, 0.38)).toBe(false);
    }
    expect(g.p.hp).toBe(90);
    expect(Math.hypot(g.p.x - b.x, g.p.z - b.z)).toBeGreaterThan(7);
  }
  const { g, b, step } = spinFixture();
  Object.assign(b, { x: 33.25, z: 27.25 });
  Object.assign(g.p, { x: 37.5, z: 31.5 });
  step(45);
  expect(b.act).toBe("Idle");
});

test("Classic ambush lets the player retreat from a spin before the triple spray", () => {
  const g = new Game("classic");
  g.startAmbush();
  g.input.z = 1;
  for (let i = 0; i < 210 && !g.bs[1].nextSpin; i++) g.step(1 / 60);
  const b = g.bs[1];
  expect(b.act).toBe("Spin");
  const hp = g.p.hp;
  g.input.z = -1;
  for (let i = 0; i < 155; i++) {
    if (i === 30) g.input.z = 0;
    g.step(1 / 60);
    expect(g.bs.every((o) => o === b || o.act === "Idle")).toBe(true);
  }
  expect(g.p.hp).toBe(hp);
  expect(g.bs.every((o) => o.lift === 0)).toBe(true);
});

function corridaFixture(lost = 1, edition: Edition = "classic") {
  const g = new Game(edition);
  g.opening = false;
  const [first, second] = g.bs.filter((b) => b.i !== lost);
  Object.assign(first, { x: 0, z: 6, face: 0 });
  Object.assign(second, { x: 9, z: 6.5, face: -0.71 });
  Object.assign(g.p, { z: 17, pitch: 0 });
  g.damage(g.bs[lost], 160);
  const step = (frames: number, x = 0, z = 0) => {
    Object.assign(g.input, { x, z });
    for (let i = 0; i < frames; i++) g.step(1 / 60);
  };
  return { g, first, second, step };
}

test("Any Classic pair takes the first safe turn and locks two straight charges", () => {
  for (const id of [0, 1, 2]) {
    const { g, first, second, step } = corridaFixture(id);
    g.nextRoll = g.nextJump = 0;
    step(11);
    expect(g.corrida).toBeUndefined();
    step(1);
    expect(g.corrida?.first).toBe(first);
    expect(g.nextCorrida - g.t).toBeCloseTo(14);
    expect(second.act).toBe("Watch");
    step(90);
    expect(first.time).toBeCloseTo(-0.9);
    const yaw = first.face;
    step(18);
    step(36, 1);
    expect(first.face).toBe(yaw);
    expect(first.time).toBe(0);
    expect(second.time).toBeCloseTo(-2.4);
    step(90);
    expect(first.act).toBe("Brake");
    expect(first.z).toBeCloseTo(23);
    expect(second.time).toBeCloseTo(-0.9);
    const secondYaw = second.face;
    step(18);
    step(36, 1);
    expect(second.face).toBe(secondYaw);
    expect(second.time).toBe(0);
    step(40);
    expect([first.act, second.act]).toEqual(["Dazed", "Dazed"]);
    expect(g.p.hp).toBe(100);
    g.p.ammo = 0;
    step(30);
    expect([first, second].every((b) => throatOpen(b, g.t))).toBe(true);
    step(198);
    expect([first, second].some((b) => throatOpen(b, g.t))).toBe(false);
    expect(g.p.reload).toBeCloseTo(1 / 60);
    step(1);
    expect(g.p.ammo).toBe(6);
    expect(g.p.reload).toBe(0);
    expect(first.act).toBe("Dazed");
    const left = Math.round((4 - first.time) * 60);
    step(left - 1);
    expect(first.act).toBe("Dazed");
    step(1);
    expect(g.corrida).toBeUndefined();
  }
});

test("Standing still costs 14 HP once, slides off the shoulder and gives only a short rest", () => {
  const { g, first, second, step } = corridaFixture();
  let hits = 0;
  g.event = (name) => {
    if (name === "ouch") hits++;
  };
  step(215);
  expect(g.p.hp).toBe(86);
  expect(g.p.x).toBeLessThan(-4);
  expect(g.p.z).toBeLessThan(first.z);
  for (let i = 0; i < 200 && second.act !== "Brake"; i++) step(1);
  expect(second.act).toBe("Brake");
  expect([first.gaspAt, second.gaspAt]).toEqual([-Infinity, -Infinity]);
  expect(g.p.hp).toBe(86);
  expect(hits).toBe(1);
  step(95);
  expect(g.corrida).toBeDefined();
  step(1);
  expect(g.corrida).toBeUndefined();
});

test("A shove into the collision line cannot count as a dodge on either run", () => {
  for (const [firstMove, secondMove] of [
    [6, 36], // A late first sidestep gets pushed into the second pig's line.
    [36, 0], // Dodge the first, then take the second hit head on.
  ]) {
    const { g, first, second, step } = corridaFixture();
    const events: string[] = [];
    g.event = (name) => events.push(name);
    step(156 - firstMove);
    step(firstMove, 1);
    step(144 - secondMove);
    step(secondMove, 1);
    for (let i = 0; i < 100 && second.act !== "Brake"; i++) step(1);
    expect(events.filter((e) => e === "release Charge")).toHaveLength(2);
    expect(g.p.hp).toBe(86);
    expect(events).not.toContain("clash");
    expect([first.act, second.act]).toEqual(["Brake", "Brake"]);
    expect(dist(first, second)).toBeGreaterThanOrEqual(9);
    step(96);
    expect(g.corrida).toBeUndefined();
  }
});

test("A second kill during either windup or charge cancels both pigs' roles", () => {
  for (const ticks of [75, 165, 240, 310]) {
    for (const victim of [0, 2]) {
      const { g, step } = corridaFixture();
      step(ticks);
      expect(g.corrida).toBeDefined();
      g.damage(g.bs[victim], 160);
      expect(g.corrida).toBeUndefined();
      expect(g.nextCorrida).toBe(Infinity);
      expect(g.bs.find((b) => !b.dead)?.act).toBe("Idle");
      step(60);
      expect(g.corrida).toBeUndefined();
    }
  }
  const winter = corridaFixture(1, "winter");
  winter.step(180);
  expect(winter.g.corrida).toBeUndefined();
  expect(winter.g.nextCorrida).toBe(Infinity);
});

test("No charge through the barn or down a lane without a sidestep", () => {
  const { g, first, second, step } = corridaFixture();
  Object.assign(g.p, world(0, -12));
  Object.assign(first, world(0, 15));
  Object.assign(second, world(10, 18));
  step(18);
  expect(g.corrida).toBeUndefined();
  Object.assign(first, { x: 23, z: 24 });
  Object.assign(second, { x: 30, z: 18 });
  Object.assign(g.p, { x: 37.5, z: 31.5 });
  step(10);
  expect(g.corrida).toBeUndefined();
});

test("The charge stops at a fence, with the player still able to sidestep", () => {
  const { g, first, second, step } = corridaFixture();
  Object.assign(first, { x: 0, z: 14 });
  Object.assign(second, { x: 12, z: 13 });
  g.p.z = 26;
  step(102);
  expect(first.landing.z).toBeLessThanOrEqual(27.4);
  expect(first.landing.z).toBeGreaterThan(27);
  step(48, -1);
  step(60);
  expect(first.act).toBe("Brake");
  expect(first.z).toBeCloseTo(first.landing.z);
  expect(g.p.hp).toBe(100);
});

function lastPig(id = 1, edition: Edition = "classic") {
  const g = new Game(edition);
  g.opening = false;
  const b = g.bs[id];
  const events: string[] = [];
  g.event = (name) => events.push(name);
  Object.assign(g.p, { z: 17, ammo: 0 });
  Object.assign(b, { x: 0, z: 5, face: 0 });
  for (const other of g.bs) if (other !== b) g.damage(other, 160);
  g.nextRoll = g.nextJump = 0;
  function step(n: number) {
    for (let i = 0; i < n; i++) g.step(1 / 60);
  }
  function jumpFour(delay = 0.15) {
    until(finale.windup + delay);
    for (let i = 0; i < 4; i++) {
      g.input.jump = true;
      step(Math.round(finale.beat * 60));
    }
  }
  function until(t: number) {
    step(Math.round((t - b.time) * 60));
  }
  function shootApple(index = 0) {
    const a = g.finale!.apples[index];
    const p = g.p;
    p.yaw = Math.atan2(a.x - p.x, p.z - a.z);
    p.pitch = Math.min(1.34, Math.atan2(a.y - 1.85 - p.y, dist(a, p)));
    expect(g.shot(true)).toBe(false);
    expect(a.state).toBe("flying");
    g.input.fire = true;
    step(1);
    g.input.fire = false;
    expect(a.state).toBe("returning");
  }
  return { g, b, step, until, jumpFour, shootApple, events };
}

test("Any last Classic pig sweeps four times and accepts a return on each revolution", () => {
  for (const id of [0, 1, 2]) {
    const { g, b, step, until, jumpFour, shootApple, events } = lastPig(id);
    step(35);
    expect(g.finale).toBeUndefined();
    step(1);
    expect(g.finale?.boss).toBe(b);
    jumpFour();
    expect(g.p.hp).toBe(100);
    expect(g.p.ammo).toBe(6);
    expect(g.p.reload).toBe(0);
    expect(events.filter((n) => n === "jet sweep")).toHaveLength(4);
    expect(events).not.toContain("Roll");
    for (let i = 0; i < 5; i++) {
      const index = i * finale.perTurn;
      // Take the first apple before a later one can cross the sightline.
      until(firstApple + index * finale.interval + 0.2);
      expect(g.finale!.apples[index].y).toBeGreaterThan(18);
      shootApple(index);
      expect(g.lastHit.damage).toBe(20);
      expect(b.hp).toBe(160 - i * 20);
      step(26);
      expect(b.hp).toBe(140 - i * 20);
    }
    until(lastImpact);
    expect(b.gaspAt).toBe(-Infinity);
    expect(g.p.hp).toBe(100);
    expect(g.p.ammo).toBe(1);
    expect(events.filter((n) => n === "apple burst")).toHaveLength(45);
    step(70);
    expect(g.finale).toBeUndefined();
    expect(events.filter((n) => n === "wind up jets")).toHaveLength(1);
  }
});

test("The upright cannon turns five times and scatters 50 apples in 66-tick arcs", () => {
  const { g, b, step, until, events } = lastPig();
  step(36);
  until(firstApple - finale.interval);
  const start = b.face;
  const apples = g.finale!.apples;
  let previous = start;
  for (let i = 0; i < 50; i++) {
    until(firstApple + (7 / 60) * i);
    expect(apples).toHaveLength(i + 1);
    const a = apples[i];
    if (i >= 4) expect(apples[i - 4].y).toBeCloseTo(22, 1);
    expect(rollPose(b).pitch).toBeCloseTo(Math.PI / 2);
    expect(a.origin).toEqual(zone(b));
    expect(b.face - previous).toBeCloseTo(i === 0 ? Math.PI / 10 : Math.PI / 5);
    previous = b.face;
    if (i === 9)
      expect(apples.filter((q) => q.state === "flying")).toHaveLength(10);
    step(3);
    expect(zone(b).y).toBeCloseTo(a.origin.y - 0.19);
    expect(a.y).toBeGreaterThan(a.origin.y);
    expect(dist(a, a.origin)).toBeGreaterThan(0);
    expect(dist(a, a.target)).toBeLessThan(dist(a.origin, a.target));
  }
  until(lastApple + finale.interval);
  expect(b.face - start).toBeCloseTo(10 * Math.PI);
  const last = apples[49];
  until(lastApple + 28 / 60);
  expect(last.y).toBeCloseTo(22, 1);
  until(lastApple + 65 / 60);
  expect(last.state).toBe("flying");
  expect(last.y).toBeGreaterThan(0);
  expect(last.y).toBeLessThan(2);
  step(1);
  expect(events.filter((n) => n === "launch apple")).toHaveLength(50);
  expect(events.filter((n) => n === "apple burst")).toHaveLength(50);
  for (const a of apples) {
    expect(a.state).toBe("burst");
    expect(a.y).toBe(0);
    expect(dist(a, a.target)).toBeCloseTo(0);
  }
  expect(rollPose(b).pitch).toBeCloseTo(Math.PI / 2);
  step(36);
  expect(rollPose(b).pitch).toBe(0);
});

test("Even against the fence, the first apple of each turn can be shot as it leaves the snout", () => {
  const { g, b, step, until, shootApple, events } = lastPig();
  b.z = -27.4;
  g.p.z = b.z + 4.9;
  step(36);
  for (let i = 0; i < finale.count; i += finale.perTurn) {
    until(firstApple + i * finale.interval + 0.1);
    shootApple(i);
    step(26);
  }
  expect(events.filter((n) => n === "apple smack")).toHaveLength(5);
  expect(events).not.toContain("crit");
  expect(b.hp).toBe(60);
});

test("Only rear ground impacts linger through the first apple volley", () => {
  const { g, step, until } = lastPig();
  step(36);
  until(firstApple + 1);
  const marks = g.spray.contacts;
  expect(marks.length).toBeGreaterThan(0);
  expect(marks.every((q) => q.rear && q.sweep && q.kind === "ground")).toBe(
    true,
  );
  const first = marks[0];
  step(Math.round((first.time + 8 - g.t) * 60) - 1);
  expect(g.spray.contacts).toContain(first);
  step(1);
  expect(g.spray.contacts).not.toContain(first);
  expect(g.spray.contacts.length).toBeGreaterThan(0);
  until(lastImpact);
  step(48);
  expect(g.spray.contacts).toHaveLength(0);
});

test("A lethal hit stops both liquid jets and starts the duel immediately", () => {
  const { g, b, step, until } = lastPig();
  step(36);
  until(finale.windup + 0.2);
  for (const rear of [true, false]) {
    const stream = g.spray.packets.filter((q) => q.rear === rear);
    expect(stream.length).toBeGreaterThan(5);
    expect(stream[0].y).toBeLessThan(0.5);
    expect(stream.at(-1)!.y).toBeGreaterThan(1);
    expect(stream.every((q) => q.owner === b.i)).toBe(true);
  }
  g.damage(b, 160);
  expect(g.spray.packets).toHaveLength(0);
  expect(g.finale).toBeUndefined();
  expect(g.duel?.boss).toBe(b);
});

test("The last pig waits for revolver range and catches a retreat to the fence", () => {
  const { g, b, step, until } = lastPig();
  g.p.z = b.z + 18;
  step(36);
  expect(g.finale).toBeUndefined();
  g.p.z = b.z + 12;
  step(1);
  expect(g.finale?.boss).toBe(b);
  until(finale.windup);
  g.input.z = -1;
  until(firstApple);
  expect(dist(g.p, b)).toBeGreaterThan(22);
  expect(g.p.hp).toBe(54);
  until(lastImpact);
  expect(g.phase).toBe("lost");
});

test("Both jets reach 22 m and can still be jumped or blocked by the barn", () => {
  for (const [distance, jump, hp] of [
    [21.9, false, 76],
    [21.9, true, 100],
    [22.1, false, 96],
  ] as const) {
    const { g, b, step, until, jumpFour } = lastPig();
    step(36);
    g.p.z = b.z + distance;
    if (jump) jumpFour(0.4);
    until(firstApple);
    expect(g.p.hp).toBe(hp);
  }
  const { g, b, step, until } = lastPig();
  step(36);
  Object.assign(b, world(0, 11));
  Object.assign(g.p, world(0, -9));
  until(firstApple);
  expect(g.p.hp).toBe(100);
});

test("The windup stays dry and the flood reaches 22 m over both rotations", () => {
  const { g, b, step, until } = lastPig();
  step(36);
  const attack = g.finale!;
  until(finale.windup);
  expect(attack.floodProgress).toBe(0);
  expect(attack.flooded({ x: width, z: depth })).toBe(false);
  until(finale.windup + 1.9);
  expect(attack.floodProgress).toBeCloseTo(0.5);
  for (const [x, z] of [
    [37, 5],
    [-37, 5],
    [0, 31],
    [0, -31],
    [-37, -31],
  ])
    expect(attack.flooded({ x, z })).toBe(true);
  expect(attack.flooded({ x: 24, z: b.z })).toBe(false);
  until(finale.windup + 3);
  expect(attack.flooded({ x: 24, z: b.z })).toBe(true);
  expect(attack.flooded({ x: 23, z: b.z })).toBe(false);
  until(spinEnd);
  expect(attack.floodProgress).toBeCloseTo(1);
  for (let x = -width; x <= width; x += 2)
    for (let z = -depth; z <= depth; z += 2)
      expect(attack.flooded({ x, z })).toBe(dist({ x, z }, b) > finale.reach);
  g.damage(b, 160);
  expect(g.finale).toBeUndefined();
  expect(g.pools).toHaveLength(0);
});

test("both walking and sprinting to the fence meet the flood on the first turn", () => {
  for (const sprint of [false, true]) {
    const { g, b, step, until } = lastPig();
    g.p.z = b.z + 14;
    if (sprint) g.p.ammo = 6; // Otherwise the automatic reload holds the walking pace.
    step(36);
    g.input.z = -1;
    g.input.sprint = sprint;
    until(finale.windup + finale.beat);
    expect(g.runner.energy < 1).toBe(sprint);
    expect(dist(g.p, b)).toBeGreaterThan(22);
    expect(g.finale!.flooded(g.p)).toBe(true);
    until(finale.windup + 2 * finale.beat);
    expect(g.p.hp).toBeLessThan(100);
  }
});

test("Hiding in the far corner cannot outlast the apple barrage", () => {
  const { g, step, until } = lastPig();
  step(36);
  Object.assign(g.p, { x: -37, z: -31 });
  until(finale.windup);
  expect(g.p.hp).toBe(100);
  until(finale.windup + 1.2);
  expect(g.p.hp).toBe(96);
  until(lastImpact);
  expect(g.phase).toBe("lost");
  expect(g.finale).toBeUndefined();
});

test("The flood gives time to turn back and escalating damage resets inside", () => {
  const { g, b, step, until } = lastPig();
  step(36);
  until(spinEnd + 0.55);
  // Stay beyond the reach of even the outermost apple explosions.
  const enter = () => {
    g.p.z = b.z + 26;
  };
  const leave = () => {
    g.p.z = b.z + 20;
  };
  const hp = g.p.hp;
  enter();
  step(35);
  expect(g.p.hp).toBe(hp);
  step(1);
  expect(g.p.hp).toBe(hp - 4);
  step(48);
  expect(g.p.hp).toBe(hp - 12);
  leave();
  step(12);
  enter();
  step(36);
  expect(g.p.hp).toBe(hp - 16);
});

test("Standing still takes four passes and only the blasts that cover the player", () => {
  const { g, b, step, until, events } = lastPig();
  step(36);
  until(firstApple);
  expect(events.filter((n) => n === "drenched" || n === "soiled")).toEqual([
    "drenched",
    "soiled",
    "drenched",
    "soiled",
  ]);
  expect(g.p.hp).toBe(76);
  expect(g.spray.packets).toHaveLength(0);
  until(lastImpact);
  const hits = g.finale!.apples.filter(
    (a) => dist(a.target, g.p) <= finale.blast,
  );
  expect(hits).toHaveLength(5);
  expect(events.filter((n) => n === "apple burst")).toHaveLength(50);
  expect(g.p.hp).toBe(76 - 8 * hits.length);
  expect(b.hp).toBe(160);
});

test("Each turn covers the old position while the remaining bombs spread around the pig", () => {
  const { g, b, step, until, jumpFour, events } = lastPig();
  step(36);
  jumpFour();
  const center = { x: g.p.x, z: g.p.z };
  g.input.x = 1;
  until(firstApple + 0.9);
  g.input.x = 0;
  until(lastImpact);
  const targets = g.finale!.apples.map((a) => a.target);
  expect(targets).toHaveLength(50);
  for (let i = 0; i < targets.length; i += finale.perTurn) {
    const ring = targets.slice(i, i + finale.perTurn);
    expect(dist(ring[0], center)).toBeGreaterThanOrEqual(1.69);
    expect(dist(ring[0], center)).toBeLessThanOrEqual(2.71);
    expect(dist(ring[0], g.p)).toBeGreaterThan(10);
    expect(ring.some((q) => q.x < b.x - 3)).toBe(true);
    expect(ring.some((q) => q.x > b.x + 3)).toBe(true);
    expect(ring.some((q) => q.z < b.z - 3)).toBe(true);
  }
  expect(events.filter((n) => n === "apple burst")).toHaveLength(50);
  expect(b.hp).toBe(160);
});

test("Random volleys cover the outer yard as well as the inner lanes", () => {
  const b = { x: 0, z: 5 },
    p = { x: 0, z: 17 };
  let seed = 41;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const lanes: (typeof b)[][] = [[], []];
  for (let x = -21; x <= 21; x += 2)
    for (let z = -21; z <= 21; z += 2) {
      const q = { x: b.x + x, z: b.z + z };
      const r = dist(b, q);
      if (
        r < 5 ||
        r > 22 ||
        inside(q, 0.5) ||
        overTrough(q, 0.5) ||
        blocked(b, q, 0.5)
      )
        continue;
      lanes[r < 16 ? 0 : 1].push(q);
    }
  for (let i = 0; i < 32; i++) {
    const targets = bombTargets(b, p, random);
    expect(targets).toHaveLength(50);
    for (const lane of lanes) {
      const hit = lane.filter((q) =>
        targets.some((a) => dist(q, a) <= finale.blast),
      );
      expect(hit.length / lane.length).toBeGreaterThan(0.55);
    }
  }
});

test("Bombs vary between volleys and stay in the yard on the visible side of cover", () => {
  for (const [b, p] of [
    [
      { x: 24, z: 31 },
      { x: 37, z: 31 },
    ],
    [world(-5, 20), world(-5, 9)],
    [world(0, 12), world(0, -9)],
  ]) {
    const volley = bombTargets(b, p, () => 0.2);
    expect(volley).not.toEqual(bombTargets(b, p, () => 0.7));
    expect(volley).toHaveLength(50);
    for (const q of volley) {
      expect(dist(q, b)).toBeGreaterThanOrEqual(5);
      expect(dist(q, b) + finale.radius).toBeLessThanOrEqual(22);
      expect(Math.abs(q.x) + finale.radius).toBeLessThanOrEqual(width);
      expect(Math.abs(q.z) + finale.radius).toBeLessThanOrEqual(depth);
      expect(inside(q, finale.radius)).toBe(false);
      expect(overTrough(q, finale.radius)).toBe(false);
      expect(blocked(b, q, finale.radius)).toBe(false);
    }
  }
});

test("The vest stops bullets from the rise to the last impact, including boosted mouth shots", () => {
  const { g, b, step, until, events } = lastPig();
  step(36);
  until(spinEnd);
  expect(g.bulletproof(b)).toBe(false);
  g.damage(b, 10);
  const previousHit = { ...g.lastHit };
  until(spinEnd + 0.1);
  expect(g.bulletproof(b)).toBe(true);
  g.damage(b, 160, true);
  until(firstApple - 0.1);
  g.p.pitch = Math.atan2(4, dist(g.p, b));
  g.shot();
  const q = zone(b);
  g.p.yaw = Math.atan2(q.x - g.p.x, g.p.z - q.z);
  g.p.pitch = Math.atan2(q.y - 1.85, dist(g.p, q));
  g.shot();
  expect(events.filter((e) => e === "ricochet")).toHaveLength(2);
  expect(g.lastHit).toEqual(previousHit);
  expect(g.p.ammo).toBe(4);
  expect(b.hp).toBe(150);
  expect(b.gaspAt).toBe(-Infinity);
  until(lastImpact - 1 / 60);
  expect(g.bulletproof(b)).toBe(true);
  step(1);
  expect(g.bulletproof(b)).toBe(false);
  g.damage(b, 10);
  expect(b.hp).toBe(140);
});

test("The vest waits for a late return even after the last scheduled explosion", () => {
  const { g, b, step, until } = lastPig();
  step(36);
  until(lastImpact - 0.1);
  const attack = g.finale!;
  attack.reflect(g, attack.apples.at(-1)!);
  until(lastImpact);
  expect(g.bulletproof(b)).toBe(true);
  step(20);
  expect(b.hp).toBe(140);
  expect(g.bulletproof(b)).toBe(false);
});

test("A returned apple can trigger the duel through the vest without leaving live bombs", () => {
  const { g, b, step, until, shootApple, events } = lastPig();
  step(36);
  g.damage(b, 145);
  until(firstApple + 0.2);
  shootApple();
  step(26);
  expect(g.finale).toBeUndefined();
  expect(g.duel?.boss).toBe(b);
  expect(b.hp).toBe(1);
  expect(g.p.hp).toBe(76);
  step(160);
  expect(events).not.toContain("apple burst");
  expect(events).not.toContain("win");
  winDuel(g);
  expect(events.filter((name) => name === "win")).toHaveLength(1);
  expect(g.phase).toBe("won");
});

test("The solo attack waits for line of sight and is absent in Winter", () => {
  const { g, b, step } = lastPig();
  Object.assign(g.p, world(0, -12));
  Object.assign(b, world(0, 15));
  step(50);
  expect(g.finale).toBeUndefined();
  Object.assign(g.p, { x: 0, z: 17 });
  Object.assign(b, { x: 0, z: 5 });
  step(1);
  expect(g.finale?.boss).toBe(b);
  const winter = lastPig(1, "winter");
  winter.step(96);
  expect(winter.g.finale).toBeUndefined();
});
