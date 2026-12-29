import { chromium } from "playwright";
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
  assert(await p.locator("#objective").isVisible());
  assert.match(await p.locator("#objective-step").textContent(), /sleigh/);
  assert.deepEqual(await p.evaluate(() => cam.position.toArray()), playerView);
  assert.equal(await p.evaluate(() => loops), 0);
  assert(await p.locator("#panel").isHidden());
  assert(await p.locator("#slot-hud").isHidden());
  await p.evaluate(() => {
    Object.assign(g.p, yard.world(0, 8), { yaw: -yard.barn.yaw, pitch: 0.05 });
  });
  await p.keyboard.down("w");
  await p.evaluate(() => advance(8));
  await p.keyboard.up("w");
  assert(await p.evaluate(() => yard.local(g.p).z < yard.barn.h));
  await p.screenshot({ path: "/tmp/barn-interior.png" });
  await p.keyboard.press("p");
  assert(await p.locator("#restart").isVisible());
  await p.evaluate(() => document.getElementById("how-to-play").click());
  assert.match(await p.locator("#help-text").innerText(), /sleigh/);
  await p.keyboard.press("Escape");
  assert(await p.locator("#ok").isVisible());
  await p.evaluate(() => {
    document.querySelector("#ok").click();
    Object.assign(g.p, yard.world(yard.photoSpot.x, -3.12));
    advance(1);
  });
  assert.equal(await p.evaluate(() => g.t), scoreTime);
  const interact = p.locator("#interact");
  assert(await interact.isVisible());
  await p.keyboard.press("e");
  await p.evaluate(() => advance(1));
  assert.equal(await phase(), "photo");
  assert(await p.locator("#objective").isHidden());
  assert(await p.locator("#keepsake").isVisible());
  const snapshot = p.locator("#snapshot");
  await snapshot.evaluate((image) => image.decode());
  assert(await snapshot.isVisible());
  assert(await p.evaluate(() => g.photoTaken));
  await p.screenshot({ path: "/tmp/barn-photo.png" });
  // Keep the 60 Hz simulation and render just the frames under test.
  const renderAt = (seconds) =>
    p.evaluate((target) => {
      const elapsed = g.ride?.time ?? g.keepTime;
      const steps = Math.round((target - elapsed) * 60) - 6;
      for (let i = 0; i < steps; i++) g.step(1 / 60);
      advance(1);
    }, seconds);
  const cockpit = p.locator("#cockpit");
  await p.keyboard.press("e");
  await p.evaluate(() => advance(1));
  assert.equal(await phase(), "keep");
  assert(await p.locator("#keepsake").isHidden());
  assert(await cockpit.isHidden());
  assert(await interact.isHidden());
  await renderAt(0.9);
  await p.screenshot({ path: "/tmp/barn-tear.png" });
  const keepTime = () => p.evaluate(() => g.keepTime);
  const tearTime = await keepTime();
  await p.keyboard.press("e");
  assert.equal(await keepTime(), tearTime);
  assert.equal(await p.evaluate(() => g.tryRide()), false);
  await p.keyboard.press("p");
  await p.evaluate(() => advance(5));
  assert.equal(await p.locator("body").getAttribute("data-state"), "pause");
  assert.equal(await keepTime(), tearTime);
  await p.evaluate(() => {
    document.querySelector("#ok").click();
    advance(1);
  });
  assert.equal(await phase(), "keep");
  assert((await keepTime()) > tearTime);
  await renderAt(1.3);
  await p.screenshot({ path: "/tmp/barn-wipe.png" });
  await renderAt(2.65);
  await p.screenshot({ path: "/tmp/barn-pocket.png" });
  await renderAt(keepDuration - 0.05);
  assert.equal(await phase(), "keep");
  await p.evaluate(() => advance(1));
  assert.equal(await phase(), "explore");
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
  const { seated, end } = await p.evaluate(() => trip.rideTiming);
  await renderAt(seated);
  assert(await p.locator("#ride-fade").isVisible());
  await renderAt(2.1);
  assert(await p.evaluate(() => remainsVisible()));
  assert(await cockpit.isVisible());
  assert(
    await cockpit.evaluate((canvas) => {
      const c = canvas.getContext("2d");
      const alpha = (x, y) => c.getImageData(x, y, 1, 1).data[3];
      const center = canvas.width / 2;
      return alpha(center, canvas.height - 22) > 0 && alpha(center, 5) === 0;
    }),
  );
  await p.screenshot({ path: "/tmp/sleigh-dashboard.png" });
  await renderAt(5.75);
  assert(await p.evaluate(() => remainsVisible()));
  await p.screenshot({ path: "/tmp/sleigh-yard.png" });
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
  await renderAt(7.7);
  assert(await p.evaluate(() => remainsVisible()));
  assert(await p.evaluate(() => g.ride.opening === 1 && g.p.z > yard.depth));
  await p.screenshot({ path: "/tmp/sleigh-exit.png" });
  await renderAt(end - 0.15);
  assert(await p.locator("#ride-fade").isVisible());
  const before = await p.evaluate(() => samples.length);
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
  assert.equal(await p.locator("#panel-title").innerText(), "LEVEL 1 STATS");
  assert(await p.locator("#how-to-play").isHidden());
  assert(await p.locator("#next-level").isHidden());
  await p.evaluate(() => document.getElementById("next-level").click());
  assert.equal(await p.locator("#cup").count(), 0);
  const stats = p.locator("#info #stats");
  assert.equal(await stats.getAttribute("data-typing"), "true");
  const partialLabel = await stats.evaluate((el) => {
    let partial = false;
    for (let i = 0; i < 100 && el.dataset.typing === "true"; i++) {
      const text = el.innerText.replace(/\s/g, "");
      if (text.includes("SHO") && !text.includes("SHOTSFIRED")) partial = true;
      advance(1);
    }
    return partial;
  });
  assert(partialLabel, "Expected to see SHOTS FIRED being typed");
  assert.equal(await stats.getAttribute("data-typing"), null);
  assert(await stats.isVisible());
  const typed = (await stats.innerText()).replace(/\s/g, "");
  const grunts = await p.evaluate(
    (start) => samples.slice(start).filter((d) => d >= 5 && d < 5.1),
    before,
  );
  assert.equal(grunts.length, typed.length);
  const digits = (n) => String(Math.floor(n)).padStart(2, "0");
  const time = digits(scoreTime / 60) + ":" + digits(scoreTime % 60);
  const totals = await p.evaluate(() => [g.shotsFired, g.slots.collected]);
  assert.deepEqual(totals, [17, 5]);
  assert.deepEqual(typed.match(/[A-Z]+|\d+:\d+|\d+/g), [
    "TIME",
    time,
    "SHOTSFIRED",
    String(totals[0]),
    "COINSCOLLECTED",
    String(totals[1]),
  ]);
  assert(await souvenir.isVisible());
  await p.screenshot({ path: "/tmp/barn-complete.png" });
  await p.evaluate(() => {
    document.querySelector("#ok").click();
    advance(2);
  });
  assert.equal(await phase(), "fight");
  assert(await stats.isHidden());
  assert.deepEqual(
    await p.evaluate(() => [g.shotsFired, g.slots.collected]),
    [0, 0],
  );
  assert.equal(await p.evaluate(() => g.photoTaken), false);
  assert.equal(await keepTime(), 0);
  assert.equal(await p.evaluate(() => g.ride), null);
  assert(await cockpit.isHidden());
  assert(await p.locator("#keepsake").isHidden());
  assert(await p.locator("#ride-fade").isHidden());
  assert.equal(await p.evaluate(() => g.gateOpening), 0);
  assert.equal(await p.evaluate(() => parts.count), 0);
  assert.equal(await p.evaluate(() => loops), 1);
  assert.deepEqual(errors, []);
  console.log(
    "Three kills, Santa reveal and fourth explosion, barn reveal, keepsake, sleigh ride, pause, exit, stats and clean replay passed",
  );
} finally {
  await browser.close();
}
