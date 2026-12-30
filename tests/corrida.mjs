import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    let clock = performance.now(),
      pending = [];
    window.requestAnimationFrame = (f) => pending.push(f);
    window.advance = (n) => {
      for (let i = 0; i < n; i++) {
        const callbacks = pending;
        pending = [];
        clock += 100;
        for (const f of callbacks) f(clock);
      }
    };
  });
  const base = process.env.GAME_URL || "http://127.0.0.1:5181";
  await page.goto(new URL("/tests/corrida.html", base).href);
  await page.waitForFunction(
    () =>
      document.querySelector("#classic") &&
      document.body.style.visibility !== "hidden",
    null,
    { polling: 100 },
  );
  await page.evaluate(async () => {
    const view = performance
      .getEntriesByType("resource")
      .find((r) => new URL(r.name).pathname === "/src/farm/view.ts");
    const { scene } = await import(view.name);
    window.throats = () => {
      let count = 0;
      scene.traverseVisible((o) => {
        if (o.name === "Throat target") count++;
      });
      return count;
    };
    window.markers = () =>
      scene.children.filter(
        (m) =>
          m.visible &&
          m.material?.color?.getHex() === 0xf77a1a &&
          m.geometry?.type === "PlaneGeometry",
      ).length;
    window.stars = () =>
      scene.children.filter(
        (m) =>
          m.visible &&
          m.geometry?.type === "ShapeGeometry" &&
          [0xffe26e, 0xffad29].includes(m.material?.color?.getHex()),
      ).length;
    advance(2);
    document.getElementById("sound").click();
    document.getElementById("classic").click();
    advance(5);
  });
  assert(
    await page.evaluate(() => document.body.hasAttribute("data-reaction")),
  );
  const advance = (n) => page.evaluate((n) => window.advance(n), n);
  await advance(30);
  for (let turn = 0; turn < 2; turn++) {
    assert.equal(await page.evaluate(() => markers()), 1);
    assert(await page.locator("#warning").isHidden());
    if (!turn) {
      await page.evaluate(() => {
        document.getElementById("pause").click();
        advance(15);
        document.getElementById("ok").click();
      });
      assert.equal(await page.evaluate(() => markers()), 1);
    }
    await page.keyboard.down("d");
    await advance(6);
    await page.keyboard.up("d");
    assert.equal(await page.evaluate(() => markers()), 0);
    if (!turn) await advance(18);
  }
  await advance(8);
  assert.equal(await page.evaluate(() => stars()), 10);
  assert.equal(await page.locator("#hp").textContent(), "100");
  await advance(5);
  assert.equal(await page.evaluate(() => throats()), 2);
  await advance(10);
  assert.equal(await page.evaluate(() => throats()), 0);
  assert.equal(await page.evaluate(() => stars()), 10);
  await advance(25);
  assert.equal(await page.evaluate(() => stars()), 0);
  // Replay the same alignment, but let the second pig hit the player.
  await page.evaluate(() => {
    document.getElementById("pause").click();
    document.getElementById("back").click();
    document.getElementById("classic").click();
    advance(35);
  });
  assert.equal(await page.evaluate(() => markers()), 1);
  await page.keyboard.down("d");
  await advance(6);
  await page.keyboard.up("d");
  await advance(18);
  assert.equal(await page.evaluate(() => markers()), 1);
  await advance(14);
  assert.equal(await page.locator("#hp").textContent(), "86");
  assert.equal(await page.evaluate(() => stars()), 0);
  assert.equal(await page.evaluate(() => throats()), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Classic reaction, locked lanes, pause, two dodges, clash, recovery and braking on a hit passed",
  );
} finally {
  await browser.close();
}
