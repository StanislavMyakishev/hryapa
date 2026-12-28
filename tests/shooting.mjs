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
    // The test clock can advance four seconds before the browser finishes
    // decoding the revolver. Track the actual clip through Web Audio.
    const bytes = Response.prototype.arrayBuffer;
    const decode = AudioContext.prototype.decodeAudioData;
    let revolver;
    Response.prototype.arrayBuffer = async function () {
      const data = await bytes.call(this);
      if (/\/revolver(?:-[^/]+)?\.mp3$/.test(this.url)) revolver = data;
      return data;
    };
    AudioContext.prototype.decodeAudioData = async function (data) {
      const clip = await decode.call(this, data);
      if (data === revolver) window.revolver = clip;
      return clip;
    };
    window.shots = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer === window.revolver)
        window.shots.push(this.buffer.duration);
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
  await p.goto(process.env.GAME_URL || "http://127.0.0.1:4173");
  await p.waitForFunction(
    () => document.body.style.visibility !== "hidden",
    {},
    { polling: 100, timeout: 90000 },
  );
  await p.evaluate(() => {
    window.advance(2);
    document.querySelector("#start").click();
  });
  await p.keyboard.down("w");
  await p.evaluate(() => window.advance(26));
  await p.keyboard.up("w");
  await p.evaluate(() => window.advance(14));
  await p.waitForFunction(() => !!window.revolver, null, {
    polling: 50,
    timeout: 30000,
  });
  await p.evaluate(() => {
    window.recorder.start();
    const target = document.querySelector("canvas");
    for (const name of ["mousedown", "mouseup"])
      target.dispatchEvent(new MouseEvent(name, { bubbles: true, button: 0 }));
    window.advance(1, 34);
  });
  assert.equal(await p.locator("#ammo").textContent(), "5 / 6");
  assert(await p.locator("#ammo").isHidden());
  await p.screenshot({ path: "/tmp/shot.png" });
  await p.evaluate(() => window.advance(1));
  await p.screenshot({ path: "/tmp/impact33.png" });
  await p.evaluate(() => window.advance(6));
  await p.screenshot({ path: "/tmp/drip.png" });
  await p.keyboard.press("r");
  await p.evaluate(() => window.advance(1));
  assert.equal(await p.locator("#ammo").textContent(), "RELOADING");
  assert(await p.locator("#ammo").isHidden());
  const shots = await p.evaluate(() => window.shots);
  assert.equal(shots.length, 1);
  assert(shots[0] > 1.3 && shots[0] < 1.5);
  assert.deepEqual(errors, []);
  const bytes = await p.evaluate(() => {
    window.recorder.stop();
    return window.finish;
  });
  writeFileSync("/tmp/shot.webm", Buffer.from(bytes));
  console.log("Quick click fired once, revolver audio played, no page errors");
} finally {
  await browser.close();
}
