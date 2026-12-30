import assert from "node:assert/strict";
import { webkit } from "playwright";
import { silenceOutput } from "../../scripts/silent-audio.mjs";

const browser = await webkit.launch();
try {
  const page = await browser.newPage({ viewport: { width: 844, height: 475 } });
  await page.addInitScript(silenceOutput);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text().slice(-200));
  });
  page.setDefaultTimeout(90000);
  await page.addInitScript(() => {
    let time;
    const pending = new Map();
    let id = 0;
    window.requestAnimationFrame = (f) => {
      pending.set(++id, f);
      return id;
    };
    window.cancelAnimationFrame = (i) => pending.delete(i);
    window.advance = () => {
      time = Math.max(time ?? 0, performance.now()) + 180;
      const frame = Array.from(pending.values());
      pending.clear();
      for (const f of frame) f(time);
    };
  });
  await page.goto(process.env.GAME_URL || "http://127.0.0.1:5173/");
  await page.waitForFunction(
    () => document.body.style.visibility !== "hidden",
    null,
    { polling: 100 },
  );
  assert(await page.locator("#next-level").isHidden());
  // Place the player at the bike after the barn reveal, then use the real
  // interaction, departure, stats screen and continue handler.
  const path = await page.evaluate(async () => {
    const { Game } = await import("/src/farm/sim.ts");
    const { barn, world } = await import("/src/farm/yard.ts");
    const step = Game.prototype.step;
    let game;
    Game.prototype.step = function (dt) {
      game = this;
      return step.call(this, dt);
    };
    const next = document.getElementById("next-level");
    next.click();
    const gated = !document.querySelector("#cup");
    document.getElementById("classic").click();
    advance();
    game.feeding = null;
    game.phase = "explore";
    Object.assign(game.p, world(0, 2.2), { yaw: -barn.yaw, y: 0 });
    document.getElementById("interact").click();
    const departed = game.phase === "ride" && next.hidden;
    for (let i = 0; i < 542; i++) game.step(1 / 60);
    advance();
    const complete = game.phase === "complete" && !next.hidden;
    return { gated, departed, complete };
  });
  assert.deepEqual(path, { gated: true, departed: true, complete: true });
  await page.locator("#next-level").click({ force: true });
  await page.waitForFunction(
    () => {
      const hud = document.querySelector("#cup > div")?.shadowRoot;
      return hud?.getElementById("grid") && !hud.getElementById("loading");
    },
    null,
    { polling: 100 },
  );
  const result = await page.evaluate(async () => {
    const root = document.querySelector("#cup > div").shadowRoot;
    const decode = AudioContext.prototype.decodeAudioData;
    let decoded = false;
    AudioContext.prototype.decodeAudioData = async function (data) {
      const buffer = await decode.call(this, data);
      if (buffer.duration > 210) decoded = true;
      return buffer;
    };
    const start = AudioBufferSourceNode.prototype.start;
    const stop = AudioBufferSourceNode.prototype.stop;
    let songs = 0,
      stops = 0;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop && this.buffer.duration > 210) songs++;
      return start.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      if (this.loop && this.buffer.duration > 210) stops++;
      return stop.apply(this, args);
    };
    const { Race } = await import("/src/ride/race.ts");
    const { finish, length, line } = await import("/src/ride/circuit.ts");
    const orig = Race.prototype.tick;
    let r;
    Race.prototype.tick = function (...args) {
      r = this;
      orig.apply(this, args);
    };
    const key = (code, down = true) =>
      window.dispatchEvent(
        new KeyboardEvent(down ? "keydown" : "keyup", { code }),
      );
    const text = (sel) => root.querySelector(sel).textContent;
    const frame = () => window.advance();
    frame();
    const grid = !root.querySelector("#grid").hidden && r.distance === 0;
    key("KeyW");
    frame();
    const count = text("#lights");
    // Let the real decoder finish while the simulated clock is held at red.
    for (let i = 0; !decoded && i < 200; i++)
      await new Promise((resolve) => setTimeout(resolve, 50));
    frame();
    const quiet = decoded && songs === 0;
    const gas = {
      gas: true,
      brake: false,
      left: false,
      right: false,
      smoke: false,
    };
    for (let i = 0; i < 180; i++) r.tick(gas, () => {});
    frame();
    const music = root.getElementById("music");
    key("KeyM");
    const muted = music.getAttribute("aria-pressed") === "false";
    music.click();
    const restored = music.getAttribute("aria-pressed") === "true";
    key("KeyC");
    key("Space");
    frame();
    const hands = !!r.cigarette && r.brawl.swing < 0.4;
    key("Escape");
    const before = r.time;
    frame();
    const pause = before === r.time;
    key("Escape");
    key("KeyW");
    key("KeyD");
    frame();
    const steer = r.steering > 0;
    key("KeyD", false);
    r.distance = 70;
    r.side = -5.12;
    r.steering = -1;
    r.speed = 34;
    key("KeyA");
    frame();
    key("KeyA", false);
    const fall = !!r.spill && text("#status") === "WIPEOUT";
    const age = r.spill.age;
    key("Escape");
    frame();
    const pausedFall = r.spill.age === age;
    key("Escape");
    key("KeyW");
    for (let i = 0; i < 118; i++) r.tick(gas, () => {});
    frame();
    for (let i = 0; i < 90; i++) r.tick(gas, () => {});
    frame();
    const back = !r.spill && r.immune > 0 && !!r.cigarette;
    r.distance = line + length - 0.24;
    r.speed = 31;
    r.side = 0;
    frame();
    const lap = text("#lap");
    r.distance = finish - 0.31;
    frame();
    const victory = text("#outcome");
    const list = root.querySelectorAll("#standings li").length;
    key("KeyW", false);
    key("KeyR");
    frame();
    const retry =
      !root.querySelector("#grid").hidden &&
      r.time === 0 &&
      !r.cigarette &&
      !r.spill &&
      !r.finishAt;
    return {
      grid,
      quiet,
      songs,
      stops,
      muted,
      restored,
      count,
      hands,
      pause,
      steer,
      fall,
      pausedFall,
      back,
      lap,
      victory,
      list,
      retry,
    };
  });
  assert.deepEqual(result, {
    grid: true,
    quiet: true,
    songs: 1,
    stops: 1,
    muted: true,
    restored: true,
    count: "3",
    hands: true,
    pause: true,
    steer: true,
    fall: true,
    pausedFall: true,
    back: true,
    lap: "LAP 2/2",
    victory: "VICTORY",
    list: 4,
    retry: true,
  });
  await page.keyboard.press("Escape");
  await page.locator("#cup #leave").click({ force: true });
  await page.waitForFunction(
    () => document.body.dataset.state === "menu",
    null,
    { polling: 100 },
  );
  assert(await page.locator("#next-level").isHidden());
  assert.equal(await page.locator("#cup").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Classic exit, cup grid, countdown, soundtrack, both hands, pause, steering, remount, lap, finish and restart passed",
  );
} finally {
  await browser.close();
}
