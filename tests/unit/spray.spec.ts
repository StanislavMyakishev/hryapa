import { world, barn } from "../../src/farm/yard";
import { test, expect } from "@playwright/test";
import { sprayFixture } from "./farm-fixtures";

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
