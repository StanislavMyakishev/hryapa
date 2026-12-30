import { rideAudio } from "../audio/ride-audio";
import type { Ride } from "./course";

export function motor(ride: Ride, muted = false) {
  const ctx = new AudioContext(),
    master = ctx.createGain();
  master.gain.value = 0.46;
  master.connect(ctx.destination);
  const effects = ctx.createGain();
  effects.gain.value = muted ? 0 : 1;
  effects.connect(master);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const pcm = noise.getChannelData(0);
  for (let i = 0; i < pcm.length; i++) pcm[i] = Math.random() * 2 - 1;
  const revs = ctx.createGain();
  revs.connect(effects);
  const engine = rideAudio(ctx, revs, noise, "classic", ride, () => {}, true);
  let grunt: AudioBuffer | undefined;
  const loadGrunt = fetch(new URL("../assets/audio/hog.mp3", import.meta.url))
    .then((r) => r.arrayBuffer())
    .then((raw) => ctx.decodeAudioData(raw))
    .then((decoded) => (grunt = decoded))
    .catch(() => undefined);
  function blow(hit: boolean) {
    const t = ctx.currentTime;
    const source = ctx.createBufferSource(),
      amp = ctx.createGain(),
      filter = ctx.createBiquadFilter();
    source.buffer = noise;
    filter.type = hit ? "highpass" : "bandpass";
    filter.frequency.setValueAtTime(hit ? 530 : 470, t);
    filter.frequency.exponentialRampToValueAtTime(hit ? 150 : 2300, t + 0.077);
    amp.gain.setValueAtTime(0.001, t);
    amp.gain.linearRampToValueAtTime(
      hit ? 0.84 : 0.39,
      t + (hit ? 0.002 : 0.059),
    );
    amp.gain.exponentialRampToValueAtTime(0.001, t + (hit ? 0.086 : 0.21));
    source.connect(filter).connect(amp).connect(effects);
    source.start(t, 0.1, 0.23);
    if (!hit) return;
    for (const f of [172, 416]) {
      const thud = ctx.createOscillator(),
        gain = ctx.createGain();
      thud.frequency.setValueAtTime(f, t);
      thud.frequency.exponentialRampToValueAtTime(f * 0.29, t + 0.093);
      gain.gain.setValueAtTime(f === 172 ? 0.94 : 0.39, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      thud.connect(gain).connect(effects);
      thud.start(t);
      thud.stop(t + 0.19);
    }
    const pitch = 0.88 + 0.07 * (ride.brawl.struck?.id ?? 0);
    function squeal(buffer?: AudioBuffer) {
      if (!buffer || ctx.currentTime - t > 0.22) return;
      const voice = ctx.createBufferSource(),
        gain = ctx.createGain();
      const at = Math.max(t + 0.045, ctx.currentTime);
      voice.buffer = buffer;
      voice.playbackRate.value = pitch;
      gain.gain.setValueAtTime(0.8, at);
      gain.gain.setTargetAtTime(0.001, at + 0.39, 0.049);
      voice.connect(gain).connect(effects);
      voice.start(at, 3.55, 0.6);
    }
    // Queue the voice before the next render, even on a slow GPU.
    if (grunt) squeal(grunt);
    else void loadGrunt.then(squeal);
  }
  function traffic(name: string) {
    const t = ctx.currentTime;
    function pulse(
      hz: number,
      end: number,
      volume: number,
      duration: number,
      delay = 0,
      type: OscillatorType = "sine",
    ) {
      const tone = ctx.createOscillator(),
        gain = ctx.createGain(),
        at = t + delay;
      tone.type = type;
      tone.frequency.setValueAtTime(hz, at);
      tone.frequency.exponentialRampToValueAtTime(end, at + duration * 0.77);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(volume, at + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
      tone.connect(gain).connect(effects);
      tone.start(at);
      tone.stop(at + duration);
    }
    function grit(
      from: number,
      to: number,
      volume: number,
      duration: number,
      delay = 0,
      attack = 0.004,
    ) {
      const src = ctx.createBufferSource(),
        gain = ctx.createGain(),
        filter = ctx.createBiquadFilter(),
        at = t + delay;
      src.buffer = noise;
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(from, at);
      filter.frequency.exponentialRampToValueAtTime(to, at + duration);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(volume, at + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
      src.connect(filter).connect(gain).connect(effects);
      src.start(at, delay, duration);
    }
    if (name === "count" || name === "go" || name === "flag") {
      const hz = name === "count" ? 466 : name === "go" ? 932 : 715;
      pulse(hz, hz, 0.29, name === "count" ? 0.14 : 0.47, 0, "triangle");
      if (name === "flag") grit(550, 750, 0.32, 0.94, 0, 0.26);
    } else if (name === "charge") {
      pulse(106, 262, 0.22, 0.79, 0, "sawtooth");
      pulse(181, 324, 0.17, 0.62, 0.22, "triangle");
      grit(520, 1370, 0.65, 0.95, 0, 0.15);
    } else if (name === "barricade" || name === "slick") {
      for (const delay of [0, 0.16])
        pulse(
          name === "slick" ? 840 : 592,
          386,
          0.26,
          0.215,
          delay,
          "triangle",
        );
    } else if (name === "slide" || name === "gravel") {
      grit(890, 2640, 0.76, 0.76, 0, 0.057);
      if (name === "slide") pulse(1130, 436, 0.15, 0.68, 0, "sawtooth");
      else
        for (let j = 0; j < 7; j++)
          grit(570 + 120 * j, 160, 0.6, 0.16, j * 0.092);
    } else if (name === "smash") {
      pulse(134, 49, 0.92, 0.55);
      grit(3412, 521, 0.95, 0.66);
      for (let j = 0; j < 8; j++)
        grit(2210 - 130 * j, 276, 0.62, 0.21, 0.062 * j);
    } else if (name === "spin") {
      pulse(678, 202, 0.29, 0.62, 0, "sawtooth");
      grit(2280, 220, 0.94, 0.98);
      pulse(101, 39, 0.63, 0.45, 0.25);
    } else if (name === "threat") {
      pulse(72, 152, 0.22, 0.59, 0, "sawtooth");
      grit(315, 920, 0.54, 0.69, 0.01, 0.16);
      if (grunt) {
        const voice = ctx.createBufferSource(),
          gain = ctx.createGain();
        voice.buffer = grunt;
        voice.playbackRate.value = 0.68;
        gain.gain.setValueAtTime(0.62, t);
        gain.gain.setTargetAtTime(0.001, t + 0.39, 0.079);
        voice.connect(gain).connect(effects);
        voice.start(t, 3.55, 0.61);
      }
    } else if (name === "swipe") {
      grit(380, 2810, 0.85, 0.27, 0, 0.1);
    } else if (name === "club-hit") {
      pulse(158, 32, 1, 0.54);
      pulse(576, 103, 0.43, 0.16, 0, "triangle");
      grit(2460, 180, 0.95, 0.31);
    } else if (name === "launch") {
      pulse(96, 198, 0.24, 0.68, 0, "triangle");
      grit(219, 1810, 0.56, 0.88, 0, 0.13);
    } else if (name === "ring") {
      grit(319, 1590, 0.84, 0.64, 0, 0.08);
      grit(3200, 786, 0.55, 0.72, 0.05, 0.04);
      pulse(114, 45, 0.55, 0.65);
    } else if (name === "vault") {
      pulse(220, 69, 0.19, 0.52, 0, "sawtooth");
      grit(875, 142, 0.76, 0.58, 0, 0.09);
    } else if (name === "land") {
      pulse(125, 39, 0.88, 0.34);
      grit(1302, 102, 0.83, 0.4);
      pulse(76, 51, 0.42, 0.18, 0.1);
    } else if (name === "horn") {
      for (const hz of [376, 451])
        for (const delay of [0, 0.16])
          pulse(hz, hz * 0.92, 0.17, 0.67, delay, "sawtooth");
    } else if (name === "pass") {
      grit(1280, 184, 0.91, 0.69, 0, 0.048);
      pulse(136, 57, 0.22, 0.53, 0, "triangle");
    } else if (name === "asphalt") {
      pulse(114, 39, 0.98, 0.46);
      grit(1200, 240, 1, 0.32);
      grit(3600, 625, 0.35, 0.96, 0.04, 0.16);
      pulse(91, 51, 0.34, 0.23, 0.33);
    } else {
      pulse(156, 34, 1.14, 0.73);
      grit(4050, 160, 0.94, 0.59);
      grit(990, 270, 0.87, 1.2, 0.06);
      for (const hz of [416, 773, 984])
        pulse(hz, hz * 0.66, 0.32, 0.54, 0.017, "triangle");
      for (let i = 0; i < 15; i++) {
        const hz = 1650 + ((i * 2297) % 4200);
        pulse(hz, hz * 0.91, 0.091, 0.18 + i * 0.017, 0.055 + i * 0.024);
      }
    }
  }
  let stopped = false;
  function emit(name: string) {
    if (name === "clear-gate") return traffic("vault");
    if (
      name === "horn" ||
      name === "collision" ||
      name === "pass" ||
      name === "asphalt" ||
      [
        "charge",
        "count",
        "go",
        "flag",
        "barricade",
        "slick",
        "slide",
        "gravel",
        "smash",
        "spin",
        "threat",
        "swipe",
        "club-hit",
        "launch",
        "ring",
        "vault",
        "land",
      ].includes(name)
    )
      return traffic(name);
    if (name === "swing" || name === "crack") return blow(name === "crack");
    const inhale = name === "puff",
      breath = inhale || name === "exhale";
    const strike = name === "lighter-strike";
    const length = breath ? 0.82 : strike ? 0.27 : 0.083;
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      amp = ctx.createGain();
    source.buffer = noise;
    const t = ctx.currentTime;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(breath ? 1350 : 8100, t);
    filter.frequency.exponentialRampToValueAtTime(
      inhale ? 3430 : 580,
      t + length,
    );
    amp.gain.setValueAtTime(0.001, t);
    amp.gain.linearRampToValueAtTime(
      breath ? 0.13 : 0.32,
      t + (breath ? 0.18 : 0.005),
    );
    amp.gain.exponentialRampToValueAtTime(0.001, t + length);
    source.connect(filter).connect(amp).connect(effects);
    source.start(t, Math.random(), length);
  }
  return {
    ctx,
    master,
    emit,
    update(finished = false) {
      if (finished) {
        revs.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
        stopped = true;
        return;
      }
      if (stopped !== !!ride.crash) {
        stopped = !!ride.crash;
        revs.gain.setTargetAtTime(stopped ? 0 : 1, ctx.currentTime, 0.054);
      }
      if (!stopped) engine.update();
    },
    pause: () => ctx.suspend(),
    play: () => ctx.resume(),
  };
}
