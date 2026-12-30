import { inside } from "../../src/farm/yard";
import { test, expect } from "@playwright/test";
import { Game } from "../../src/farm/sim";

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
