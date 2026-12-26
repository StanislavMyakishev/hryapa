import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && m.text().includes("GL_")) errors.push(m.text());
  });
  await page.addInitScript(() => {
    const play = AudioBufferSourceNode.prototype.start;
    window.loops = [];
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) window.loops.push(this.buffer.duration);
      return play.apply(this, args);
    };
  });
  await page.goto(process.env.GAME_URL || "http://127.0.0.1:4173", {
    timeout: 90000,
  });
  await page.locator("#start").waitFor({ state: "visible", timeout: 90000 });
  await page.screenshot({ path: "/tmp/holiday-title.png", timeout: 90000 });
  const music = page.waitForResponse(
    (r) => r.url().includes("pig-bells") && r.ok(),
    { timeout: 90000 },
  );
  await page.locator("#start").click({ timeout: 90000 });
  await music;
  await page.waitForFunction(() => window.loops.length, null, {
    polling: 100,
    timeout: 90000,
  });
  const loops = await page.evaluate(() => window.loops);
  assert.equal(loops.length, 1);
  assert(Math.abs(loops[0] - 32) < 0.1);
  assert.deepEqual(errors, []);
  console.log("Christmas soundtrack loaded and looped", loops);
} finally {
  await browser.close();
}
