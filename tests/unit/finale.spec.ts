import { rollPose } from "../../src/farm/combat/roll";
import {
  bombTargets,
  finale,
  firstApple,
  lastApple,
  lastImpact,
  spinEnd,
} from "../../src/farm/combat/finale";
import {
  distance as dist,
  world,
  inside,
  depth,
  overTrough,
  blocked,
  width,
} from "../../src/farm/yard";
import { test, expect } from "@playwright/test";
import { zone } from "../../src/farm/actors";
import { winDuel, lastPig } from "./farm-fixtures";

test("Any last Classic pig sweeps four times and accepts a return on each revolution", () => {
  for (const id of [0, 1, 2]) {
    const { g, b, step, until, jumpFour, shootApple, events } = lastPig(id);
    step(35);
    expect(g.finale).toBeUndefined();
    step(1);
    expect(g.finale?.boss).toBe(b);
    jumpFour();
    expect(g.p.hp).toBe(100);
    expect(g.p.ammo).toBe(6);
    expect(g.p.reload).toBe(0);
    expect(events.filter((n) => n === "jet sweep")).toHaveLength(4);
    expect(events).not.toContain("Roll");
    for (let i = 0; i < 5; i++) {
      const index = i * finale.perTurn;
      // Take the first apple before a later one can cross the sightline.
      until(firstApple + index * finale.interval + 0.2);
      expect(g.finale!.apples[index].y).toBeGreaterThan(18);
      shootApple(index);
      expect(g.lastHit.damage).toBe(20);
      expect(b.hp).toBe(160 - i * 20);
      step(26);
      expect(b.hp).toBe(140 - i * 20);
    }
    until(lastImpact);
    expect(b.gaspAt).toBe(-Infinity);
    expect(g.p.hp).toBe(100);
    expect(g.p.ammo).toBe(1);
    expect(events.filter((n) => n === "apple burst")).toHaveLength(45);
    step(70);
    expect(g.finale).toBeUndefined();
    expect(events.filter((n) => n === "wind up jets")).toHaveLength(1);
  }
});

test("The upright cannon turns five times and scatters 50 apples in 66-tick arcs", () => {
  const { g, b, step, until, events } = lastPig();
  step(36);
  until(firstApple - finale.interval);
  const start = b.face;
  const apples = g.finale!.apples;
  let previous = start;
  for (let i = 0; i < 50; i++) {
    until(firstApple + (7 / 60) * i);
    expect(apples).toHaveLength(i + 1);
    const a = apples[i];
    if (i >= 4) expect(apples[i - 4].y).toBeCloseTo(22, 1);
    expect(rollPose(b).pitch).toBeCloseTo(Math.PI / 2);
    expect(a.origin).toEqual(zone(b));
    expect(b.face - previous).toBeCloseTo(i === 0 ? Math.PI / 10 : Math.PI / 5);
    previous = b.face;
    if (i === 9)
      expect(apples.filter((q) => q.state === "flying")).toHaveLength(10);
    step(3);
    expect(zone(b).y).toBeCloseTo(a.origin.y - 0.19);
    expect(a.y).toBeGreaterThan(a.origin.y);
    expect(dist(a, a.origin)).toBeGreaterThan(0);
    expect(dist(a, a.target)).toBeLessThan(dist(a.origin, a.target));
  }
  until(lastApple + finale.interval);
  expect(b.face - start).toBeCloseTo(10 * Math.PI);
  const last = apples[49];
  until(lastApple + 28 / 60);
  expect(last.y).toBeCloseTo(22, 1);
  until(lastApple + 65 / 60);
  expect(last.state).toBe("flying");
  expect(last.y).toBeGreaterThan(0);
  expect(last.y).toBeLessThan(2);
  step(1);
  expect(events.filter((n) => n === "launch apple")).toHaveLength(50);
  expect(events.filter((n) => n === "apple burst")).toHaveLength(50);
  for (const a of apples) {
    expect(a.state).toBe("burst");
    expect(a.y).toBe(0);
    expect(dist(a, a.target)).toBeCloseTo(0);
  }
  expect(rollPose(b).pitch).toBeCloseTo(Math.PI / 2);
  step(36);
  expect(rollPose(b).pitch).toBe(0);
});

test("Even against the fence, the first apple of each turn can be shot as it leaves the snout", () => {
  const { g, b, step, until, shootApple, events } = lastPig();
  b.z = -27.4;
  g.p.z = b.z + 4.9;
  step(36);
  for (let i = 0; i < finale.count; i += finale.perTurn) {
    until(firstApple + i * finale.interval + 0.1);
    shootApple(i);
    step(26);
  }
  expect(events.filter((n) => n === "apple smack")).toHaveLength(5);
  expect(events).not.toContain("crit");
  expect(b.hp).toBe(60);
});

test("Only rear ground impacts linger through the first apple volley", () => {
  const { g, step, until } = lastPig();
  step(36);
  until(firstApple + 1);
  const marks = g.spray.contacts;
  expect(marks.length).toBeGreaterThan(0);
  expect(marks.every((q) => q.rear && q.sweep && q.kind === "ground")).toBe(
    true,
  );
  const first = marks[0];
  step(Math.round((first.time + 8 - g.t) * 60) - 1);
  expect(g.spray.contacts).toContain(first);
  step(1);
  expect(g.spray.contacts).not.toContain(first);
  expect(g.spray.contacts.length).toBeGreaterThan(0);
  until(lastImpact);
  step(48);
  expect(g.spray.contacts).toHaveLength(0);
});

test("A lethal hit stops both liquid jets and starts the duel immediately", () => {
  const { g, b, step, until } = lastPig();
  step(36);
  until(finale.windup + 0.2);
  for (const rear of [true, false]) {
    const stream = g.spray.packets.filter((q) => q.rear === rear);
    expect(stream.length).toBeGreaterThan(5);
    expect(stream[0].y).toBeLessThan(0.5);
    expect(stream.at(-1)!.y).toBeGreaterThan(1);
    expect(stream.every((q) => q.owner === b.i)).toBe(true);
  }
  g.damage(b, 160);
  expect(g.spray.packets).toHaveLength(0);
  expect(g.finale).toBeUndefined();
  expect(g.duel?.boss).toBe(b);
});

test("The last pig waits for revolver range and catches a retreat to the fence", () => {
  const { g, b, step, until } = lastPig();
  g.p.z = b.z + 18;
  step(36);
  expect(g.finale).toBeUndefined();
  g.p.z = b.z + 12;
  step(1);
  expect(g.finale?.boss).toBe(b);
  until(finale.windup);
  g.input.z = -1;
  until(firstApple);
  expect(dist(g.p, b)).toBeGreaterThan(22);
  expect(g.p.hp).toBe(54);
  until(lastImpact);
  expect(g.phase).toBe("lost");
});

test("Both jets reach 22 m and can still be jumped or blocked by the barn", () => {
  for (const [distance, jump, hp] of [
    [21.9, false, 76],
    [21.9, true, 100],
    [22.1, false, 96],
  ] as const) {
    const { g, b, step, until, jumpFour } = lastPig();
    step(36);
    g.p.z = b.z + distance;
    if (jump) jumpFour(0.4);
    until(firstApple);
    expect(g.p.hp).toBe(hp);
  }
  const { g, b, step, until } = lastPig();
  step(36);
  Object.assign(b, world(0, 11));
  Object.assign(g.p, world(0, -9));
  until(firstApple);
  expect(g.p.hp).toBe(100);
});

test("The windup stays dry and the flood reaches 22 m over both rotations", () => {
  const { g, b, step, until } = lastPig();
  step(36);
  const attack = g.finale!;
  until(finale.windup);
  expect(attack.floodProgress).toBe(0);
  expect(attack.flooded({ x: width, z: depth })).toBe(false);
  until(finale.windup + 1.9);
  expect(attack.floodProgress).toBeCloseTo(0.5);
  for (const [x, z] of [
    [37, 5],
    [-37, 5],
    [0, 31],
    [0, -31],
    [-37, -31],
  ])
    expect(attack.flooded({ x, z })).toBe(true);
  expect(attack.flooded({ x: 24, z: b.z })).toBe(false);
  until(finale.windup + 3);
  expect(attack.flooded({ x: 24, z: b.z })).toBe(true);
  expect(attack.flooded({ x: 23, z: b.z })).toBe(false);
  until(spinEnd);
  expect(attack.floodProgress).toBeCloseTo(1);
  for (let x = -width; x <= width; x += 2)
    for (let z = -depth; z <= depth; z += 2)
      expect(attack.flooded({ x, z })).toBe(dist({ x, z }, b) > finale.reach);
  g.damage(b, 160);
  expect(g.finale).toBeUndefined();
  expect(g.pools).toHaveLength(0);
});

test("both walking and sprinting to the fence meet the flood on the first turn", () => {
  for (const sprint of [false, true]) {
    const { g, b, step, until } = lastPig();
    g.p.z = b.z + 14;
    if (sprint) g.p.ammo = 6; // Otherwise the automatic reload holds the walking pace.
    step(36);
    g.input.z = -1;
    g.input.sprint = sprint;
    until(finale.windup + finale.beat);
    expect(g.runner.energy < 1).toBe(sprint);
    expect(dist(g.p, b)).toBeGreaterThan(22);
    expect(g.finale!.flooded(g.p)).toBe(true);
    until(finale.windup + 2 * finale.beat);
    expect(g.p.hp).toBeLessThan(100);
  }
});

test("Hiding in the far corner cannot outlast the apple barrage", () => {
  const { g, step, until } = lastPig();
  step(36);
  Object.assign(g.p, { x: -37, z: -31 });
  until(finale.windup);
  expect(g.p.hp).toBe(100);
  until(finale.windup + 1.2);
  expect(g.p.hp).toBe(96);
  until(lastImpact);
  expect(g.phase).toBe("lost");
  expect(g.finale).toBeUndefined();
});

test("The flood gives time to turn back and escalating damage resets inside", () => {
  const { g, b, step, until } = lastPig();
  step(36);
  until(spinEnd + 0.55);
  // Stay beyond the reach of even the outermost apple explosions.
  const enter = () => {
    g.p.z = b.z + 26;
  };
  const leave = () => {
    g.p.z = b.z + 20;
  };
  const hp = g.p.hp;
  enter();
  step(35);
  expect(g.p.hp).toBe(hp);
  step(1);
  expect(g.p.hp).toBe(hp - 4);
  step(48);
  expect(g.p.hp).toBe(hp - 12);
  leave();
  step(12);
  enter();
  step(36);
  expect(g.p.hp).toBe(hp - 16);
});

test("Standing still takes four passes and only the blasts that cover the player", () => {
  const { g, b, step, until, events } = lastPig();
  step(36);
  until(firstApple);
  expect(events.filter((n) => n === "drenched" || n === "soiled")).toEqual([
    "drenched",
    "soiled",
    "drenched",
    "soiled",
  ]);
  expect(g.p.hp).toBe(76);
  expect(g.spray.packets).toHaveLength(0);
  until(lastImpact);
  const hits = g.finale!.apples.filter(
    (a) => dist(a.target, g.p) <= finale.blast,
  );
  expect(hits).toHaveLength(5);
  expect(events.filter((n) => n === "apple burst")).toHaveLength(50);
  expect(g.p.hp).toBe(76 - 8 * hits.length);
  expect(b.hp).toBe(160);
});

test("Each turn covers the old position while the remaining bombs spread around the pig", () => {
  const { g, b, step, until, jumpFour, events } = lastPig();
  step(36);
  jumpFour();
  const center = { x: g.p.x, z: g.p.z };
  g.input.x = 1;
  until(firstApple + 0.9);
  g.input.x = 0;
  until(lastImpact);
  const targets = g.finale!.apples.map((a) => a.target);
  expect(targets).toHaveLength(50);
  for (let i = 0; i < targets.length; i += finale.perTurn) {
    const ring = targets.slice(i, i + finale.perTurn);
    expect(dist(ring[0], center)).toBeGreaterThanOrEqual(1.69);
    expect(dist(ring[0], center)).toBeLessThanOrEqual(2.71);
    expect(dist(ring[0], g.p)).toBeGreaterThan(10);
    expect(ring.some((q) => q.x < b.x - 3)).toBe(true);
    expect(ring.some((q) => q.x > b.x + 3)).toBe(true);
    expect(ring.some((q) => q.z < b.z - 3)).toBe(true);
  }
  expect(events.filter((n) => n === "apple burst")).toHaveLength(50);
  expect(b.hp).toBe(160);
});

test("Random volleys cover the outer yard as well as the inner lanes", () => {
  const b = { x: 0, z: 5 },
    p = { x: 0, z: 17 };
  let seed = 41;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const lanes: (typeof b)[][] = [[], []];
  for (let x = -21; x <= 21; x += 2)
    for (let z = -21; z <= 21; z += 2) {
      const q = { x: b.x + x, z: b.z + z };
      const r = dist(b, q);
      if (
        r < 5 ||
        r > 22 ||
        inside(q, 0.5) ||
        overTrough(q, 0.5) ||
        blocked(b, q, 0.5)
      )
        continue;
      lanes[r < 16 ? 0 : 1].push(q);
    }
  for (let i = 0; i < 32; i++) {
    const targets = bombTargets(b, p, random);
    expect(targets).toHaveLength(50);
    for (const lane of lanes) {
      const hit = lane.filter((q) =>
        targets.some((a) => dist(q, a) <= finale.blast),
      );
      expect(hit.length / lane.length).toBeGreaterThan(0.55);
    }
  }
});

test("Bombs vary between volleys and stay in the yard on the visible side of cover", () => {
  for (const [b, p] of [
    [
      { x: 24, z: 31 },
      { x: 37, z: 31 },
    ],
    [world(-5, 20), world(-5, 9)],
    [world(0, 12), world(0, -9)],
  ]) {
    const volley = bombTargets(b, p, () => 0.2);
    expect(volley).not.toEqual(bombTargets(b, p, () => 0.7));
    expect(volley).toHaveLength(50);
    for (const q of volley) {
      expect(dist(q, b)).toBeGreaterThanOrEqual(5);
      expect(dist(q, b) + finale.radius).toBeLessThanOrEqual(22);
      expect(Math.abs(q.x) + finale.radius).toBeLessThanOrEqual(width);
      expect(Math.abs(q.z) + finale.radius).toBeLessThanOrEqual(depth);
      expect(inside(q, finale.radius)).toBe(false);
      expect(overTrough(q, finale.radius)).toBe(false);
      expect(blocked(b, q, finale.radius)).toBe(false);
    }
  }
});

test("The vest stops bullets from the rise to the last impact, including boosted mouth shots", () => {
  const { g, b, step, until, events } = lastPig();
  step(36);
  until(spinEnd);
  expect(g.bulletproof(b)).toBe(false);
  g.damage(b, 10);
  const previousHit = { ...g.lastHit };
  until(spinEnd + 0.1);
  expect(g.bulletproof(b)).toBe(true);
  g.damage(b, 160, true);
  until(firstApple - 0.1);
  g.p.pitch = Math.atan2(4, dist(g.p, b));
  g.shot();
  const q = zone(b);
  g.p.yaw = Math.atan2(q.x - g.p.x, g.p.z - q.z);
  g.p.pitch = Math.atan2(q.y - 1.85, dist(g.p, q));
  g.shot();
  expect(events.filter((e) => e === "ricochet")).toHaveLength(2);
  expect(g.lastHit).toEqual(previousHit);
  expect(g.p.ammo).toBe(4);
  expect(b.hp).toBe(150);
  expect(b.gaspAt).toBe(-Infinity);
  until(lastImpact - 1 / 60);
  expect(g.bulletproof(b)).toBe(true);
  step(1);
  expect(g.bulletproof(b)).toBe(false);
  g.damage(b, 10);
  expect(b.hp).toBe(140);
});

test("The vest waits for a late return even after the last scheduled explosion", () => {
  const { g, b, step, until } = lastPig();
  step(36);
  until(lastImpact - 0.1);
  const attack = g.finale!;
  attack.reflect(g, attack.apples.at(-1)!);
  until(lastImpact);
  expect(g.bulletproof(b)).toBe(true);
  step(20);
  expect(b.hp).toBe(140);
  expect(g.bulletproof(b)).toBe(false);
});

test("A returned apple can trigger the duel through the vest without leaving live bombs", () => {
  const { g, b, step, until, shootApple, events } = lastPig();
  step(36);
  g.damage(b, 145);
  until(firstApple + 0.2);
  shootApple();
  step(26);
  expect(g.finale).toBeUndefined();
  expect(g.duel?.boss).toBe(b);
  expect(b.hp).toBe(1);
  expect(g.p.hp).toBe(76);
  step(160);
  expect(events).not.toContain("apple burst");
  expect(events).not.toContain("win");
  winDuel(g);
  expect(events.filter((name) => name === "win")).toHaveLength(1);
  expect(g.phase).toBe("won");
});

test("The solo attack waits for line of sight and is absent in Winter", () => {
  const { g, b, step } = lastPig();
  Object.assign(g.p, world(0, -12));
  Object.assign(b, world(0, 15));
  step(50);
  expect(g.finale).toBeUndefined();
  Object.assign(g.p, { x: 0, z: 17 });
  Object.assign(b, { x: 0, z: 5 });
  step(1);
  expect(g.finale?.boss).toBe(b);
  const winter = lastPig(1, "winter");
  winter.step(96);
  expect(winter.g.finale).toBeUndefined();
});
