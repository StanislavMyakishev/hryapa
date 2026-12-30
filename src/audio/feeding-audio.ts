import { sleepCycle } from "../farm/intro/feeding";
import type { Game } from "../farm/sim";

const morning = new URL("../assets/audio/feeding.mp3", import.meta.url);
const snore = new URL("../assets/audio/snore.mp3", import.meta.url);
const drive = new URL("../assets/audio/arrival.mp3", import.meta.url);

export function feedingAudio(ctx: AudioContext, output: AudioNode, game: Game) {
  const mix = ctx.createGain();
  mix.connect(output);
  const playing = new Set<AudioBufferSourceNode>();
  let closed = false;
  let breath: AudioBuffer | undefined;
  let last = -Infinity;
  let theme: AudioBuffer | undefined;
  let road: AudioBufferSourceNode | undefined;
  const trip = game.feeding?.arrival;

  async function load(url: URL, ready: (data: AudioBuffer) => void) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Audio HTTP " + response.status);
      const data = await ctx.decodeAudioData(await response.arrayBuffer());
      if (!closed) ready(data);
    } catch (error) {
      if (!closed) console.warn("Feeding audio unavailable", error);
    }
  }

  function source(buffer: AudioBuffer, gain: number) {
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    const level = ctx.createGain();
    level.gain.value = gain;
    node.connect(level).connect(mix);
    playing.add(node);
    node.onended = () => {
      if (road === node) road = undefined;
      playing.delete(node);
      node.disconnect();
      level.disconnect();
      if (closed && !playing.size) mix.disconnect();
    };
    return node;
  }

  if (trip)
    void load(drive, (clip) => {
      if (!trip.inCar) return;
      road = source(clip, 1);
      road.start(0, trip.time);
    });
  void load(morning, (clip) => (theme = clip));
  void load(snore, (clip) => (breath = clip));

  return {
    update({ feeding, bs, p }: Game) {
      if (trip?.inCar) return;
      if (road && trip?.skipped) {
        road.stop();
        road = undefined;
      }
      if (theme) {
        const music = source(theme, 0.46);
        music.loop = true;
        music.start();
        theme = undefined;
      }
      if (feeding?.arrival) return;
      if (!breath || !feeding || feeding.time - last < 2.45) return;
      // One audible snore at a time, starting as a pig draws breath.
      for (const pig of bs) {
        if (feeding.day?.awake(pig.i)) continue;
        if (sleepCycle(pig.i, feeding.time) > 0.07) continue;
        const distance = Math.hypot(pig.x - p.x, pig.z - p.z);
        const sound = source(breath, 0.95 / (1 + distance / 21));
        sound.playbackRate.value = 0.8 + pig.i * 0.1;
        sound.start();
        last = feeding.time;
        break;
      }
    },
    stop() {
      closed = true;
      mix.gain.setTargetAtTime(0, ctx.currentTime, 0.025);
      for (const node of playing) node.stop(ctx.currentTime + 0.14);
      if (!playing.size) mix.disconnect();
    },
  };
}
