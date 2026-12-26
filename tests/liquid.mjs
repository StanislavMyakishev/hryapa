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
    window.liquid = (
      await import(loaded("/src/view.ts"))
    ).scene.getObjectByName("Vomit");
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
  assert.deepEqual(errors, []);
  console.log(
    "Triple spray release, independent flight, ground splash, cleanup and rear pressure decay passed",
  );
} finally {
  await browser.close();
}
