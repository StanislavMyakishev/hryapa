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
    window.advance = (n, dt = 100) => {
      for (let i = 0; i < n; i++) {
        const callbacks = pending;
        pending = [];
        clock += dt;
        for (const f of callbacks) f(clock);
      }
    };
  });
  const base = process.env.GAME_URL || "http://127.0.0.1:5181";
  await page.goto(new URL("/tests/last-pig.html", base).href);
  await page.waitForFunction(
    () =>
      document.querySelector("#classic") &&
      document.body.style.visibility !== "hidden",
    null,
    { polling: 100 },
  );
  await page.evaluate(async () => {
    const loaded = (path) =>
      performance
        .getEntriesByType("resource")
        .find((r) => new URL(r.name).pathname === path).name;
    const { Game } = await import(loaded("/src/sim.ts"));
    const { scene, cam, render } = await import(loaded("/src/view.ts"));
    const damage = Game.prototype.damage;
    Game.prototype.damage = function (...args) {
      window.fight = this;
      return damage.apply(this, args);
    };
    const fruit = scene.getObjectsByProperty("name", "Airborne apple");
    window.apples = () => fruit.filter((a) => a.visible && a.parent.visible);
    window.look = (yaw, pitch) => {
      const p = fight.p;
      document.dispatchEvent(
        new MouseEvent("mousemove", {
          buttons: 2,
          movementX: Math.round((yaw - p.yaw) / 0.0024),
          movementY: Math.round((p.pitch - pitch) / 0.0024),
        }),
      );
    };
    window.fire = () => {
      for (const type of ["mousedown", "mouseup"])
        render.domElement.dispatchEvent(
          new MouseEvent(type, { bubbles: true, button: 0 }),
        );
    };
    window.shootApple = (index) => {
      const q = fruit[index].position,
        p = fight.p;
      const x = q.x - p.x,
        z = p.z - q.z;
      const yaw = Math.atan2(x, z);
      const pitch = Math.atan2(q.y - 1.85 - p.y, Math.hypot(x, z));
      const projected = q.clone().project(cam);
      // Aim and click in the same simulated frame. As in shooting.mjs,
      // send both button events to the game canvas through the DOM.
      look(yaw, pitch);
      fire();
      const error = Math.hypot(p.yaw - yaw, p.pitch - pitch);
      advance(1);
      return {
        projected: Math.max(Math.abs(projected.x), Math.abs(projected.y)),
        error,
        shots: fight.shotsFired,
        visible: fruit[index].visible,
      };
    };
    window.liquidVisible = () => scene.getObjectByName("Vomit").count > 0;
    window.floodVisible = () => scene.getObjectByName("Toxic flood").visible;
    window.vestVisible = () =>
      !!scene.getObjectByName("Bulletproof vest")?.visible;
    window.trailWidth = () => {
      const trail = scene.getObjectByName("Rear runoff");
      const m = trail.instanceMatrix.array;
      return trail.count ? 2 * Math.hypot(m[0], m[2]) : 0;
    };
    // Measure the posed hoof vertices in world space during the volley.
    const hog = scene.children.flatMap(
      (n) => n.getObjectByName("hog") || [],
    )[1];
    window.hooves = () => {
      const position = hog.geometry.getAttribute("position");
      const tip = hog.position.clone();
      const feet = [Infinity, Infinity];
      const arms = [0, 0];
      for (let i = 0; i < position.count; i++) {
        if (position.getY(i) > 0.12) continue;
        const side = position.getX(i) < 0 ? 0 : 1;
        hog.getVertexPosition(i, tip).applyMatrix4(hog.matrixWorld);
        if (position.getZ(i) < 0) feet[side] = Math.min(feet[side], tip.y);
        else if (tip.y > 7)
          arms[side] = Math.max(
            arms[side],
            Math.hypot(tip.x - fight.bs[1].x, tip.z - fight.bs[1].z),
          );
      }
      return { feet, arms };
    };
    window.shadowSize = (i) => {
      const { x, z } = fight.finale.apples[i].target;
      return Math.max(
        0,
        ...fruit[i].parent.children
          .filter(
            (m) =>
              m.visible &&
              m.geometry?.type === "CircleGeometry" &&
              m.position.x === x &&
              m.position.z === z,
          )
          .map((m) => m.scale.x),
      );
    };
    advance(2);
    document.getElementById("sound").click();
    document.getElementById("classic").click();
    for (let i = 0; i < 30 && !window.fight?.finale; i++) advance(1);
    advance(9);
  });
  const step = (n) => page.evaluate((n) => window.advance(n), n);
  assert.equal(await page.evaluate(() => floodVisible()), false);
  assert.equal(await page.evaluate(() => trailWidth()), 0);
  assert.equal(await page.evaluate(() => vestVisible()), false);
  await step(3);
  assert(await page.evaluate(() => floodVisible()));
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Space");
    await step(i % 2 ? 9 : 10);
    if (i < 3) assert(await page.evaluate(() => liquidVisible()));
  }
  assert.equal(await page.locator("#hp").textContent(), "100");
  assert(await page.evaluate(() => floodVisible()));
  // Neighbors on the 22 m arc are just over 1.2 m apart.
  assert((await page.evaluate(() => trailWidth())) > 1.22);
  assert.equal(await page.evaluate(() => fight.p.ammo), 6);
  assert(await page.locator("#warning").isHidden());
  // Fire at the vest before the first apple can cross the shot.
  await step(4);
  assert(await page.evaluate(() => vestVisible()));
  await page.evaluate(() => {
    look(0, 0.35);
    fire();
    advance(1);
  });
  assert.equal(await page.evaluate(() => fight.p.ammo), 5);
  assert.equal(await page.evaluate(() => fight.bs[1].hp), 160);
  // The steep lob rises above a level camera. Look up before firing.
  await page.evaluate(() => look(0, 0.93));
  await step(3);
  const shadow = await page.evaluate(() => shadowSize(0));
  assert(shadow > 0);
  await step(1);
  assert((await page.evaluate(() => shadowSize(0))) > shadow);
  assert.equal(await page.evaluate(() => apples().length), 2);
  const paused = await page.evaluate(() => {
    document.getElementById("pause").click();
    const t = fight.t;
    advance(20);
    document.getElementById("ok").click();
    return t === fight.t;
  });
  assert(paused);
  for (let i = 0; i < 5; i++) {
    const { feet, arms } = await page.evaluate(() => hooves());
    assert(feet.every((y) => Math.abs(y) < 0.05));
    assert(arms.every((x) => x > 4.5));
    const index = i * 10;
    const shot = await page.evaluate((j) => shootApple(j), index);
    assert(shot.visible);
    assert(shot.projected < 1);
    assert(shot.error < 0.0024, `Aim error: ${shot.error} radians`);
    assert.equal(shot.shots, i + 2);
    assert.equal(
      await page.evaluate((j) => fight.finale.apples[j].state, index),
      "returning",
    );
    assert.equal(await page.evaluate((j) => shadowSize(j), index), 0);
    assert((await page.evaluate((j) => shadowSize(j + 1), index)) > 0);
    // One turn takes 70 simulation ticks. The shot already advanced six.
    await page.evaluate(() => advance(16, 1000 / 15));
    assert.equal(await page.evaluate(() => fight.bs[1].hp), 140 - i * 20);
  }
  await step(10);
  assert.equal(await page.evaluate(() => fight.finale.apples.length), 50);
  assert.equal(await page.evaluate(() => apples().length), 0);
  assert.equal(await page.evaluate(() => vestVisible()), false);
  assert.equal(await page.locator("#hp").textContent(), "100");
  await step(12);
  // The damage ends first. The last footprint then dries in place.
  assert(await page.evaluate(() => !fight.finale && floodVisible()));
  await step(14);
  assert.equal(await page.evaluate(() => floodVisible()), false);
  assert.deepEqual(errors, []);
  console.log(
    "Classic solo jumps, reload, pause, vest, 50 apple barrage, five returns and flood fade passed",
  );
} finally {
  await browser.close();
}
