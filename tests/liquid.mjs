import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const phone = process.env.MOBILE === "1";
  const p = await browser.newPage({
    viewport: { width: 840, height: phone ? 390 : 500 },
    hasTouch: phone,
    isMobile: phone,
  });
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
  const base = process.env.GAME_URL || "http://127.0.0.1:5181";
  async function start(path, button) {
    await p.goto(new URL(path, base).href);
    await p.waitForFunction(
      (selector) =>
        !!document.querySelector(selector) &&
        document.body.style.visibility !== "hidden",
      button,
      { polling: 100, timeout: 90000 },
    );
    await p.evaluate(async (button) => {
      advance(2);
      document.querySelector(button).click();
      const loaded = (path) =>
        performance
          .getEntriesByType("resource")
          .find((e) => new URL(e.name).pathname === path).name;
      const { Game } = await import(loaded("/src/farm/sim.ts"));
      const step = Game.prototype.step;
      Game.prototype.step = function (dt) {
        window.g = this;
        return step.call(this, dt);
      };
      advance(1);
      const { scene } = await import(loaded("/src/farm/view.ts"));
      window.liquid = scene.getObjectByName("Vomit");
      window.puddles = scene.getObjectByName("Toxic puddles");
    }, button);
  }
  await start("/", "#start");
  await p.evaluate(() => {
    g.opening = false;
    g.next = 100;
    g.nextJump = g.nextRoll = g.trio = 100;
    g.p.z = 19;
    g.p.pitch = 0.04;
    for (const b of g.bs) {
      b.face = Math.atan2(-b.x, g.p.z - b.z);
      g.start(b, "Triple spray");
      b.time = -0.21;
    }
    advance(2);
  });
  assert.equal(await p.evaluate(() => g.spray.packets.length), 0);
  await p.evaluate(() => advance(5));
  assert.equal(
    await p.evaluate(() => new Set(g.spray.packets.map((q) => q.owner)).size),
    3,
  );
  assert(
    await p.evaluate(
      () => liquid.count > 30 && liquid.geometry.hasAttribute("color"),
    ),
  );
  await p.screenshot({ path: "/tmp/spray-front.png" });
  await p.evaluate(() => {
    g.p.x = -15;
    g.p.z = 13;
    g.p.yaw = 1.48;
    g.p.pitch = 0;
    advance(3);
  });
  await p.screenshot({ path: "/tmp/spray-side.png" });
  await p.evaluate(() => advance(5));
  assert(
    await p.evaluate(() => g.spray.contacts.some((q) => q.kind === "ground")),
  );
  await p.screenshot({ path: "/tmp/spray-floor.png" });
  await p.evaluate(() => advance(24));
  assert.equal(await p.evaluate(() => liquid.count), 0);
  await p.evaluate(() => {
    const b = g.bs[1];
    g.bs[0].x = -27;
    g.bs[2].x = 27;
    Object.assign(b, { x: 0, z: 0, face: Math.PI, yawSpeed: 0 });
    Object.assign(g.p, { x: 0, z: 24, yaw: 0 });
    g.start(b, "Rear blast");
    b.time = -0.04;
    advance(1);
    Object.assign(g.p, { x: -14, z: 11, yaw: Math.PI / 2, pitch: 0.012 });
    advance(3);
  });
  const speed = () =>
    p.evaluate(() => {
      const q = g.spray.packets.at(-1);
      return Math.hypot(q.vx, q.vz);
    });
  assert((await speed()) > 40);
  await p.screenshot({ path: "/tmp/rear-pressure.png" });
  await p.evaluate(() => advance(6));
  assert((await speed()) < 6);
  await p.screenshot({ path: "/tmp/rear-tail.png" });
  await p.evaluate(() => advance(3));
  await p.screenshot({ path: "/tmp/rear-runoff.png" });
  assert.equal(await p.evaluate(() => g.pools.length), 0);

  await start("/tests/liquid.html?rear", "#classic");
  await p.evaluate(() => {
    for (let i = 0; i < 162; i++) g.step(1 / 60);
    g.p.x = 6;
    for (let i = 0; i < 96; i++) g.step(1 / 60);
    advance(1);
    const mark = g.spray.contacts.find((q) => q.rear && q.kind === "ground");
    Object.assign(g.p, { x: mark.x, z: mark.z, pitch: -0.65 });
    for (let i = 0; i < 5 * 60; i++) g.step(1 / 60);
    advance(1);
  });
  assert(await p.evaluate(() => liquid.count > 0 && g.pools.length === 0));
  assert.equal(await p.evaluate(() => g.p.hp), 100);
  await p.screenshot({ path: "/tmp/rear-ground.png" });
  await p.evaluate(() => {
    for (let i = 0; i < 3 * 60; i++) g.step(1 / 60);
    advance(1);
  });
  assert.equal(await p.evaluate(() => liquid.count), 0);
  assert.equal(await p.evaluate(() => g.p.hp), 100);

  await start("/tests/liquid.html", "#classic");
  await p.evaluate(() => {
    advance(17);
    g.p.z = 26;
    advance(21);
  });
  assert(await p.evaluate(() => g.pools.length > 0 && puddles.count > 0));
  await p.screenshot({ path: "/tmp/toxic-puddle.png" });
  assert.equal(
    await p.evaluate(() => {
      const q = g.pools[0];
      g.p.x = q.x;
      g.p.z = q.z;
      advance(1);
      return g.p.hp;
    }),
    96,
  );
  assert.deepEqual(
    await p.evaluate(() => {
      g.p.z = 26;
      for (let i = 0; i < 8 * 60; i++) g.step(1 / 60);
      advance(1);
      return [g.pools.length, puddles.count, g.p.hp];
    }),
    [0, 0, 96],
  );
  assert.deepEqual(errors, []);
  console.log(
    "Triple spray, rear pressure, harmless droppings, toxic puddle damage and cleanup passed",
  );
} finally {
  await browser.close();
}
