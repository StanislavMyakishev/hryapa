import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 840, height: 500 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    let now = performance.now(),
      pending = [];
    window.requestAnimationFrame = (f) => pending.push(f);
    window.advance = (n, dt = 100) => {
      for (let i = 0; i < n; i++) {
        now += dt;
        const callbacks = pending;
        pending = [];
        for (const f of callbacks) f(now);
      }
    };
  });
  await p.goto(process.env.GAME_URL || "http://127.0.0.1:5181");
  await p.waitForFunction(
    () => document.body.style.visibility !== "hidden",
    null,
    { polling: 100, timeout: 90000 },
  );
  await p.evaluate(async () => {
    advance(2);
    document.querySelector("#start").click();
    const loaded = (path) =>
      performance
        .getEntriesByType("resource")
        .find((e) => new URL(e.name).pathname === path).name;
    const { Game } = await import(loaded("/src/sim.ts"));
    const step = Game.prototype.step;
    Game.prototype.step = function (dt) {
      window.g = this;
      return step.call(this, dt);
    };
    advance(1);
    const { scene, mark, draw } = await import(loaded("/src/view.ts"));
    window.holes = scene.getObjectByName("Bullet holes");
    window.paintFrame = draw;
    g.opening = false;
    g.next = g.nextJump = g.nextRoll = g.trio = 100;
    Object.assign(g.p, { x: -10, z: 1, yaw: 1.47, pitch: 0.1 });
    g.bs[0].x = -30;
    g.bs[2].x = 30;
    window.b = g.bs[1];
    b.face = 0;
    b.wait = 99;
    advance(1);
    g.damage(g.bs[0], 500);
    // Let the survivor transform before comparing the wound to the impact point.
    advance(8);
    window.impact = mark(1, 0, 3, -1, false);
    advance(1);
  });
  const pos = () =>
    p.evaluate(() => Array.from(holes.instanceMatrix.array.slice(12, 15)));
  assert.equal(await p.evaluate(() => holes.count), 1);
  const start = await pos();
  assert.ok(await p.evaluate(() => impact.x < -1));
  assert.ok(Math.abs(start[0] - (await p.evaluate(() => impact.x))) < 0.22);
  await p.screenshot({ path: "/tmp/bleed39.png" });
  await p.evaluate(() => {
    b.lift = 10;
    paintFrame(g, false, 0.016);
  });
  assert.ok(Math.abs((await pos())[1] - start[1] - 10) < 0.12);
  await p.evaluate(() => {
    b.lift = 0;
    g.start(b, "Roll");
    b.time = 0.66;
    advance(1);
  });
  assert.ok(Math.abs((await pos())[0] - start[0]) > 1);
  await p.evaluate(() => {
    b.time = 1.83;
    advance(1);
    b.wait = 99;
    advance(9);
  });
  await p.screenshot({ path: "/tmp/ny-wound.png" });
  await p.evaluate(() => {
    paintFrame(g, false, 12);
    paintFrame(g, false, 0.016);
  });
  assert.equal(await p.evaluate(() => holes.count), 1);
  await p.evaluate(() => {
    g.damage(b, 500);
    advance(1);
  });
  assert.equal(await p.evaluate(() => holes.count), 0);
  await p.evaluate(() => {
    paintFrame(new g.constructor(), false, 0.016);
  });
  assert.equal(await p.evaluate(() => holes.count), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Body wound, roll attachment, persistence after clotting and cleanup passed",
  );
} finally {
  await browser.close();
}
