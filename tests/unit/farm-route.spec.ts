import {
  world,
  wall,
  hayStack,
  winterCover,
  local,
  barn,
  inside,
  blocked,
  pigBeds,
  photoSpot,
  dayTrough,
  overTrough,
  trough,
} from "../../src/farm/yard";
import { farmExit, roadSide } from "../../src/farm/barn/departure";
import type { Edition } from "../../src/farm/edition";
import { test, expect } from "@playwright/test";
import { keepDuration, Game } from "../../src/farm/sim";
import { basketSpots } from "../../src/farm/intro/apple-placement";
import { farmLight } from "../../src/farm/intro/day-one";
import { winDuel, atTrough } from "./farm-fixtures";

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
  expect(blocked(world(7.1, 10), world(7.1, -10))).toBe(true);
  expect(winterCover.blocked(world(7.1, 10), world(7.1, -10))).toBe(false);
  expect(blocked(world(11.3, 10), world(11.3, -10))).toBe(false);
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

function firstMorning() {
  const game = new Game("classic");
  game.beginFeeding("day-one");
  const feeding = game.feeding!;
  const wait = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) game.step(1 / 60);
  };
  wait(5);
  expect(feeding.farmTime).toBe(0);
  feeding.arrival!.skip();
  wait(1.2);
  expect(game.canMove).toBe(true);
  const day = feeding.day!;
  const place = (dx = 0, index = day.placement.apples.length) => {
    const before = day.placement.apples.length;
    const { x, y } = basketSpots[index];
    day.placement.point(x, y);
    expect(day.placement.hovered).toBe(index);
    expect(day.placement.grab()).toBe(true);
    day.placement.grip!.move(dx, -0.23);
    day.placement.release();
    wait(0.9);
    expect(day.placement.apples).toHaveLength(before + 1);
  };
  return { game, feeding, day, wait, place };
}

test("Classic day one · one basket at the shared trough wakes all three without an ambush", () => {
  const { game: g, feeding, day, wait, place } = firstMorning();
  const events: string[] = [];
  g.event = (name) => events.push(name);
  expect(g.feedPigs()).toBe(false);
  followRoute(g, [
    [0, 8.5],
    [0, 5.05],
  ]);
  g.p.yaw = -barn.yaw;
  expect(g.takeApples()).toBe(true);
  followRoute(g, [[0, 8.5]]);
  const corner = local({ x: dayTrough.x + 7, z: dayTrough.z + 2.7 });
  const spot = local({ x: dayTrough.x + 3, z: dayTrough.z + 2.7 });
  followRoute(g, [
    [corner.x, corner.z],
    [spot.x, spot.z],
  ]);
  g.p.yaw = Math.PI;
  expect(g.feedPigs()).toBe(false);
  g.p.yaw = 0;
  expect(g.feedPigs()).toBe(true);
  expect(g.feedPigs()).toBe(false);
  expect(g.canMove).toBe(false);
  wait(1.15);
  expect(g.canMove).toBe(true);
  expect(day.placement.hovered).toBe(-1);
  expect(day.placement.grab()).toBe(false);
  place(0.22, 1);
  expect(day.placement.hovered).toBe(-1);
  expect(day.placement.grab()).toBe(false);
  place(0, 2);
  expect(day.elapsed).toBe(-1);
  place(-0.22, 0);
  expect(day.placement.apples.map((a) => a.index)).toEqual([1, 2, 0]);
  expect(day.placement.apples.map((a) => a.seat)).toEqual([2, 1, 0]);
  wait(0.65);
  expect(day.awake(2)).toBe(true);
  expect(day.awake(0)).toBe(false);
  wait(0.5);
  expect(g.bs.every((b) => day.awake(b.i))).toBe(true);
  wait(0.9);
  expect(g.canMove).toBe(true);
  expect(g.feedPigs()).toBe(false);
  expect(feeding.stage).toBe("fed");
  expect(g.takeApples()).toBe(false);
  for (let frame = 0; frame < 100; frame++) {
    g.step(1 / 60);
    for (let i = 1; i < 3; i++) {
      const dx = g.bs[i].x - g.bs[i - 1].x;
      if (dx < 4.6) throw Error("Pigs crossed paths at the rail");
    }
  }
  for (const b of g.bs) {
    expect(b.z).toBeGreaterThan(pigBeds[b.i].z + 4);
    expect(b.z + Math.cos(b.face) * 3.7).toBeCloseTo(dayTrough.z);
    expect(Math.abs(b.x + Math.sin(b.face) * 3.7 - dayTrough.x)).toBeLessThan(
      dayTrough.length / 2,
    );
  }
  wait(12);
  expect(events.filter((name) => name === "apple plop")).toHaveLength(3);
  expect(events.filter((name) => name === "crunch")).toHaveLength(9);
  expect(events).not.toContain("wake");
  expect(g.bs).toMatchObject(pigBeds);
  expect(g.bs.every((b) => !day.awake(b.i) && b.face === 0)).toBe(true);
  expect(g.gateOpening).toBe(1);
  expect(g.phase).toBe("feeding");
  expect(g.t).toBe(0);
});

test("Classic day one · a short drag, a cancel and walking away preserve the apples", () => {
  const { game, day, wait, place } = firstMorning();
  Object.assign(game.p, world(0, 5.05), { yaw: -barn.yaw });
  expect(game.takeApples()).toBe(true);
  Object.assign(game.p, { x: dayTrough.x, z: dayTrough.z + 2.7, yaw: 0 });
  expect(game.feedPigs()).toBe(true);
  wait(1);
  const hand = day.placement;
  hand.point(basketSpots[0].x, basketSpots[0].y);
  expect(hand.grab()).toBe(true);
  expect(hand.grab()).toBe(false);
  hand.grip!.move(0.1, -0.07);
  wait(2);
  expect(game.canMove).toBe(false);
  expect(hand.apples).toHaveLength(0);
  hand.release();
  wait(0.4);
  expect(game.canMove).toBe(true);
  expect(hand.apples).toHaveLength(0);
  place();
  hand.point(basketSpots[1].x, basketSpots[1].y);
  expect(hand.grab()).toBe(true);
  hand.grip!.move(0, -0.3);
  wait(1);
  expect(hand.grip!.overTrough).toBe(true);
  hand.cancel();
  expect(game.canMove).toBe(true);
  game.input.z = -1;
  wait(0.24);
  game.input.z = 0;
  expect(hand.active).toBe(false);
  expect(hand.grab()).toBe(false);
  expect(hand.apples).toHaveLength(1);
  game.input.z = 1;
  wait(0.18);
  game.input.z = 0;
  expect(game.feedPigs()).toBe(true);
  wait(1);
  place();
  place();
  expect(new Set(hand.apples.map((a) => a.seat)).size).toBe(3);
  expect(day.elapsed).toBeGreaterThan(0);
});

test("Classic day one · sunset never closes the barn or starts a fight", () => {
  const { game, feeding, wait, place } = firstMorning();
  expect(feeding.daylight).toBeCloseTo(-1);
  wait(32);
  expect(feeding.daylight).toBe(0);
  wait(38);
  expect(feeding.daylight).toBeCloseTo(1 / 3, 1);
  wait(65);
  expect(feeding.daylight).toBe(1);
  expect(farmLight(900)).toBe(1);
  Object.assign(game.p, world(0, 5.05), { yaw: -barn.yaw });
  expect(game.takeApples()).toBe(true);
  Object.assign(game.p, { x: dayTrough.x, z: dayTrough.z + 2.9, yaw: 0 });
  game.input.z = 1;
  wait(1);
  expect(overTrough(game.p, 0.38, dayTrough)).toBe(false);
  expect(game.p.z).toBeGreaterThan(dayTrough.z);
  expect(game.p.z).toBeLessThan(dayTrough.z + 1.1);
  game.input.jump = true;
  wait(0.2);
  expect(game.feedPigs()).toBe(false);
  game.input.z = 0;
  wait(1);
  expect(game.p.y).toBeCloseTo(trough.height);
  expect(game.feedPigs()).toBe(false);
  game.input.z = -1;
  wait(0.32);
  game.input.z = 0;
  wait(0.4);
  expect(game.p.y).toBe(0);
  game.hand.reduced = true;
  game.p.pitch = -0.22;
  expect(game.feedPigs()).toBe(true);
  wait(1.15);
  place();
  place();
  place();
  wait(4);
  expect(game.p.pitch).toBe(-0.22);
  expect(game.p.z).toBeGreaterThan(dayTrough.z + 2.4);
  expect(game.phase).toBe("feeding");
  expect(game.slots?.drop).toBeUndefined();
  expect(game.t).toBe(0);
  expect(game.p.hp).toBe(100);
});

test("Classic day one · clear the rail from both ends or right next to the board", () => {
  for (const side of [-1, 0, 1]) {
    const { game, wait, place } = firstMorning();
    Object.assign(game.p, world(0, 5.05), { yaw: -barn.yaw });
    expect(game.takeApples()).toBe(true);
    Object.assign(game.p, {
      x: dayTrough.x + side * 4.95,
      z: dayTrough.z + (side ? -2.35 : 1),
      yaw: -side * 1.65,
    });
    expect(game.feedPigs()).toBe(true);
    for (let frame = 0; frame < 120; frame++) {
      game.step(1 / 60);
      if (overTrough(game.p, 0.38, dayTrough))
        throw Error("Walked through a trough");
    }
    expect(game.p.x).toBeCloseTo(dayTrough.x);
    place();
    place();
    place();
    wait(1.5);
    expect(game.p.z).toBeGreaterThan(dayTrough.z + 5.5);
    if (!side) game.input.z = 1;
    wait(3);
    expect(game.p.z).toBeGreaterThan(dayTrough.z + 2.5);
  }
});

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
      [photoSpot.x, -3.1],
    ]);
    g.p.yaw = Math.PI - barn.yaw;
    expect(g.canTakePhoto).toBe(false);
    g.p.yaw = -barn.yaw;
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
    expect(g.canRide).toBe(false);
    followRoute(g, [[-0.35, -3.1]]);
    expect(g.canTakePhoto).toBe(false);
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

test("Classic hay protects both columns during chores, combat and departure, with no phantom Winter cover", () => {
  const { x, z, spacing } = hayStack;
  for (const mode of ["day", "fight", "explore", "winter"]) {
    const g = new Game(mode === "winter" ? "winter" : "classic");
    if (mode === "day") g.beginFeeding("farm");
    if (mode === "explore") g.phase = "explore";
    for (const column of [x, x + spacing]) {
      for (const sign of [-1, 1]) {
        Object.assign(g.p, world(column, z + sign * 3));
        const end = walkTo(g, column, z);
        if (mode === "winter") expect(Math.abs(end.z - z)).toBeLessThan(0.11);
        else expect((end.z - z) * sign).toBeGreaterThan(1.1);
      }
    }
    Object.assign(g.p, world(13, z));
    const q = walkTo(g, x + spacing, z);
    if (mode === "winter") expect(q.x).toBeLessThan(x + spacing + 0.12);
    else expect(q.x).toBeGreaterThan(11.3);
  }
  expect(
    wall(world(x, 9), -Math.sin(barn.yaw), -Math.cos(barn.yaw)),
  ).toBeCloseTo(9 - z - hayStack.halfDepth - hayStack.stagger);
});
