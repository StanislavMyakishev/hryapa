import { test, expect } from "@playwright/test";
import { fairPhase } from "../../src/farm/world/fair-light";
import { Game } from "../../src/farm/sim";
import { world, barn } from "../../src/farm/yard";
import { farmExit } from "../../src/farm/barn/departure";
import {
  type Point,
  coverBolts,
  rockerBolts,
  oilPath,
  sealPath,
  port,
  tray,
  workSeat,
} from "../../src/farm/barn/chores/bench";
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

function workshop(start = true) {
  const m = morning();
  m.g.hand.reduced = true;
  const { jobs, interact, at, g, wait } = m;
  at(-1.7, -0.5, 1.3);
  expect(jobs.nearby(g)).toBeUndefined();
  at(2.4, 1, -1.12);
  interact();
  const b = jobs.repair;
  const aim = (p: Point, dx = 0, dy = 0) =>
    jobs.point(p.x + dx, 0.5 - p.y - dy);
  function grip(p: Point = b.next) {
    aim(p);
    jobs.press();
  }
  function carry(stage: string, to?: Point) {
    expect(b.stage).toBe(stage);
    const op = b.op;
    if (op.kind !== "carry") throw Error(stage);
    grip();
    aim(to ?? op.to);
    expect(b.aligned).toBe(!to);
    jobs.release(g);
  }
  function pump(stage: string) {
    expect(b.stage).toBe(stage);
    const op = b.op;
    if (op.kind !== "wrench" && op.kind !== "compressor") throw Error(stage);
    const points = op.kind === "wrench" ? op.bolts : [op.from];
    for (const p of points) {
      grip(p);
      for (let i = 0; i < 2; i++) {
        aim(p, 0, op.direction * 0.205);
        wait(0.1);
        aim(p);
      }
      jobs.release(g);
    }

    expect(b.stage).not.toBe(stage);
  }
  function flip(sign: number) {
    const p = b.next;
    grip(p);
    aim(p, 0, sign * 0.41);
    jobs.release(g);
  }
  function clean(stage: string) {
    expect(b.stage).toBe(stage);
    grip(port);
    for (let i = 0; i < 4; i++) for (const p of workSeat) aim(p);
    jobs.release(g);
    expect(b.dirt.every((n) => n === 0)).toBe(true);
  }
  function expose() {
    pump("uncover");
    carry("coverOff");
    pump("unbolt");
    carry("shaftOff");
    pump("compress");
    carry("unlock");
    pump("ease");
    carry("springOff");
  }
  if (start) {
    grip();
    wait(5);
    jobs.release(g);
    expect(b.stage).toBe("uncover");
  }
  return { ...m, b, aim, grip, pump, carry, clean, flip, expose };
}

test("Overhaul · cancelling on the final ratchet stroke leaves the cover removable", () => {
  const { b, jobs, aim, grip, wait } = workshop();
  for (const bolt of coverBolts) {
    grip(bolt);
    aim(bolt, 0, 0.2);
    aim(bolt);
    aim(bolt, 0, 0.2);
    jobs.cancel();
    wait(1 / 60);
  }
  expect(b.stage).toBe("coverOff");
});

test("Overhaul · interrupted compression test holds pressure and takes no shortcuts", () => {
  const { b, wait, grip, interact, jobs, g } = workshop(false);
  expect(b.stage).toBe("diagnose");
  grip();
  wait(0.87);
  jobs.release(g);
  const reading = b.gauge;
  expect(reading).toBeGreaterThan(0);
  expect(reading).toBeLessThan(52);
  wait(5);
  interact();
  interact();
  expect(b.gauge).toBe(reading);
  grip();
  wait(1.6);
  expect(b.gauge).toBeCloseTo(52);
  expect(b.done).toBe(false);
  wait(2.55);
  expect(b.stage).toBe("uncover");
  expect(jobs.atBench).toBe(true);
});

test("Overhaul · only the detached head can be worked on at the back bench", () => {
  const { jobs, b, at, g, interact, grip, wait } = workshop(false);
  interact();
  at(-0.49, -3.15, 0);
  expect(jobs.nearby(g)).toBeUndefined();
  at(2.4, 1, -1.12);
  interact();
  grip();
  wait(5);
  jobs.release(g);
  interact();
  at(-0.49, -3.15, Math.PI);
  expect(jobs.nearby(g)).toBeUndefined();
  at(-0.49, -3.15, 0);
  expect(jobs.nearby(g)).toBe("repair");
  interact();
  expect(jobs.fromBench).toBe(true);
  expect(jobs.atBench).toBe(true);
  expect(b.stage).toBe("uncover");
});

test("Overhaul · the edge of a grab zone works and the nearer rocker bolt wins", () => {
  const { b, aim, grip, jobs, pump, g } = workshop();
  aim(coverBolts[0], 0.136);
  expect(b.target).toBe(0);
  pump("uncover");
  aim(b.next, 0.22);
  jobs.press();
  expect(b.grabbed).toBe(0);
  aim(tray, -0.16);
  expect(b.aligned).toBe(true);
  jobs.release(g);
  expect(b.stage).toBe("unbolt");
  const middle = (rockerBolts[0].x + rockerBolts[1].x) / 2;
  for (const i of [1, 0]) {
    grip({ x: middle + (i ? 0.01 : -0.01), y: rockerBolts[i].y });
    expect(b.grabbed).toBe(i);
    jobs.cancel();
  }
});

test("Overhaul · ratchet return, release, interruption and missed tray", () => {
  const { b, grip, aim, wait, interact, jobs, pump, carry, g } = workshop();
  const bolt = coverBolts[2];
  grip(bolt);
  wait(2);
  expect(b.turns).toEqual([0, 0, 0, 0]);
  aim(bolt, 0, -0.12);
  expect(b.turns[2]).toBe(0);
  aim(bolt);
  const partial = b.turns[2];
  expect(partial).toBeGreaterThan(0);
  expect(partial).toBeLessThan(1);
  aim(bolt, 0, -0.12);
  expect(b.turns[2]).toBe(partial);
  interact();
  expect(g.canMove).toBe(true);
  expect(b.grabbed).toBe(-1);
  interact();
  expect(b.turns[2]).toBe(partial);
  pump("uncover");
  carry("coverOff", port);
  expect(b.stage).toBe("coverOff");
  expect(b.rejected).toBe(true);
  grip();
  aim(tray);
  jobs.cancel();
  jobs.release(g);
  expect(b.stage).toBe("coverOff");
  carry("coverOff");
  expect(b.stage).toBe("unbolt");
  expect(b.cursor.x).toBeCloseTo(tray.x);
  expect(b.cursor.y).toBeCloseTo(tray.y);
  jobs.point(0.015, 0.01, true);
  expect(b.cursor.x).toBeCloseTo(tray.x + 0.015);
  expect(b.cursor.y).toBeCloseTo(tray.y - 0.01);
});

test("Overhaul · turning the head, diagnosing damage and cleaning require directed input", () => {
  const { b, grip, aim, g, jobs, expose, flip, carry, interact, wait } =
    workshop();
  expose();
  grip();
  aim(b.next, 0, 0.19);
  expect(b.flipped).toBeGreaterThan(0.4);
  jobs.cancel();
  expect(b.flipped).toBe(0);
  flip(1);
  expect(b.flipped).toBe(1);
  grip({ x: -0.39, y: 0 });
  expect(b.grabbed).toBe(-1);
  expect(b.rejected).toBe(true);
  carry("inspect");
  grip(port);
  wait(5);
  expect(b.progress).toBe(0);
  for (let i = 0; i < 10; i++) aim(port, i % 2 ? 0.12 : -0.12);
  expect(b.progress).toBeGreaterThan(0);
  expect(b.progress).toBeLessThan(0.8);
  const dirt = b.dirt.slice();
  interact();
  interact();
  expect(b.dirt).toEqual(dirt);
  expect(b.grabbed).toBe(-1);
  jobs.release(g);
  expect(b.done).toBe(false);
});

test("Overhaul · replace and lap the valve, restore spring tension and torque in two passes", () => {
  const {
    g,
    b,
    grip,
    aim,
    jobs,
    expose,
    flip,
    carry,
    clean,
    pump,
    interact,
    events,
    wait,
  } = workshop();
  expose();
  flip(1);
  carry("inspect");
  clean("brush");
  carry("insert");
  grip();
  for (let i = 0; i < 12; i++) aim(port, i % 2 ? 0.14 : 0.11);
  expect(b.progress).toBeCloseTo(1 / 12);
  for (let i = 0; i < 11; i++) aim(port, i % 2 ? 0.14 : -0.14);
  jobs.release(g);
  carry("lift");
  expect(b.dirt.every((n) => n === 1)).toBe(true);
  clean("wipe");
  grip();
  wait(2);
  expect(b.stage).toBe("oil");
  const wet = b.progress;
  expect(wet).toBeGreaterThan(0);
  aim(tray);
  wait(1);
  jobs.release(g);
  expect(b.progress).toBe(wet);
  interact();
  interact();
  expect(b.progress).toBe(wet);
  grip(oilPath[8]);
  for (const p of [...oilPath].reverse()) {
    aim(p, 0, 0.07);
    wait(0.65);
  }
  jobs.release(g);
  expect(b.oil.coverage.every((n) => n === 1)).toBe(true);
  carry("fit");
  flip(-1);
  carry("springOn");
  pump("squeeze");
  expect(b.compression).toBe(1);
  interact();
  interact();
  expect(b.compression).toBe(1);
  carry("lock");
  pump("relax");
  expect(b.compression).toBe(0);
  carry("shaftOn");
  pump("secure");
  carry("gasket");
  grip();
  wait(2);
  expect(b.stage).toBe("seatSeal");
  expect(b.progress).toBeLessThan(0.25);
  for (const p of sealPath) {
    aim(p);
    wait(0.21);
  }
  jobs.release(g);
  carry("close");
  grip(coverBolts[1]);
  expect(b.grabbed).toBe(-1);
  pump("snug");
  expect(b.stage).toBe("torque");
  grip(coverBolts[1]);
  expect(b.grabbed).toBe(-1);
  for (const [i, p] of coverBolts.entries()) {
    grip(p);
    aim(p, 0, -0.05);
    jobs.release(g);
    expect(b.count).toBe(i);
    grip(p);
    aim(p, 0, -0.2);
    wait(0.5);
    expect(b.inBand).toBe(false);
    expect(b.count).toBe(i);
    aim(p, 0, -0.14);
    expect(b.inBand).toBe(true);
    wait(0.3);
    expect(b.count).toBe(i);
    jobs.release(g);
    expect(b.count).toBe(i + 1);
  }
  wait(1);
  expect(b.stage).toBe("retest");
  expect(b.done).toBe(false);
  grip();
  wait(2.5);
  jobs.release(g);
  expect(b.gauge).toBeCloseTo(148);
  wait(6);
  expect(b.done).toBe(true);
  expect(events.filter((n) => n === "ignition")).toHaveLength(1);
  expect(jobs.active).toBeUndefined();
  expect(jobs.nearby(g)).toBeUndefined();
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
  wait(2);
  expect(g.feeding!.arrival?.dialogue?.line).toContain("ate their owner");
  wait(3);
  expect(g.feeding!.arrival?.dialogue?.line).toContain("apples");
  wait(2.5);
  expect(g.feeding!.arrival?.dialogue?.line).toContain("GMO");
  wait(1.5);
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
