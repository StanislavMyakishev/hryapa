import { test, expect } from "@playwright/test";
import { Game, player, reloadTime } from "../src/sim";
import { HogSlots, slotRules, type SlotEmitter } from "../src/slots";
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
  const g = new Game(),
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
  const g = new Game(),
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

test("a paid boost doubles real shots for ten seconds and respects the 14 m range", () => {
  const g = new Game(),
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
  expect(g.powerShot?.hit).toBe(true);
  advance(q, g.p, 599);
  expect(q.power).toBeGreaterThan(0);
  advance(q, g.p, 1);
  expect(fire()).toBe(120);
  expect(g.powerShot).toBeNull();
});

test("final hit freezes score and pickups while paid spin, drink and reload finish", () => {
  const g = new Game(),
    q = (g.slots = new HogSlots(() => 0.1));
  g.p = atMachine();
  g.p.ammo = 2;
  g.p.reload = reloadTime;
  const { x, z } = g.p;
  q.wallet = 3;
  g.t = 32;
  g.trySpin();
  for (const boss of g.bs) g.damage(boss, 160);
  g.bs[2].time = 0;
  g.damage(g.bs[2], 10, true);
  expect(g.phase).toBe("won");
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
