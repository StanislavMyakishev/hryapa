import {
  distance as dist,
  world,
  inside,
  overTrough,
} from "../../src/farm/yard";
import type { Edition } from "../../src/farm/edition";
import { test, expect } from "@playwright/test";
import { zone, throatOpen } from "../../src/farm/actors";
import { Game } from "../../src/farm/sim";
import { spinFixture, atTrough } from "./farm-fixtures";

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
