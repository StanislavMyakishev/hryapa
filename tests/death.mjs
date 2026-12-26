import { chromium } from "playwright";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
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
    window.samples = [];
    window.loops = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) {
        window.loops++;
        this.addEventListener("ended", () => window.loops--);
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
  await p.evaluate(async () => {
    // Use Vite's exact module URL so hot updates don't create a second scene.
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
    window.advance(1);
    g.opening = false;
    g.trio = 100;
    g.nextJump = g.nextRoll = 100;
    g.p.z = 10;
    g.p.pitch = 0.08;
    window.advance(1);
    const { scene, cam } = await import(loaded("/src/view.ts"));
    window.cam = cam;
    window.yard = await import(loaded("/src/yard.ts"));
    window.trip = await import(loaded("/src/departure.ts"));
    window.parts = scene.children.find(
      (m) =>
        m.isInstancedMesh &&
        m.geometry.type === "IcosahedronGeometry" &&
        m.instanceMatrix.count === 108,
    );
  });
  await p.waitForFunction(() => window.loops === 1, null, {
    polling: 100,
    timeout: 90000,
  });
  await p.evaluate(() => {
    window.recorder.start();
    g.damage(g.bs[1], 160);
    advance(4);
  });
  assert.equal(await p.evaluate(() => parts.count), 36);
  await p.screenshot({ path: "/tmp/burst34.png" });
  await p.evaluate(() => advance(19));
  await p.screenshot({ path: "/tmp/settled34.png" });
  const bytes = await p.evaluate(() => {
    window.recorder.stop();
    return window.finish;
  });
  writeFileSync("/tmp/death34.webm", Buffer.from(bytes));
  await p.evaluate(() => {
    g.damage(g.bs[2], 160);
    advance(4);
    g.damage(g.bs[0], 160);
    advance(7);
    g.damage(g.bs[0], 1, true);
    advance(5);
  });
  assert.equal(await p.evaluate(() => parts.count), 108);
  assert.equal(
    await p.evaluate(() => samples.filter((t) => t > 2.7 && t < 2.9).length),
    3,
  );
  assert.equal(await p.locator("body").getAttribute("data-state"), "play");
  const playerView = await p.evaluate(() => cam.position.toArray());
  const phase = () => p.locator("#hud").getAttribute("data-phase");
  await p.evaluate(() => advance(26));
  assert.equal(await phase(), "reveal");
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
  await p.screenshot({ path: "/tmp/barn-interior.png" });
  await p.keyboard.press("p");
  assert(await p.locator("#restart").isVisible());
  await p.evaluate(() => {
    document.querySelector("#ok").click();
    Object.assign(g.p, yard.world(yard.photoSpot.x, -3.12));
    advance(1);
  });
  const scoreTime = await p.evaluate(() => g.t);
  const interact = p.locator("#interact");
  assert(await interact.isVisible());
  await p.keyboard.press("e");
  await p.evaluate(() => advance(1));
  assert.equal(await phase(), "photo");
  assert(await p.locator("#keepsake").isVisible());
  const snapshot = p.locator("#snapshot");
  await snapshot.evaluate((image) => image.decode());
  assert(await snapshot.isVisible());
  assert(await p.evaluate(() => g.photoTaken));
  await p.screenshot({ path: "/tmp/barn-photo.png" });
  await p.keyboard.press("e");
  await p.evaluate(() => advance(1));
  assert.equal(await phase(), "explore");
  assert(await p.locator("#keepsake").isHidden());
  assert(await p.evaluate(() => g.photoTaken && !g.canTakePhoto));
  assert(await interact.isHidden());

  await p.evaluate(() => {
    Object.assign(g.p, yard.world(1.7, 0));
    advance(1);
  });
  assert(await interact.isVisible());
  await p.keyboard.press("e");
  await p.evaluate(() => advance(1));
  assert.equal(await phase(), "ride");
  assert.equal(await p.evaluate(() => g.edition), "winter");
  assert(await interact.isHidden());
  // Keep the 60 Hz simulation and render just the frames under test.
  const rideTo = (seconds) =>
    p.evaluate((target) => {
      const steps = Math.round((target - g.ride.time) * 60) - 6;
      for (let i = 0; i < steps; i++) g.step(1 / 60);
      advance(1);
    }, seconds);
  const { seated, end } = await p.evaluate(() => trip.rideTiming);
  await rideTo(seated);
  assert(await p.locator("#ride-fade").isVisible());
  await rideTo(2.1);
  const cockpit = p.locator("#cockpit");
  assert(await cockpit.isVisible());
  assert(
    await cockpit.evaluate((canvas) => {
      const c = canvas.getContext("2d");
      const alpha = (x, y) => c.getImageData(x, y, 1, 1).data[3];
      return alpha(180, 90) > 0 && alpha(180, 5) === 0;
    }),
  );
  await p.screenshot({ path: "/tmp/sleigh-dashboard.png" });
  await rideTo(5.75);
  assert(await p.evaluate(() => g.ride.opening > 0 && g.ride.opening < 1));
  const riding = () =>
    p.evaluate(() => [g.ride.time, g.ride.opening, g.p.x, g.p.z]);
  const paused = await riding();
  await p.keyboard.press("p");
  await p.evaluate(() => advance(5));
  assert.equal(await p.locator("body").getAttribute("data-state"), "pause");
  assert.deepEqual(await riding(), paused);
  await p.evaluate(() => {
    document.querySelector("#ok").click();
    advance(1);
  });
  assert((await riding())[0] > paused[0]);
  await rideTo(7.7);
  assert(await p.evaluate(() => g.ride.opening === 1 && g.p.z > yard.depth));
  await p.screenshot({ path: "/tmp/sleigh-exit.png" });
  await rideTo(end - 0.15);
  assert(await p.locator("#ride-fade").isVisible());
  await p.evaluate(() => advance(3));
  assert.equal(await p.evaluate(() => g.phase), "complete");
  assert.equal(await p.locator("body").getAttribute("data-state"), "complete");
  assert.equal(await p.evaluate(() => g.t), scoreTime);
  // The engine/runners and wind are looped independently. Web Audio
  // dispatches their ended events asynchronously after the results appear.
  await p.waitForFunction(() => window.loops === 0, null, { polling: 50 });
  const souvenir = p.locator("#info img");
  await souvenir.evaluate((image) => image.decode());
  assert(await souvenir.isVisible());
  await p.screenshot({ path: "/tmp/barn-complete.png" });
  await p.evaluate(() => {
    document.querySelector("#ok").click();
    advance(2);
  });
  assert.equal(await phase(), "fight");
  assert.equal(await p.evaluate(() => g.photoTaken), false);
  assert.equal(await p.evaluate(() => g.ride), null);
  assert(await cockpit.isHidden());
  assert(await p.locator("#keepsake").isHidden());
  assert(await p.locator("#ride-fade").isHidden());
  assert.equal(await p.evaluate(() => g.gateOpening), 0);
  assert.equal(await p.evaluate(() => parts.count), 0);
  assert.equal(await p.evaluate(() => loops), 1);
  assert.deepEqual(errors, []);
  console.log(
    "Three kills, barn reveal, keepsake, sleigh ride, pause, exit and clean replay passed",
  );
} finally {
  await browser.close();
}
