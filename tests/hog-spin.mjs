import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.addInitScript(() => {
    let now = 0,
      pending = [];
    window.requestAnimationFrame = (f) => pending.push(f);
    window.advance = (n = 1) => {
      if (!now) now = performance.now();
      while (n--) {
        now += 100;
        const frame = pending;
        pending = [];
        for (const f of frame) f(now);
      }
    };
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = async function (data) {
      const clip = await decode.call(this, data);
      if (Math.abs(clip.duration - 8) < 0.02) window.discoClip = clip;
      return clip;
    };
    const start = AudioBufferSourceNode.prototype.start;
    window.tracks = [];
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer === window.discoClip) tracks.push(this);
      return start.apply(this, args);
    };
  });
  const base = process.env.GAME_URL || "http://127.0.0.1:5181";
  await page.goto(new URL("/tests/hog-spin.html", base).href);
  const wait = (f) =>
    page.waitForFunction(f, null, { polling: 100, timeout: 60000 });
  await wait(
    () =>
      document.querySelector(".editions")?.children.length === 5 &&
      document.body.style.visibility !== "hidden",
  );
  await page.evaluate(async () => {
    const loaded = (path) =>
      performance
        .getEntriesByType("resource")
        .find((r) => new URL(r.name).pathname === path).name;
    const { Game } = await import(loaded("/src/farm/sim.ts"));
    const { scene, render } = await import(loaded("/src/farm/view.ts"));
    const step = Game.prototype.step;
    Game.prototype.step = function (dt) {
      window.fight = this;
      return step.call(this, dt);
    };
    window.visible = (name) => scene.getObjectByName(name).visible;
    const reel = scene.getObjectByName("Right reel");
    window.cabinet = reel.parent;
    window.aimAtReel = () => {
      const { p } = fight;
      const center = reel.getWorldPosition(reel.position.clone());
      const dx = center.x - p.x,
        dz = center.z - p.z;
      p.yaw = Math.atan2(dx, -dz);
      p.pitch = Math.atan2(center.y - p.y - 1.85, Math.hypot(dx, dz));
    };
    window.fire = () => {
      for (const type of ["mousedown", "mouseup"])
        render.domElement.dispatchEvent(
          new MouseEvent(type, { bubbles: true, button: 0 }),
        );
    };
    advance(3);
    window.choose = (i) => {
      document.querySelectorAll(".editions button")[i].click();
      advance();
    };
    choose(4);
    // Keep the landing site clear. The cabinet chooses its own orientation.
    fight.slots.random = () => 0.1;
    Object.assign(fight.p, { x: -19, z: 27, yaw: 0.14 });
    advance(15);
  });
  assert(
    await page.evaluate(
      () =>
        visible("Meteor") &&
        cabinet.position.y > 4 &&
        Math.abs(cabinet.position.x) > 4,
    ),
  );
  const offer = page.locator("#spin-ready");
  assert(await offer.isHidden());
  assert(await page.locator("#boost-time").isHidden());
  await page.evaluate(() => advance(8));
  assert(
    await page.evaluate(() => {
      const d = fight.slots.drop;
      return (
        cabinet.position.y === -0.4 &&
        cabinet.position.x === 0 &&
        Math.abs(cabinet.rotation.z) > 0.13 &&
        Math.abs(cabinet.rotation.z - d.tilt) < 1e-6
      );
    }),
  );
  assert(await offer.isVisible());
  assert.equal(await page.locator("#spin-seconds").textContent(), "7s");
  assert(await page.locator("#boost-time").isHidden());
  for (const [width, height] of [
    [960, 540],
    [568, 320],
    [844, 390],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    const last = await page.locator(".boss .bar").last().boundingBox();
    const rail = await offer.locator(".bar").boundingBox();
    assert(Math.abs(rail.y - last.y) < 1);
    assert(rail.x > last.x + last.width + 12);
    assert(rail.x + rail.width + 6 < width);
  }
  await page.setViewportSize({ width: 960, height: 540 });
  await wait(() => !!window.discoClip);
  await page.evaluate(() => {
    const { p, slots } = fight;
    const d = slots.drop;
    Object.assign(p, {
      x: d.x + 4.5 * Math.sin(d.yaw),
      z: d.z + 4.5 * Math.cos(d.yaw),
      yaw: -d.yaw,
      pitch: 0,
    });
    // Two pigs, then a bolt if left to chance.
    const rolls = [0.66, 0.3];
    slots.random = () => rolls.shift() ?? 0.1;
    advance();
  });
  assert(await page.locator("#spin-btn").isEnabled());
  await page.keyboard.press("e");
  await page.evaluate(() => {
    advance(21);
    aimAtReel();
    advance();
  });
  assert(await offer.isHidden());
  assert(await page.locator("#cross.on-reel").isVisible());
  await page.evaluate(() => {
    fire();
    advance(2);
  });
  assert.equal(await page.locator("#slot-result").textContent(), "HOG DISCO");
  assert(await offer.isHidden());
  assert(await page.locator("#boost-time").isVisible());
  assert.deepEqual(
    await page.evaluate(() => [
      fight.p.ammo,
      visible("Hog disco"),
      tracks.length,
    ]),
    [5, true, 1],
  );
  await page.keyboard.press("p");
  await wait(() => tracks[0].context.state === "suspended");
  const left = await page.evaluate(() => fight.slots.remaining);
  await page.evaluate(() => {
    advance(3);
    document.querySelector("#ok").click();
  });
  assert.equal(await page.evaluate(() => fight.slots.remaining), left);
  await wait(() => tracks[0].context.state === "running");
  await page.evaluate(() => advance(2));
  assert.equal(await page.evaluate(() => tracks.length), 1);
  await page.keyboard.press("p");
  await page.evaluate(() => {
    document.querySelector("#back").click();
    advance();
    choose(3);
    advance(22);
  });
  assert.deepEqual(
    await page.evaluate(() => [
      visible("Hog disco"),
      visible("Jackpot"),
      fight.bs.some((b) => b.hp < 160),
      fight.p.ammo,
    ]),
    [false, true, true, 6],
  );
  // The cabinet stays planted through the payout. Only loose parts move
  // once its cover is gone, then the whole effect leaves the scene.
  await page.evaluate(() => {
    fight.slots.remaining = 0.1;
    advance(6);
  });
  assert(
    await page.evaluate(
      () =>
        !visible("Jackpot") &&
        visible("HOG SPIN") &&
        cabinet.position.y === -0.4 &&
        !fight.slots.blocks(fight.slots.drop) &&
        cabinet.children.some((part) => part.position.z < -0.25),
    ),
  );
  await page.evaluate(() => advance(14));
  assert(await page.evaluate(() => !fight.slots.drop && !visible("HOG SPIN")));
  assert.deepEqual(errors, []);
  console.log(
    "Classic meteor, tilted reel shot, disco audio pause, replay, jackpot and breakup passed",
  );
} finally {
  await browser.close();
}
