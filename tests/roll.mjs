import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 640, height: 400 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    let now = performance.now(),
      pending = [];
    window.requestAnimationFrame = (f) => pending.push(f);
    window.advance = (n, dt = 100) => {
      for (let i = 0; i < n; i++) {
        now += dt;
        const callbacks = pending;
        pending = [];
        for (const f of callbacks) f(now);
      }
    };
  });
  await p.goto(process.env.GAME_URL || "http://127.0.0.1:5181");
  await p.waitForFunction(
    () => document.body.style.visibility !== "hidden",
    null,
    { polling: 100, timeout: 90000 },
  );
  await p.evaluate(async () => {
    advance(2);
    document.querySelector("#start").click();
    const loaded = (path) =>
      performance
        .getEntriesByType("resource")
        .find((e) => new URL(e.name).pathname === path).name;
    const { Game } = await import(loaded("/src/farm/sim.ts"));
    const step = Game.prototype.step;
    Game.prototype.step = function (dt) {
      window.g = this;
      return step.call(this, dt);
    };
    advance(1);
    const { scene, draw } = await import(loaded("/src/farm/view.ts"));
    window.body = scene.children.flatMap(
      (n) => n.getObjectByName("hog") || [],
    )[1];
    window.turnAway = () => {
      const original = body.onBeforeRender;
      let drawn;
      body.onBeforeRender = () => (drawn = true);
      const frames = [0, Math.PI, 0].map((yaw) => {
        drawn = false;
        g.p.yaw = yaw;
        draw(g, false, 0);
        return drawn;
      });
      body.onBeforeRender = original;
      return frames;
    };
    window.b = g.bs[1];
    g.bs[0].x = -30;
    g.bs[2].x = 30;
    g.opening = false;
    g.next = g.nextJump = g.nextRoll = g.trio = 100;
    g.start(b, "Roll");
    window.sample = (t, side) => {
      b.time = t - 1 / 60;
      Object.assign(
        g.p,
        side
          ? { x: -13, z: 6, yaw: 1.13, pitch: 0.065 }
          : { x: 0, z: 13, yaw: 0, pitch: 0.065 },
      );
      advance(1, 1000 / 60);
      const v = body.position.clone();
      let min = 99;
      for (let j = 0; j < body.geometry.attributes.position.count; j++) {
        body.getVertexPosition(j, v);
        if (!body.boundingSphere.containsPoint(v))
          throw Error("Roll left the culling sphere at " + t);
        v.applyMatrix4(body.matrixWorld);
        min = Math.min(min, v.y);
      }
      return [
        b.time.toFixed(2),
        +min.toFixed(2),
        body.skeleton.bones[4].rotation.x.toFixed(2),
      ];
    };
  });
  const results = [];
  for (const [index, t] of [
    -1.17, -0.37, 0, 0.1, 0.2, 0.3, 0.38, 0.48, 0.58, 0.68, 0.76, 0.86, 0.96,
    1.04, 1.14, 1.24, 1.34, 1.44, 1.52, 1.62, 1.75, 1.84,
  ].entries()) {
    results.push(await p.evaluate((t) => sample(t, true), t));
    if ([1, 4, 6, 10, 14, 17, 21].includes(index))
      await p.screenshot({ path: "/tmp/roll37-" + index + ".png" });
  }
  console.log(JSON.stringify(results));
  const knees = results.map((r) => Number(r[2]));
  assert.ok(Math.max(...knees) - Math.min(...knees) > 0.8);
  assert.ok(Math.abs(knees[0] - knees.at(-1)) < 0.05);
  for (const [t, y] of results)
    assert.ok(
      y >= -0.45 && y <= 0.32,
      "ground clearance at " + t + " was " + y,
    );
  await p.evaluate(() => sample(0.38, false));
  await p.screenshot({ path: "/tmp/roll37-front.png" });
  assert.deepEqual(await p.evaluate(() => turnAway()), [true, false, true]);
  await p.goto(new URL("/tests/roll.html", p.url()).href);
  await p.waitForFunction(
    () =>
      document.querySelector("#classic") &&
      document.body.style.visibility !== "hidden",
    null,
    { polling: 100, timeout: 90000 },
  );
  await p.evaluate(async () => {
    const view = performance
      .getEntriesByType("resource")
      .find((e) => new URL(e.name).pathname === "/src/farm/view.ts");
    const { scene } = await import(view.name);
    const suction = scene.getObjectByName("Roll suction");
    window.windColors = () => {
      if (!suction.visible) return [];
      const { color } = suction.geometry.attributes;
      const colors = new Set();
      for (let i = 0; i < color.count; i++) {
        if (color.getW(i) < 0.08) continue;
        if (color.getY(i) < 0.3) colors.add("amber");
        if (color.getY(i) > 0.78) colors.add("pale");
      }
      return [...colors].sort();
    };
    window.blastRing = () =>
      scene.children.some(
        (m) =>
          m.visible &&
          m.geometry?.type === "RingGeometry" &&
          m.scale.x === 11 &&
          m.material.color.getHex() === 0xffcb49,
      );
    advance(2);
    document.getElementById("classic").click();
  });
  for (const retreat of [false, true]) {
    await p.evaluate((retry) => {
      if (retry) {
        document.getElementById("pause").click();
        document.getElementById("back").click();
        document.getElementById("classic").click();
      }
      advance(29);
    }, retreat);
    assert.deepEqual(await p.evaluate(() => windColors()), ["pale"]);
    if (retreat) await p.keyboard.down("s");
    await p.evaluate(() => advance(28));
    assert.deepEqual(await p.evaluate(() => windColors()), ["amber", "pale"]);
    assert(await p.evaluate(() => blastRing()));
    assert(await p.locator("#warning").isHidden());
    assert.equal(await p.locator("#hp").textContent(), "100");
    await p.evaluate(() => advance(5));
    if (retreat) await p.keyboard.up("s");
    assert.deepEqual(await p.evaluate(() => windColors()), []);
    assert(!(await p.evaluate(() => blastRing())));
    assert.equal(await p.locator("#hp").textContent(), retreat ? "100" : "84");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
