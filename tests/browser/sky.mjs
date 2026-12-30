import { stepFrames } from "../support/frames.mjs";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
const { PNG } = createRequire(import.meta.url)(
  "../../node_modules/playwright-core/lib/utilsBundle.js",
);
import { launchChromium } from "../support/chromium.mjs";
import assert from "node:assert/strict";
const c = await launchChromium();
try {
  const p = await c.newPage({ viewport: { width: 1080, height: 670 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(stepFrames);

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
} finally {
  await c.close();
}
