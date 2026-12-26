import { webkit } from "playwright";
import assert from "node:assert/strict";
const browser = await webkit.launch();
try {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 844, height: 390 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.GAME_URL || "http://127.0.0.1:4173");
  await page.locator("#start").tap({ timeout: 30000 });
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
  console.log("WebKit touch fire, viewport scale and pause passed");
} finally {
  await browser.close();
}
