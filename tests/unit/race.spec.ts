import { test, expect } from "@playwright/test";
import { step, type Controls } from "../../src/ride/course";
import {
  frame,
  geometry,
  width,
  bridge,
  line,
  finish,
  length,
  turns,
  jump,
} from "../../src/ride/circuit";
import { Race, recoveryTime } from "../../src/ride/race";

const gas: Controls = {
  left: false,
  right: false,
  gas: true,
  brake: false,
  smoke: false,
};
const quiet = () => {};
function run(r: Race, n: number, keys: Partial<Controls> = {}) {
  for (let i = 0; i < n; i++) r.tick({ ...gas, ...keys }, quiet);
}
function start(seed = 100) {
  const r = new Race(seed);
  run(r, 180);
  return r;
}
test("a continuous loop, signed bends, hills, narrowing and a jump", () => {
  for (const d of [
    0,
    line,
    bridge,
    jump,
    ...turns.flatMap((t) => [t.entry, t.end]),
  ]) {
    const a = frame(d - 0.001),
      b = frame(d + 0.001 + length);
    expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(0.004);
    expect(Math.cos(a.angle - b.angle)).toBeGreaterThan(0.9999);
  }
  expect(width(bridge)).toBeLessThan(width(0));
  expect(frame(bridge).y).toBeGreaterThan(frame(0).y + 7);
  expect(turns.some((t) => t.angle < -1.6)).toBeTruthy();
  expect(turns.some((t) => t.angle > 1.6)).toBeTruthy();
});
test("no rolling before green, seeded grids and exactly three persistent rivals", () => {
  const r = new Race(5);
  run(r, 200, { gas: false });
  expect(r.started).toBeFalsy();
  const pack = r.racers.slice();
  expect(pack).toHaveLength(3);
  const grid = (race: Race) => race.racers.map((p) => p.distance);
  expect(grid(r)).toEqual(grid(new Race(5)));
  expect(
    new Set(
      Array.from({ length: 16 }, (_, i) => grid(new Race(i * 9347)).join(",")),
    ).size,
  ).toBeGreaterThan(2);
  run(r, 180);
  expect(r.time).toBe(0);
  expect(r.position).toBe(4);
  expect(r.distance).toBe(0);
  run(r, 60);
  expect(r.distance).toBeGreaterThan(3);
  expect(pack.every((p, i) => p === r.racers[i] && p.speed > 0)).toBeTruthy();
});
test("a rail impact ejects the rider, preserves the cigarette and does not freeze the pack", () => {
  const r = start();
  run(r, 100, { smoke: true });
  const cig = r.cigarette;
  expect(cig).toBeTruthy();
  for (let i = 0; i < 420 && !r.spill; i++) run(r, 1, { left: true });
  const startAt = r.distance,
    other = r.racers[0].distance;
  expect(r.spill?.rail).toBeTruthy();
  run(r, 60);
  expect(Math.abs(r.spill!.pose.u)).toBeGreaterThan(width(startAt) + 0.7);
  expect(r.racers[0].distance).toBeGreaterThan(other + 7);
  run(r, 60);
  expect(r.spill!.pose.rise).toBe(1);
  run(r, Math.ceil(recoveryTime / step) - 119);
  expect(r.spill).toBeUndefined();
  expect(r.cigarette).toBe(cig);
  expect(r.distance - startAt).toBeLessThan(10);
  expect(r.immune).toBeGreaterThan(1.9);
  run(r, 30);
  expect(r.speed).toBeGreaterThan(7);
});
test("only one rider on the right can be struck, then mounts the same bike", () => {
  const r = start();
  r.speed = 22;
  r.distance = 40;
  r.side = -1;
  const [a, b] = r.racers;
  a.distance = b.distance = 40;
  a.speed = b.speed = 22;
  a.lane = -3;
  b.lane = 0.73;
  run(r, 16, { attack: true, smoke: true });
  expect(r.cigarette).toBeTruthy();
  expect(r.brawl.struck).toBe(b);
  expect(b.spill).toBeTruthy();
  expect(a.spill).toBeUndefined();
  run(r, 220, { attack: true });
  expect(r.brawl.hits).toBe(1);
  expect(b.spill).toBeUndefined();
  expect(b.speed).toBeGreaterThan(4);
  expect(r.racers[1]).toBe(b);
});
test("an incoming swing can be evaded or knocks the player down temporarily", () => {
  for (const dodge of [true, false]) {
    const r = start();
    r.time = 10;
    r.speed = 23;
    r.distance = 50;
    r.side = -1;
    const p = r.racers[0];
    p.distance = 50;
    p.speed = 23;
    p.lane = 0.8;
    p.line = 0.8;
    run(r, 1);
    expect(p.wind).toBeGreaterThan(0);
    run(r, 55, { brake: dodge });
    expect(!!r.spill).toBe(!dodge);
    if (!dodge) {
      run(r, 220);
      expect(r.spill).toBeUndefined();
    }
  }
});
test("timing counts the start once, ranks by elapsed crossing time and resets", () => {
  const r = start();
  r.distance = line - 0.1;
  r.speed = 27;
  run(r, 1);
  expect(r.lap).toBe(1);
  r.distance = length + line - 0.1;
  run(r, 1);
  expect(r.lap).toBe(2);
  expect(r.finishAt).toBeUndefined();
  r.time = 150;
  r.distance = finish - 0.31;
  const [a, b] = r.racers;
  a.distance = finish - 0.07;
  a.speed = 32;
  b.distance = finish - 0.38;
  b.speed = 29;
  run(r, 1);
  expect(r.position).toBe(2);
  expect(a.finishAt!).toBeLessThan(r.finishAt!);
  expect(b.finishAt!).toBeGreaterThan(r.finishAt!);
  const frozen = r.time;
  run(r, 100);
  expect(r.time).toBe(frozen);
  r.restart(34);
  expect(r.finishAt).toBeUndefined();
  expect(r.distance).toBe(0);
  expect(r.started).toBeFalsy();
  expect(r.lap).toBe(1);
});
test("a full two-lap race can be won with steering and braking, holding gas loses", () => {
  for (const steer of [true, false]) {
    const r = start();
    let jumps = 0,
      falls = 0;
    for (let i = 0; i < 60 * 300 && !r.finishAt; i++) {
      const v = r.speed,
        d = r.distance,
        q = geometry(d),
        c = geometry(d + v * 0.17);
      const brake =
        v > Math.sqrt((q.turn.pace * 1.04) ** 2 + 34 * Math.max(0, q.gap - 1));
      const aim = c.turn.sign * Math.max(0, Math.min(1, (20 - c.gap) / 31));
      const pull = c.bend * Math.min(1.93, 0.84 * (v / c.turn.pace) ** 2);
      const turn = pull + (aim - r.side) * 0.49 - r.steering * 0.12;
      r.tick(
        {
          ...gas,
          brake: steer && brake,
          left: steer && turn < -0.44,
          right: steer && turn > 0.44,
          attack: steer && !!r.target && r.brawl.swing >= 0.65,
        },
        (n) => {
          if (n === "launch") jumps++;
          if (n === "collision") falls++;
        },
      );
    }
    expect(r.finishAt).toBeDefined();
    expect(r.position).toBe(steer ? 1 : 4);
    if (steer) {
      expect(jumps).toBe(2);
      expect(falls).toBe(0);
    } else expect(falls).toBeGreaterThan(2);
  }
});
