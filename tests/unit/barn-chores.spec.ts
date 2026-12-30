import { test, expect } from "@playwright/test";
import { fairPhase } from "../../src/farm/world/fair-light";
import { Game } from "../../src/farm/sim";
import { world, barn } from "../../src/farm/yard";
import { farmExit } from "../../src/farm/barn/departure";
import { panel } from "../../src/farm/barn/chores/repair";
import { aisle } from "../../src/farm/barn/chores/sweeping";

function morning() {
  const g = new Game("classic");
  g.beginFeeding("day-one");
  g.feeding!.arrival!.skip();
  const jobs = g.feeding!.day!.chores;
  const wait = (seconds: number) => {
    for (let i = 0; i < Math.round(60 * seconds); i++) g.step(1 / 60);
  };
  wait(1.3);
  const at = (x: number, z: number, yaw: number) =>
    Object.assign(g.p, world(x, z), { yaw: yaw - barn.yaw });
  const interact = () => {
    expect(jobs.begin(g)).toBe(true);
    wait(0.75);
  };
  const events: string[] = [];
  g.event = (n) => events.push(n);
  return { g, jobs, at, wait, interact, events };
}

test("Sweeping · push, lift, resume with the basket, finish the whole aisle", () => {
  const { g, jobs, wait, at, interact, events } = morning();
  const broom = jobs.sweep;
  at(0, 5.18, 0);
  expect(jobs.nearby(g)).toBeUndefined();
  expect(g.takeApples()).toBe(true);
  at(-1.85, 5, -1);
  expect(jobs.nearby(g)).toBe("sweep");
  interact();
  expect(g.canMove).toBe(false);
  const stroke = (y: number) => {
    jobs.point(-0.55 * broom.side, y);
    jobs.press();
    jobs.point(0.65 * broom.side, y);
    jobs.release(g);
    wait(0.73);
  };
  const tally = () => broom.rows[0].filter((p) => p.caught).length;
  jobs.point(-0.65, 0.5);
  wait(0.5);
  expect(tally()).toBe(0);
  stroke(0.55);
  const n = tally();
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThan(42);
  interact();
  expect(g.canMove).toBe(true);
  expect(g.feeding!.stage).toBe("carry");
  interact();
  expect(tally()).toBe(n);
  for (let row = 0; row < aisle.count; row++) {
    for (const y of [0.34, 0.53, 0.81, 0.42, 0.62]) {
      if (broom.moving) break;
      stroke(y);
    }
    wait(1.2);
    expect(broom.row).toBe(row + 1);
  }
  wait(2);
  expect(broom.done).toBe(true);
  expect(jobs.active).toBeUndefined();
  expect(jobs.nearby(g)).toBeUndefined();
  expect(events.filter((e) => e === "dustpan")).toHaveLength(4);
  expect(events.filter((e) => e === "sweep done")).toHaveLength(1);
  expect(g.canMove).toBe(true);
  expect(g.phase).toBe("feeding");
  expect(g.t).toBe(0);
  at(2.4, 1, -1.12);
  expect(jobs.nearby(g)).toBe("repair");
});

test("Motorcycle · screws persist, wrong socket rejects, meter must settle", () => {
  const { g, jobs, at, wait, interact, events } = morning();
  g.hand.reduced = true;
  const b = jobs.repair;
  at(-1.7, -0.5, 1.3);
  expect(jobs.nearby(g)).toBeUndefined();
  at(2.4, 1, -1.12);
  interact();
  expect(jobs.active).toBe("repair");
  jobs.point(-0.374, 0.374);
  jobs.press();
  wait(0.4);
  jobs.cancel();
  expect(b.bolts[0]).toBeGreaterThan(0);
  expect(b.bolts[0]).toBeLessThan(1);
  expect(b.opened).toBe(0);
  for (const side of [-1, 1]) {
    jobs.point(side * 0.374, 0.374);
    jobs.press();
    wait(0.84);
    jobs.release(g);
  }
  wait(1);
  expect(b.bolts).toEqual([1, 1]);
  expect(b.stage).toBe("fuse");
  const drag = (x: number, y: number, u: number, v: number) => {
    jobs.point(x, y);
    jobs.press();
    jobs.point(u, v);
    jobs.release(g);
  };
  drag(0, 0.39, 0, 0.32);
  expect(b.removed).toBe(false);
  drag(0, 0.39, 0, 0.16);
  expect(b.removed).toBe(true);
  const correct = panel.fuses.findIndex((f) => f.amps === b.rating);
  drag(0.27 * (((correct + 1) % 3) - 1), 0.66, 0, 0.39);
  expect(b.rejected).toBe(true);
  expect(b.inserted).toBe(0);
  interact();
  interact();
  expect(b.removed).toBe(true);
  drag(0.27 * (correct - 1), 0.66, 0, 0.39);
  wait(0.7);
  expect(b.stage).toBe("wires");
  const plug = (from: number, to: number) => {
    jobs.point(0.195 * from, 0.726);
    jobs.press();
    jobs.point(to * 0.343, 0.414);
    jobs.release(g);
    wait(0.5);
  };
  plug(1, -1);
  expect(b.wires[1].connected).toBe(false);
  plug(1, 1);
  interact();
  expect(g.canMove).toBe(true);
  expect(b.wires[1].connected).toBe(true);
  interact();
  plug(-1, -1);
  expect(b.stage).toBe("dial");
  const turn = (amount: number) => {
    jobs.point(0, 0.63);
    jobs.press();
    jobs.point(amount, 0.63);
    jobs.release(g);
  };
  turn(0.55);
  wait(2);
  expect(b.needle).toBeGreaterThan(0.91);
  expect(b.done).toBe(false);
  turn(-0.176);
  wait(0.6);
  expect(b.done).toBe(false);
  wait(3);
  expect(b.stage).toBe("test");
  const trigger = (hit: boolean) => {
    for (let i = 0; i < 180 && (b.kick > 0 || b.inBand !== hit); i++)
      wait(1 / 60);
    jobs.point(0, 0.63);
    jobs.press();
    jobs.release(g);
    wait(1 / 60);
  };
  trigger(true);
  trigger(false);
  expect(b.passed).toBe(1);
  expect(b.done).toBe(false);
  interact();
  interact();
  expect(b.passed).toBe(1);
  trigger(true);
  trigger(true);
  wait(5);
  expect(b.done).toBe(true);
  expect(b.lid).toBe(0);
  expect(jobs.active).toBeUndefined();
  expect(jobs.nearby(g)).toBeUndefined();
  expect(events.filter((n) => n === "plug")).toHaveLength(2 + panel.tests);
  expect(events.filter((n) => n === "ignition")).toHaveLength(1);
  at(0, 5.1, 0);
  expect(g.takeApples()).toBe(true);
  expect(g.p.hp).toBe(100);
  expect(g.t).toBe(0);
});

test("Day one · friend arrives once after the main jobs and waits for boarding", () => {
  const { g, jobs, events, wait } = morning();
  const day = g.feeding!.day!;
  Object.assign(g.p, { x: farmExit.x, z: farmExit.z - 2 });
  wait(121);
  expect(day.pickup).toBe(0);
  expect(g.getInCar()).toBe(false);
  jobs.repair.power = 4;
  wait(8);
  expect(day.pickup).toBe(0);
  g.feeding!.stage = "fed";
  day.elapsed = 8;
  wait(3);
  expect(day.showingCar).toBe(true);
  expect(g.canMove).toBe(false);
  expect(g.getInCar()).toBe(false);
  wait(25);
  expect(day.waiting).toBe(true);
  expect(events.filter((n) => n === "car horn")).toHaveLength(1);
  expect(jobs.sweep.done).toBe(false);
  expect(g.canGetIn).toBe(true);
  g.p.x += 9;
  expect(g.getInCar()).toBe(false);
  g.p.x -= 9;
  expect(g.getInCar()).toBe(true);
  expect(g.getInCar()).toBe(false);
  wait(3);
  expect(g.canMove).toBe(false);
  wait(5);
  expect(g.feeding!.day).toBeUndefined();
  expect(g.feeding!.stage).toBe("fetch");
  expect(g.feeding!.previousWork).toBe(jobs);
  expect(g.canMove).toBe(false);
  expect(g.feeding!.arrival?.returning).toBe(true);
  expect(fairPhase(g)).toBe(1);
  wait(9);
  expect(g.feeding!.arrival?.dialogue?.line).toContain("Be careful");
  wait(2);
  expect(g.feeding!.arrival?.dialogue).toMatchObject({
    speaker: "You",
    line: "Sure",
  });
  wait(4);
  expect(g.feeding!.arrival).toBeUndefined();
  expect(fairPhase(g)).toBe(1);
  expect(g.canGetIn).toBe(false);
  expect(g.canMove).toBe(true);
  expect(g.t).toBe(0);
});
