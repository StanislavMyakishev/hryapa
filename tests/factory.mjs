import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.counterText = new Set();
    window.prizeText = new Set();
    window.tvAudio = new Set();
    window.pours = [];
    window.counterCues = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      if (this.dataset.tape) window.tvAudio.add(this);
      if (this.loop && this.volume === 0.31) window.counterMusic = this;
      if (this.closest("body") === null && this.playbackRate === 1.16)
        window.track = this;
      return play.apply(this, args);
    };
    const text = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (value, ...args) {
      if (this.canvas.closest("#cream-counter")) window.counterText.add(value);
      if (this.canvas.closest("#factory")) window.prizeText.add(value);
      if (this.canvas.closest("#factory") && /^\d+ \/ /.test(value))
        window.score = value;
      return text.call(this, value, ...args);
    };
    const levels = new WeakMap();
    const connect = AudioBufferSourceNode.prototype.connect;
    AudioBufferSourceNode.prototype.connect = function (target, ...args) {
      if (target instanceof GainNode) levels.set(this, target.gain.value);
      return connect.call(this, target, ...args);
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop && this.buffer?.duration === 24) {
        window.tapeEarly =
          document.body.classList.contains("tv-zoom") ||
          document
            .querySelector("#factory-choice")
            .classList.contains("tracking");
        this.addEventListener("ended", () => {
          window.tapeStopped = true;
        });
      }
      if (this.buffer?.duration === 7 && args[2] === 0.95)
        window.counterCues.push(args[1]);
      if (this.loop && this.loopStart === 0.25) {
        const pour = { ended: false, level: levels.get(this) };
        window.pours.push(pour);
        this.addEventListener("ended", () => {
          pour.ended = true;
        });
      }
      return start.apply(this, args);
    };
  });
  await page.goto(process.env.GAME_URL);
  await page.tap("#level5");
  await page.waitForSelector("#choose-counter", { timeout: 22000 });
  assert.match(
    await page.locator("#factory-question").innerText(),
    /ELTON JOHN/,
  );
  assert.equal(await page.evaluate(() => window.tapeEarly), false);
  const osd = await page.locator("#tape-osd").evaluate((canvas) => {
    const box = canvas.getBoundingClientRect();
    return {
      height: box.height,
      natural: (box.width * canvas.height) / canvas.width,
    };
  });
  assert(Math.abs(osd.height - osd.natural) < 1, "stretched tape display");
  const exitBox = () => page.locator("#tv-exit").boundingBox();
  const exit = await exitBox();
  assert(Math.abs(exit.x + exit.width / 2 - page.viewportSize().width / 2) < 1);
  assert(await page.locator("#tv-back").isHidden());
  await page.tap("#choose-counter");
  assert.match(
    await page.locator("#factory-question").innerText(),
    /NOTHING TO OFFER/,
  );
  assert.deepEqual(await exitBox(), exit);
  await page.tap("#tv-back");
  assert.match(
    await page.locator("#factory-question").innerText(),
    /ELTON JOHN/,
  );
  assert(await page.locator("#tv-back").isHidden());
  await page.tap("#choose-rhythm");
  assert.match(
    await page.locator("#factory-question").innerText(),
    /GUITAR HERO/,
  );
  assert.deepEqual(await exitBox(), exit);
  await page.tap("#tv-back");
  assert.match(
    await page.locator("#factory-question").innerText(),
    /ELTON JOHN/,
  );
  assert(await page.locator("#cassette").isHidden());
  assert.deepEqual(await exitBox(), exit);
  assert.equal(await page.evaluate(() => !!window.tapeStopped), false);
  await page.tap("#choose-counter");
  await page.tap("#tv-exit");
  await page.waitForSelector("body.tv-zoom #cassette:not([hidden])", {
    state: "attached",
    timeout: 3000,
  });
  await page.waitForSelector("#tv-room", { state: "hidden" });
  await page.waitForFunction(
    () =>
      window.tapeStopped &&
      window.tvAudio.size === 1 &&
      [...window.tvAudio].every((a) => a.paused),
  );
  await page.tap("#level5");
  await page.tap("#tv-skip");
  await page.tap("#choose-rhythm");
  await page.tap("#choose-rhythm");
  const scene = page.locator("#factory canvas");
  await page.waitForSelector("#mode-card");
  assert.match(await page.locator("#mode-card").innerText(), /PIE SHIFT/);
  const cardTime = await page
    .locator("#mode-card")
    .evaluate((el) => el.getAnimations()[0].effect.getTiming().duration);
  assert.equal(cardTime, 3050);
  await scene.waitFor({ state: "visible" });
  await page.waitForTimeout(500);
  assert(
    await page.evaluate(() =>
      [...window.prizeText].some((t) => t.includes("HOLD LONG PIES")),
    ),
  );
  assert.equal(await page.evaluate(() => !!window.track), false);
  await page.keyboard.press("p");
  await page.keyboard.press("p");
  assert.equal(await page.evaluate(() => !!window.track), false);
  await page.evaluate(() => window.prizeText.clear());
  await page.keyboard.press("Space");
  await page.waitForFunction(() => window.track?.currentTime > 0);
  assert(
    await page.evaluate(
      () =>
        !window.prizeText.has("MISS") &&
        ![...window.prizeText].some((t) => t.includes("HOLD LONG PIES")),
    ),
  );
  await page.waitForFunction(() => window.pours[0]?.ended, null, {
    timeout: 5000,
  });
  assert.equal(await page.evaluate(() => window.track.volume), 0.65 * 0.85);
  assert(
    Math.abs((await page.evaluate(() => window.pours[0].level)) - 0.9) < 1e-6,
    "The Pie Shift effect keeps its own gain",
  );
  await page.keyboard.down("Space");
  await page.waitForTimeout(1700);
  assert.equal(await page.evaluate(() => window.pours[1]?.ended), false);
  await page.keyboard.up("Space");
  await page.waitForFunction(() => window.pours[1].ended);
  await page.keyboard.down("Space");
  await page.keyboard.press("p");
  await page.waitForFunction(() => window.pours[2]?.ended);
  await page.keyboard.up("Space");
  await page
    .getByText("RESUME", { exact: true })
    .filter({ visible: true })
    .click();
  await scene.tap();
  await page.keyboard.press("Escape");
  await page.waitForSelector("#factory", { state: "hidden" });
  await page.click("#level5");
  await page.click("#tv-skip");
  await page.click("#choose-rhythm");
  await page.click("#choose-rhythm");
  await scene.waitFor({ state: "visible" });
  await page.keyboard.press("2");
  await page.waitForFunction(() => window.track.currentTime > 0);
  await page.evaluate(() => window.track.pause());
  async function seek(time) {
    await page.evaluate(async (t) => {
      const track = window.track;
      await new Promise((resolve) => {
        track.addEventListener("seeked", resolve, { once: true });
        track.currentTime = t;
      });
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
    }, time);
  }
  // The nozzle is still over the crust 0.23 track seconds from center.
  await seek((4 * 60) / 76 - 0.23);
  await page.keyboard.press("Space");
  await seek((4 * 60) / 76);
  assert.match(await page.evaluate(() => window.score), /^1 .*x1$/);
  await seek((5 * 60) / 76 + 0.23);
  await page.keyboard.press("Space");
  await seek((5 * 60) / 76 + 0.25);
  assert.match(await page.evaluate(() => window.score), /^2 .*x2$/);
  await seek((6 * 60) / 76 - 0.28);
  await page.keyboard.press("3");
  await page.keyboard.press("Space");
  await seek((6 * 60) / 76);
  assert.match(await page.evaluate(() => window.score), /^2 .*x0$/);
  await seek((7 * 60) / 76);
  const bounds = await scene.boundingBox();
  await page.touchscreen.tap(
    bounds.x + (bounds.width * 524) / 800,
    bounds.y + (bounds.height * 212) / 450,
  );
  await seek((7 * 60) / 76 + 0.1);
  assert.match(await page.evaluate(() => window.score), /^3 .*x1$/);
  await page.keyboard.press("2");
  await seek(7.105);
  await page.keyboard.down("Space");
  await seek(7.9);
  assert.match(await page.evaluate(() => window.score), /^3 \//);
  await seek(8.72);
  await page.keyboard.up("Space");
  assert.match(await page.evaluate(() => window.score), /^4 .*x1$/);
  await seek(15.79);
  await page.keyboard.press("3");
  await page.keyboard.down("Space");
  await seek(16.2);
  await page.keyboard.up("Space");
  await seek(17.42);
  assert.match(await page.evaluate(() => window.score), /^4 .*x0$/);
  const key = "hryapa.level5.pie-shift.best";
  assert.equal(await page.evaluate((k) => localStorage.getItem(k), key), null);
  await page.evaluate(() => window.track.dispatchEvent(new Event("ended")));
  assert(await page.evaluate(() => window.prizeText.has("NEW RECORD!")));
  assert.equal(await page.evaluate((k) => localStorage.getItem(k), key), "4");
  await page.locator("#factory button").first().click();
  assert(await page.evaluate(() => window.track.paused));
  await scene.tap();
  await page.waitForFunction(() => !window.track.paused);
  await page.evaluate(() => {
    window.prizeText.clear();
    window.track.dispatchEvent(new Event("ended"));
  });
  assert.equal(
    await page.evaluate(() => window.prizeText.has("NEW RECORD!")),
    false,
  );
  assert(
    await page.evaluate(() =>
      [...window.prizeText].some((t) => t.includes("BEST  4")),
    ),
  );
  await page.locator("#factory button").last().click();
  await page.waitForSelector("#tv-room", { state: "hidden" });
  assert(await page.locator("#classic").isVisible());
  await page.tap("#level5");
  await page.tap("#tv-skip");
  await page.tap("#choose-rhythm");
  await page.tap("#choose-counter");
  await page.waitForSelector("#mode-card");
  assert.match(
    await page.locator("#mode-card").innerText(),
    /CREAM PIE COUNTER/,
  );
  assert.equal(await page.locator("#mode-card .mode-best").textContent(), "");
  await page.waitForFunction(() => window.counterText.has("!"));
  await page.waitForFunction(() => window.counterMusic?.currentTime > 0);
  await page.tap("#cream-counter canvas");
  await page.keyboard.press("Space");
  assert(await page.evaluate(() => !window.counterText.has("62%")));
  await page.waitForFunction(() => window.counterText.has("62%"));
  await page.waitForTimeout(1300);
  assert(
    await page.evaluate(
      () =>
        window.counterText.has("45 SEC") &&
        !window.counterText.has("44 SEC") &&
        window.counterText.has("HOLD SPACE OR TOUCH TO POUR") &&
        !window.counterText.has("SPACE / TAP TO SKIP"),
    ),
  );
  await page.evaluate(() => window.counterText.clear());
  await page.keyboard.down("Space");
  await page.waitForFunction(() => window.counterText.has("SPILLED!"));
  await page.keyboard.up("Space");
  await page.waitForFunction(() => window.counterText.has("35%"));
  assert(
    await page.evaluate(
      () => !window.counterText.has("HOLD SPACE OR TOUCH TO POUR"),
    ),
  );
  // Miss, pickup, gulp, departing hooves, then a new glass.
  assert.deepEqual(
    await page.evaluate(() => window.counterCues.slice(-5)),
    [5, 1, 2, 3, 0],
  );
  await page.keyboard.press("p");
  assert(await page.evaluate(() => window.counterMusic.paused));
  assert(
    (await page.locator("#cream-counter button").first().innerText()) ===
      "RESUME",
  );
  await page.keyboard.press("p");
  await page.tap("#cream-counter canvas");
  await page.waitForFunction(
    () => window.counterText.has("TOO LITTLE!"),
    null,
    { timeout: 5000 },
  );
  assert(await page.evaluate(() => !window.counterMusic.paused));
  await page.tap("#cream-counter button:last-child");
  await page.waitForSelector("#tv-room", { state: "hidden" });
  await page.waitForFunction(() => window.counterMusic.paused);
  assert(await page.locator("#level5").isVisible());
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
