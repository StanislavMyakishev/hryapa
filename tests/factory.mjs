import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.GAME_URL);
  await page.tap("#level5");
  const scene = page.locator("#factory canvas");
  assert(await scene.isVisible());
  await page.keyboard.press("p");
  await page.getByText("RESUME", { exact: true }).filter({ visible: true }).click();
  await scene.tap();
  await page.keyboard.press("Escape");
  await page.waitForSelector("#factory", { state: "hidden" });
  await page.click("#level5");
  await page.locator("#factory button").last().click();
  assert(await page.locator("#classic").isVisible());
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
