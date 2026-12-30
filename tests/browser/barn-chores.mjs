import assert from "node:assert/strict";

// Walk-up positions are arranged by the editions fixture. Every tool uses
// the same canvas pointer events as a player in a window or on a phone.
export async function checkChores(page, mobile, drag, capture) {
  const { width, height } = page.viewportSize();
  const button = page.locator("#interact");
  const wait = async (seconds) =>
    page.evaluate((t) => {
      for (let i = 6; i < Math.round(60 * t); i++) game.step(1 / 60);
      advance();
    }, seconds);
  const interact = async () => {
    if (mobile) await button.tap();
    else await page.keyboard.press("e");
    await wait(0.8);
  };
  const move = async (u, v, down = false) => {
    const x = Math.round(width / 2 + height * u),
      y = Math.round(height * v);
    if (mobile) await drag(down ? "touchStart" : "touchMove", x, y);
    else {
      await page.mouse.move(x, y);
      if (down) await page.mouse.down();
    }
  };
  const lift = async () => {
    if (mobile) await drag("touchEnd");
    else await page.mouse.up();
  };
  await page.evaluate(() => atJob("sweep"));
  assert.match(await button.textContent(), /SWEEP/);
  await interact();
  assert.equal(await page.evaluate(() => jobs.active), "sweep");
  await capture("barn-broom");
  for (let row = 0; row < 4; row++) {
    for (const v of [0.34, 0.53, 0.81, 0.42, 0.62]) {
      if (await page.evaluate(() => !!jobs.sweep.moving)) break;
      const side = row % 2 ? 1 : -1;
      await move(-side * 0.55, v, true);
      await move(side * 0.65, v);
      await lift();
      await wait(0.73);
    }
    await wait(1.25);
    assert.equal(await page.evaluate(() => jobs.sweep.row), row + 1);
  }
  await wait(2);
  assert(await page.evaluate(() => game.canMove));
  await capture("barn-clean");
  await page.evaluate(() => atJob("repair"));
  assert.match(await button.textContent(), /FIX BIKE/);
  await interact();
  for (const side of [1, -1]) {
    await move(0.374 * side, 0.374, true);
    await wait(0.45);
    if (side === 1) await capture("bike-screw");
    await wait(0.43);
    await lift();
  }
  await wait(1);
  assert.equal(await page.evaluate(() => jobs.repair.stage), "wires");
  for (const side of [-1, 1]) {
    await move(0.195 * side, 0.726, true);
    await move(0.276 * side, 0.565);
    await wait(0.12);
    if (side === 1) await capture("bike-cable");
    await move(0.343 * side, 0.414);
    await lift();
    await wait(0.5);
  }
  assert.equal(await page.evaluate(() => jobs.repair.stage), "dial");
  await move(0, 0.63, true);
  await move(0.302, 0.63);
  await lift();
  await wait(0.92);
  await capture("bike-meter");
  await wait(2.82);
  await capture("bike-lamp");
  await wait(2.15);
  assert(
    await page.evaluate(
      () => jobs.repair.done && jobs.sweep.done && game.canMove && game.t === 0,
    ),
  );
}
