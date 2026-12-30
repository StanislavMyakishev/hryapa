import { width } from "../../src/farm/yard";
import { test, expect } from "@playwright/test";
import { Game } from "../../src/farm/sim";
import { sprayFixture } from "./farm-fixtures";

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
