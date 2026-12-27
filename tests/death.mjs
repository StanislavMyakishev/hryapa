import { chromium } from "playwright";
import { createRequire } from "node:module";
const { PNG } = createRequire(import.meta.url)(
  "../node_modules/playwright-core/lib/utilsBundle.js",
);
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 840, height: 500 } });
  // Screenshots wait for the full batch of simulated frames to reach the GPU.
  p.setDefaultTimeout(90_000);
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
    window.samples = [];
    window.score = [];
    window.loops = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) {
        window.loops++;
        this.addEventListener("ended", () => window.loops--);
      }
      if (Math.abs(this.buffer.duration - 70.2) < 0.1) {
        window.score.push(
          this.loop
            ? [this.loopStart, this.loopEnd]
            : args.slice(1, 3).map((t) => Math.round(t * 10) / 10),
        );
      }
      window.samples.push(this.buffer.duration);
      return start.apply(this, args);
    };
    const make = AudioContext.prototype.createDynamicsCompressor;
    AudioContext.prototype.createDynamicsCompressor = function () {
      const output = this.createMediaStreamDestination(),
        bus = make.call(this);
      bus.connect(output);
      window.recorder = new MediaRecorder(output.stream);
      window.finish = new Promise(
        (resolve) =>
          (window.recorder.ondataavailable = async (e) =>
            resolve(Array.from(new Uint8Array(await e.data.arrayBuffer())))),
      );
      return bus;
    };
  });
  await p.goto(process.env.GAME_URL || "http://127.0.0.1:5181");
  await p.waitForFunction(
    () => document.body.style.visibility !== "hidden",
    {},
    { polling: 100, timeout: 90000 },
  );
  await p.evaluate(() => {
    window.advance(2);
    document.querySelector("#start").click();
  });
  const keepDuration = await p.evaluate(async () => {
    // Use Vite's exact module URL so hot updates don't create a second scene.
    const loaded = (path) =>
      performance
        .getEntriesByType("resource")
        .find((e) => new URL(e.name).pathname === path).name;
    const { Game, keepDuration } = await import(loaded("/src/sim.ts"));
    const step = Game.prototype.step;
    Game.prototype.step = function (dt) {
      window.g = this;
      return step.call(this, dt);
    };
    window.advance(1);
    g.opening = false;
    g.trio = 100;
    g.nextJump = g.nextRoll = 100;
    g.p.z = 10;
    g.p.pitch = 0.08;
    window.advance(1);
    const { scene, cam } = await import(loaded("/src/view.ts"));
    window.cam = cam;
    window.decor = () =>
      ["Snowman", "Blood pig", "Gingerbread", "Bleeding icing", "Maw"].filter(
        (name) => {
          let item = scene.getObjectByName(name);
          if (!item) throw new Error("Missing " + name);
          for (; item; item = item.parent) if (!item.visible) return false;
          return true;
        },
      );
    window.yard = await import(loaded("/src/yard.ts"));
    window.trip = await import(loaded("/src/departure.ts"));
    window.parts = scene.children.find(
      (m) =>
        m.isInstancedMesh &&
        m.geometry.type === "IcosahedronGeometry" &&
        m.instanceMatrix.count === 144,
    );
    window.remainsVisible = () =>
      parts.visible &&
      parts.count === 144 &&
      scene.getObjectByName("Ground stains").visible &&
      scene.children.some(
        (m) => m.isInstancedMesh && m.visible && m.count === 144 && m !== parts,
      );
    return keepDuration;
  });
  await p.waitForFunction(() => window.loops === 1, null, {
    polling: 100,
    timeout: 90000,
  });
  const decor = () => p.evaluate(() => decor());
  const opening = ["Snowman", "Gingerbread"];
  assert.deepEqual(await decor(), opening);
  await p.evaluate(() => {
    window.recorder.start();
    g.damage(g.bs[1], 160);
    advance(4);
  });
  assert.equal(await p.evaluate(() => parts.count), 36);
  await p.screenshot({ path: "/tmp/burst34.png" });
  await p.evaluate(() => advance(19));
  await p.screenshot({ path: "/tmp/settled34.png" });
  assert.deepEqual(await decor(), [...opening, "Bleeding icing"]);
  const bytes = await p.evaluate(() => {
    window.recorder.stop();
    return window.finish;
  });
  writeFileSync("/tmp/death34.webm", Buffer.from(bytes));
  await p.evaluate(() => {
    g.damage(g.bs[2], 160);
    advance(8);
  });
  assert.deepEqual(await decor(), [
    "Snowman",
    "Blood pig",
    "Gingerbread",
    "Bleeding icing",
    "Maw",
  ]);
  await p.evaluate(() => {
    window.beforeLook = { ...g.p };
    Object.assign(g.p, { x: -21, z: 3, yaw: -0.72, pitch: 0.19 });
    advance(1);
  });
  await p.screenshot({ path: "/tmp/ny-blood-pig.png" });
  await p.evaluate(() => {
    Object.assign(g.p, beforeLook);
    g.damage(g.bs[0], 160);
    advance(7);
    // Scripted kills bypass shooting and pickups. Use distinct totals so
    // swapped rows and a wallet balance shown in place of pickups both fail.
    g.shotsFired = 17;
    g.slots.collected = 5;
    g.damage(g.bs[0], 1, true);
    advance(5);
  });
  assert.equal(await p.evaluate(() => parts.count), 108);
  assert.equal(
    await p.evaluate(() => samples.filter((t) => t > 2.7 && t < 2.9).length),
    3,
  );
  assert.equal(await p.locator("body").getAttribute("data-state"), "play");
  const phase = () => p.locator("#hud").getAttribute("data-phase");
  assert.equal(await p.evaluate(() => g.night.stage), "quiet");
  assert.equal(await phase(), "fight");
  assert.equal(await p.evaluate(() => g.gateOpening), 0);
  await p.evaluate(() => advance(40));
  assert.equal(await p.evaluate(() => g.night.stage), "santa");
  assert.equal(await phase(), "fight");
  assert.equal(await p.evaluate(() => g.gateOpening), 0);
  await p.evaluate(() => {
    const b = g.bs[1];
    Object.assign(g.p, { x: b.x, z: b.z + 14, yaw: 0, pitch: 0.16 });
    b.face = 0;
    advance(2);
  });
  assert.deepEqual(await decor(), ["Snowman", "Blood pig", "Maw"]);
  await p.screenshot({ path: "/tmp/santa40.png" });
  const scoreTime = await p.evaluate(() => {
    g.damage(g.bs[1], 320);
    advance(7);
    g.damage(g.bs[1], 1, true);
    return g.t;
  });
  await p.evaluate(() => advance(5));
  assert.equal(await p.evaluate(() => parts.count), 144);
  assert.equal(await phase(), "won");
  assert.deepEqual(await p.evaluate(() => window.score), [
    [0, 16],
    [16, 32],
    [32, 48],
    [48, 4.2],
    [52.2, 68.2],
    [68.2, 2],
  ]);
  const playerView = await p.evaluate(() => cam.position.toArray());
  await p.evaluate(() => advance(26));
  assert.equal(await phase(), "reveal");
  assert(await p.evaluate(() => remainsVisible()));
  assert(await p.locator("#panel").isHidden());
  assert.notDeepEqual(
    await p.evaluate(() => cam.position.toArray()),
    playerView,
  );
  await p.waitForFunction(() => window.loops === 0, null, {
    polling: 100,
    timeout: 90000,
  });
  await p.evaluate(() => advance(12));
  const gap = await p.evaluate(() => g.gateOpening);
  assert(gap > 0 && gap < 1);
  await p.screenshot({ path: "/tmp/barn-opening.png" });
  await p.keyboard.press("p");
  await p.evaluate(() => advance(5));
  assert.equal(await p.evaluate(() => g.gateOpening), gap);
  await p.evaluate(() => {
    document.querySelector("#ok").click();
    advance(25);
  });
  await p.screenshot({ path: "/tmp/barn-reveal.png" });
  await p.evaluate(() => advance(6));
  assert.equal(await phase(), "explore");
  assert.deepEqual(await p.evaluate(() => cam.position.toArray()), playerView);
  assert.equal(await p.evaluate(() => loops), 0);
  assert(await p.locator("#panel").isHidden());
  assert(await p.locator("#barn-guide").isVisible());
  await p.evaluate(() => {
    Object.assign(g.p, yard.world(0, 8), { yaw: -yard.barn.yaw, pitch: 0.05 });
  });
  await p.keyboard.down("w");
  await p.evaluate(() => advance(8));
  await p.keyboard.up("w");
  assert(await p.evaluate(() => yard.local(g.p).z < yard.barn.h));
  assert(await p.locator("#barn-guide").isHidden());
  assert.equal(await phase(), "descent");
  await p.evaluate(() => advance(19));
  const stairs = PNG.sync.read(
    await p.screenshot({ path: "/tmp/ny-stairs.png" }),
  );
  const shades = new Set();
  for (let y = 120; y < 380; y += 4)
    for (let x = 120; x < 720; x += 4)
      shades.add(stairs.data[(x + y * stairs.width) * 4]);
  assert(
    shades.size > 12,
    "The stairwell must be visible from the cinematic camera",
  );
  const t = await p.evaluate(() => g.night.descent);
  await p.keyboard.press("p");
  await p.evaluate(() => advance(5));
  assert.equal(await p.evaluate(() => g.night.descent), t);
  await p.evaluate(() => {
    document.querySelector("#ok").click();
    advance(80);
  });
  assert.equal(await phase(), "complete");
  await p.evaluate(() => advance(40));
  assert.match(await p.locator("#stats").textContent(), /SHOTS FIRED17/);
  assert.doesNotMatch(await p.locator("#stats").textContent(), /COINS/);
  assert.equal(await p.evaluate(() => g.t), scoreTime);
  await p.evaluate(() => {
    document.querySelector("#ok").click();
    advance(2);
  });
  assert.equal(await phase(), "fight");
  assert.equal(await p.evaluate(() => g.night.deaths), 0);
  assert.deepEqual(await decor(), opening);
  assert.equal(await p.evaluate(() => g.gateOpening), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Three kills, Santa reveal and fourth explosion, barn reveal, cinematic descent, pause, exit, stats and clean replay passed",
  );
} finally {
  await browser.close();
}
