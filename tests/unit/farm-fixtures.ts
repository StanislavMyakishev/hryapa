import { finishDraw } from "../draw";
import { finale } from "../../src/farm/combat/finale";
import { trough } from "../../src/farm/yard";
import type { Edition } from "../../src/farm/edition";
import { expect } from "@playwright/test";
import { dist } from "../../src/farm/actors";
import { Game } from "../../src/farm/sim";

export function winDuel(g: Game) {
  finishDraw(g);
  expect(g.phase).toBe("won");
  expect(g.victoryDuel).toBeDefined();
}
export function atTrough(x: number, z: number) {
  const c = Math.cos(trough.yaw),
    s = Math.sin(trough.yaw);
  return { x: trough.x + x * c + z * s, z: trough.z - x * s + z * c };
}
export function sprayFixture(rear = false, edition: Edition = "classic") {
  const g = new Game(edition),
    b = g.bs[1];
  g.opening = false;
  g.next = g.trio = g.nextJump = g.nextRoll = 100;
  g.p.z = 19;
  b.face = rear ? Math.PI : 0;
  g.start(b, rear ? "Rear blast" : "Spray");
  b.time = -0.01;
  const step = (frames: number) => {
    for (let j = 0; j < frames; j++) g.step(1 / 60);
  };
  return { g, b, step };
}
export function spinFixture(edition: Edition = "classic") {
  const g = new Game(edition);
  g.opening = false;
  g.nextJump = g.trio = g.nextRoll = 100;
  for (const pig of g.bs) pig.wait = 100;
  g.bs[0].x = -26;
  g.bs[2].x = 26;
  const b = g.bs[1];
  Object.assign(g.p, { z: 6, yaw: 0 });
  const step = (frames: number) => {
    for (let i = 0; i < frames; i++) g.step(1 / 60);
  };
  return { g, b, step };
}
export function lastPig(id = 1, edition: Edition = "classic") {
  const g = new Game(edition);
  g.opening = false;
  const b = g.bs[id];
  const events: string[] = [];
  g.event = (name) => events.push(name);
  Object.assign(g.p, { z: 17, ammo: 0 });
  Object.assign(b, { x: 0, z: 5, face: 0 });
  for (const other of g.bs) if (other !== b) g.damage(other, 160);
  g.nextRoll = g.nextJump = 0;
  function step(n: number) {
    for (let i = 0; i < n; i++) g.step(1 / 60);
  }
  function jumpFour(delay = 0.15) {
    until(finale.windup + delay);
    for (let i = 0; i < 4; i++) {
      g.input.jump = true;
      step(Math.round(finale.beat * 60));
    }
  }
  function until(t: number) {
    step(Math.round((t - b.time) * 60));
  }
  function shootApple(index = 0) {
    const a = g.finale!.apples[index];
    const p = g.p;
    p.yaw = Math.atan2(a.x - p.x, p.z - a.z);
    p.pitch = Math.min(1.34, Math.atan2(a.y - 1.85 - p.y, dist(a, p)));
    expect(g.shot(true)).toBe(false);
    expect(a.state).toBe("flying");
    g.input.fire = true;
    step(1);
    g.input.fire = false;
    expect(a.state).toBe("returning");
  }
  return { g, b, step, until, jumpFour, shootApple, events };
}
