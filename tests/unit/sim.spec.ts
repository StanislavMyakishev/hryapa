import { rollPose, rollTime, contacts } from "../../src/farm/combat/roll";
import { finale, spinEnd } from "../../src/farm/combat/finale";
import { deflect } from "../../src/farm/combat/remains";
import { Vector3 } from "three";
import { world, barn, inside, blocked, acidPath } from "../../src/farm/yard";
import { test, expect } from "@playwright/test";
import { landingKick, zone, throatOpen } from "../../src/farm/actors";
import { Game } from "../../src/farm/sim";
import { winDuel, spinFixture } from "./farm-fixtures";

test("roof intercepts low acid while a high lob clears the ridge", () => {
  const a = world(0, -16),
    b = world(0, 16);
  expect(acidPath(a, b, 6).blocked).toBe(true);
  expect(acidPath(a, b, 14).blocked).toBe(false);
  const g = new Game(),
    pig = g.bs[2];
  Object.assign(pig, a);
  Object.assign(g.p, b);
  g.start(pig, "Acid rain");
  pig.paths = [acidPath(a, b, 6)];
  pig.time = 1.22;
  g.step(1 / 60);
  expect(g.pools).toHaveLength(0);
});
test("ordinary opening includes one full jump before the spray", () => {
  const g = new Game();
  let apex = 0,
    land = false;
  for (let i = 0; i < 240; i++) {
    g.step(1 / 60);
    apex = Math.max(apex, g.bs[1].lift);
    if (apex > 14 && g.bs[1].lift === 0) land = true;
  }
  expect(land).toBe(true);
  expect(g.bs[1].jumps).toBe(1);
});
test("limited tracking and no snap at transitions", () => {
  const g = new Game(),
    b = g.bs[1];
  g.p.z = -14;
  g.start(b, "Spray");
  expect(b.face).toBe(0);
  for (let j = 0; j < 90; j++) {
    const f = b.face;
    g.step(1 / 60);
    expect(Math.abs(b.face - f)).toBeLessThan(0.02);
  }
  expect(Math.abs(b.face)).toBeLessThan(1.6);
});
test("forward jump lands on the marked spot, never through barn", () => {
  const g = new Game(),
    b = g.bs[1];
  g.start(b, "Slam", true);
  expect(b.landing.z).toBeGreaterThan(5);
  const target = b.landing.z;
  g.p.x += 7;
  for (let i = 0; i < 184; i++) g.step(1 / 60);
  expect(b.z).toBeCloseTo(target);
  Object.assign(g.p, world(0, -12));
  Object.assign(b, world(0, 12));
  g.start(b, "Slam", true);
  expect(b.landing).toEqual(b.takeoff);
});
test("barn blocks direct damage but ground wave propagates", () => {
  const g = new Game(),
    b = g.bs[0];
  Object.assign(g.p, world(0, 7));
  Object.assign(b, world(0, -11));
  g.start(b, "Shockwave");
  b.time = 1.18;
  g.step(1 / 60);
  expect(g.p.hp).toBe(87);
});
test("only fired rounds count towards the level total", () => {
  const g = new Game();
  g.p.pitch = 1.3;
  g.input.fire = true;
  for (let i = 0; i < 10; i++) {
    g.shot(true);
    g.step(1 / 60);
  }
  expect(g.shotsFired).toBe(1);
  g.input.reload = true;
  for (let i = 0; i < 24; i++) g.step(1 / 60);
  expect(g.p.reload).toBeGreaterThan(0);
  expect(g.shotsFired).toBe(1);
  expect(new Game().shotsFired).toBe(0);
});
test("Winter still breaks the gold spot on hit three and doubles hit four", () => {
  const { g, b, step } = spinFixture("winter");
  g.p.z = 8;
  g.start(b, "Spray");
  step(140);
  expect(throatOpen(b, g.t)).toBe(false);
  g.p.pitch = 0.16;
  for (let i = 1; i <= 4; i++) {
    g.shot();
    expect(b.armor).toBe(Math.max(0, 3 - i));
    expect(b.hp).toBe(i === 4 ? 110 : 160 - 10 * i);
  }
});
test("A closed mouth takes body damage on every shot before reloading", () => {
  const g = new Game(),
    b = g.bs[1];
  g.p.z = 8;
  for (let j = 0; j < 4; j++) {
    g.p.pitch = 0.08;
    g.shot();
  }
  expect(b.armor).toBe(0);
  expect(b.hp).toBe(112);
  g.p.ammo = 0;
  // Recover from the shot, open the cylinder, then seat two rounds.
  for (let j = 0; j < 19 + 33 + 2 * 29; j++) g.step(1 / 60);
  expect(g.p.ammo).toBe(2);
  for (let j = 0; j < 4 * 29 + 21; j++) g.step(1 / 60);
  expect(g.p.ammo).toBe(6);
  expect(g.p.reload).toBe(0);
});
test("taking damage, defeat and reset", () => {
  const g = new Game();
  g.hurt(10);
  g.hurt(10);
  expect(g.p.hp).toBe(90);
  for (let j = 0; j < 7200; j++) g.step(1 / 60);
  expect(g.phase).toBe("lost");
  expect(new Game().p.hp).toBe(100);
});
test("ordinary aimed fire reaches the mandatory showdown", () => {
  const g = new Game();
  g.input.fire = true;
  for (let i = 0; i < 60 * 90 && g.phase === "fight"; i++) {
    if (g.duel) {
      winDuel(g);
      break;
    }
    const b = g.bs
        .filter((b) => !b.dead)
        .sort(
          (a, b) =>
            Math.hypot(a.x - g.p.x, a.z - g.p.z) -
            Math.hypot(b.x - g.p.x, b.z - g.p.z),
        )[0],
      q = zone(b),
      p = g.p;
    // Back away while filling the cylinder, then close to shoot.
    const distance = Math.hypot(p.x - b.x, p.z - b.z);
    g.input.z = g.loading ? (distance < 13 ? -1 : 0) : distance > 7 ? 1 : 0;
    p.yaw = Math.atan2(q.x - p.x, p.z - q.z);
    p.pitch = Math.atan2(q.y - 1.85 - p.y, Math.hypot(q.x - p.x, q.z - p.z));
    g.input.x = g.pools.some((o) => Math.hypot(p.x - o.x, p.z - o.z) < 2.4)
      ? 1
      : 0;
    // Let the low spray travel a few steps after each audible sweep.
    g.input.jump = g.bs.some(
      (o) =>
        (o.act === "Shockwave" && o.time > 0 && o.time % 1.1 < 0.15) ||
        (o.act === "Finale" &&
          o.time >= finale.windup + 0.15 &&
          o.time < spinEnd &&
          (o.time - finale.windup - 0.15) % finale.beat < 0.15),
    );
    g.step(1 / 60);
  }
  expect(g.phase).toBe("won");
});
test("trio attack cancels on first defeat", () => {
  const g = new Game();
  for (let n = 0; n < 304; n++) g.step(1 / 60);
  expect(g.bs.every((b) => b.act === "Triple spray")).toBe(true);
  g.damage(g.bs[1], 160);
  expect(g.bs.every((b) => b.act === "Idle")).toBe(true);
});
test("all attacks fire and acid eventually clears", () => {
  const g = new Game(),
    attacks = new Set<string>();
  g.event = (a) => attacks.add(a);
  for (let i = 0; i < 2400; i++) {
    g.p.hp = 100;
    g.step(1 / 60);
  }
  for (const a of [
    "Roll",
    "Blast",
    "Laser eyes",
    "Shockwave",
    "Acid rain",
    "Triple spray",
    "Spray",
  ])
    expect(attacks.has(a), a).toBe(true);
  const b = g.bs[0];
  g.start(b, "Slam");
  expect(attacks.has("Slam")).toBe(true);
  g.damage(g.bs[2], 200);
  for (let i = 0; i < 420; i++) g.step(1 / 60);
  expect(g.pools.filter((q) => q.kind === "acid")).toHaveLength(0);
  // Mouth spray can outlast the longest acid pool.
  for (let i = 0; i < 60; i++) g.step(1 / 60);
  expect(g.pools.length).toBe(0);
});
test("jump clears a traveling wave", () => {
  for (const y of [0, 1.5]) {
    const g = new Game(),
      b = g.bs[0];
    b.x = 0;
    g.p.z = 16;
    b.z = 1;
    g.start(b, "Shockwave");
    b.time = 0.99;
    g.p.y = y;
    g.step(1 / 60);
    expect(g.p.hp).toBe(y ? 100 : 87);
  }
});
test("14 m range applies to aim feedback, throat damage and the last Classic shot", () => {
  for (const z of [13.99, 14, 14.01]) {
    const g = new Game(),
      b = g.bs[1];
    g.p.z = z;
    expect(g.p.pitch).toBe(0.178);
    g.p.pitch = 0.055;
    g.gasp(b);
    expect(g.shot(true)).toBe(z > 14);
    g.shot();
    expect(b.hp).toBe(z <= 14 ? 130 : 160);
    expect(g.lastHit.damage).toBe(z > 14 ? 0 : 30);
    expect(throatOpen(b, g.t)).toBe(z > 14);
    expect(g.p.ammo).toBe(5);
    g.damage(g.bs[0], 160);
    g.damage(g.bs[2], 160);
    b.hp = 24;
    g.shot();
    expect(!!g.duel).toBe(z <= 14);
  }
});
test("Classic suction pulls without damage, then explodes once after 24 frames", () => {
  for (const distance of [8, 25.9]) {
    const { g, b, step } = spinFixture();
    g.p.z = distance;
    g.start(b, "Roll");
    b.time = 0;
    step(111);
    expect(b.act).toBe("Roll");
    step(111);
    expect(b.act).toBe("Blast");
    expect(b.time).toBeCloseTo(-0.4);
    expect(g.p.z).toBeGreaterThan(6.5);
    expect(g.p.z).toBeLessThan(7);
    const stop = g.p.z;
    step(23);
    expect(rollPose(b).brace).toBeGreaterThan(0.9);
    expect(g.p.z).toBe(stop);
    expect(g.p.hp).toBe(100);
    step(1);
    expect(b.lift).toBe(0);
    expect(g.p.hp).toBe(84);
    step(70);
    expect(b.act).toBe("Idle");
    expect(g.p.hp).toBe(84);
    expect(b.jumps).toBe(0);
    expect(g.nextJump).toBe(100);
  }
});
test("Holding retreat against suction saves HP and re-entering after the explosion is safe", () => {
  const { g, b, step } = spinFixture();
  g.p.z = 4.8;
  g.start(b, "Roll");
  b.time = 0;
  g.input.z = -1;
  step(160);
  g.p.ammo = 0;
  g.input.reload = true;
  step(86);
  expect(g.p.z).toBeGreaterThan(11);
  expect(g.p.reload).toBeGreaterThan(0);
  expect(g.p.hp).toBe(100);
  g.input.z = 1;
  step(32);
  expect(g.p.z).toBeLessThan(11);
  expect(g.p.hp).toBe(100);
});
test("Waiting until halfway through suction is too late at the snout", () => {
  const { g, b, step } = spinFixture();
  g.p.z = 8;
  g.start(b, "Roll");
  b.time = 0;
  step(111);
  g.input.z = -1;
  step(111 + 24);
  expect(g.p.z).toBeLessThan(11);
  expect(g.p.hp).toBe(84);
});
test("saving a sprint buys time against suction but cannot skip the pull", () => {
  for (const turn of [false, true]) {
    for (const wait of [111, 185, 222]) {
      const { g, b, step } = spinFixture();
      g.p.z = 8;
      g.start(b, "Roll");
      b.time = 0;
      step(wait);
      g.p.yaw = turn ? Math.PI : 0;
      g.input.z = turn ? 1 : -1;
      g.input.sprint = true;
      step(246 - wait);
      expect(g.runner.energy).toBeLessThan(1);
      expect(g.p.hp).toBe(wait === 111 ? 100 : 84);
    }
  }
});

test("the barn shields a sprint from the vortex", () => {
  const run = (pull: boolean) => {
    const { g, b, step } = spinFixture();
    Object.assign(g.p, world(0, 7));
    Object.assign(b, world(0, -7));
    if (pull) {
      g.start(b, "Roll");
      b.time = 2;
    }
    g.input.sprint = true;
    g.input.z = -1;
    step(24);
    expect(g.runner.running).toBe(true);
    return g.p.z;
  };
  expect(run(true)).toBeCloseTo(run(false));
});

test("Cover stops suction, and the blast is skipped in a boxed corner", () => {
  const { g, b, step } = spinFixture();
  Object.assign(g.p, world(0, 7));
  Object.assign(b, world(0, -7));
  g.start(b, "Roll");
  b.time = 0;
  step(246);
  expect(g.p.z).toBe(world(0, 7).z);
  expect(g.p.hp).toBe(100);
  Object.assign(b, { x: 33.25, z: 27.25 });
  Object.assign(g.p, { x: 37.5, z: 31.5 });
  g.start(b, "Roll");
  b.time = 0;
  step(223);
  expect(b.act).toBe("Idle");
  expect(g.p.hp).toBe(100);
});
test("Killing the pig as it braces cancels the explosion", () => {
  const { g, b, step } = spinFixture();
  g.start(b, "Roll");
  b.time = 0;
  step(234);
  expect(b.act).toBe("Blast");
  g.damage(b, 160);
  step(30);
  expect(g.p.hp).toBe(100);
  expect(g.impact).toBeNull();
});
test("Winter still hurts on roll contact and skips the blast", () => {
  const { g, b, step } = spinFixture("winter");
  g.p.z = 8;
  g.start(b, "Roll");
  b.time = 0;
  step(70);
  expect(g.p.hp).toBe(84);
  step(42);
  expect(b.act).toBe("Idle");
  expect(g.p.hp).toBe(84);
});
test("rear blast locks direction and jump clears body height", () => {
  const g = new Game(),
    b = g.bs[1];
  g.p.z = 8;
  g.start(b, "Rear blast");
  for (let j = 0; j < 164; j++) g.step(1 / 60);
  expect(Math.cos(b.face)).toBeCloseTo(-1);
  expect(g.p.hp).toBe(85);
  g.start(b, "Slam");
  for (let j = 0; j < 82; j++) g.step(1 / 60);
  expect(b.lift).toBeGreaterThan(4.8);
});
test("all three jump and each gets a special without overlapping jumps", () => {
  const g = new Game();
  // Strafe toward the fence to leave room for a forward leap.
  g.input.x = 1;
  let leaps = 0;
  const moves = new Set<string>();
  g.event = (name, x, i = -1) => {
    moves.add(name);
    if (name === "Slam" && g.bs[i].landing !== g.bs[i].takeoff) leaps++;
  };
  let simultaneous = 0;
  for (let n = 0; n < 60 * 70; n++) {
    g.p.hp = 100;
    g.step(1 / 60);
    simultaneous = Math.max(
      simultaneous,
      g.bs.filter((o) => o.lift > 0).length,
    );
  }
  expect(simultaneous).toBe(1);
  expect(g.bs.every((b) => b.jumps > 0)).toBe(true);
  expect(leaps).toBeGreaterThan(0);
  for (const act of ["Laser eyes", "Acid rain", "Shockwave"])
    expect(moves.has(act), act).toBe(true);
});
test("boss navigates around closed barn to reacquire the player", () => {
  const g = new Game(),
    b = g.bs[1];
  g.bs[0].dead = g.bs[2].dead = 1;
  Object.assign(b, world(0, -14));
  Object.assign(g.p, world(0, 12));
  b.wait = 90;
  g.nextJump = 90;
  for (let n = 0; n < 60 * 35; n++) {
    g.step(1 / 60);
    if (inside(b, 4.59)) throw Error("barn penetration");
  }
  expect(blocked(b, g.p)).toBe(false);
});
test("impact is attached to touchdown, diminishes with distance and decays", () => {
  const g = new Game();
  g.opening = false;
  const b = g.bs[1];
  g.start(b, "Slam");
  while (b.time < -0.017) {
    g.step(1 / 60);
    expect(g.impact).toBeNull();
  }
  g.step(1 / 60);
  g.step(1 / 60);
  expect(b.lift).toBe(0);
  expect(g.impact?.time).toBeCloseTo(g.t, 1);
  expect(landingKick(0, 5)).toBeGreaterThan(landingKick(0, 20));
  expect(landingKick(0.63, 1)).toBe(0);
  expect(landingKick(-0.1, 1)).toBe(0);
});
test("opening roll draws the player in and all three bosses take turns", () => {
  const g = new Game(),
    ids = new Set<number>();
  let release = Infinity,
    z = 0,
    pulled = 0;
  g.event = (name, x, i = -1) => {
    if (name === "release Roll") {
      if (!ids.size) {
        release = g.t;
        z = g.p.z;
      }
      ids.add(i);
    }
  };
  for (let n = 0; n < 60 * 60; n++) {
    g.p.hp = 100;
    g.step(1 / 60);
    if (g.t - release < 1) pulled = Math.max(pulled, z - g.p.z);
  }
  expect(release).toBeLessThan(10);
  expect(pulled).toBeGreaterThan(3);
  expect(ids.size).toBe(3);
});

test("debris bounces off rotated barn walls and roof", () => {
  const side = world(barn.w + 0.05, 0);
  const p = new Vector3(side.x, 2, side.z);
  const v = new Vector3(-8, 0, 0);
  deflect(p, v, 0.24);
  expect(v.x).toBeGreaterThan(0);
  expect(inside(p, 0.23)).toBe(false);
  p.set(barn.x, barn.ridge + 0.05, barn.z);
  v.set(0, -10, 0);
  deflect(p, v, 0.24);
  expect(p.y).toBeCloseTo(barn.ridge + 0.24);
  expect(v.y).toBeGreaterThan(0);
});
test("Classic spins eight times without resetting the body or unfolding the legs", () => {
  const g = new Game();
  for (const b of g.bs) {
    g.start(b, "Roll");
    let previous = 0;
    for (let frame = 1; frame <= 222; frame++) {
      b.time = frame / 60;
      const pose = rollPose(b);
      const angle = pose.angle * pose.direction;
      expect(angle).toBeGreaterThan(previous);
      if (frame >= 24 && frame <= 206) {
        expect(angle - previous).toBeGreaterThan(0.15);
        expect(pose.tuck).toBe(1);
        expect(pose.side).toBe(0);
      }
      previous = angle;
    }
    expect(previous).toBeCloseTo(16 * Math.PI);
    expect(rollPose(b).tuck).toBe(0);
    expect(rollPose(b).drop).toBeCloseTo(0);
  }
});
test("Winter roll alternates shoulders and settles upright", () => {
  const g = new Game("winter"),
    b = g.bs[1];
  g.start(b, "Roll");
  expect(rollPose(b).angle).toBe(0);
  b.time = contacts[0];
  const first = rollPose(b);
  expect(first.tuck).toBe(1);
  b.rolls++;
  expect(rollPose(b).angle).toBeCloseTo(-first.angle);
  b.time = rollTime;
  const end = rollPose(b);
  expect(Math.abs(end.angle)).toBeCloseTo(Math.PI * 2);
  for (const v of [end.tuck, end.drop, end.side, end.lag])
    expect(v).toBeCloseTo(0);
});
test("mouth remains hittable throughout Classic rotation and all four Winter contacts", () => {
  for (const edition of ["classic", "winter"] as const) {
    for (const t of edition === "winter"
      ? contacts
      : [0.26, 0.82, 1.56, 1.85, 2.67, 3.51]) {
      const g = new Game(edition),
        b = g.bs[1];
      g.p.z = 9;
      g.start(b, "Roll");
      b.time = t;
      const q = zone(b),
        x = q.x - g.p.x,
        z = q.z - g.p.z;
      g.p.yaw = Math.atan2(x, -z);
      g.p.pitch = Math.atan2(q.y - 1.85, Math.hypot(x, z));
      g.shot();
      expect(b.hp).toBe(edition === "classic" ? 148 : 150);
      expect(b.armor).toBe(edition === "classic" ? 0 : 2);
    }
  }
});
