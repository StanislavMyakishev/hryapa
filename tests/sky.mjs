import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
const { PNG } = createRequire(import.meta.url)(
  "../node_modules/playwright-core/lib/utilsBundle.js",
);
import { chromium } from "playwright";
import assert from "node:assert/strict";
const c = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  for (const phone of [false]) {
    const p = await c.newPage({
      viewport: phone
        ? { width: 844, height: 390 }
        : { width: 1080, height: 670 },
      hasTouch: phone,
      isMobile: phone,
    });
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
    await p.goto(
      process.env.GAME_URL ||
        pathToFileURL(process.cwd() + "/Triple Trouble.html").href,
    );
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
      document.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyS" }));
      window.advance(14);
      document.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyS" }));
      document.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowUp" }));
      window.advance(2);
    });
    const { data, width, height } = PNG.sync.read(
      await p.screenshot({ path: "/tmp/sky.png" }),
    );
    let black = 0;
    for (let y = (height * 0.24) | 0; y < height * 0.51; y++)
      for (let x = (width * 0.38) | 0; x < width * 0.62; x++) {
        const n = (y * width + x) * 4;
        if (data[n] + data[n + 1] + data[n + 2] < 10) black++;
      }
    console.log("Black pixels in sky", black);
    assert.ok(black < 50);
    assert.deepEqual(errors, []);
  }
} finally {
  await c.close();
}
