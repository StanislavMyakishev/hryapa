import { webkit } from "playwright";
import { silenceOutput } from "../../scripts/silent-audio.mjs";
import assert from "node:assert/strict";
const browser = await webkit.launch();
try {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 844, height: 390 },
  });
  await page.addInitScript(silenceOutput);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Hold downloads independently so a fast local server cannot hide a new
  // dependency between the menu, the shared model and the seasonal clothing.
  const body = Promise.withResolvers();
  const wardrobe = Promise.withResolvers();
  let requests = 0;
  await page.route(/\/hog(-[\w-]+)?\.glb$/, async (route) => {
    await body.promise;
    await route.continue();
  });
  await page.route(/\/winter-[^/]+\.bin$/, async (route) => {
    requests++;
    await wardrobe.promise;
    await route.continue();
  });
  await page.goto(process.env.GAME_URL || "http://127.0.0.1:4173", {
    waitUntil: "domcontentloaded",
  });
  const splash = page.locator("#farm-loading");
  await splash.waitFor({ state: "visible" });
  assert(await page.locator("#classic").isHidden());
  assert.equal(requests, 0);
  body.resolve();
  // Simulate a change in visible height without a window resize.
  const selector = "body > canvas[data-engine]";
  const canvas = page.locator(selector);
  await canvas.waitFor({ state: "visible" });
  await splash.waitFor({ state: "detached" });
  assert(await page.locator("#classic").isVisible());
  const fullHeight = await page.evaluate(() => innerHeight);
  for (const height of [fullHeight - 70, fullHeight]) {
    const style = height === fullHeight ? "" : `${height}px`;
    await canvas.evaluate((el, value) => (el.style.height = value), style);
    await page.waitForFunction(
      ({ selector, height, fullHeight }) => {
        const el = document.querySelector(selector);
        const box = el.getBoundingClientRect();
        // Allow one drawing-buffer pixel of rounding at any render scale.
        return (
          innerHeight === fullHeight &&
          box.height === height &&
          Math.abs(el.height - (el.width * box.height) / box.width) < 1
        );
      },
      { selector, height, fullHeight },
      { timeout: 5000 },
    );
  }
  await page.locator("#start").tap({ timeout: 30000 });
  await page.locator("#smoke").waitFor({ state: "visible" });
  assert.equal(requests, 3);
  wardrobe.resolve();
  const scale = () => page.evaluate(() => visualViewport.scale);
  const before = await scale();
  await page.locator("#smoke").tap();
  await page.locator("#ember").waitFor({ state: "visible", timeout: 5000 });
  for (let n = 0; n < 4; n++)
    await page.locator("#fire").tap({ timeout: 20000 });
  await page.waitForFunction(
    () => document.querySelector("#ammo").textContent !== "6 / 6",
    null,
    { timeout: 3000 },
  );
  assert.equal(await scale(), before);
  await page.locator("#pause").tap();
  assert.equal(await page.locator("body").getAttribute("data-state"), "pause");
  assert.deepEqual(errors, []);
  console.log(
    "WebKit canvas aspect, touch fire, viewport scale and pause passed",
  );
} finally {
  await browser.close();
}
