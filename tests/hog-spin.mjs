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
    const { Game } = await import(loaded("/src/sim.ts"));
    const { scene, render } = await import(loaded("/src/view.ts"));
    const step = Game.prototype.step;
    Game.prototype.step = function (dt) {
      window.fight = this;
      return step.call(this, dt);
    };
    window.visible = (name) => scene.getObjectByName(name).visible;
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
    fight.p.yaw += Math.atan2(0.595, 4.5 - 0.83);
    fight.p.pitch = 0.07;
    advance();
  });
  assert(await page.locator("#cross.on-reel").isVisible());
  await page.evaluate(() => {
    fire();
    advance(2);
  });
  assert.equal(await page.locator("#slot-result").textContent(), "HOG DISCO");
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
  assert.deepEqual(errors, []);
  console.log(
    "Classic reel shot, disco audio pause, replay and jackpot passed",
  );
} finally {
  await browser.close();
}
