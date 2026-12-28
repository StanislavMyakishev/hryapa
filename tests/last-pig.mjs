import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    let clock = performance.now(),
      pending = [];
    window.requestAnimationFrame = (f) => pending.push(f);
    window.advance = (n) => {
      for (let i = 0; i < n; i++) {
        const callbacks = pending;
        pending = [];
        clock += 100;
        for (const f of callbacks) f(clock);
      }
    };
  });
  const base = process.env.GAME_URL || "http://127.0.0.1:5181";
  await page.goto(new URL("/tests/last-pig.html", base).href);
  await page.waitForFunction(
    () =>
      document.querySelector("#classic") &&
      document.body.style.visibility !== "hidden",
    null,
    { polling: 100 },
  );
  await page.evaluate(async () => {
    const loaded = (path) =>
      performance
        .getEntriesByType("resource")
        .find((r) => new URL(r.name).pathname === path).name;
    const { Game } = await import(loaded("/src/sim.ts"));
    const { scene, cam } = await import(loaded("/src/view.ts"));
    const damage = Game.prototype.damage;
    Game.prototype.damage = function (...args) {
      window.fight = this;
      return damage.apply(this, args);
    };
    window.apples = () =>
      scene
        .getObjectsByProperty("name", "Airborne apple")
        .filter((a) => a.visible && a.parent.visible);
    window.aim = () => {
      const q = apples()[0].position,
        p = fight.p;
      const x = q.x - p.x,
        z = p.z - q.z;
      const yaw = Math.atan2(x, z);
      const pitch = Math.atan2(q.y - 1.85 - p.y, Math.hypot(x, z));
      const projected = q.clone().project(cam);
      document.dispatchEvent(
        new MouseEvent("mousemove", {
          buttons: 2,
          movementX: Math.round((yaw - p.yaw) / 0.0024),
          movementY: Math.round((p.pitch - pitch) / 0.0024),
        }),
      );
      return Math.max(Math.abs(projected.x), Math.abs(projected.y));
    };
    advance(2);
    document.getElementById("sound").click();
    document.getElementById("classic").click();
    for (let i = 0; i < 30 && !window.fight?.finale; i++) advance(1);
    advance(11);
  });
  const step = (n) => page.evaluate((n) => window.advance(n), n);
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Space");
    await step(11);
  }
  assert.equal(await page.locator("#hp").textContent(), "100");
  assert.equal(await page.evaluate(() => fight.p.ammo), 6);
  assert(await page.locator("#warning").isHidden());
  await step(10);
  assert.equal(await page.evaluate(() => apples().length), 1);
  const paused = await page.evaluate(() => {
    document.getElementById("pause").click();
    const t = fight.t;
    advance(20);
    document.getElementById("ok").click();
    return t === fight.t;
  });
  assert(paused);
  for (let i = 0; i < 3; i++) {
    assert((await page.evaluate(() => aim())) < 1);
    await page.mouse.click(480, 270);
    await step(9);
    assert.equal(await page.evaluate(() => fight.bs[1].hp), 140 - i * 20);
  }
  await step(13);
  assert.equal(await page.evaluate(() => apples().length), 0);
  assert.equal(await page.locator("#hp").textContent(), "100");
  assert.deepEqual(errors, []);
  console.log(
    "Classic solo jumps, reload, pause, apple visibility and three mouse returns passed",
  );
} finally {
  await browser.close();
}
