import { incoming } from "../draw";
import { world } from "../../src/farm/yard";
import { test, expect } from "@playwright/test";
import { Game } from "../../src/farm/sim";
import { winDuel, lastPig } from "./farm-fixtures";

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
