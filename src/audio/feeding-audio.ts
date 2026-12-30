import { sleepCycle } from "../farm/intro/feeding";
import type { Arrival } from "../farm/intro/arrival";
import type { Boss } from "../farm/actors";
import type { Game } from "../farm/sim";
import { barn, distance, local, type Pt } from "../farm/yard";
import { smoothStep } from "../shared/math";

const morning = new URL("../assets/audio/feeding.mp3", import.meta.url);
const snore = new URL("../assets/audio/snore.mp3", import.meta.url);
const drive = new URL("../assets/audio/arrival.mp3", import.meta.url);

function snoreVolume(listener: Pt, pig: Pt) {
  // The player can get within 4.8 m of a sleeping pig's centre.
  const range = Math.max(0, distance(listener, pig) - 5) / 6;
  const { x, z } = local(listener);
  const shelter =
    Math.abs(x) < barn.w && z > -barn.h ? smoothStep((barn.h - z) / 2) : 0;
  return (0.8 * (1 - 0.75 * shelter)) / (1 + range * range);
}

export function feedingAudio(ctx: AudioContext, output: AudioNode, game: Game) {
  const mix = ctx.createGain();
  mix.connect(output);
  const playing = new Set<AudioBufferSourceNode>();
  const snores = new Map<
    AudioBufferSourceNode,
    { pig: Boss; gain: AudioParam; volume: number }
  >();
  let closed = false;
  let breath: AudioBuffer | undefined;
  let last = -Infinity;
  let theme: AudioBuffer | undefined;
  let road: AudioBufferSourceNode | undefined;
  let interior: AudioBuffer | undefined;
  let driving: Arrival | undefined;
  const farm = ctx.createGain();
  farm.connect(mix);
  let muted = false;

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

  function source(buffer: AudioBuffer, gain: number, bus: AudioNode = farm) {
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    const level = ctx.createGain();
    level.gain.value = gain;
    node.connect(level).connect(bus);
    playing.add(node);
    node.onended = () => {
      if (road === node) road = undefined;
      snores.delete(node);
      playing.delete(node);
      node.disconnect();
      level.disconnect();
      if (closed && !playing.size) mix.disconnect();
    };
    return { node, gain: level.gain };
  }

  function startCar(trip?: Arrival) {
    if (!trip?.inCar || !interior || trip === driving) return;
    driving = trip;
    road = source(interior, 1, mix).node;
    road.start(0, trip.audioOffset + trip.time);
  }
  if (game.feeding?.arrival)
    void load(drive, (clip) => {
      interior = clip;
      startCar(game.feeding?.arrival);
    });
  void load(morning, (clip) => (theme = clip));
  void load(snore, (clip) => (breath = clip));

  return {
    update({ feeding, bs, p, overnight }: Game) {
      const trip = feeding?.arrival;
      const inCar = !!trip?.inCar;
      const quiet = inCar || overnight !== undefined;
      if (quiet !== muted) {
        muted = quiet;
        farm.gain.setTargetAtTime(quiet ? 0 : 1, ctx.currentTime, 0.12);
      }
      if (inCar) {
        startCar(trip);
        return;
      }
      if (road && driving?.skipped) {
        road.stop();
        road = undefined;
      }
      if (theme) {
        const music = source(theme, 0.46).node;
        music.loop = true;
        music.start();
        theme = undefined;
      }
      if (trip || overnight !== undefined || !feeding) return;
      for (const voice of snores.values()) {
        const volume = feeding.day?.awake(voice.pig.i)
          ? 0
          : snoreVolume(p, voice.pig);
        if (volume === voice.volume) continue;
        voice.gain.setTargetAtTime(volume, ctx.currentTime, 0.065);
        voice.volume = volume;
      }
      if (!breath || feeding.time - last < 2.45) return;
      // One audible snore at a time, starting as a pig draws breath.
      for (const pig of bs) {
        if (feeding.day?.awake(pig.i)) continue;
        if (sleepCycle(pig.i, feeding.time) > 0.07) continue;
        const volume = snoreVolume(p, pig);
        const { node, gain } = source(breath, volume);
        snores.set(node, { pig, gain, volume });
        node.playbackRate.value = 0.8 + pig.i * 0.1;
        node.start();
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
