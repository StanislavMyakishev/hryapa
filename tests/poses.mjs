import { chromium } from "playwright";
import assert from "node:assert/strict";
const c = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  for (const phone of [true, false]) {
    const p = await c.newPage({
      viewport: phone
        ? { width: 844, height: 390 }
        : { width: 1080, height: 670 },
      hasTouch: phone,
      isMobile: phone,
    });
    // SwiftShader may still be presenting a batch of up to 52 frames.
    p.setDefaultTimeout(90_000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      let time = performance.now(),
        pending = [];
      window.requestAnimationFrame = (cb) => pending.push(cb);
      window.advance = (n) => {
        for (let i = 0; i < n; i++) {
          time += 100;
          const q = pending;
          pending = [];
          for (const f of q) f(time);
        }
      };
    });
    await p.goto(process.env.GAME_URL || "http://127.0.0.1:4173");
    await p.waitForFunction(
      () =>
        document.body.style.visibility !== "hidden" &&
        document.querySelector("#start"),
      null,
      { polling: 100, timeout: 90000 },
    );
    await p.evaluate(() => {
      window.advance(2);
      document.querySelector("#start").click();
      window.advance(26);
    });
    assert.match(await p.locator("#warning").textContent(), /High jump/i);
    await p.screenshot({
      path: phone ? "/tmp/jump-mobile.png" : "/tmp/jump.png",
    });
    await p.evaluate(() => window.advance(14));
    await p.screenshot({
      path: phone ? "/tmp/impact-mobile.png" : "/tmp/impact.png",
    });
    await p.evaluate(() => window.advance(52));
    assert.match(await p.locator("#warning").textContent(), /Roll & pull/);
    await p.screenshot({
      path: phone ? "/tmp/roll-mobile.png" : "/tmp/roll.png",
    });
    await p.evaluate(() => window.advance(46));
    assert.match(await p.locator("#warning").textContent(), /Ground wave/);
    const warning = await p.locator("#warning").boundingBox();
    const meters = await p.locator("#meters").boundingBox();
    assert(warning.y > p.viewportSize().height * 0.7);
    assert(warning.y + warning.height < meters.y);
    if (phone) {
      const stick = await p.locator("#stick").boundingBox();
      const reload = await p.locator("#reload").boundingBox();
      assert(warning.x > stick.x + stick.width);
      assert(warning.x + warning.width < reload.x);
    }
    await p.screenshot({
      path: phone ? "/tmp/wave-mobile.png" : "/tmp/wave.png",
    });
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await c.close();
}
