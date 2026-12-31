import { stepFrames } from "../support/frames.mjs";
import { launchChromium } from "../support/chromium.mjs";
import { checkChores } from "../support/barn-chores.mjs";
import assert from "node:assert/strict";

// Exercise the real render loop and controls. Only placement and payout are
// scripted, so this needs the dev server's unbundled Game module.
const variant = process.argv[2];
assert(
  [undefined, "desktop", "touch"].includes(variant),
  "Expected desktop or touch",
);
const modes = variant ? [variant === "touch"] : [false, true];
const browser = await launchChromium();
try {
  for (const mobile of modes) {
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 667, height: 375 }
        : { width: 1080, height: 670 },
      hasTouch: mobile,
      isMobile: mobile,
    });
    // Match the screenshot budget for the other stepped WebGL scenarios.
    page.setDefaultTimeout(90_000);
    const errors = [],
      audio = new Set(),
      images = new Set();
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" || /unavailable/.test(m.text()))
        errors.push(m.text());
    });
    page.on("response", (r) => {
      const file = new URL(r.url()).pathname.split("/").pop();
      if (file.endsWith(".mp3") && r.ok()) audio.add(file);
    });
    page.on("request", (r) => {
      if (r.resourceType() === "image")
        images.add(new URL(r.url()).pathname.split("/").pop());
    });
    await page.addInitScript(stepFrames, { startOnAdvance: true });
    await page.addInitScript(() => {
      window.songs = [];
      window.snorts = [];
      window.finales = [];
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
        if (url.includes("outrage.wav")) window.snortClip = clip;
        if (url.includes("violent-night")) window.winterClip = clip;
        if (url.includes("snore.mp3")) window.snoreClip = clip;
        return clip;
      };
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        const url = clips.get(this.buffer) ?? "";
        if (url.includes("last-draw.mp3")) window.duelScore = this;
        else if (url.includes("arrival.mp3")) rides.push(this);
        else if (url.includes("feeding.mp3")) {
          mornings.push(this);
          this.addEventListener("ended", () => (window.morningEnded = true));
        } else if (url.includes("snore.mp3")) snores.push(this);
        else if (url.includes("outrage.wav")) snorts.push(args.slice(1));
        else if (this.buffer.duration > 20) {
          songs.push(this);
          if (url.includes("finale-")) finales.push(this);
        }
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
    for (const file of ["piglets.png", "handlebars.png", "sleigh.png"])
      assert(!images.has(file), file + " was requested by the menu");
    await page.evaluate(async () => {
      const loaded = (path) =>
        performance
          .getEntriesByType("resource")
          .find((e) => new URL(e.name).pathname === path).name;
      const { Game } = await import(loaded("/src/farm/sim.ts"));
      const { scene, cam, render } = await import(loaded("/src/farm/view.ts"));
      window.benchTip = () => {
        const index = workshop.getObjectByName("BenchOpen");
        const p = index
          .localToWorld(cam.position.clone().set(-0.071, 0.252, -0.01))
          .project(cam);
        return [(p.x * cam.aspect) / 2, p.y / 2];
      };
      window.appleCurl = () =>
        cam.getObjectByName("HandAppleReach").morphTargetInfluences[0];
      window.basketCenters = () =>
        [0, 1, 2].map((i) => {
          const piece = cam.getObjectByName("Basket apple " + i);
          const center = piece
            .getWorldPosition(cam.position.clone())
            .project(cam);
          return {
            x: Math.round(((1 + center.x) * innerWidth) / 2),
            y: Math.round(((1 - center.y) * innerHeight) / 2),
          };
        });
      window.highlighted = () =>
        [0, 1, 2].filter(
          (i) => cam.getObjectByName("Apple highlight " + i).visible,
        );
      window.basketPose = () => [
        game.p.yaw,
        game.p.pitch,
        ...cam.getObjectByName("HandBasket").matrixWorld.toArray(),
      ];
      window.visibleHands = (root = cam, camera = cam) => {
        const parts = [];
        const point = cam.position.clone();
        root.traverseVisible((o) => {
          if (o.isMesh && /^(Hand|Skeleton|Skin|Tendons)/.test(o.name))
            parts.push(o.name);
          if (!o.isMesh || !o.name.startsWith("Flannel")) return;
          // The elbow end is the ring farthest from the prop pivot.
          // An open sleeve must never terminate inside the camera frame.
          const positions = o.geometry.attributes.position;
          let farthest = 0;
          for (let i = 0; i < positions.count; i++)
            farthest = Math.max(
              farthest,
              point.fromBufferAttribute(positions, i).length(),
            );
          for (let i = 0; i < positions.count; i++) {
            if (
              point.fromBufferAttribute(positions, i).length() <
              farthest - 0.03
            )
              continue;
            point.applyMatrix4(o.matrixWorld).project(camera);
            if (
              Math.max(
                Math.abs(point.x),
                Math.abs(point.y),
                Math.abs(point.z),
              ) <= 1
            )
              throw new Error(o.name + " ends on screen");
          }
        });
        return parts.sort();
      };
      const draw = render.render.bind(render);
      // Simulate another accessory attached separately from the outfit.
      // It must never be copied into an independent Classic portrait.
      const heads = [];
      scene.traverse((o) => {
        if (o.morphTargetInfluences?.length === 3 && o.name !== "Santa cheek")
          heads.push(o.parent);
      });
      for (const head of heads) {
        const prop = head.clone(false);
        prop.name = "Winter costume probe";
        head.add(prop);
      }
      window.costumeProbes = heads.length;
      window.faceGlow = (world = scene) => {
        const colours = [];
        world.traverseVisible((o) => {
          if (o.morphTargetInfluences?.length === 3)
            colours.push(o.material.emissive.getHex());
        });
        return colours;
      };
      render.render = (world, camera) => {
        if (document.body.hasAttribute("data-reaction")) {
          window.portraitGlow = faceGlow(world);
          if (world.getObjectByName("Winter costume probe"))
            throw new Error(
              "Seasonal accessory copied into a Classic portrait",
            );
        }
        if (render.shadowMap.enabled) window.workshop = world;
        draw(world, camera);
        if (window.game?.phase === "keep") {
          const photo = world.getObjectByName("Family photo");
          if (photo) {
            const shirt = world.getObjectByName("ClassicShirt");
            const printNormal = photo.getWorldDirection(cam.position.clone());
            window.keepsake = {
              hands: visibleHands(world, camera),
              front: printNormal.z,
              facing: printNormal.dot(
                shirt.getWorldDirection(cam.position.clone()),
              ),
              visible: photo.visible,
            };
          }
        }
      };
      const { world, barn, feedStack, dayTrough } = await import(
        loaded("/src/farm/yard.ts")
      );
      const { farmExit } = await import(loaded("/src/farm/barn/departure.ts"));
      const { lane } = await import(loaded("/src/farm/range/gallery.ts"));
      window.atTable = () => {
        Object.assign(game.p, { x: lane.x, z: lane.line, yaw: 0, pitch: 0 });
        advance();
      };
      window.galleryVisible = () =>
        scene.getObjectByName("Shooting range")?.visible;
      window.atCar = () => {
        Object.assign(game.p, {
          x: farmExit.x,
          z: farmExit.z - 3.1,
          yaw: Math.PI,
          pitch: -0.12,
        });
        advance();
      };
      window.atJob = (job) => {
        window.jobs = game.feeding.day.chores;
        const broom = job === "sweep";
        Object.assign(game.p, broom ? world(-1.85, 5) : world(2.84, 1.34), {
          yaw: -barn.yaw - 1.02,
          pitch: -0.32,
        });
        advance();
      };
      window.barnCover = () => {
        Object.assign(game.p, {
          x: feedStack.x + 4 * Math.sin(barn.yaw),
          z: feedStack.z + 4 * Math.cos(barn.yaw),
          yaw: -barn.yaw,
          pitch: 0,
        });
        advance();
        const props = [];
        scene.traverseVisible((o) => {
          if (["HOG SPIN", "Hog disco", "Feed crates"].includes(o.name))
            props.push(o.name);
        });
        return props;
      };
      const { roadSide } = await import(loaded("/src/farm/barn/departure.ts"));
      window.onFarmRoad = () =>
        scene.getObjectByName("Back seat")?.visible &&
        roadSide(cam.position) < 0.1;
      window.facingBarn = () => {
        const target = cam.position.clone().set(barn.x, 3, barn.z).project(cam);
        return (
          scene.getObjectByName("Farm gate")?.visible &&
          Math.abs(target.x) < 0.55 &&
          Math.abs(target.y) < 0.5 &&
          target.z < 1 &&
          game.bs.every((pig) => {
            const face = cam.position.clone().set(pig.x, 2, pig.z).project(cam);
            return (
              Math.abs(face.x) < 0.5 && Math.abs(face.y) < 0.5 && face.z < 1
            );
          })
        );
      };
      const step = Game.prototype.step;
      Game.prototype.step = function (dt) {
        window.game = this;
        return step.call(this, dt);
      };
      window.aimedWeapon = () => {
        advance(3);
        const gun = game.night.gun;
        const item = cam.getObjectByName(
          gun ? "Winter weapon " + gun : "Revolver",
        );
        return [
          gun,
          game.hand.focus,
          cam.fov,
          item.visible,
          cam.getObjectByName("ClassicBody").visible,
          visibleHands().length,
        ];
      };
      window.lighterFrame = (frames) => {
        advance(frames);
        const lighter = cam.getObjectByName("Lighter");
        const hand = lighter.getObjectByName("HandLighter");
        const flame = lighter.getObjectByName("Flame");
        const coal = cam.getObjectByName("Ember").parent;
        const tip = coal.localToWorld(cam.position.clone().set(0, 0, -0.009));
        return {
          hands: visibleHands(),
          thumb: hand.morphTargetInfluences[hand.morphTargetDictionary.Strike],
          arc: hand.morphTargetInfluences[hand.morphTargetDictionary.WheelArc],
          lid: lighter.getObjectByName("Lid").rotation.z,
          wheel: lighter.getObjectByName("Spark wheel").rotation.z,
          burning: flame.visible,
          tip: flame.visible ? flame.worldToLocal(tip).toArray() : null,
        };
      };
      window.reloadHands = () => {
        const reload = cam.getObjectByName("Reload");
        if (!reload?.visible) throw new Error("Missing Classic reload");
        return visibleHands(reload);
      };
      window.startEdition = (id) => {
        document.getElementById(id).click();
        advance();
        game.opening = false;
        game.next = game.nextJump = game.nextRoll = game.trio = 100;
      };
      // Run the simulation between subtitle cues and render each sampled line.
      window.watchUntil = (seconds) => {
        const steps = Math.round((seconds - game.feeding.arrival.time) * 60);
        for (let i = 0; i < steps - 6; i++) game.step(1 / 60);
        advance();
      };
      window.atApples = () =>
        Object.assign(game.p, world(0, 5.35), { yaw: -barn.yaw, pitch: -0.3 });
      window.atTrough = () => {
        const tub = dayTrough;
        Object.assign(game.p, {
          x: tub.x,
          z: tub.z + 2.7,
          yaw: 0,
          pitch: -0.15,
        });
        advance();
      };
      window.atMachine = () => {
        game.slots.drop = { x: -23, z: 0, yaw: 0, tilt: 0.17, age: 1 };
        Object.assign(game.p, {
          x: -23,
          z: 4.5,
          yaw: 0,
          pitch: 0,
          y: 0,
        });
      };
      window.outfits = () => {
        let capes = 0,
          accessories = 0;
        scene.traverseVisible((o) => {
          if (o.name === "Winter headwear") accessories++;
          if (o.name !== "Winter cape") return;
          const hog = o.parent.parent.getObjectByName("hog");
          if (!o.isSkinnedMesh || !hog || o.skeleton !== hog.skeleton)
            throw new Error("Cape is detached from the pig rig");
          capes++;
        });
        return { capes, accessories };
      };
      window.snowVisible = () => {
        let visible = false;
        scene.traverseVisible((o) => {
          // The Classic fair lights also use a points mesh.
          if (o.isPoints && o.name === "Winter snowfall") visible = true;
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
    const lineAt = async (seconds, speaker, text) => {
      await page.evaluate((t) => watchUntil(t), seconds);
      assert.equal(await page.locator("#speaker").textContent(), speaker);
      const subtitle = await page.locator("#dialogue").textContent();
      assert.equal(subtitle.replace(/\s+/g, " "), text);
    };
    await lineAt(
      1.7,
      "Friend",
      "Don’t you think your pigs are getting a little too big?",
    );
    assert(await page.evaluate(() => onFarmRoad()));
    await capture("driver");
    const time = await page.evaluate(() => game.feeding.arrival.time);
    await page.keyboard.press("p");
    await wait(() => rides[0].context.state === "suspended");
    await page.evaluate(() => advance(3));
    assert.equal(await page.evaluate(() => game.feeding.arrival.time), time);
    await page.evaluate(() => document.getElementById("ok").click());
    await wait(() => rides[0].context.state === "running");
    await lineAt(5, "You", "They’re still growing.");
    await capture("passenger");
    await lineAt(7.5, "Friend", "That one’s bigger than my car.");
    await lineAt(10, "You", "That’s the little one.");
    await lineAt(12, "Friend", "And what’s with their faces?");
    await lineAt(14, "You", "What about ’em?");
    await lineAt(16.5, "Friend", "Why do they have human faces?");
    await page.locator("#snapshot").evaluate((image) => image.decode());
    assert(images.has("piglets.png"));
    assert(
      await page.evaluate(
        () =>
          workshop.getObjectByName("Motorcycle")?.visible &&
          !workshop.getObjectByName("Sleigh"),
      ),
    );
    assert(await page.evaluate(() => facingBarn()));
    await capture("faces");
    await lineAt(19, "You", "You know, I never really noticed.");
    await lineAt(22.5, "You", "They’re the sweetest little pigs in the world.");
    assert.equal(await page.evaluate(() => mornings.length), 0);
    assert(await page.evaluate(() => facingBarn()));
    await capture("dropoff");
    await page.evaluate(() => watchUntil(25.2));
    assert.equal(
      await page.locator("#trip-fade").evaluate((el) => el.style.opacity),
      "1",
    );
    await page.evaluate(() => advance(16));
    assert.equal(await page.evaluate(() => snowVisible()), false);
    assert.deepEqual(await page.evaluate(() => outfits()), {
      capes: 0,
      accessories: 0,
    });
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
    assert.deepEqual(
      await page.evaluate(() =>
        Array.from(
          new Set(snores.map((s) => Number(s.playbackRate.value.toFixed(1)))),
        ).sort(),
      ),
      [0.8, 0.9, 1],
    );
    assert.notDeepEqual(await page.evaluate(() => sleepFrames()), sleeping);
    const objective = page.locator("#objective");
    const list = page.locator("#day-list");
    assert(await list.isVisible());
    assert.match(await list.innerText(), /FEED THE PIGS/i);
    assert.equal(await page.evaluate(() => songs.length), 0);
    const controls = page.locator("#control-tip");
    assert(await controls.isVisible());
    await capture("asleep");
    if (mobile) await page.locator("#smoke").tap();
    else await page.keyboard.press("c");
    // Follow the same hand from the closed lid through the strike and first draw.
    const closed = await page.evaluate(() => lighterFrame(2));
    assert(closed.thumb > 0.95 && closed.lid === 0);
    const open = await page.evaluate(() => lighterFrame(3));
    assert(open.lid > 1.5 && open.thumb < 0.1 && open.wheel === 0);
    const strike = await page.evaluate(() => lighterFrame(1));
    assert(strike.arc > 0 && strike.wheel < 0);
    const lit = await page.evaluate(() => lighterFrame(1));
    assert.deepEqual(lit.hands, ["HandLighter"]);
    assert(lit.burning && lit.thumb > 0.9);
    const { tip } = await page.evaluate(() => lighterFrame(3));
    const [x, y, z] = tip;
    assert(Math.hypot(x, z) < 0.008 && y > 0.015 && y < 0.055);
    await capture("lighter");
    await page.evaluate(() => advance(22));
    assert.equal(await page.locator("#smoke").getAttribute("data-lit"), "true");
    await page.evaluate(() => {
      atApples();
      advance();
    });
    const apples = page.locator("#interact");
    assert(await apples.isVisible());
    assert.match(await apples.textContent(), /TAKE APPLES/);
    const hint = await controls.boundingBox();
    assert(hint && hint.y + hint.height < (await apples.boundingBox()).y);
    await capture("apples");
    if (mobile) await apples.tap();
    else await page.keyboard.press("e");
    await page.evaluate(() => {
      Object.assign(game.p, { x: game.bs[1].x, z: 15, yaw: 0, pitch: 0 });
      advance(5);
    });
    assert.equal(await page.evaluate(() => game.feeding.stage), "carry");
    assert.deepEqual(await page.evaluate(() => visibleHands()), [
      "HandBasket",
      "HandL",
    ]);
    assert.equal(await page.locator("#smoke").getAttribute("data-left"), "3");
    assert(await apples.isHidden());
    assert.match(await list.textContent(), /Fill the trough/);
    await capture("carry");
    await page.keyboard.press("p");
    await page.evaluate(() => document.getElementById("how-to-play").click());
    const help = await page.locator("#help-text").innerText();
    assert.match(help, /the wooden trough/);
    await page.keyboard.press("Escape");
    await page.evaluate(() => document.getElementById("ok").click());
    // Neither the drive nor picking up the basket resets the ten-second hint.
    await page.evaluate(() =>
      advance(Math.round((9.3 - game.feeding.farmTime) * 10)),
    );
    assert(await controls.isVisible());
    await page.evaluate(() => advance(8));
    assert(await controls.isHidden());
    assert(await list.isVisible());
    await page.evaluate(() => atTrough());
    assert(await apples.isVisible());
    assert.match(await apples.textContent(), /FEED PIGS/);
    if (mobile) await apples.tap();
    else await page.keyboard.press("e");
    await page.evaluate(() => advance(7));
    assert(await apples.isHidden());
    const cdp = mobile ? await page.context().newCDPSession(page) : null;
    const drag = (type, x, y) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y }],
      });
    const centers = await page.evaluate(() => basketCenters());
    const reach = async (index) => {
      const { x, y } = centers[index];
      if (mobile) await drag("touchStart", x, y);
      else {
        if (await page.evaluate(() => !!document.pointerLockElement)) {
          await page.evaluate(
            ({ x, y }) => {
              const hand = game.feeding.day.placement;
              document.dispatchEvent(
                new MouseEvent("mousemove", {
                  movementX: x - innerWidth / 2 - hand.handX * innerHeight,
                  movementY: y - hand.handY * innerHeight,
                }),
              );
            },
            { x, y },
          );
        } else await page.mouse.move(x, y, { steps: 3 });
        await page.evaluate(() => advance());
        assert.deepEqual(await page.evaluate(() => highlighted()), [index]);
        if (index === 2) await capture("choose-apple");
        await page.mouse.down();
      }
      await page.evaluate(() => advance(6));
      assert.equal(
        await page.evaluate(() => game.feeding.day.placement.grip?.index),
        index,
      );
    };
    const release = async () => {
      if (mobile) await drag("touchEnd");
      else await page.mouse.up();
    };
    assert.deepEqual(await page.evaluate(() => highlighted()), []);
    assert.deepEqual(await page.evaluate(() => visibleHands()), [
      "HandAppleReach",
      "HandBasket",
    ]);
    assert.equal(await page.evaluate(() => appleCurl()), 0);
    await capture("open-hand");
    await reach(0);
    assert.equal(await page.evaluate(() => appleCurl()), 1);
    assert.deepEqual(await page.evaluate(() => visibleHands()), [
      "HandAppleReach",
      "HandBasket",
    ]);
    await page.keyboard.press("p");
    await release();
    const pausedAt = await page.evaluate(() => game.feeding.farmTime);
    await page.evaluate(() => advance(5));
    assert.equal(await page.evaluate(() => game.feeding.farmTime), pausedAt);
    // An embedded preview may not grant pointer lock. Moving the cursor
    // toward the basket before pressing must leave both view and wrist still.
    if (!mobile)
      await page.evaluate(() => {
        document.querySelector("canvas[data-engine]").requestPointerLock = () =>
          Promise.reject(new DOMException("Lock unavailable"));
      });
    await page.evaluate(() => document.getElementById("ok").click());
    const pose = await page.evaluate(() => basketPose());
    const canvas = page.locator("canvas[data-engine]");
    if (!mobile) {
      assert(await page.evaluate(() => !document.pointerLockElement));
      assert.equal(
        await canvas.evaluate((el) => getComputedStyle(el).cursor),
        "none",
      );
    }
    for (const index of [1, 2, 0]) {
      assert.equal(await page.evaluate(() => sleepFrames().length), 3);
      if (!mobile) {
        await page.mouse.move(1040, 105, { steps: 3 });
        await page.evaluate(() => advance());
        assert.deepEqual(await page.evaluate(() => visibleHands()), [
          "HandAppleReach",
          "HandBasket",
        ]);
        assert.deepEqual(await page.evaluate(() => highlighted()), []);
        assert.deepEqual(await page.evaluate(() => basketPose()), pose);
      }
      await reach(index);
      const { x, y } = centers[index];
      if (mobile) await drag("touchMove", x - 65, y - 110);
      else await page.mouse.move(x - 100, y - 142, { steps: 4 });
      await page.evaluate(() => advance(2));
      assert.deepEqual(await page.evaluate(() => basketPose()), pose);
      assert.match(await objective.textContent(), /Release/);
      if (index === 1) await capture("place-apple");
      await release();
      await page.evaluate(() => advance(4));
    }
    assert.deepEqual(
      await page.evaluate(() =>
        game.feeding.day.placement.apples.map((a) => a.index),
      ),
      [1, 2, 0],
    );
    await page.evaluate(() => advance(6));
    if (!mobile) {
      assert.notEqual(
        await page.evaluate(() => getComputedStyle(document.body).cursor),
        "none",
      );
      await canvas.evaluate((el) => delete el.requestPointerLock);
    }
    assert.equal(await page.evaluate(() => sleepFrames().length), 2);
    await page.evaluate(() => advance(15));
    assert(await list.isVisible());
    assert(await page.locator("#day-feed.done").isVisible());
    assert(await apples.isHidden());
    assert.equal(await page.evaluate(() => sleepFrames().length), 0);
    await page.evaluate(() => advance(12));
    await capture("shared-trough");
    assert(await list.isVisible());
    assert(!(await page.evaluate(() => visibleHands())).includes("HandBasket"));
    await page.evaluate(() => {
      for (let i = 0; i < 12 * 60; i++) game.step(1 / 60);
      advance();
    });
    assert.equal(await page.evaluate(() => sleepFrames().length), 3);
    assert.equal(await page.evaluate(() => game.t), 0);
    assert.equal(await page.evaluate(() => game.feeding.stage), "fed");
    assert(await objective.isHidden());
    assert.equal(await page.evaluate(() => songs.length), 0);
    assert(await page.locator("#day-feed").isHidden());
    assert(await page.locator("#day-bike").isVisible());
    await checkChores(page, mobile, drag, capture);
    // Both chores outlast the first cigarette. The wound and healing checks
    // below need a fresh left-hand pose across the ambush.
    await page.evaluate(() => {
      if (game.cigarette?.phase === "toss") advance(12);
      if (!game.cigarette) {
        game.smoke();
        advance(30);
      }
    });
    // Take the second basket on the next morning.
    await page.evaluate(() => {
      atApples();
      if (!game.takeApples()) throw Error("Missing ambush basket");
      Object.assign(game.p, { x: game.bs[1].x, z: 15, yaw: 0, pitch: 0 });
      advance(5);
    });
    assert(await controls.isHidden());
    assert.equal(await objective.innerText(), "FEED THE PIGS");
    // Keep a thumb on the stick across the wake-up, then dodge without a retap.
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
      game.p.z = game.bs[1].z + 8.9;
      advance(3);
    });
    assert.equal(await page.evaluate(() => game.feeding.stage), "wake");
    assert.deepEqual(await page.evaluate(() => sleepFrames()), []);
    assert(await objective.isHidden());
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
    assert(await page.evaluate(() => game.p.x < game.bs[1].x - 3));
    if (mobile) await moveStick("touchEnd");
    else await page.keyboard.up("a");
    await capture("ambush");
    await page.evaluate(() => advance(11));
    assert.equal(await page.evaluate(() => game.p.hp), 100);
    assert(await page.locator("#ammo").isHidden());
    assert.equal(await page.locator("#smoke").isVisible(), mobile);
    assert.equal(await page.locator("#hud[data-clean]").count(), +!mobile);
    await wait(() => songs.length === 4);
    assert.equal(await page.evaluate(() => songs.every((s) => !s.loop)), true);
    const songsLoaded = [...audio].filter((f) => f.startsWith("battle-"));
    assert.equal(songsLoaded.length, 2);
    for (const file of songsLoaded)
      assert(audio.has(file.replace("battle-", "chase-")));
    assert(![...audio].some((file) => file.startsWith("finale-")));
    assert(!audio.has("pig-bells.mp3"));
    assert(!audio.has("violent-night.mp3"));
    await capture("classic");
    assert(await page.locator("#slot-hud").isHidden());
    await page.evaluate(() => {
      game.p.hp = 19;
      game.slots.random = () => 0.1;
      atMachine();
      advance(3);
    });
    assert(await page.locator("#health.critical").isVisible());
    assert.deepEqual(await page.evaluate(() => visibleHands()), [
      "SkeletonL",
      "SkeletonR",
    ]);
    assert(await page.locator("#spin-btn").isEnabled());
    await capture("cabinet");
    if (mobile) await page.locator("#spin-btn").tap();
    else await page.keyboard.press("e");
    await page.evaluate(() => advance(4));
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
      game.p.yaw = 1.2;
      advance(56);
    });
    assert.equal(await page.locator("#slot-result").textContent(), "+40 HP");
    assert.equal(await page.locator("#hp").textContent(), "59");
    assert.deepEqual(await page.evaluate(() => visibleHands()), [
      "HandBottle",
      "HandR",
      "SkeletonBottle",
      "SkeletonR",
      "TendonsBottle",
      "TendonsR",
    ]);
    assert(!(await page.locator("#health.critical").isVisible()));
    await capture("drink");
    await page.evaluate(() => {
      advance(12);
      game.slots.random = () => 0.4;
      atMachine();
      advance();
    });
    await page.keyboard.press("e");
    await page.evaluate(() => {
      game.p.yaw = 1.2;
      advance(52);
    });
    assert(await page.locator("#ammo").isHidden());
    assert(await page.locator("#boost-time").isVisible());
    assert.equal(await page.locator("#boost-time").textContent(), "∞ · 7s");
    await capture("minigun");
    // Reload with the same wounded hand that held the bottle.
    const reloading = await page.evaluate(() => {
      game.slots.remaining = 0.02;
      advance(6);
      game.p.ammo = 5;
      game.input.reload = true;
      advance(9);
      return reloadHands();
    });
    assert.deepEqual(reloading, ["HandL", "SkeletonL", "TendonsL"]);
    await page.evaluate(() => advance(6));
    await wait(() => !!window.snortClip);
    assert.equal(await page.evaluate(() => costumeProbes), 3);
    await page.evaluate(() => {
      game.damage(game.bs[0], 160);
      game.damage(game.bs[2], 160);
      advance(3);
    });
    assert.deepEqual(await page.evaluate(() => snorts), [[1.5, 1.5]]);
    assert.deepEqual(await page.evaluate(() => portraitGlow), [0]);
    assert(
      await page.evaluate(() => document.body.hasAttribute("data-reaction")),
    );
    const frozen = await page.evaluate(() => game.t);
    await page.evaluate(() => advance(13));
    assert.equal(await page.evaluate(() => game.t), frozen);
    assert.deepEqual(await page.evaluate(() => portraitGlow), [0]);
    await page.evaluate(() => advance(1));
    assert(
      !(await page.evaluate(() => document.body.hasAttribute("data-reaction"))),
    );
    assert.equal(await page.evaluate(() => snorts.length), 1);
    assert.deepEqual(await page.evaluate(() => faceGlow()), [0]);
    // Check both scheduled songs before victory cancels late mix loads.
    // Slow renderers can advance the playlist while testing the cabinet.
    await wait(() => finales.length >= 2);
    const finalFiles = [...audio].filter((f) => f.startsWith("finale-"));
    assert(finalFiles.length >= 2);
    for (const file of finalFiles)
      assert(audio.has(file.replace("finale-", "battle-")));
    assert(
      await page.evaluate(() =>
        songs.every((s) => !s.loop && s.buffer.numberOfChannels === 2),
      ),
    );
    await page.evaluate(() => {
      game.damage(game.bs[1], 160);
      advance(1);
    });
    await wait(() => !!window.duelScore);
    assert(
      await page.evaluate(
        () =>
          duelScore.loop &&
          duelScore.loopStart > 13.55 &&
          duelScore.loopEnd > duelScore.loopStart + 12 &&
          duelScore.loopEnd < duelScore.buffer.duration,
      ),
    );
    await page.evaluate(async () => {
      const { finishDraw } = await import("/tests/draw.ts");
      finishDraw(game);
      advance(2);
    });
    assert.equal(await page.evaluate(() => snorts.length), 1);
    assert(await page.evaluate(() => game.outro >= 0.19));
    assert(!audio.has("hryapa-cry.mp3"));
    assert(!images.has("handlebars.png") && !images.has("sleigh.png"));
    const openBarn = async (file) => {
      const request = page.waitForRequest((r) =>
        new URL(r.url()).pathname.endsWith("/" + file),
      );
      await page.evaluate(() => {
        if (game.night) game.phase = "reveal";
        for (let i = 0; i < 60 * 10 && game.phase === "won"; i++)
          game.step(1 / 60);
        advance();
      });
      await request;
    };
    await openBarn("handlebars.png");
    // Sample the real Classic cutscene with the two sides of the print visible
    // in succession. The hand must stay with it through the turn.
    const photoAt = (time) =>
      page.evaluate((t) => {
        window.keepsake = null;
        game.phase = "keep";
        game.keepTime = t - 0.1;
        advance();
        return window.keepsake;
      }, time);
    const looking = await photoAt(1.35);
    assert(looking.visible && looking.front > 0.9);
    assert(
      looking.hands.includes("HandPhoto") && looking.hands.includes("HandTear"),
    );
    const pocket = await photoAt(2.65);
    assert(pocket.visible && pocket.facing < -0.98);
    assert(
      pocket.hands.includes("HandPhoto") && !pocket.hands.includes("HandTear"),
    );
    await capture("photo-pocket");
    const tucked = await photoAt(3.43);
    assert(!tucked.visible);
    assert.deepEqual(tucked.hands, []);
    assert(!images.has("sleigh.png"));
    await page.keyboard.press("p");
    await page.evaluate(() => {
      document.getElementById("back").click();
      advance();
      startEdition("start");
    });
    await wait(() => window.winterClip && songs.some((s) => s.loop));
    // The supporting hand is mirrored from the same Blender grip.
    assert.deepEqual(await page.evaluate(() => visibleHands()), [
      "HandR",
      "HandR",
    ]);
    assert.equal(await page.locator("#hud[data-mounted]").count(), 1);
    if (!mobile) {
      await page.keyboard.press("b");
      await page.evaluate(() => advance());
      const cross = page.locator("#cross span");
      assert(await cross.isVisible());
      assert.equal(
        await cross.evaluate((e) => getComputedStyle(e).opacity),
        "0.9",
      );
      await page.keyboard.press("b");
      await page.evaluate(() => advance());
      assert(await cross.isHidden());
    }
    // Use real controls through both stick thresholds. On desktop Shift
    // alone must leave the sights down until the right button is used.
    if (mobile) {
      await moveStick("touchStart");
      await moveStick("touchMove", 42);
    } else {
      await page.keyboard.down("Shift");
      await page.evaluate(() => advance(3));
      assert.equal(await page.evaluate(() => game.hand.focus), 0);
      await page.keyboard.up("Shift");
      await page.keyboard.down("d");
    }
    await page.evaluate(() => advance(2));
    assert.equal(await page.evaluate(() => game.runner.energy), 1);
    if (mobile) await moveStick("touchMove", 68);
    else await page.keyboard.down("Shift");
    await page.evaluate(() => advance(6));
    assert(
      await page.evaluate(
        () =>
          game.runner.running &&
          game.runner.energy < 0.81 &&
          game.hand.focus === 0 &&
          game.hand.carry.amount > 0.9,
      ),
    );
    if (mobile) {
      await moveStick("touchMove", 54);
      await page.evaluate(() => advance());
      assert(await page.evaluate(() => game.runner.running));
      await moveStick("touchMove", 42);
      await page.evaluate(() => advance());
      assert(!(await page.evaluate(() => game.runner.running)));
      await moveStick("touchEnd");
      await page.locator("#sights").tap();
    } else {
      await page.keyboard.up("d");
      await page.keyboard.up("Shift");
      await page.mouse.move(540, 335);
      await page.mouse.down({ button: "right" });
    }
    for (const id of [1, 2, 3, 4, 5, 0]) {
      if (mobile) await page.locator("#arsenal").tap();
      else await page.keyboard.press("Digit" + (id + 1));
      assert.deepEqual(await page.evaluate(() => aimedWeapon()), [
        id,
        1,
        80,
        true,
        true,
        [0, 2, 3].includes(id) ? 2 : 1,
      ]);
    }
    if (mobile) await page.locator("#sights").tap();
    else await page.mouse.up({ button: "right" });
    assert.equal(await page.evaluate(() => mornings.length), 1);
    assert.equal(await page.evaluate(() => rides.length), 2);
    assert.deepEqual(await page.evaluate(() => sleepFrames()), []);
    assert.equal(await page.evaluate(() => pigsty()), false);
    assert.equal(await page.evaluate(() => snowVisible()), true);
    assert.deepEqual(await page.evaluate(() => outfits()), {
      capes: 3,
      accessories: 3,
    });
    assert.equal(await page.locator("#hp").textContent(), "100");
    assert.deepEqual(await page.evaluate(() => barnCover()), ["Feed crates"]);
    if (!mobile) await page.keyboard.press("e");
    assert(await page.evaluate(() => !game.slots && !game.trySpin()));
    assert.equal(await page.locator("#wallet, #coins").count(), 0);
    for (const id of ["spin-btn", "slot-hud", "boost-time", "shield"])
      assert(await page.locator("#" + id).isHidden());
    await page.evaluate(() => game.damage(game.bs[1], 160));
    await wait(() =>
      songs.some((s) => s.loop && s.loopStart === 16 && s.loopEnd === 32),
    );
    assert.equal(
      await page.evaluate(() => snorts.length),
      1,
      "Classic reaction leaked into Winter",
    );
    await openBarn("sleigh.png");
    assert(
      await page.evaluate(
        () =>
          workshop.getObjectByName("Sleigh")?.visible &&
          !workshop.getObjectByName("Motorcycle").visible,
      ),
    );
    assert.deepEqual(errors, []);
    console.log(
      mobile ? "Touch" : "Desktop",
      "Classic, slots, pause, healing, minigun and Winter restart passed",
    );
    await page.close();
  }
} finally {
  await browser.close();
}
