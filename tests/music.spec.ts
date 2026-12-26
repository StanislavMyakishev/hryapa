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
    createChannelSplitter: () => new Node(),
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

test("chase channels follow the selected song and rapid kills preserve the fade", async () => {
  const { music, live, ctx } = setup();
  music.play("classic");
  await settle();
  const [song, queued] = live("battle-");
  const chase = live("chase-").find(
    (s) => s.buffer.name === song.buffer.name.replace("battle-", "chase-"),
  )!;
  expect(chase.at - chase.offset).toBe(song.at);
  const [left, right] = chase.outputs[0].outputs;
  const gains = [song.outputs[0], left, right];
  const target = () => gains.map((g) => g.automation.at(-1)?.value);
  expect(target()).toEqual([1, 0, 0]);
  ctx.currentTime = 3.2;
  music.setStage(1);
  expect(target()).toEqual([0.925, 0.265, 0]);
  const [, start, end] = left.automation;
  expect(start.time).toBeGreaterThan(ctx.currentTime);
  const bpm = song.buffer.name.includes("dub")
    ? 168
    : song.buffer.name.includes("jungle")
      ? 174
      : 176;
  expect(end.time - start.time).toBeCloseTo(180 / bpm, 6);
  ctx.currentTime = (start.time + end.time) / 2;
  music.setStage(2);
  expect(left.automation[0].value).toBeCloseTo(0.1325, 6);
  expect(target()).toEqual([0.851, 0, 0.265]);
  expect(queued.outputs[0].automation.at(-1)?.value).toBe(0.851);
  music.setStage(3);
  expect(target()).toEqual([0, 0, 0]);
});

test("discard late loads and play the original track when chase is not stereo", async () => {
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
    expect(node.outputs[0].gain.value).toBe(1);
    expect(node.outputs[0].automation).toEqual([]);
  }
});
