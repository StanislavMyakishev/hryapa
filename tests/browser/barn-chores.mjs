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
  await page.evaluate(() => atTable());
  assert(await page.evaluate(() => galleryVisible()));
  assert.match(await button.textContent(), /TAKE REVOLVER/);
  await interact();
  assert.match(await page.locator("#dialogue").textContent(), /shootout/);
  assert(
    await page.evaluate(() => game.drawTime < 0 && !game.hand.active(game)),
  );
  await wait(1.86);
  await capture("clip-camera");
  await wait(2.6);
  assert(await page.evaluate(() => game.practice && game.hand.active(game)));
  assert(await page.locator("#objective").isHidden());
  await capture("range");
  if (mobile) await page.locator("#fire").tap();
  else {
    await page.mouse.down();
    await page.mouse.up();
  }
  await wait(0.18);
  assert.equal(await page.evaluate(() => game.p.ammo), 5);
  if (mobile) await page.locator("#reload").tap();
  else await page.keyboard.press("r");
  await wait(0.61);
  assert(await page.evaluate(() => !!game.loading));
  if (mobile) await button.tap();
  else await page.keyboard.press("e");
  await wait(0.3);
  assert(
    await page.evaluate(
      () => game.practice?.fade > 0.42 && game.practice?.fade < 0.58,
    ),
  );
  await wait(0.5);
  assert(
    await page.evaluate(
      () =>
        !game.practice &&
        !game.loading &&
        game.t === 0 &&
        game.shotsFired === 0 &&
        game.p.ammo === 6,
    ),
  );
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
  assert.equal(await page.evaluate(() => jobs.repair.stage), "hoses");
  assert(
    await page.evaluate(
      () => jobs.repair.cursorX === 0 && jobs.repair.cursorY < 0,
    ),
  );
  await capture("bike-hoses");
  for (const side of [-1, 1]) {
    await move(0.3 * side, 0.665, true);
    await move(0.32 * side, 0.52);
    await wait(0.12);
    if (side === 1) await capture("bike-coupling");
    await move(0.355 * side, 0.37);
    await wait(0.1);
    assert.match(
      await page.locator("#objective-step").textContent(),
      /Release to lock/,
    );
    await lift();
    await wait(0.5);
  }
  assert.equal(await page.evaluate(() => jobs.repair.stage), "dial");
  await move(0, 0.63, true);
  await move(0.302, 0.63);
  await lift();
  await wait(0.92);
  await capture("bike-meter");
  await wait(0.88);
  assert.equal(await page.evaluate(() => jobs.repair.stage), "test");
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => {
      for (let j = 0; j < 180 && !jobs.repair.inBand; j++) game.step(1 / 60);
      advance();
    });
    if (!i) await capture("bike-load");
    await move(0, 0.63, true);
    await lift();
    await wait(0.22);
    assert.equal(await page.evaluate(() => jobs.repair.passed), i + 1);
  }
  await wait(2.38);
  await capture("bike-lamp");
  await wait(1.16);
  assert(
    await page.evaluate(
      () => jobs.repair.done && jobs.sweep.done && game.canMove && game.t === 0,
    ),
  );

  await wait(0.6);
  assert(await page.locator("#day-bike.done").isVisible());
  await capture("bike-done");
  await wait(1.12);
  assert(await page.locator("#day-bike").isHidden());
  await wait(4.05);
  assert(
    await page.evaluate(() => game.feeding.day.showingCar && !game.canMove),
  );
  await capture("friend-arrives");
  await wait(1.63);
  assert(await page.locator("#day-lift").isVisible());
  await page.evaluate(() => atCar());
  assert.match(await button.textContent(), /GET IN/);
  await capture("friend-waiting");
  await interact();
  await wait(0.63);
  assert(await page.evaluate(() => game.overnight > 1 && !game.canMove));
  await capture("ride-home");
  await page.keyboard.press("p");
  const at = await page.evaluate(() => game.overnight);
  await page.evaluate(() => advance(5));
  assert.equal(await page.evaluate(() => game.overnight), at);
  await page.evaluate(() => document.getElementById("ok").click());
  await wait(4.53);
  await capture("tomorrow");
  await wait(1.5);
  assert(
    await page.evaluate(
      () =>
        !game.canMove && game.feeding.arrival.returning && !galleryVisible(),
    ),
  );
  assert.equal(await page.evaluate(() => rides.length), 2);
  await page.evaluate(() => watchUntil(9.15));
  assert.match(await page.locator("#dialogue").textContent(), /GMO/);
  await page.evaluate(() => watchUntil(10.7));
  assert.match(await page.locator("#dialogue").textContent(), /Be careful/);
  await page.evaluate(() => watchUntil(12.55));
  assert.equal(await page.locator("#dialogue").textContent(), "Sure");
  await capture("return-fog");
  if (mobile) await page.locator("#skip-trip").tap();
  else await page.keyboard.press("Space");
  await wait(1.4);
  assert(
    await page.evaluate(
      () =>
        game.feeding.stage === "fetch" &&
        !game.feeding.day &&
        game.canMove &&
        game.t === 0,
    ),
  );
  assert(await page.locator("#day-list").isHidden());
  assert.match(await page.locator("#objective").textContent(), /Day 2/);
}
