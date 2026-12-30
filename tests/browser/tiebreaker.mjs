import { stepFrames } from "../support/frames.mjs";
import assert from "node:assert/strict";
import { launchChromium } from "../support/chromium.mjs";

const browser = await launchChromium();
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(stepFrames);

  const base = process.env.GAME_URL || "http://127.0.0.1:5181";
  const step = (n) => page.evaluate((n) => window.advance(n), n);
  // Use real clicks for the tiebreaker. Throw immediately and lean under
  // the hog's gun so both misses lead to the bartender.
  await page.goto(new URL("/tests/last-pig.html?duel&part=throw", base).href);
  await page.waitForFunction(
    () =>
      document.querySelector("#classic") &&
      document.body.style.visibility !== "hidden",
    null,
    { polling: 100 },
  );
  await page.evaluate(async () => {
    const { scene } = await import(
      performance
        .getEntriesByType("resource")
        .find((r) => new URL(r.name).pathname === "/src/farm/view.ts").name
    );
    window.shown = (name) => {
      const o = scene.getObjectByName(name);
      for (let node = o; node; node = node.parent)
        if (!node.visible) return false;
      return !!o;
    };
    advance(3);
    document.getElementById("classic").click();
  });
  const waitThrow = () =>
    page.waitForFunction(
      () => {
        advance(1);
        return !document.getElementById("duel-key").hidden;
      },
      null,
      { polling: 50 },
    );
  // Miss the first dodge after throwing. The empty wrist should fall
  // alone and the retry panel must wait for the full scene, even after Space.
  await waitThrow();
  await page.mouse.click(480, 270);
  await step(29);
  assert(
    await page.evaluate(
      () => shown("Fallen hand") && !shown("Fallen six-shooter"),
    ),
  );
  assert(await page.locator("#panel").isHidden());
  assert(await page.locator("#skip-fall").isHidden());
  await page.keyboard.press("Space");
  await step(27);
  assert(await page.locator("#panel").isHidden());
  await step(7);
  assert.equal(await page.locator("#panel-title").innerText(), "YOU DIED");
  await page.evaluate(() => document.getElementById("ok").click());
  await waitThrow();
  assert(await page.evaluate(() => !shown("Last look")));
  assert.equal(await page.locator("#duel-control").innerText(), "LMB");
  await page.mouse.click(480, 270);
  await step(5);
  assert(
    await page.evaluate(
      () =>
        shown("Flying farmer gun") &&
        shown("Flying hog gun") &&
        !shown("Farmer six-shooter") &&
        !shown("Hog six-shooter"),
    ),
  );
  await step(5);
  assert.equal(await page.locator("#duel-control").innerText(), "SPACE");
  await page.keyboard.press("Space");
  await step(48);
  assert(
    await page.evaluate(
      () => shown("Duel saloon") && shown("Barkeep's revolver"),
    ),
  );
  await step(24);
  assert(
    await page.evaluate(() => shown("Duel X-ray") && shown("Duel final round")),
  );
  await step(43);
  assert(
    await page.evaluate(() => shown("Tumbler") && !shown("Barkeep's revolver")),
  );
  assert.deepEqual(errors, []);
  console.log("Duel tiebreaker, failed dodge, retry and saloon ending passed");
} finally {
  await browser.close();
}
