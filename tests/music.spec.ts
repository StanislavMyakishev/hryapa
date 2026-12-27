import { test, expect } from "@playwright/test";
import { BattleMusic } from "../src/music";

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
    linearRampToValueAtTime: (value: number, time: number) =>
      this.automation.push({ value, time }),
  };
}

class Source extends Node {
  buffer!: { name: string; duration: number };
  loop = false;
  stopped = false;
  at = 0;
  offset = 0;
  onended?: () => void;
  start(at = 0, offset = 0) {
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
      duration: 44,
      numberOfChannels: channels,
      name: new TextDecoder().decode(data),
    }),
    createGain: () => new Node(),
    createWaveShaper: () => new Node(),
    createBiquadFilter: () =>
      Object.assign(new Node(), { frequency: { value: 0 } }),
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
