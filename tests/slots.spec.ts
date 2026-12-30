import { test, expect } from "@playwright/test";
import { Game, player } from "../src/sim";
import { HogSlots, slotRules, type SlotEmitter } from "../src/slots";
import { landing, skyRules } from "../src/sky-spin";
import {
  barn,
  blocked,
  distance,
  inside,
  local,
  wall,
  world,
} from "../src/yard";

const dt = 1 / 60;
const atMachine = (depth = 3.5) => ({
  ...player(),
  x: slotRules.x + Math.sin(barn.yaw) * depth,
  z: slotRules.z + Math.cos(barn.yaw) * depth,
  yaw: -barn.yaw,
  pitch: 0,
  hp: 44,
});
function advance(
  q: HogSlots,
  p: ReturnType<typeof player>,
  frames: number,
  emit: SlotEmitter = () => {},
) {
  for (let i = 0; i < frames; i++) q.tick(dt, p, emit);
}

test("cabinet is solid, left of the gates, with a precise reticle and generous lever reach", () => {
  const g = new Game("winter"),
    q = g.slots,
    p = atMachine(4);
  expect(local(slotRules).x).toBeLessThan(-5);
  expect(inside(slotRules)).toBe(true);
  expect(inside(world(0, barn.h + 1), 0.38)).toBe(false);
  expect(wall(p, Math.sin(p.yaw), -Math.cos(p.yaw))).toBeCloseTo(4 - 0.83);
  expect(blocked(world(-8, 7), world(-2, 7))).toBe(true);
  expect(q.focused(p)).toBe(true);
  expect(q.focused({ ...p, pitch: 0.8 })).toBe(false);
  expect(q.focused({ ...p, yaw: p.yaw + 0.63 })).toBe(false);
  expect(q.near({ ...p, yaw: p.yaw + 0.63 })).toBe(true);
  g.p = p;
  g.input.z = 1;
  for (let i = 0; i < 50; i++) g.step(dt);
  expect(inside(g.p, 0.38)).toBe(false);
  expect(distance(g.p, slotRules)).toBeLessThan(3);
});

test("raised coins require jumping and a cleared zone before respawning", () => {
  const q = new HogSlots(() => 0.5),
    p = player();
  expect(q.coins).toHaveLength(7);
  expect(q.coins.filter((c) => c.high)).toHaveLength(3);
  for (const [i, coin] of q.coins.entries()) {
    expect(inside(coin, 1.3)).toBe(false);
    Object.assign(p, { x: coin.x, z: coin.z, y: 0 });
    advance(q, p, 1);
    expect(q.wallet).toBe(i + Number(!coin.high));
    p.y = 1.2;
    advance(q, p, 2);
    expect(q.wallet).toBe(i + 1);
    expect(coin.cool).toBeGreaterThan(22);
    expect(coin.cool).toBeLessThan(30);
  }
  advance(q, p, 1800);
  expect(q.wallet).toBe(7);
  expect(q.coins[6].cool).toBeGreaterThan(0);
  advance(q, player(), 130);
  expect(q.coins[6]).toMatchObject({ cool: 0, high: true });
  expect(q.start(atMachine(), () => {})).toBe(true);
  expect(q.wallet).toBe(4);
  expect(q.collected).toBe(7);
  expect(new HogSlots().collected).toBe(0);
});

test("spin checks wallet, proximity, orientation and cannot double-charge", () => {
  const g = new Game("winter"),
    q = g.slots;
  g.p = atMachine();
  q.wallet = 2;
  expect(g.trySpin()).toBe(false);
  q.wallet = 6;
  g.p.yaw += Math.PI;
  expect(g.trySpin()).toBe(false);
  g.p = atMachine(6);
  expect(g.trySpin()).toBe(false);
  g.p = atMachine();
  expect(g.trySpin()).toBe(true);
  expect(g.trySpin()).toBe(false);
  advance(q, g.p, 134);
  expect(g.trySpin()).toBe(false);
  expect(q.wallet).toBe(3);
  advance(q, g.p, 110);
  expect(g.trySpin()).toBe(true);
  expect(q.wallet).toBe(0);
  expect(new Game().slots.wallet).toBe(0);
});

for (const [roll, type] of [
  [0.299, "heal"],
  [0.3, "power"],
  [0.55, "miss"],
] as const)
  test("three reels settle on " + type + " after the player leaves", () => {
    const q = new HogSlots(() => roll),
      p = atMachine(),
      sounds: string[] = [];
    const emit: SlotEmitter = (kind, index) =>
      sounds.push(kind + (index ?? ""));
    q.wallet = 3;
    q.start(p, emit);
    p.x = 22;
    advance(q, p, 133, emit);
    expect(q.spin?.stops).toBe(2);
    expect(q.result).toBeNull();
    expect(p.hp).toBe(44);
    advance(q, p, 1, emit);
    expect(q.result?.type).toBe(type);
    expect(new Set(q.reels).size === 1).toBe(type !== "miss");
    expect(p.hp).toBe(type === "heal" ? 84 : 44);
    expect(q.power).toBe(type === "power" ? 10 : 0);
    advance(q, p, 109, emit);
    expect(q.result).toBeNull();
    expect(sounds.filter((s) => s !== "ratchet")).toEqual([
      "pull",
      "clack1",
      "clack2",
      "clack3",
      type,
      ...(type === "heal" ? ["uncork", "gulp1", "gulp2"] : []),
    ]);
  });

test("health caps at 100 and a second lightning prize refreshes the timer", () => {
  const q = new HogSlots(() => 0),
    p = atMachine();
  p.hp = 91;
  q.wallet = 9;
  for (const roll of [0.2, 0.4, 0.5]) {
    q.random = () => roll;
    expect(q.start(p, () => {})).toBe(true);
    advance(q, p, 134);
    expect(p.hp).toBe(100);
    expect(q.result?.gained).toBe(roll === 0.2 ? 9 : 0);
    expect(q.power).toBe(roll === 0.2 ? 0 : 10);
    advance(q, p, 110);
  }
});

test("a paid Winter boost doubles real shots for ten seconds and respects the 14 m range", () => {
  const g = new Game("winter"),
    q = (g.slots = new HogSlots(() => 0.45));
  const fire = (z = 8) => {
    Object.assign(g.p, { x: 0, z, yaw: 0, pitch: 0 });
    g.shot();
    return g.bs[1].hp;
  };
  expect(fire()).toBe(150);
  g.p = atMachine();
  q.wallet = 3;
  expect(g.trySpin()).toBe(true);
  advance(q, g.p, 134);
  g.shot(true);
  expect(g.powerShot).toBeNull();
  expect(fire(14.01)).toBe(150);
  expect(g.powerShot?.hit).toBe(false);
  expect(fire(14)).toBe(130);
  expect(g.lastHit.damage).toBe(20);
  expect(g.powerShot?.hit).toBe(true);
  advance(q, g.p, 599);
  expect(q.power).toBeGreaterThan(0);
  advance(q, g.p, 1);
  expect(fire()).toBe(120);
  expect(g.powerShot).toBeNull();
});

test("Winter victory freezes score and pickups while the paid spin, drink and reload finish", () => {
  const g = new Game("winter"),
    q = (g.slots = new HogSlots(() => 0.1));
  g.p = atMachine();
  g.p.ammo = 2;
  g.input.reload = true;
  g.step(dt);
  expect(g.loading?.initial).toBe(2);
  const { x, z } = g.p;
  q.wallet = 3;
  g.t = 32;
  g.trySpin();
  g.phase = "won";
  q.coins[0] = { x, z, high: false, cool: 0 };
  g.input.z = 1;
  g.input.fire = true;
  for (let i = 0; i < 168; i++) g.stepVictory(dt);
  expect(g.victoryComplete).toBe(false);
  expect(q.result?.type).toBe("heal");
  for (let i = 0; i < 80; i++) g.stepVictory(dt);
  expect(g.victoryComplete).toBe(true);
  expect(g.t).toBe(32);
  expect(g.p).toMatchObject({ x, z, ammo: 6, reload: 0, hp: 84 });
  expect(q.wallet).toBe(0);
  q.wallet = 3;
  expect(g.trySpin()).toBe(false);
});

test("live route collects three coins, jumps and wins a spin while the bosses attack", () => {
  const g = new Game(),
    q = (g.slots = new HogSlots(() => 0.5));
  g.input.z = 1;
  for (const target of [q.coins[6], q.coins[2], q.coins[0], atMachine(4)]) {
    for (let i = 0; i < 600; i++) {
      const gap = distance(target, g.p);
      if ("cool" in target ? target.cool > 0 : gap < 0.17) break;
      g.p.yaw = Math.atan2(target.x - g.p.x, g.p.z - target.z);
      g.input.jump = "high" in target && target.high && gap < 4.2 && !g.p.y;
      g.step(dt);
    }
  }
  expect(q.wallet).toBe(3);
  g.input.z = 0;
  g.p.yaw = -slotRules.yaw;
  expect(g.trySpin()).toBe(true);
  for (let n = 0; n < 134; n++) g.step(dt);
  expect(q.result?.type).toBe("power");
  expect(g.p.hp).toBeGreaterThan(0);
  expect(g.p.hp).toBeLessThan(100);
});

function freeSpin(first: number, last = first) {
  const game = new Game();
  const q = game.slots;
  game.opening = false;
  game.trio = game.nextJump = game.next = game.nextRoll = 100;
  q.drop = { x: 0, z: 23, yaw: 0, tilt: 0, age: 1 };
  const rolls = [first, last];
  q.random = () => rolls.shift() ?? 0.6;
  expect(game.trySpin()).toBe(true);
  expect(game.trySpin()).toBe(false);
  expect(q.spins).toBe(1);
  expect(q.wallet).toBe(0);
  return game;
}

test("Classic drops open for seven seconds, clear their collision and repeat", () => {
  const game = new Game(),
    q = game.slots,
    p = game.p;
  expect(q.coins).toHaveLength(0);
  expect(q.nextDrop + skyRules.fall).toBeGreaterThanOrEqual(12);
  expect(q.nextDrop + skyRules.fall).toBeLessThanOrEqual(15);
  expect(game.trySpin()).toBe(false);
  q.nextDrop = 0;
  const events: string[] = [];
  advance(q, p, 1, (k) => events.push(k));
  const site = q.drop!;
  expect(inside(site, 2)).toBe(false);
  expect(blocked(p, site)).toBe(false);
  expect(q.blocks(site)).toBe(false);
  expect(q.ready).toBe(false);
  expect(q.nextDrop).toBeGreaterThanOrEqual(22);
  expect(q.nextDrop).toBeLessThanOrEqual(28);
  const { x, z, yaw } = site;
  p.yaw += 1;
  advance(q, p, 75, (k) => events.push(k));
  expect(q.drop).toMatchObject({ x, z, yaw });
  expect(events).toEqual(["whistle", "land"]);
  expect(q.ready).toBe(false);
  expect(q.blocks(site)).toBe(true);
  advance(q, p, 15, (k) => events.push(k));
  expect(events).toEqual(["whistle", "land", "coin"]);
  expect(q.ready).toBe(true);
  advance(q, p, 419);
  expect(q.ready).toBe(true);
  advance(q, p, 1);
  expect(q.ready).toBe(false);
  expect(q.blocks(site)).toBe(true);
  advance(q, p, 12, (k) => events.push(k));
  expect(q.blocks(site)).toBe(false);
  expect(q.hit(p)).toBeUndefined();
  advance(q, p, 84, (k) => events.push(k));
  expect(events).toEqual(["whistle", "land", "coin", "shatter"]);
  expect(q.drop).toBeUndefined();
  p.yaw = 0;
  advance(q, p, Math.ceil(q.nextDrop * 60) + 1);
  expect(q.drop).toBeDefined();
});

test("meteors stay in either visible sector and wait when both are blocked", () => {
  const p = player();
  for (const roll of [0, 0.21, 0.48, 0.5, 0.82, 0.999]) {
    const d = landing(
      p,
      () => roll,
      () => false,
    )!;
    expect((Math.abs(d.yaw) * 180) / Math.PI).toBeCloseTo(22 + 13 * roll);
    expect(distance(p, d)).toBeCloseTo(14 + 4 * roll);
    expect((Math.abs(d.tilt) * 180) / Math.PI).toBeCloseTo(8 + 4 * roll);
    expect(Math.sign(d.tilt)).toBe(-Math.sign(d.x));
  }
  const g = new Game();
  const q = g.slots;
  q.random = () => 0.25;
  q.nextDrop = 0;
  g.p.yaw = Math.PI;
  g.step(dt);
  expect(q.drop).toBeUndefined();
  g.p.yaw = 0;
  // The left site itself is dry but the run to it crosses vomit.
  g.pools.push({
    kind: "vomit",
    x: -3.2,
    z: 21.2,
    life: 4,
    radius: 1.2,
    owner: 0,
  });
  for (let i = 0; i < 31; i++) g.step(dt);
  expect(q.drop!.x).toBeGreaterThan(0);
});

test("a due whistle waits through suction, the blast and a running prize", () => {
  const g = new Game();
  const q = g.slots;
  q.nextDrop = 0;
  for (const act of ["Roll", "Blast"] as const) {
    g.start(g.bs[1], act);
    g.step(dt);
    expect(q.drop).toBeUndefined();
  }
  g.bs[1].act = "Idle";
  q.prize = "disco";
  q.remaining = 0.3;
  for (let i = 0; i < 17; i++) g.step(dt);
  expect(q.drop).toBeUndefined();
  g.step(dt);
  expect(q.drop).toBeDefined();
});

test("the side and back of a drop stop shots without locking the right reel", () => {
  const game = freeSpin(0.66),
    q = game.slots;
  advance(q, game.p, 130);
  Object.assign(game.p, { x: 0.595, z: 19, yaw: Math.PI, pitch: 0 });
  expect(q.hit(game.p)?.d).toBeCloseTo(4 - 1.02);
  game.shot();
  Object.assign(game.p, { x: 4, z: 23, yaw: -Math.PI / 2 });
  expect(q.hit(game.p)?.d).toBeCloseTo(4 - 1.23);
  game.shot();
  expect(q.aiming).toBe(true);
});

test("only a live shot at the highlighted right reel locks the visible symbol", () => {
  const g = freeSpin(0.68, 0.26),
    q = g.slots;
  const aim = Math.atan2(0.595, 5 - 0.83);
  Object.assign(g.p, { pitch: -0.035, yaw: aim });
  advance(q, g.p, 60);
  g.shot();
  expect(q.spin).toBeTruthy();
  advance(q, g.p, 68);
  expect(q.aiming).toBe(true);
  expect(Math.round(q.reel(2)) % 4).toBe(2);
  g.p.yaw = 0;
  g.shot();
  expect(q.spin).toBeTruthy();
  g.p.yaw = aim;
  g.shot(true);
  expect(q.spin).toBeTruthy();
  g.shot();
  expect(g.p.ammo).toBe(3);
  expect(q.reels).toEqual([2, 2, 2]);
  expect(q.prize).toBe("disco");
  expect(q.remaining).toBe(8);
  expect(g.bs.map((b) => b.hp)).toEqual([160, 160, 160]);
  advance(q, g.p, 480);
  expect(q.prize).toBeUndefined();
  expect(q.drop).toBeUndefined();
});

test("a missed third reel pays nothing and a player who left can still win", () => {
  for (const [first, last, type] of [
    [0.38, 0.01, "miss"],
    [0.68, 0.67, "disco"],
    [0.97, 0.76, "jackpot"],
  ] as const) {
    const g = freeSpin(first, last),
      q = g.slots;
    g.p.x = 20;
    advance(q, g.p, Math.ceil(q.stopTime * 60));
    expect(q.result?.type).toBe(type);
    expect(q.reels[0]).toBe(q.reels[1]);
    expect(q.reels[2] === q.reels[1]).toBe(type !== "miss");
  }
});

test("living water puts unused HP into a capped shield and damage spends it first", () => {
  for (const hp of [24, 88, 100]) {
    const g = freeSpin(0.12),
      q = g.slots;
    g.p.hp = hp;
    advance(q, g.p, 305);
    const total = hp + 40;
    expect(g.p.hp).toBe(Math.min(100, total));
    expect(q.shield).toBe(Math.max(0, total - 100));
    g.hurt(15);
    expect(g.p.hp + q.shield).toBe(total - 15);
    expect(q.shield).toBe(Math.max(0, total - 115));
    g.hurt(40);
    expect(g.p.hp + q.shield).toBe(total - 15);
  }
});

test("the minigun fires at 15 Hz, explodes once, then restores the loaded rounds", () => {
  const g = freeSpin(0.4),
    q = g.slots;
  g.p.ammo = 2;
  const sounds: string[] = [];
  g.slotSound = (k) => sounds.push(k);
  advance(q, g.p, 305);
  expect(q.prize).toBe("minigun");
  expect(q.remaining).toBe(skyRules.minigun);
  g.input.fire = true;
  g.input.reload = true;
  g.p.pitch = 0.9;
  for (let i = 0; i < 60; i++) g.step(dt);
  expect(g.shotsFired).toBe(15);
  expect(g.p.ammo).toBe(2);
  expect(g.loading).toBeUndefined();
  g.input.fire = false;
  for (let i = 0; i < 360; i++) g.step(dt);
  expect(q.prize).toBeUndefined();
  expect(q.burst).toBeGreaterThan(0);
  expect(g.p.hp).toBe(100);
  for (let i = 0; i < 30; i++) g.step(dt);
  expect(sounds.filter((s) => s === "burst")).toHaveLength(1);
  g.input.fire = true;
  g.step(dt);
  expect(g.p.ammo).toBe(1);
});

test("Only one bullet in a Classic minigun burst gets the throat bonus", () => {
  for (const exposed of [false, true]) {
    const g = freeSpin(0.4);
    advance(g.slots, g.p, 305);
    const pig = g.bs[1];
    Object.assign(pig, { x: -18, z: 8, hp: 320 });
    if (exposed) g.gasp(pig);
    Object.assign(g.p, { x: -18, z: 16, pitch: exposed ? 0.18 : -0.02 });
    g.input.fire = true;
    g.step(dt);
    expect(g.lastHit.damage).toBe(exposed ? 2 : 1);
    for (let i = 1; i < 420; i++) g.step(dt);
    expect(g.lastHit.damage).toBe(1);
    expect(g.shotsFired).toBe(105);
    expect(pig.hp).toBe(exposed ? 214 : 215);
  }
});

test("a full jackpot leaves a fresh pig alive even with uninterrupted sight", () => {
  const g = freeSpin(0.96);
  advance(g.slots, g.p, 305);
  Object.assign(g.bs[1], { x: 0, z: 13 });
  for (let i = 0; i < 480; i++) g.step(dt);
  expect(g.slots.turret).toBeUndefined();
  expect(g.bs[1].hp).toBe(10);
  expect(g.lastHit.damage).toBe(0);
});

test("jackpot retargets living pigs and respects the barn", () => {
  const g = freeSpin(0.96),
    q = g.slots;
  advance(q, g.p, 305);
  expect(q.prize).toBe("jackpot");
  const turret = q.turret!,
    drop = q.drop!;
  Object.assign(g.bs[1], { x: 0, z: 13, hp: 2 });
  turret.tick(g, drop, dt);
  expect(g.bs[1].dead).toBeTruthy();
  Object.assign(g.bs[0], { x: -8, z: 12 });
  turret.tick(g, drop, 0.1);
  expect(g.bs[0].hp).toBe(158);
  Object.assign(drop, world(0, 12));
  Object.assign(g.bs[0], world(0, -12));
  Object.assign(g.bs[2], world(2, -12));
  turret.tick(g, drop, 0.1);
  expect(turret.target).toBeUndefined();
  expect(g.bs[0].hp).toBe(158);
  expect(g.bs[2].dead).toBe(0);
  advance(q, g.p, 480);
  expect(q.turret).toBeUndefined();
  expect(q.prize).toBeUndefined();
});

test("A jackpot shot triggers the duel before another held shot can fire", () => {
  const g = freeSpin(0.96);
  advance(g.slots, g.p, 335);
  g.damage(g.bs[0], 160);
  g.damage(g.bs[2], 160);
  Object.assign(g.bs[1], { x: 0, z: 13, hp: 14 });
  g.input.fire = true;
  g.step(dt);
  expect(g.bs[1].hp).toBe(12);
  expect(g.duel?.boss).toBe(g.bs[1]);
  expect(g.phase).toBe("fight");
  expect(g.shotsFired).toBe(0);
  g.step(dt);
  expect(g.slots.turret).toBeUndefined();
});

test("bringing up the reel view releases the previous wall pose", () => {
  const g = new Game();
  g.opening = false;
  g.next = g.nextJump = g.trio = g.nextRoll = 100;
  const q = g.slots;
  q.drop = { x: 0, z: 23, yaw: 0, tilt: 0, age: 1 };
  Object.assign(g.p, { x: 1.44, z: 24.36, yaw: -0.64, pitch: 0 });
  g.step(dt);
  expect(g.hand.mount.body.fold).toBeGreaterThan(0.01);
  expect(g.trySpin()).toBe(true);
  advance(q, g.p, 128);
  g.p.yaw = Math.atan2(0.595 - 1.44, 1.36 - 0.83);
  g.p.pitch = -0.1;
  expect(q.hit(g.p)?.reel).toBe(true);
  g.input.fire = true;
  g.step(dt);
  expect(g.p.ammo).toBe(5);
  expect(q.aiming).toBe(false);
});
