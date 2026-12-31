import { sleepCycle } from "../farm/intro/feeding";
import type { Arrival } from "../farm/intro/arrival";
import type { Game } from "../farm/sim";
import { barn, distance, local } from "../farm/yard";
import { smoothStep } from "../shared/math";

const morning = new URL("../assets/audio/feeding.mp3", import.meta.url);
const snore = new URL("../assets/audio/snore.mp3", import.meta.url);
const drive = new URL("../assets/audio/arrival.mp3", import.meta.url);

function barnGain(p: Game["p"]) {
  const { x, z } = local(p);
  const shelter =
    Math.abs(x) < barn.w && z > -barn.h ? smoothStep((barn.h - z) / 2) : 0;
  return 1 - 0.8 * shelter;
}

export function feedingAudio(ctx: AudioContext, output: AudioNode, game: Game) {
  const mix = ctx.createGain();
  mix.connect(output);
  const playing = new Set<AudioBufferSourceNode>();
  let closed = false;
  let breath: AudioBuffer | undefined;
  let theme: AudioBuffer | undefined;
  let road: AudioBufferSourceNode | undefined;
  let interior: AudioBuffer | undefined;
  let driving: Arrival | undefined;
  const farm = ctx.createGain();
  farm.connect(mix);
  const snores = game.bs.map(() => {
    const stereo = ctx.createStereoPanner();
    stereo.connect(farm);
    return {
      stereo,
      last: -Infinity,
      gain: undefined as AudioParam | undefined,
      volume: 0,
      pan: 0,
    };
  });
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
    update(state: Game) {
      const { feeding, bs, p, overnight } = state;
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
      if (trip || overnight !== undefined || !feeding || !breath) return;
      const room = barnGain(p);
      const rightX = Math.cos(p.yaw),
        rightZ = Math.sin(p.yaw);
      for (const pig of bs) {
        const voice = snores[pig.i];
        const awake = feeding.day?.awake(pig.i);
        // Keep full volume at the 4.8 m collision boundary of a sleeping pig.
        const range = Math.max(0, distance(p, pig) - 5) / 6;
        const volume = awake ? 0 : (1.95 * room) / (1 + range ** 2.4);
        const side = (pig.x - p.x) * rightX + (pig.z - p.z) * rightZ;
        const pan = 0.84 * Math.tanh(side / 7);
        if (pan !== voice.pan) {
          voice.stereo.pan.setTargetAtTime(pan, ctx.currentTime, 0.045);
          voice.pan = pan;
        }
        if (volume !== voice.volume) {
          voice.gain?.setTargetAtTime(volume, ctx.currentTime, 0.065);
          voice.volume = volume;
        }
        // Each pig inhales on its own animation clock, including overlapping breaths.
        if (
          awake ||
          feeding.time - voice.last < 2.45 ||
          sleepCycle(pig.i, feeding.time) > 0.07
        )
          continue;
        const { node, gain } = source(breath, volume, voice.stereo);
        voice.gain = gain;
        voice.last = feeding.time;
        node.playbackRate.value = 0.8 + pig.i * 0.1;
        node.start();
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
