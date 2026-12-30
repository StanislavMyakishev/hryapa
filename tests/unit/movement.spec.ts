import { expect, test } from "@playwright/test";
import { Game } from "../../src/farm/sim";
import { hipOffset } from "../../src/player/gait";
import { sprint, walkSpeed } from "../../src/player/runner";
import { handling, mountedKick } from "../../src/player/weapon/handling";
import {
  lensCurve,
  lensScale,
  projectLens,
} from "../../src/player/camera/lens";
import { depth } from "../../src/farm/yard";

const dt = 1 / 60;
function step(g: Game, n = 1) {
  while (n-- > 0) g.step(dt);
}

function lane(winter = false) {
  const g = new Game(winter ? "winter" : "classic");
  g.trio = g.nextJump = g.next = g.nextRoll = 100;
  g.opening = false;
  for (const pig of g.bs) pig.wait = 100;
  if (g.night) {
    g.night.next = 100;
    g.night.props = [];
  }
  Object.assign(g.p, { x: -22, z: 30, pitch: 0 });
  g.input.z = 1;
  return g;
}

for (const winter of [false, true]) {
  const edition = winter ? "Winter" : "Classic";
  test(
    edition + " spends energy only on movement, pants, then recovers",
    () => {
      const g = lane(winter);
      const breaths: number[] = [];
      const steps: string[] = [];
      g.event = (name) => {
        if (name === "pant") breaths.push(g.t);
        if (name === "boot" || name === "crunch") steps.push(name);
      };
      step(g, 60);
      expect(g.p.z).toBeCloseTo(30 - walkSpeed);
      expect(steps).toEqual([
        winter ? "crunch" : "boot",
        winter ? "crunch" : "boot",
      ]);
      expect(g.runner.energy).toBe(1);
      expect(breaths).toEqual([]);
      g.input.sprint = true;
      step(g, 30);
      const z = g.p.z;
      step(g, 60);
      expect(z - g.p.z).toBeCloseTo(walkSpeed * (1 + sprint.bonus));
      expect(breaths[0]).toBeCloseTo(1.5, 1);
      step(g, 60);
      expect(g.runner.energy).toBe(0);
      expect(g.runner.winded).toBe(true);
      expect(g.runner.running).toBe(false);
      step(g, 28);
      expect(g.runner.energy).toBe(0);
      const slow = g.p.z;
      step(g, 24);
      expect(slow - g.p.z).toBeCloseTo(walkSpeed * 24 * dt);
      expect(g.runner.running).toBe(false);
      g.input.z = 0;
      step(g, 250);
      expect(g.runner.energy).toBeCloseTo(1);
      expect(g.runner.winded).toBe(false);
      expect(breaths.length).toBeGreaterThan(4);
      const before = breaths.length;
      step(g, 80);
      expect(breaths).toHaveLength(before);
    },
  );

  test(
    edition + " cannot charge a sprint against the fence or by standing still",
    () => {
      const g = lane(winter);
      g.input.sprint = true;
      g.p.z = -depth + 0.38;
      step(g, 54);
      expect(g.runner.energy).toBe(1);
      expect(g.runner.drive).toBe(0);
      expect(g.hand.focus).toBe(0);
      g.input.z = -1;
      const z = g.p.z;
      step(g);
      expect(g.p.z - z).toBeLessThan(1.05 * walkSpeed * dt);
      g.input.z = 0;
      step(g, 45);
      expect(g.runner.energy).toBeCloseTo(1);
    },
  );
}

test("a sprint brakes before the opposite direction and cannot stack diagonal speed", () => {
  const g = lane();
  g.input.sprint = true;
  step(g, 45);
  const z = g.p.z;
  g.input.z = -1;
  step(g);
  expect(g.p.z - z).toBeGreaterThanOrEqual(0);
  expect(g.p.z - z).toBeLessThan(0.9 * walkSpeed * dt);
  g.input.x = 1;
  g.input.z = 1;
  step(g, 24);
  const from = { ...g.p };
  step(g, 60);
  const distance = Math.hypot(g.p.x - from.x, g.p.z - from.z);
  expect(distance).toBeGreaterThan(walkSpeed);
  expect(distance).toBeLessThan(walkSpeed * (1 + sprint.bonus));
});

test("holding a sight or loading wins over Shift, including touch aim", () => {
  for (const aim of ["held", "latched"] as const) {
    const g = lane();
    g.input.sprint = true;
    g.hand[aim] = true;
    step(g, 45);
    expect(g.hand.focus).toBe(1);
    expect(g.runner.energy).toBe(1);
    g.hand[aim] = false;
    step(g, 32);
    expect(g.runner.running).toBe(true);
    g.p.ammo = 2;
    g.input.reload = true;
    step(g, 20);
    expect(g.runner.running).toBe(false);
    expect(g.hand.carry.amount).toBe(0);
    expect(g.p.reload).toBeGreaterThan(2);
  }
});

test("a one-tick sprint click waits for the grip and fires exactly once", () => {
  for (const gun of [0, 1, 2, 3, 4, 5, "minigun"] as const) {
    const g = lane(gun !== "minigun");
    if (gun === "minigun") {
      g.slots.prize = "minigun";
      g.slots.remaining = 5;
    } else {
      g.night!.meat = 1;
      g.night!.cycle(g, gun);
    }
    g.input.sprint = true;
    step(g, 48);
    expect(g.hand.carry.amount).toBeGreaterThan(0.98);
    g.input.fire = g.input.firePressed = true;
    step(g);
    g.input.fire = false;
    expect(g.hand.markTime).toBe(-1);
    let elapsed = dt;
    while (g.hand.markTime < 0 && elapsed < 0.3) {
      step(g);
      elapsed += dt;
    }
    expect(Math.abs(elapsed - handling(g).ready)).toBeLessThan(dt + 1e-6);
    expect(g.hand.carry.amount).toBeCloseTo(0);
    const fired = g.hand.markTime;
    expect(fired).toEqual(g.t);
    expect(mountedKick(g)).toBeCloseTo(0);
    step(g, 2);
    if (gun === 0 || gun === 2 || gun === 3)
      expect(mountedKick(g)).toBeGreaterThan(0);
    step(g, 25);
    expect(g.hand.markTime).toBe(fired);
    expect(g.shotsFired).toBe(handling(g).impulse > 0 ? 1 : 0);
  }
});

test("walking fires immediately and pause, reload or a weapon change cancel a pending click", () => {
  const walking = lane();
  walking.input.fire = true;
  step(walking);
  expect(walking.p.ammo).toBe(5);
  for (const action of ["cancel", "reload", "switch"]) {
    const g = lane(true);
    g.p.ammo = 4;
    g.input.sprint = true;
    step(g, 36);
    g.input.firePressed = true;
    step(g);
    if (action === "cancel") g.hand.cancel();
    if (action === "reload") g.input.reload = true;
    if (action === "switch") g.night!.cycle(g, 2);
    step(g, 35);
    expect(g.shotsFired).toBe(0);
    expect(g.p.ammo).toBe(4);
  }
});

test("a walk has much less sway than a run and sights absorb the steps", () => {
  function range(sprint: boolean, sights: boolean, reduced: boolean) {
    const g = lane();
    g.hand.reduced = reduced;
    g.hand.held = sights;
    g.input.sprint = sprint;
    const m = g.hand.mount;
    step(g, 42);
    const moves = Array.from({ length: 66 }, () => {
      step(g);
      return [m.roll, m.lensX, m.lensY, g.hand.x, g.hand.y];
    });
    return moves[0].map((_, i) => {
      const values = moves.map((frame) => frame[i]);
      return Math.max(...values) - Math.min(...values);
    });
  }
  const walk = range(false, false, false);
  const run = range(true, false, false);
  const sights = range(false, true, false);
  expect(range(true, false, true)).toEqual([0, 0, 0, 0, 0]);
  for (let i = 0; i < walk.length; i++) {
    expect(run[i]).toBeGreaterThan(walk[i] * 2.4);
    expect(sights[i]).toBeLessThan(walk[i] * 0.45);
  }
});

test("the hit marker inverts the off-centre shader at phone and desktop aspect ratios", () => {
  for (const aspect of [4 / 3, 16 / 9, 21 / 9]) {
    for (const cx of [-0.066, 0, 0.066])
      for (const cy of [-0.12, 0, 0.12])
        for (const x of [-0.74, 0, 0.4])
          for (const y of [-0.6, 0, 0.81]) {
            const ratio = Math.max(0.5, Math.min(0.75, 1 / aspect));
            const r2 = (x - cx) ** 2 + ((y - cy) * ratio) ** 2;
            const k = 1 - lensCurve * r2;
            const point = {
              x: lensScale * (cx + (x - cx) / k),
              y: lensScale * (cy + (y - cy) / k),
            };
            projectLens(point, aspect, cx, cy);
            expect(point.x).toBeCloseTo(x, 8);
            expect(point.y).toBeCloseTo(y, 8);
          }
  }
});

test("planted boots stay fixed in world space while the chest turns and replant on a large pivot", () => {
  const g = lane();
  g.input.z = 0;
  step(g);
  const { leftFoot, rightFoot } = g.gait;
  const start = [
    leftFoot.anchorX,
    leftFoot.anchorZ,
    rightFoot.anchorX,
    rightFoot.anchorZ,
  ];
  g.p.yaw = 0.21;
  step(g);
  expect([
    leftFoot.anchorX,
    leftFoot.anchorZ,
    rightFoot.anchorX,
    rightFoot.anchorZ,
  ]).toEqual(start);
  expect(leftFoot.planted && rightFoot.planted).toBe(true);
  g.p.yaw += 0.22;
  step(g);
  expect(leftFoot.planted).not.toBe(rightFoot.planted);
  step(g, 24);
  expect(leftFoot.planted && rightFoot.planted).toBe(true);
  expect(leftFoot.anchorX).not.toBe(start[0]);
  for (let i = 0; i < 64; i++) {
    g.p.yaw += i === 32 ? Math.PI : 0.15;
    step(g);
    expect(leftFoot.x).toBeLessThan(-0.04);
    expect(rightFoot.x).toBeGreaterThan(0.04);
    expect(Number.isFinite(leftFoot.lift + rightFoot.lift)).toBe(true);
  }
});

test("landing at speed and cutting back keeps both boots within reach", () => {
  for (const winter of [false, true]) {
    const g = lane(winter);
    g.input.sprint = true;
    step(g, 26);
    g.input.jump = true;
    const { leftFoot, rightFoot } = g.gait;
    let landed = false,
      longest = 0,
      delta = 0,
      separation = Infinity;
    for (let i = 0; i < 120; i++) {
      const left = leftFoot.z,
        right = rightFoot.z;
      if (i === 80) g.p.yaw += Math.PI;
      if (i === 98) g.input.x = 1;
      step(g);
      if (g.gait.landing) landed = true;
      longest = Math.max(longest, Math.abs(leftFoot.z), Math.abs(rightFoot.z));
      delta = Math.max(
        delta,
        Math.abs(leftFoot.z - left),
        Math.abs(rightFoot.z - right),
      );
      separation = Math.min(separation, -leftFoot.x, rightFoot.x);
    }
    expect(landed).toBe(true);
    expect(longest).toBeLessThan(0.41);
    expect(delta).toBeLessThan(0.4);
    expect(separation).toBeGreaterThan(0.04);
  }
});

test("a push after the walk step keeps a reachable foot planted and releases a distant one", () => {
  const g = lane();
  g.input.z = 0;
  step(g);
  const foot = g.gait.rightFoot;
  const { anchorX, anchorZ } = foot;
  g.p.x += 0.06;
  g.gait.correctSupport(g);
  expect(foot.planted).toBe(true);
  expect(g.p.x + foot.x).toBeCloseTo(anchorX);
  expect(g.p.z + foot.z + hipOffset).toBeCloseTo(anchorZ);
  const lastX = foot.x;
  g.p.x += 2;
  g.gait.correctSupport(g);
  expect(foot.planted).toBe(false);
  expect(foot.x).toBe(lastX);
});

test("airborne feet release and a landing produces only one impact", () => {
  const g = lane();
  const sounds: string[] = [];
  g.event = (name) => {
    if (name.includes("boot")) sounds.push(name);
  };
  step(g, 20);
  g.input.jump = true;
  step(g, 20);
  expect(g.gait.grounded).toBe(false);
  expect(g.gait.leftFoot.planted || g.gait.rightFoot.planted).toBe(false);
  expect(sounds).toEqual([]);
  g.input.z = 0;
  step(g, 65);
  expect(sounds).toEqual(["land boot"]);
  expect(g.gait.grounded).toBe(true);
  expect(g.gait.leftFoot.planted && g.gait.rightFoot.planted).toBe(true);
});

test("Winter puts the outgoing gun away before raising the next one and never holds a walk click", () => {
  const g = lane(true);
  const carry = g.hand.carry;
  g.night!.cycle(g, 2);
  step(g, 2);
  expect(carry.visibleGun(g)).toBe(0);
  expect(carry.dip).toBeGreaterThan(0);
  step(g, 4);
  expect(carry.visibleGun(g)).toBe(2);
  expect(carry.dip).toBeGreaterThan(0.85);
  step(g, 16);
  expect(carry.dip).toBe(0);
  g.night!.cycle(g, 0);
  g.input.fire = true;
  step(g);
  expect(carry.visibleGun(g)).toBe(0);
  expect(carry.dip).toBe(0);
  expect(g.p.ammo).toBe(5);
});
