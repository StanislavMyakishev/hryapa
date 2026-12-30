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
    const { Game } = await import(loaded("/src/farm/sim.ts"));
    const { scene, cam, render } = await import(loaded("/src/farm/view.ts"));
    const { fairLights, fairPhase } = await import(
      loaded("/src/farm/world/fair-light.ts")
    );
    const { finishDraw, contact } = await import("/tests/draw.ts");
    window.contact = () => contact(scene);
    window.finishDraw = finishDraw;
    window.sunset = () => {
      // Sample only the sky, clear of the explosion, trees and camera recoil.
      const sky = scene.children.find((o) => o.material?.uniforms?.orbit);
      const { beats, orbit, twilight } = sky.material.uniforms;
      const [sun, rim] = scene.children.filter((o) => o.isDirectionalLight);
      const light = fairLights(
        sun,
        scene.children.find((o) => o.isHemisphereLight),
        rim,
        scene.fog,
        beats.value,
        orbit.value,
        twilight.value,
      );
      const camera = cam.clone();
      camera.position.set(0, 0, 0);
      camera.lookAt(-0.53, 0.485, -1);
      render.setViewport(0, 0, 64, 64);
      const gl = render.getContext();
      const rgba = new Uint8Array(4);
      const g = new Game();
      for (const b of g.bs) g.damage(b, 160);
      finishDraw(g);
      return Array.from({ length: 157 }, () => {
        light(fairPhase(g));
        render.render(sky, camera);
        gl.readPixels(32, 32, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
        g.step(1 / 60);
        return rgba[0];
      });
    };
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
    window.showdownVisible = () =>
      !!scene.getObjectByName("Slow draw")?.visible;
    window.propPosition = (name) => {
      const o = scene.getObjectByName(name);
      for (let node = o; node; node = node.parent)
        if (!node.visible) return null;
      return o.getWorldPosition(cam.position.clone()).toArray();
    };
    window.duelCameraZ = () => cam.position.z;
    window.tumbleweed = () => {
      const prop = scene.getObjectByName("Duel tumbleweed");
      return prop?.visible ? prop.children[0].position.x : null;
    };
    window.farmerGrip = () =>
      !!scene
        .getObjectByName("Farmer six-shooter")
        .parent.getObjectByName("WristR");
    window.clockShot = () => {
      const watch = scene.getObjectByName("High noon");
      return {
        visible: watch?.visible,
        hands: ["Hour", "Minute", "Second"].map(
          (name) => watch?.getObjectByName(name).rotation.z,
        ),
        barrels: ["Farmer six-shooter", "Hog six-shooter"].map(
          (name) => scene.getObjectByName(name).rotation.x,
        ),
      };
    };
    window.polishing = () => {
      const bar = scene.getObjectByName("Duel saloon");
      return bar?.visible ? bar.getObjectByName("Tumbler").rotation.y : null;
    };
    window.atGate = () => {
      const bar = scene.getObjectByName("Duel saloon");
      const gate = scene.getObjectByName("Farm gate");
      const position = gate.worldToLocal(
        bar.getWorldPosition(cam.position.clone()),
      );
      return (
        Math.abs(position.x) < 4.5 &&
        position.z > 0 &&
        position.z < 2 &&
        position.y < 0.1
      );
    };
    window.duelMeat = () => {
      const cuts = scene.getObjectByName("Duel meat");
      const yard = scene.getObjectByName("Yard meat");
      return (
        cuts.count > 0 &&
        cuts.geometry === yard.geometry &&
        cuts.material === yard.material
      );
    };
    window.meatInYard = () => {
      const meat = scene.getObjectByName("Yard meat");
      if (!meat?.visible) return 0;
      const m = meat.instanceMatrix.array;
      let near = 0;
      for (let i = 72; i < meat.count; i++) {
        const k = 16 * i + 12;
        if (m[k + 1] < 1 && Math.hypot(m[k], m[k + 2] - 5) < 6) near++;
      }
      return near;
    };
    window.impactFrame = (time) => {
      while (fight.phase === "won" && fight.outro < time - 1e-8)
        advance(1, 1000 / 30);
      const slug = scene.getObjectByName("Duel final round");
      return {
        z: slug.position.z,
        tip: slug.position.toArray(),
        bullet: slug.visible,
        xray: scene.getObjectByName("Duel X-ray").visible,
        burst: scene.getObjectByName("Duel slow burst").visible,
        blast: scene.getObjectByName("Duel explosion").visible,
        source: scene.getObjectByName("Duel explosion").position.toArray(),
      };
    };
    window.barrelHeights = () =>
      ["Farmer six-shooter", "Hog six-shooter"].map(
        (name) =>
          scene
            .getObjectByName(name)
            .localToWorld(cam.position.clone().set(0, 0.011, -0.358)).y,
      );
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
  const marker = page.locator("#hit-mark");
  const aim = page.locator("#cross span");
  assert(await marker.isHidden());
  assert.equal(await page.locator("#cross.free-aim").count(), 1);
  assert(await aim.isHidden());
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
    assert(await marker.isVisible());
    assert(await aim.isHidden());
    assert.equal(
      await page.evaluate((j) => fight.finale.apples[j].state, index),
      "returning",
    );
    assert.equal(await page.evaluate((j) => shadowSize(j), index), 0);
    assert((await page.evaluate((j) => shadowSize(j + 1), index)) > 0);
    // One turn takes 70 simulation ticks. The shot already advanced six.
    await page.evaluate(() => advance(16, 1000 / 15));
    assert.equal(await page.evaluate(() => fight.bs[1].hp), 140 - i * 20);
    assert(await marker.isHidden());
    assert(await aim.isHidden());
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
  await page.evaluate(() => {
    const b = fight.bs[1];
    Object.assign(b, { hp: 24, x: 0, z: 5, lift: 0 });
    Object.assign(fight.p, { x: 0, z: 17 });
    fight.damage(b, 12);
    advance(5);
  });
  assert(await page.evaluate(() => showdownVisible()));
  assert.equal(await page.locator("#hud[data-eyes]").count(), 0);
  const start = await page.evaluate(() => propPosition("Duel runner"));
  assert(Math.hypot(start[0], start[2] - 5) < 0.01);
  const rack = await page.evaluate(() => propPosition("Hog six-shooter"));
  await step(25);
  const sprint = await page.evaluate(() => propPosition("Duel runner"));
  assert(sprint[0] > start[0] + 4);
  assert.deepEqual(
    await page.evaluate(() => propPosition("Hog six-shooter")),
    rack,
  );
  await step(22);
  const grabbed = await page.evaluate(() => propPosition("Hog six-shooter"));
  assert(grabbed[1] > rack[1] + 1);
  assert.deepEqual(
    await page.evaluate(() => [fight.bs[1].x, fight.bs[1].z]),
    [0, 5],
  );
  await step(7);
  assert.equal(await page.evaluate(() => propPosition("Duel runner")), null);
  assert(
    await page.evaluate(() =>
      document.getElementById("hud").hasAttribute("data-eyes"),
    ),
  );
  await page.setViewportSize({ width: 800, height: 600 });
  await step(15);
  assert(await page.locator("#hud[data-eyes]").count());
  await step(10);
  assert(await page.evaluate(() => farmerGrip()));
  assert.equal(await page.evaluate(() => tumbleweed()), null);
  await step(12);
  const left = await page.evaluate(() => tumbleweed());
  await step(14);
  const right = await page.evaluate(() => tumbleweed());
  assert(left < 0 && right > 0);
  assert.equal(await page.evaluate(() => polishing()), null);
  await step(10);
  assert.equal(await page.evaluate(() => tumbleweed()), null);
  const firstTurn = await page.evaluate(() => polishing());
  assert(await page.evaluate(() => atGate()));
  await step(5);
  const secondTurn = await page.evaluate(() => polishing());
  assert(firstTurn !== null && secondTurn !== null && firstTurn !== secondTurn);
  await step(21);
  assert.notEqual(await page.evaluate(() => polishing()), null);
  await step(28);
  const before = await page.evaluate(() => clockShot());
  assert.equal(await page.evaluate(() => polishing()), null);
  assert(before.visible && before.hands[2] > 0);
  assert(before.barrels.every((a) => a < -1));
  await step(14);
  const noon = await page.evaluate(() => clockShot());
  assert(noon.visible && noon.hands.every((a) => Math.abs(a) < 0.001));
  assert(noon.barrels.every((a) => a < -1));
  await step(29);
  const after = await page.evaluate(() => clockShot());
  assert(after.visible && after.hands.every((a) => Math.abs(a) < 0.001));
  assert(after.barrels.every((a) => Math.abs(a) < 0.001));
  assert(
    await page.evaluate(() => duelCameraZ() < 31),
    "Duel camera behind the fence",
  );
  await page.setViewportSize({ width: 960, height: 540 });
  const [ours, theirs] = await page.evaluate(() => barrelHeights());
  assert(Math.abs(ours - theirs) < 0.01);
  await step(10);
  assert(await page.locator("#duel-key").isVisible());
  assert.equal(await page.locator("#your-gun i:not(.spent)").count(), 6);
  assert.equal(await page.locator("#their-gun i:not(.spent)").count(), 5);
  assert(await page.locator("#reload").isHidden());
  await page.keyboard.press("Space");
  await step(1);
  assert(await page.locator("#duel-key").isHidden());
  await step(2);
  assert(await page.evaluate(() => fight.duel.lean > 0.8));
  await page.mouse.down();
  await page.evaluate(() => advance(1, 1000 / 60));
  await page.mouse.up();
  assert(
    await page.evaluate(() =>
      fight.duel.rounds.some((r) => !r.enemy && r.fromLean > 0.8),
    ),
  );
  await page.evaluate(() => {
    finishDraw(fight);
    advance(1);
  });
  assert.equal(await page.evaluate(() => fight.p.hp), 100);
  assert.equal(await page.evaluate(() => fight.phase), "won");
  assert(await page.evaluate(() => showdownVisible()));
  const approach = await page.evaluate(() => impactFrame(0.9));
  assert(approach.bullet && !approach.xray && !approach.burst);
  const touch = await page.evaluate(() => impactFrame(1.18));
  const impact = await page.evaluate(() => contact());
  assert(
    touch.bullet && !touch.xray && Math.abs(impact.skin) < 0.003,
    JSON.stringify(impact),
  );
  assert(impact.bone > 0 && impact.bone < 0.14);
  const entry = await page.evaluate(() => impactFrame(1.44));
  assert(entry.bullet && entry.xray && !entry.burst);
  const inside = await page.evaluate(() => impactFrame(2.1));
  assert(inside.bullet && inside.xray && !inside.burst);
  assert(approach.z > touch.z && touch.z > entry.z && entry.z > inside.z);
  assert((await page.evaluate(() => contact())).bone < -0.5);
  const split = await page.evaluate(() => impactFrame(2.5));
  assert(!split.bullet && !split.xray && split.burst);
  assert(split.blast);
  assert.deepEqual(split.source, split.tip);
  assert(await page.evaluate(() => duelMeat()));
  const tail = await page.evaluate(() => impactFrame(3.35));
  assert(tail.blast);
  assert.deepEqual(tail.source, split.source);
  const gunHeight = (at) =>
    page.evaluate((t) => {
      impactFrame(t);
      return propPosition("Dropped revolver")[1];
    }, at);
  const falling = await gunHeight(4.5);
  const hit = await gunHeight(5.6);
  const bounce = await gunHeight(5.81);
  const rest = await gunHeight(6.6);
  assert(
    falling > 2 && hit < 0.3 && hit > 0 && bounce > hit + 0.12,
    JSON.stringify({ falling, hit, bounce, rest }),
  );
  assert(Math.abs(rest - hit) < 0.065);
  await step(7);
  assert.equal(await page.evaluate(() => showdownVisible()), false);
  assert((await page.evaluate(() => meatInYard())) >= 18);
  await step(43);
  assert.equal(await page.evaluate(() => fight.phase), "explore");
  assert((await page.evaluate(() => meatInYard())) >= 18);
  assert.equal(await page.evaluate(() => polishing()), null);
  assert.equal(await page.evaluate(() => tumbleweed()), null);
  const dropped = await page.evaluate(() => propPosition("Dropped revolver"));
  assert.deepEqual(dropped, [0, rest, 5]);
  const sun = await page.evaluate(() => sunset());
  assert(sun[0] > 100 && sun.at(-1) < 60);
  for (let i = 1; i < sun.length; i++)
    assert(sun[i] <= sun[i - 1] + 4, `Sun flashed at frame ${i}`);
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
  console.log(
    "Classic solo attack, vest, apple returns, flood fade, showdown, dodge, moonrise, defeat and saloon ending passed",
  );
} finally {
  await browser.close();
}
