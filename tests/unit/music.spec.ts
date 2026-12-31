import { test, expect } from "@playwright/test";
import { BattleMusic } from "../../src/audio/music";
import { feedingAudio } from "../../src/audio/feeding-audio";
import { Game } from "../../src/farm/sim";
import { appleSpot, barn, distance, world, type Pt } from "../../src/farm/yard";

const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
const fetchAudio = globalThis.fetch;
test.beforeEach(() => {
  globalThis.fetch = async (url) => new Response(String(url).split("/").pop());
});
test.afterEach(() => {
  globalThis.fetch = fetchAudio;
});

// Capture Web Audio scheduling against a controllable clock, without waiting
// for full tracks to play. Each decoded buffer carries its filename.
class Node {
  outputs: Node[] = [];
  connect(other: Node, channel = 0) {
    this.outputs[channel] = other;
    return other;
  }
  disconnect() {
    this.outputs = [];
  }
  automation: { value: number; time: number }[] = [];
  gain = {
    value: 1,
    cancelScheduledValues: () => {
      this.automation = [];
    },
    setValueAtTime: (value: number, time: number) =>
      this.automation.push({ value, time }),
    setTargetAtTime: (value: number, time: number) =>
      this.automation.push({ value, time }),
    linearRampToValueAtTime: (value: number, time: number) =>
      this.automation.push({ value, time }),
  };
}

class Source extends Node {
  playbackRate = { value: 1 };
  buffer!: { name: string; duration: number };
  loop = false;
  loopStart = 0;
  loopEnd = 0;
  duration?: number;
  stopped = false;
  at = 0;
  offset = 0;
  onended?: () => void;
  start(at = 0, offset = 0, duration?: number) {
    this.duration = duration;
    this.at = at;
    this.offset = offset;
  }
  stop() {
    this.stopped = true;
  }
}

function setup(channels = 2) {
  const sources: Source[] = [];
  const ctx = {
    currentTime: 0,
    decodeAudioData: async (data: ArrayBuffer) => ({
      duration: new TextDecoder().decode(data) === "pig-bells.mp3" ? 70.2 : 44,
      numberOfChannels: channels,
      name: new TextDecoder().decode(data),
    }),
    createStereoPanner: () => {
      const node = new Node();
      return Object.assign(node, { pan: node.gain });
    },
    createGain: () => new Node(),
    createBufferSource: () => {
      const node = new Source();
      sources.push(node);
      return node;
    },
  };
  const music = new BattleMusic(
    ctx as unknown as AudioContext,
    new Node() as unknown as AudioNode,
  );
  const live = (prefix = "") =>
    sources.filter((s) => !s.stopped && s.buffer.name.startsWith(prefix));
  return { ctx, music, live };
}

test("winter loops once, replays immediately and releases its buffer in the menu", async () => {
  const { music, live } = setup();
  music.play("winter");
  music.play("winter");
  await settle();
  const [loop] = live();
  expect(loop.buffer.name).toBe("pig-bells.mp3");
  expect(loop.loop).toBe(true);
  expect([loop.loopStart, loop.loopEnd]).toEqual([0, 16]);
  music.stop(false);
  expect(live()).toHaveLength(0);
  music.play("winter");
  expect(live()[0].buffer).toBe(loop.buffer);
  music.stop(true);
  music.play("winter");
  expect(live()).toHaveLength(0);
  await settle();
  expect(live()[0].buffer).not.toBe(loop.buffer);
});

test("Winter kills preserve the downbeat and the boss has a separate loop", async () => {
  const { ctx, music, live } = setup();
  ctx.currentTime = 3;
  music.play("winter");
  await settle();
  const [first] = live();
  ctx.currentTime += 32.75;
  music.play("winter", "duo");
  expect(live()).toHaveLength(1);
  const [duo] = live();
  expect(duo.buffer).toBe(first.buffer);
  expect([duo.loopStart, duo.loopEnd, duo.offset]).toEqual([16, 32, 16.75]);
  ctx.currentTime += 0.01;
  music.play("winter", "solo");
  const [solo] = live();
  expect([solo.loopStart, solo.loopEnd]).toEqual([32, 48]);
  expect(solo.offset).toBeCloseTo(32.76);
  expect(duo.stopped).toBe(true);
  music.play("winter", "quiet");
  const [intro] = live();
  expect(intro.loop).toBe(false);
  expect(intro.offset).toBe(48);
  expect(intro.duration).toBeCloseTo(4.2);
  ctx.currentTime += 2;
  music.play("winter", "quiet", 2);
  expect(live()).toEqual([intro]);
  ctx.currentTime += 2.2;
  music.play("winter", "santa");
  const [boss] = live();
  expect(boss.loop).toBe(true);
  expect([boss.loopStart, boss.loopEnd, boss.offset]).toEqual([
    52.2, 68.2, 52.2,
  ]);
  ctx.currentTime += 21;
  music.play("winter", "santa");
  expect(live()).toEqual([boss]);
  music.play("winter", "won");
  const [ending] = live();
  expect(ending.loop).toBe(false);
  expect(ending.offset).toBe(68.2);
  expect(ending.duration).toBeCloseTo(2);
  music.stop(false);
  music.play("winter");
  expect(live()).toHaveLength(1);
  expect(live()[0].offset).toBe(0);
});

test("Winter joins the current scene after a slow decode and skips expired cues", async () => {
  const { ctx, music, live } = setup();
  music.play("winter");
  music.play("winter", "duo");
  music.play("winter", "quiet", 1.5);
  ctx.currentTime = 0.25;
  await settle();
  expect(live()).toHaveLength(1);
  expect(live()[0].offset).toBeCloseTo(49.75);
  expect(live()[0].duration).toBeCloseTo(2.45);
  music.stop(true);
  music.play("winter", "quiet");
  music.play("winter", "santa");
  await settle();
  expect(live()).toHaveLength(1);
  expect(live()[0].offset).toBe(52.2);
  music.stop(true);
  music.play("winter", "won");
  ctx.currentTime += 3;
  await settle();
  expect(live()).toHaveLength(0);
});

test("classic shuffles in threes, preloads without gaps and reuses the next song on replay", async () => {
  const { music, live, ctx } = setup();
  music.play("classic");
  const played: string[] = [];
  for (let i = 0; i < 18; i++) {
    await settle();
    const [current, next] = live("battle-");
    expect(next.at).toBe(current.at + current.buffer.duration);
    expect(next.buffer.name).not.toBe(current.buffer.name);
    played.push(current.buffer.name);
    ctx.currentTime = current.at + current.buffer.duration;
    current.onended!();
  }
  for (let i = 0; i < played.length; i += 3)
    expect(new Set(played.slice(i, i + 3)).size).toBe(3);
  await settle();
  const queued = live("battle-")[1].buffer;
  music.stop(false);
  expect(live()).toHaveLength(0);
  music.play("classic");
  await settle();
  expect(live("battle-")[0].buffer).toBe(queued);
});

function matchingMix(sources: Source[], song: Source, name: string) {
  return sources.find(
    (s) => s.buffer.name === song.buffer.name.replace("battle-", name + "-"),
  )!;
}

function target(s: Source) {
  const gain = s.outputs[0];
  return gain.automation.at(-1)?.value ?? gain.gain.value;
}

test("A snore follows its sleeping pig and fades into the barn without ducking the music", async () => {
  const { ctx, live } = setup();
  const game = new Game("classic");
  game.beginFeeding("day-one");
  const visit = game.feeding!;
  visit.arrival = undefined;
  visit.time = 1; // The pig closest to the barn inhales.
  const pig = game.bs[2];
  const audio = feedingAudio(
    ctx as unknown as AudioContext,
    new Node() as unknown as AudioNode,
    game,
  );
  await settle();
  const listen = (at: Pt) => {
    Object.assign(game.p, at);
    ctx.currentTime += 0.1;
    audio.update(game);
    return target(live("snore.mp3")[0]);
  };
  const outside = (d: number) => ({ x: pig.x, z: pig.z + d });
  const near = listen(outside(5));
  const [music] = live("feeding.mp3");
  const mix = target(music);
  expect(near).toBeGreaterThan(1.8);
  expect(listen(outside(12))).toBeLessThan(near / 2);
  const threshold = world(0, barn.h - 0.01);
  const openAir = listen(outside(distance(threshold, pig)));
  expect(listen(threshold)).toBeCloseTo(openAir, 3);
  const yard = listen(outside(distance(appleSpot, pig)));
  expect(listen(appleSpot)).toBeLessThan(yard / 3);
  expect(listen(world(2.4, 1))).toBeLessThan(near / 10);
  expect(listen(outside(5))).toBeCloseTo(near);
  visit.day!.ages[pig.i] = 1;
  expect(listen(outside(5))).toBe(0);
  expect(live("snore.mp3")).toHaveLength(1);
  expect(target(music)).toBe(mix);
  audio.stop();
});

test("All three sleeping pigs can overlap and change sides as the player turns", async () => {
  const { ctx, live } = setup();
  const game = new Game("classic");
  game.beginFeeding();
  Object.assign(game.p, { x: game.bs[1].x, z: 5, yaw: 0 });
  const audio = feedingAudio(
    ctx as unknown as AudioContext,
    new Node() as unknown as AudioNode,
    game,
  );
  await settle();
  for (let i = 0; i < 144; i++) {
    ctx.currentTime = game.feeding!.time = i / 60;
    audio.update(game);
  }
  const clips = live("snore.mp3");
  expect(clips.map((s) => s.playbackRate.value)).toEqual([0.8, 1, 0.9]);
  const [left, right, middle] = clips;
  const pan = (s: Source) =>
    s.outputs[0].outputs[0].automation.at(-1)?.value ?? 0;
  expect(pan(left)).toBeLessThan(-0.5);
  expect(pan(right)).toBeGreaterThan(0.5);
  expect(pan(middle)).toBe(0);
  expect(target(middle)).toBeGreaterThan(target(left));
  expect(target(right)).toBeGreaterThan(1);
  game.p.yaw = Math.PI;
  audio.update(game);
  expect(pan(left)).toBeGreaterThan(0.5);
  expect(pan(right)).toBeLessThan(-0.5);
  audio.stop();
  expect(live("snore.mp3")).toHaveLength(0);
});

test("stereo mixes stay aligned across rapid kills and the next song", async () => {
  const { music, live, ctx } = setup();
  music.play("classic");
  await settle();
  const [song, queued] = live("battle-");
  const chase = matchingMix(live(), song, "chase");
  expect(chase.at - chase.offset).toBe(song.at);
  expect(live("finale-")).toHaveLength(0);
  const volume = target(song);
  expect(volume).toBeGreaterThan(0);
  expect(target(chase)).toBe(0);
  ctx.currentTime = 3.2;
  music.setStage(1);
  await settle();
  const finale = matchingMix(live(), song, "finale");
  expect(finale.at - finale.offset).toBeCloseTo(song.at, 6);
  const mixes = [song, chase, finale];
  expect(mixes.map(target)).toEqual([0, volume, 0]);
  const [, start, end] = chase.outputs[0].automation;
  expect(start.time).toBeGreaterThan(ctx.currentTime);
  const bpm = song.buffer.name.includes("dub")
    ? 168
    : song.buffer.name.includes("jungle")
      ? 174
      : 176;
  const beat = 60 / bpm;
  expect(start.time / beat).toBeCloseTo(Math.round(start.time / beat), 6);
  expect(end.time - start.time).toBeCloseTo(3 * beat, 6);
  ctx.currentTime = (start.time + end.time) / 2;
  music.setStage(2);
  for (const mix of [song, chase])
    expect(mix.outputs[0].automation[0].value).toBeCloseTo(volume / 2, 6);
  expect(mixes.map(target)).toEqual([0, 0, volume]);
  const nextFinale = matchingMix(live(), queued, "finale");
  expect(nextFinale.at).toBe(queued.at);
  expect(target(nextFinale)).toBe(volume);
  expect(target(queued)).toBe(0);
  music.setStage(3);
  expect(live().map(target)).toEqual([0, 0, 0, 0, 0, 0]);
  const [, fadeStart, fadeEnd] = finale.outputs[0].automation;
  expect(fadeEnd.time - fadeStart.time).toBeCloseTo(4 * beat, 6);
  ctx.currentTime = queued.at;
  song.onended!();
  await settle();
  expect(live().every((s) => target(s) === 0)).toBe(true);
  music.stop(true);
  expect(live()).toHaveLength(0);
});

test("a double kill keeps the chase audible until the finale arrives", async () => {
  const { music, live, ctx } = setup();
  music.play("classic");
  await settle();
  const [song] = live("battle-");
  const chase = matchingMix(live(), song, "chase");
  const volume = target(song);
  ctx.currentTime = 2;
  music.setStage(2);
  expect(target(chase)).toBe(volume);
  ctx.currentTime = 8;
  await settle();
  const finale = matchingMix(live(), song, "finale");
  expect(finale.at).toBeGreaterThanOrEqual(ctx.currentTime);
  expect(finale.at - finale.offset).toBeCloseTo(song.at, 6);
  expect([song, chase, finale].map(target)).toEqual([0, 0, volume]);
});

test("a late finale cannot restart combat after victory or a menu exit", async () => {
  for (const menu of [false, true]) {
    const { music, live } = setup();
    music.play("classic");
    await settle();
    music.setStage(1);
    if (menu) music.stop(true);
    else music.setStage(3);
    await settle();
    expect(live("finale-")).toHaveLength(0);
    expect(live()).toHaveLength(menu ? 0 : 4);
    expect(live().every((s) => target(s) === 0)).toBe(true);
  }
});

test("discard late loads and keep the opening mix if alternates are mono", async () => {
  const { music, live } = setup(1);
  music.play("winter");
  music.stop(true);
  music.play("classic");
  await settle();
  music.setStage(2);
  music.play("classic");
  await settle();
  expect(live()).toHaveLength(2);
  for (const node of live()) {
    expect(node.buffer.name).toMatch(/^battle-/);
    expect(node.outputs[0].gain.value).toBeGreaterThan(0);
    expect(node.outputs[0].automation).toEqual([]);
  }
});
