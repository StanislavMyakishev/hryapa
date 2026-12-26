import { chromium } from "playwright";
import assert from "node:assert/strict";

// Exercise the real render loop and controls. Only placement and payout are
// scripted, so this needs the dev server's unbundled Game module.
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 667, height: 375 }
        : { width: 1080, height: 670 },
      hasTouch: mobile,
      isMobile: mobile,
    });
    const errors = [],
      audio = new Set();
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" || /unavailable/.test(m.text()))
        errors.push(m.text());
    });
    page.on("response", (r) => {
      const file = new URL(r.url()).pathname.split("/").pop();
      if (file.endsWith(".mp3") && r.ok()) audio.add(file);
    });
    await page.addInitScript(() => {
      let pending = [],
        time = 0;
      window.requestAnimationFrame = (f) => pending.push(f);
      window.advance = (frames = 1) => {
        if (!time) time = performance.now();
        for (let i = 0; i < frames; i++) {
          time += 100;
          const frame = pending;
          pending = [];
          for (const f of frame) f(time);
        }
      };
      window.songs = [];
      window.lines = [];
      window.mornings = [];
      window.snores = [];
      window.rides = [];
      // Identify the clips through decoding, independently of MP3 padding.
      const bytes = Response.prototype.arrayBuffer;
      const decode = AudioContext.prototype.decodeAudioData;
      const clips = new WeakMap();
      Response.prototype.arrayBuffer = async function () {
        const data = await bytes.call(this);
        clips.set(data, this.url);
        return data;
      };
      AudioContext.prototype.decodeAudioData = async function (data) {
        const clip = await decode.call(this, data);
        const url = clips.get(data) ?? "";
        clips.set(clip, url);
        if (url.includes("hryapa-cry")) window.voiceClip = clip;
        if (url.includes("snore.mp3")) window.snoreClip = clip;
        return clip;
      };
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        const url = clips.get(this.buffer) ?? "";
        if (url.includes("arrival.mp3")) rides.push(this);
        else if (url.includes("feeding.mp3")) {
          mornings.push(this);
          this.addEventListener("ended", () => (window.morningEnded = true));
        } else if (url.includes("snore.mp3")) snores.push(this);
        else if (url.includes("hryapa-cry")) lines.push(this);
        else if (this.buffer.duration > 20) songs.push(this);
        return start.apply(this, args);
      };
    });
    await page.goto(process.env.GAME_URL || "http://127.0.0.1:5181");
    const wait = (predicate) =>
      page.waitForFunction(predicate, null, { polling: 100, timeout: 60000 });
    const capture = (name) =>
      page.screenshot({
        path: "/tmp/hryapa-" + name + (mobile ? "-phone" : "") + ".png",
      });
    await wait(() => document.body.style.visibility !== "hidden");
    await page.evaluate(async () => {
      const loaded = (path) =>
        performance
          .getEntriesByType("resource")
          .find((e) => new URL(e.name).pathname === path).name;
      const { Game } = await import(loaded("/src/sim.ts"));
      const { scene, cam } = await import(loaded("/src/view.ts"));
      const { world, barn } = await import(loaded("/src/yard.ts"));
      const { roadSide } = await import(loaded("/src/departure.ts"));
      window.onFarmRoad = () =>
        scene.getObjectByName("Back seat")?.visible &&
        roadSide(cam.position) < 0.1;
      window.facingBarn = () => {
        const target = cam.position.clone().set(barn.x, 3, barn.z).project(cam);
        return (
          scene.getObjectByName("Farm gate")?.visible &&
          Math.abs(target.x) < 0.4 &&
          Math.abs(target.y) < 0.5 &&
          target.z < 1
        );
      };
      const { slotRules: rules } = await import(loaded("/src/slots.ts"));
      const step = Game.prototype.step;
      Game.prototype.step = function (dt) {
        window.game = this;
        return step.call(this, dt);
      };
      window.startEdition = (id) => {
        document.getElementById(id).click();
        advance();
        game.opening = false;
        game.next = game.nextJump = game.nextRoll = game.trio = 100;
      };
      window.atApples = () =>
        Object.assign(game.p, world(0, 5.35), { yaw: -barn.yaw, pitch: -0.3 });
      window.atMachine = () =>
        Object.assign(game.p, {
          x: rules.x + Math.sin(rules.yaw) * 4.5,
          z: rules.z + Math.cos(rules.yaw) * 4.5,
          yaw: -rules.yaw,
          pitch: 0,
          y: 0,
        });
      window.snowVisible = () => {
        let visible = false;
        scene.traverseVisible((o) => {
          if (o.isPoints) visible = true;
        });
        return visible;
      };
      window.pigsty = () => scene.getObjectByName("Classic pigsty")?.visible;
      window.sleepFrames = () => {
        const frames = [];
        scene.traverseVisible((o) => {
          if (o.isSprite) frames.push(o.material.map.offset.y);
        });
        return frames;
      };
      advance();
      startEdition("classic");
    });
    await wait(() => rides.length === 1);
    assert(await page.locator("#arrival").isVisible());
    assert(await page.locator("#smoke").isHidden());
    await page.evaluate(() => advance(16));
    assert(await page.evaluate(() => onFarmRoad()));
    assert.match(
      await page.locator("#dialogue").textContent(),
      /Taking care of those pigs/,
    );
    await capture("driver");
    const time = await page.evaluate(() => game.feeding.arrival.time);
    await page.keyboard.press("p");
    await wait(() => rides[0].context.state === "suspended");
    await page.evaluate(() => advance(3));
    assert.equal(await page.evaluate(() => game.feeding.arrival.time), time);
    await page.evaluate(() => document.getElementById("ok").click());
    await wait(() => rides[0].context.state === "running");
    await page.evaluate(() => advance(40));
    assert.match(
      await page.locator("#dialogue").textContent(),
      /My little pigs/,
    );
    assert.equal(await page.evaluate(() => mornings.length), 0);
    await capture("passenger");
    await page.evaluate(() => advance(35));
    assert(await page.evaluate(() => facingBarn()));
    await capture("dropoff");
    await page.evaluate(() => advance(10));
    assert.equal(
      await page.locator("#trip-fade").evaluate((el) => el.style.opacity),
      "1",
    );
    await page.evaluate(() => advance(16));
    assert.equal(await page.evaluate(() => snowVisible()), false);
    assert.equal(
      await page.locator("#hud").getAttribute("data-phase"),
      "feeding",
    );
    assert(await page.locator("#bosses").isHidden());
    assert(await page.locator("#ammo").isHidden());
    await wait(
      () =>
        typeof window.snoreClip !== "undefined" &&
        mornings.length === 1 &&
        mornings[0].loop,
    );
    await page.keyboard.press("p");
    await wait(() => mornings[0].context.state === "suspended");
    await page.evaluate(() => document.getElementById("ok").click());
    await wait(() => mornings[0].context.state === "running");
    const sleeping = await page.evaluate(() => sleepFrames());
    assert.equal(sleeping.length, 3);
    assert(await page.evaluate(() => pigsty()));
    await page.evaluate(() => advance(44));
    assert.equal(await page.evaluate(() => mornings.length), 1);
    assert(await page.evaluate(() => snores.length > 0));
    assert.notDeepEqual(await page.evaluate(() => sleepFrames()), sleeping);
    assert(await page.locator("#objective").isVisible());
    assert.match(
      await page.locator("#notice").textContent(),
      /apples from the barn/,
    );
    assert.equal(await page.evaluate(() => songs.length), 0);
    await capture("asleep");
    if (mobile) await page.locator("#smoke").tap();
    else await page.keyboard.press("c");
    await page.evaluate(() => advance(32));
    assert.equal(await page.locator("#smoke").getAttribute("data-lit"), "true");
    await page.evaluate(() => {
      atApples();
      advance();
    });
    const apples = page.locator("#interact");
    assert(await apples.isVisible());
    assert.match(await apples.textContent(), /TAKE APPLES/);
    await capture("apples");
    if (mobile) await apples.tap();
    else await page.keyboard.press("e");
    await page.evaluate(() => {
      Object.assign(game.p, { x: 0, z: 15, yaw: 0, pitch: 0 });
      advance(5);
    });
    assert.equal(await page.evaluate(() => game.feeding.stage), "carry");
    assert.equal(await page.locator("#smoke").getAttribute("data-left"), "3");
    assert(await apples.isHidden());
    assert.match(
      await page.locator("#notice").textContent(),
      /Bring them the apples/,
    );
    await capture("carry");
    // Keep a thumb on the stick across the wake-up, then dodge without a retap.
    const cdp = mobile ? await page.context().newCDPSession(page) : null;
    const stick = await page.locator("#stick").boundingBox();
    const moveStick = (type, offset = 0) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints:
          type === "touchEnd"
            ? []
            : [
                {
                  x: stick.x + stick.width / 2 + offset,
                  y: stick.y + stick.height / 2,
                },
              ],
      });
    if (mobile) await moveStick("touchStart");
    await page.evaluate(() => {
      game.p.z = 8.9;
      advance(3);
    });
    assert.equal(await page.evaluate(() => game.feeding.stage), "wake");
    assert.deepEqual(await page.evaluate(() => sleepFrames()), []);
    assert(await page.locator("#objective").isHidden());
    await wait(() => window.morningEnded);
    if (mobile) await moveStick("touchMove", -42);
    else await page.keyboard.down("a");
    await page.evaluate(() => advance(13));
    assert.equal(
      await page.locator("#hud").getAttribute("data-phase"),
      "fight",
    );
    assert.equal(await page.evaluate(() => game.bs[1].act), "Rear blast");
    assert(await page.locator("#ammo").isHidden());
    await page.evaluate(() => advance(6));
    assert(
      await page.evaluate(() => game.spray.packets.some((drop) => drop.rear)),
    );
    assert(await page.evaluate(() => game.p.x < -3));
    if (mobile) await moveStick("touchEnd");
    else await page.keyboard.up("a");
    await capture("ambush");
    await page.evaluate(() => advance(11));
    assert.equal(await page.evaluate(() => game.p.hp), 100);
    assert(await page.locator("#ammo").isVisible());
    await wait(() => songs.length === 4);
    assert.equal(await page.evaluate(() => songs.every((s) => !s.loop)), true);
    const songsLoaded = [...audio].filter((f) => f.startsWith("battle-"));
    assert.equal(songsLoaded.length, 2);
    for (const file of songsLoaded)
      assert(audio.has(file.replace("battle-", "chase-")));
    assert(!audio.has("pig-bells.mp3"));
    await capture("classic");
    await page.evaluate(() => {
      for (const coin of game.slots.coins.filter((c) => !c.high).slice(0, 3)) {
        Object.assign(game.p, { x: coin.x, z: coin.z });
        advance();
      }
      game.p.hp = 19;
      game.slots.random = () => 0.1;
      atMachine();
      advance(3);
    });
    assert.equal(await page.locator("#coins").textContent(), "× 3");
    assert(await page.locator("#health.critical").isVisible());
    assert(await page.locator("#spin-btn").isEnabled());
    await capture("cabinet");
    if (mobile) await page.locator("#spin-btn").tap();
    else await page.keyboard.press("e");
    await page.evaluate(() => advance(4));
    assert.equal(await page.locator("#coins").textContent(), "0 / 3");
    assert.equal(await page.locator("#slot-result").textContent(), "SPINNING");
    await page.keyboard.press("p");
    await wait(() => songs[0].context.state === "suspended");
    const age = await page.evaluate(() => game.slots.spin.age);
    await page.evaluate(() => {
      advance(4);
      document.getElementById("ok").click();
    });
    assert.equal(await page.evaluate(() => game.slots.spin.age), age);
    await wait(() => songs[0].context.state === "running");
    await page.evaluate(() => {
      game.p.yaw = 0;
      advance(26);
    });
    assert.equal(await page.locator("#slot-result").textContent(), "+40 HP");
    assert.equal(await page.locator("#hp").textContent(), "59");
    assert(!(await page.locator("#health.critical").isVisible()));
    await capture("drink");
    await page.evaluate(() => {
      advance(12);
      game.slots.wallet = 3;
      game.slots.random = () => 0.4;
      atMachine();
      advance();
    });
    await page.keyboard.press("e");
    await page.evaluate(() => {
      game.p.yaw = 0;
      advance(23);
    });
    assert(await page.locator("#ammo.charged").isVisible());
    assert.equal(
      await page.locator("#boost-time").textContent(),
      "2× DMG · 10s",
    );
    await capture("power");
    await wait(() => !!window.voiceClip);
    await page.evaluate(() => {
      game.damage(game.bs[0], 160);
      game.damage(game.bs[1], 160);
    });
    assert.equal(await page.evaluate(() => lines.length), 1);
    await page.keyboard.press("p");
    await page.evaluate(() => {
      document.getElementById("back").click();
      advance();
      startEdition("start");
    });
    await wait(() => songs.some((s) => s.loop));
    assert.equal(await page.evaluate(() => mornings.length), 1);
    assert.equal(await page.evaluate(() => rides.length), 1);
    assert.deepEqual(await page.evaluate(() => sleepFrames()), []);
    assert.equal(await page.evaluate(() => pigsty()), false);
    assert.equal(await page.evaluate(() => snowVisible()), true);
    assert.equal(await page.locator("#coins").textContent(), "0 / 3");
    assert.equal(await page.locator("#hp").textContent(), "100");
    assert(await page.locator("#boost-time").isHidden());
    await page.evaluate(() => game.damage(game.bs[1], 160));
    assert.equal(
      await page.evaluate(() => lines.length),
      1,
      "Classic voice leaked into Winter",
    );
    assert.deepEqual(errors, []);
    console.log(
      mobile ? "Touch" : "Desktop",
      "Classic, slots, pause, healing, boost and Winter restart passed",
    );
    await page.close();
  }
} finally {
  await browser.close();
}
