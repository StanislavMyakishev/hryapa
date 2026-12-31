import { test, expect } from "@playwright/test";
import { Game } from "../../src/farm/sim";
import { holeLimit, lane, targets, strap } from "../../src/farm/range/gallery";

function setup() {
  const g = new Game();
  const events: string[] = [];
  g.event = (name) => events.push(name);
  function wait(seconds: number) {
    for (let i = 0; i < Math.round(seconds * 60); i++) g.step(1 / 60);
  }
  g.beginFeeding("day-one");
  const visit = g.feeding!;
  visit.arrival!.skip();
  wait(1.3);
  Object.assign(g.p, { x: lane.x, z: lane.line, yaw: 0 });
  return { g, wait, events, visit, gallery: visit.day!.gallery };
}

test("Only the first visit has a solid table and three separate stands", () => {
  const { g, visit, wait } = setup();
  g.input.z = 1;
  wait(1);
  expect(g.p.z).toBeGreaterThan(lane.table + lane.depth / 2);
  const next = new Game();
  next.beginFeeding();
  for (const p of [...targets, { x: lane.x, z: lane.table }]) {
    expect(visit.blocks(p, g.bs)).toBe(true);
    expect(next.feeding!.blocks(p, next.bs)).toBe(false);
  }
  expect(visit.blocks({ x: lane.x, z: lane.table - 2 }, g.bs)).toBe(false);
  expect(next.toggleRange()).toBe(false);
  expect(new Game("winter").toggleRange()).toBe(false);
  g.p.yaw = Math.PI;
  expect(g.toggleRange()).toBe(false);
});

test("Fit the bodycam before drawing, reload normally and return the basket on exit", () => {
  const { g, wait, visit, gallery, events } = setup();
  visit.stage = "carry";
  expect(g.toggleRange()).toBe(true);
  g.input.fire = true;
  wait(strap.click + 0.1);
  expect(events.filter((n) => n === "camera clip")).toHaveLength(1);
  expect(g.hand.active(g)).toBe(false);
  expect(g.drawTime).toBeLessThan(0);
  expect(g.p.ammo).toBe(6);
  g.input.fire = false;
  wait(2.6);
  expect(g.hand.active(g)).toBe(true);
  g.input.firePressed = true;
  wait(0.5);
  expect(g.p.ammo).toBe(5);
  expect(gallery.holes[0].board).toBe(1);
  g.input.reload = true;
  wait(0.6);
  expect(g.loading).toBeDefined();
  expect(g.toggleRange()).toBe(true);
  expect(g.practice?.leaving).toBe(true);
  wait(0.3);
  expect(g.practice?.fade).toBeCloseTo(0.5);
  g.input.fire = true;
  wait(0.35);
  expect(g.practice).toBeUndefined();
  expect(g.loading).toBeUndefined();
  expect(g.p.reload).toBe(0);
  expect(g.p.ammo).toBe(6);
  expect(visit.stage).toBe("carry");
  expect(g.t).toBe(0);
  expect(g.shotsFired).toBe(0);
  expect(g.drawTime).toBe(-Infinity);
  expect(g.toggleRange()).toBe(true);
  expect(g.practice!.mounting).toBe(false);
  wait(5);
  expect(events.filter((n) => n === "camera clip")).toHaveLength(1);
  expect(gallery.holes).toHaveLength(1);
});

test("Shots use the actual sight ray, miss outside the cutout and never reach the pigs", () => {
  const { g, gallery, wait, visit } = setup();
  const hp = g.bs.map((b) => b.hp);
  gallery.mounted = true;
  g.toggleRange();
  wait(1);
  const aim = (board: number, x: number, y: number) => {
    const q = targets[board],
      h = g.hand,
      m = h.mount;
    const dx = q.x + x - g.p.x - m.dx,
      dz = g.p.z + m.dz - q.z;
    g.p.yaw = Math.atan2(dx, dz) - h.x;
    g.p.pitch =
      Math.atan2(q.y + y - 1.85 - g.p.y - m.dy, Math.hypot(dx, dz)) - h.y;
    g.shot();
    wait(0.4);
  };
  aim(0, 0.42, 0.7);
  expect(gallery.holes).toHaveLength(0);
  aim(0, 0, 0.7);
  aim(1, 0.12, 0);
  aim(2, 0.31, -0.2);
  expect(gallery.holes.map((h) => h.board)).toEqual([0, 1, 2]);
  expect(gallery.holes[1].x).toBeCloseTo(0.12);
  visit.stage = "fed";
  visit.day!.elapsed = 9;
  visit.day!.chores.repair.power = 4;
  g.input.fire = true;
  wait(47);
  expect(gallery.holes).toHaveLength(holeLimit);
  expect(g.t).toBe(0);
  expect(g.bs.map((b) => b.hp)).toEqual(hp);
  expect(visit.day!.pickup).toBe(0);
  expect(g.toggleRange()).toBe(true);
  wait(3);
  expect(visit.day!.showingCar).toBe(true);
});
