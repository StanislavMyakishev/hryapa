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
  // Aim in viewport heights so the test also catches camera projection drift.
  const stage = async (name) =>
    assert.equal(await page.evaluate(() => jobs.repair.stage), name);
  const tool = async (x, y, down = false) => move(x, 0.5 - y, down);
  const bolts = [
    [-0.49, 0.18],
    [-0.04, -0.17],
    [-0.04, 0.18],
    [-0.49, -0.17],
  ];
  const shaft = [
    [-0.38, 0.11],
    [-0.13, 0.11],
  ];
  const pump = async (points, direction) => {
    for (const [x, y] of points) {
      await tool(x, y, true);
      for (let i = 0; i < 2; i++) {
        await tool(x, y + direction * 0.205);
        await tool(x, y);
      }
      await lift();
      await wait(0.17);
    }
  };
  const outline = (name) =>
    page.evaluate((name) => {
      const mark = workshop.getObjectByName(name);
      return mark.visible && mark.children[0].material.color.getHex();
    }, name);
  const dragPart = async (name, [x, y], [u, v]) => {
    await stage(name);
    await tool(x, y, true);
    await tool(u, v);
    await wait(0.12);
    assert.equal(await outline("Placement outline"), 0xff720a, name);
    assert.match(
      await page.locator("#objective-step").textContent(),
      /Release/,
      name,
    );
    await lift();
    await wait(0.33);
  };
  const turn = async (direction) => {
    await tool(-0.25, -0.19 * direction, true);
    await tool(-0.25, 0);
    await wait(0.15);
    if (direction > 0) await capture("bike-flip");
    await tool(-0.25, 0.23 * direction);
    await lift();
    await wait(0.21);
  };
  const scrub = async (name) => {
    await stage(name);
    await tool(-0.03, 0, true);
    for (let i = 1; i <= 27; i++) {
      const a = (i * Math.PI) / 4;
      await tool(-0.134 + 0.098 * Math.cos(a), 0.008 + 0.098 * Math.sin(a));
    }
    await lift();
    await wait(0.24);
  };
  const tray = [0.35, 0.06],
    cover = [-0.26, 0],
    rockers = [-0.26, 0.11],
    valve = [-0.13, 0],
    clamp = [[0.095, -0.16]],
    keepers = [0.35, -0.28],
    spring = [0.19, -0.28],
    spare = [-0.23, -0.35];
  async function crank(name, reading) {
    await stage(name);
    await tool(0.18, -0.12, true);
    await wait(2.5);
    await lift();
    assert.equal(
      await page.evaluate(() => Math.round(jobs.repair.gauge)),
      reading,
    );
    await capture("bike-" + name);
  }
  await crank("diagnose", 52);
  await wait(2.42);
  await stage("uncover");
  await capture("bike-bench");
  const checkLocation = async (attached) => {
    const visible = await page.evaluate(() =>
      ["Front cylinder head", "Cylinder head overhaul", "Framed photo"].map(
        (name) => workshop.getObjectByName(name)?.visible,
      ),
    );
    assert.deepEqual(visible, [attached, !attached, true]);
  };
  await checkLocation(false);
  if (!mobile) {
    await tool(0.17, 0);
    await wait(0.13);
    assert.equal(await outline("Part outline"), 0xffffff);
    await tool(...bolts[0]);
    await wait(0.13);
    assert.equal(await outline("Part outline"), 0xff720a);
    const [x, y] = await page.evaluate(() => benchTip());
    assert(Math.hypot(x - bolts[0][0], y - bolts[0][1]) < 0.01);
    await capture("bike-hover");
  }
  const ratchet = () =>
    page.evaluate(() => {
      const handle = workshop.getObjectByName("Ratchet handle");
      const socket = workshop.getObjectByName("Ratchet socket");
      if (
        !socket.visible ||
        !handle.visible ||
        !workshop.getObjectByName("BenchDrive").visible
      )
        throw new Error("Missing ratchet grip");
      return [handle.rotation.z, socket.rotation.z];
    });
  await tool(...bolts[0], true);
  await wait(0.16);
  const start = await ratchet();
  await tool(bolts[0][0], bolts[0][1] + 0.11);
  await wait(0.16);
  const driven = await ratchet();
  await capture("bike-ratchet");
  await tool(...bolts[0]);
  await wait(0.16);
  const reset = await ratchet();
  assert(driven[0] > start[0] && driven[1] > start[1]);
  assert(reset[0] < driven[0] && reset[1] === driven[1]);
  await lift();
  await pump(bolts, 1);
  await dragPart("coverOff", cover, tray);
  await pump(shaft, 1);
  await dragPart("shaftOff", rockers, tray);
  await pump(clamp, -1);
  await capture("bike-keepers");
  await interact();
  await checkLocation(false);
  assert(
    await page.evaluate(() => game.canMove && jobs.repair.compression === 1),
  );
  await interact();
  await dragPart("unlock", valve, keepers);
  await pump(clamp, 1);
  await dragPart("springOff", valve, spring);
  await turn(1);
  await capture("bike-valves");
  await dragPart("inspect", valve, [0.52, -0.28]);
  await scrub("brush");
  await dragPart("insert", spare, valve);
  await stage("lap");
  await tool(...valve, true);
  for (let i = 0; i < 12; i++) {
    await tool(valve[0] + (i % 2 ? 0.15 : -0.15), 0);
    if (i === 4) {
      await wait(0.17);
      await capture("bike-lap");
    }
  }
  await lift();
  await dragPart("lift", valve, spare);
  await scrub("wipe");
  await stage("oil");
  await tool(-0.31, -0.36, true);
  await wait(1.4);
  await stage("oil");
  for (const x of [-0.27, -0.23, -0.19, -0.14]) {
    await tool(x, -0.35);
    await wait(0.65);
    if (x === -0.23) await capture("bike-oil");
  }
  await lift();
  await dragPart("fit", spare, valve);
  await turn(-1);
  await dragPart("springOn", spring, valve);
  await pump(clamp, -1);
  await dragPart("lock", keepers, valve);
  await pump(clamp, 1);
  await dragPart("shaftOn", tray, rockers);
  await pump(shaft, -1);
  await capture("bike-seal");
  await dragPart("gasket", spare, cover);
  await stage("seatSeal");
  const rim = [
    [-0.42, 0.2],
    [-0.33, 0.2],
    [-0.24, 0.2],
    [-0.15, 0.2],
    [-0.06, 0.2],
    [-0.01, 0.14],
    [-0.01, 0.05],
    [-0.01, -0.04],
    [-0.01, -0.13],
    [-0.06, -0.19],
    [-0.15, -0.19],
    [-0.24, -0.19],
    [-0.33, -0.19],
    [-0.42, -0.19],
    [-0.49, -0.13],
    [-0.49, -0.04],
    [-0.49, 0.05],
    [-0.49, 0.14],
  ];
  for (const [i, [x, y]] of rim.entries()) {
    await tool(x, y, i === 0);
    await wait(0.22);
    if (i === 7) await capture("bike-pressed");
  }
  await lift();
  await dragPart("close", tray, cover);
  await stage("snug");
  await pump(bolts, -1);
  await stage("torque");
  for (const [i, [x, y]] of bolts.entries()) {
    await tool(x, y, true);
    await tool(x, y - 0.2);
    await wait(0.1);
    assert.match(
      await page.locator("#objective-step").textContent(),
      /Ease back/,
    );
    await tool(x, y - 0.14);
    await wait(0.1);
    assert.match(
      await page.locator("#objective-step").textContent(),
      /Release/,
    );
    if (i === 0) await capture("bike-torque");
    await lift();
    await wait(0.13);
  }
  await wait(1);
  await crank("retest", 148);
  await checkLocation(true);
  await wait(1.48);
  await stage("ready");
  await wait(2.38);
  await capture("bike-lamp");
  await wait(1.26);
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
  assert(await page.locator("#control-tip").isHidden());
  assert.equal(await page.locator("#objective").innerText(), "FEED THE PIGS");
}
