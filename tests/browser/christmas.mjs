import { launchChromium } from "../support/chromium.mjs";
import assert from "node:assert/strict";
const browser = await launchChromium();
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
      if (this.loop)
        window.loops.push({
          duration: this.buffer.duration,
          channels: this.buffer.numberOfChannels,
          start: this.loopStart,
          end: this.loopEnd,
        });
      return play.apply(this, args);
    };
  });
  await page.goto(process.env.GAME_URL || "http://127.0.0.1:4173", {
    timeout: 90000,
  });
  await page.locator("#start").waitFor({ state: "visible", timeout: 90000 });
  await page.screenshot({ path: "/tmp/holiday-title.png", timeout: 90000 });
  // Share the same navigation and audio context with the desktop captures.
  await page.setViewportSize({ width: 1080, height: 670 });
  await page
    .locator("#farm-loading")
    .waitFor({ state: "detached", timeout: 90000 });
  await page.screenshot({ path: "/tmp/title.png", timeout: 90000 });
  const music = page.url().startsWith("file:")
    ? null
    : page.waitForResponse((r) => r.url().includes("pig-bells") && r.ok(), {
        timeout: 90000,
      });
  await page.locator("#start").click({ timeout: 90000 });
  await music;
  await page.waitForFunction(() => window.loops.length, null, {
    polling: 100,
    timeout: 90000,
  });
  const loops = await page.evaluate(() => window.loops);
  assert.equal(loops.length, 1);
  const { duration, channels, start, end } = loops[0];
  assert(Math.abs(duration - 70.2) < 0.1);
  assert.equal(channels, 2);
  assert.deepEqual([start, end], [0, 16]);
  await page
    .locator('#hud[data-phase="fight"]')
    .waitFor({ state: "attached", timeout: 90000 });
  await page.screenshot({ path: "/tmp/fight.png", timeout: 90000 });
  assert.deepEqual(errors, []);
  console.log("Christmas soundtrack loaded and looped", loops);
} finally {
  await browser.close();
}
