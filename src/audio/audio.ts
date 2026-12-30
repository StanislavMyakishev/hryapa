import { reactionSeconds } from "../farm/reaction";
import {
  gunBounce,
  gunLanding,
  impactTime,
  splitTime,
} from "../farm/duel/duel";
import type { Edition } from "../farm/edition";
import { BattleMusic } from "./music";
import type { SlotSound } from "../farm/hog-spin/slots";
import { skyRules } from "../farm/hog-spin/sky-spin";
import type { Game } from "../farm/sim";
import { rideAudio } from "./ride-audio";
import { feedingAudio } from "./feeding-audio";

import { createEffect, resetBreath, type Effect } from "./effect";
import { farmCue, attackCue } from "./farm-cues";
import { duelCue } from "./duel-cues";
import { weaponCue } from "./weapon-cues";
let ctx: AudioContext | undefined,
  bus: DynamicsCompressorNode,
  hog: AudioBuffer | undefined,
  report: AudioBuffer | undefined,
  noise: AudioBuffer;
let festive: { clip?: AudioBuffer } | undefined;
let exertion: { clip?: AudioBuffer } | undefined;
let music: BattleMusic | undefined,
  howl: AudioBuffer | undefined,
  effects: GainNode,
  level: GainNode;
const active = new Set<AudioScheduledSourceNode>();
let snort: { clip?: AudioBuffer } | undefined;
let ride: ReturnType<typeof rideAudio> | undefined;
let feeding: ReturnType<typeof feedingAudio> | undefined;
let disco: { clip?: AudioBuffer } | undefined;
let showdown: { clip?: AudioBuffer } | undefined;
let specialSource: AudioBufferSourceNode | undefined;
let duelVolume: GainNode | undefined;
let battleGain: GainNode;
let silentBar = false;

// Eight bars after the draw. Crossfade the lead-in into the final beat
// once at decode time so Web Audio can loop without another intro.
const loopStart = 13.71;
const loopEnd = 27.04;
function prepareDuelLoop(clip: AudioBuffer) {
  const count = Math.round(0.18 * clip.sampleRate);
  const from = Math.round(loopStart * clip.sampleRate) - count;
  const to = Math.round(loopEnd * clip.sampleRate) - count;
  for (let c = 0; c < clip.numberOfChannels; c++) {
    const samples = clip.getChannelData(c);
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      samples[to + i] += (samples[from + i] - samples[to + i]) * t;
    }
  }
}

// Keep the battle stems in time during the duel or the disco. A death
// close-up freezes the game clock, so resume at the corresponding sample.
export function updateSpecialMusic(game?: Game) {
  if (!ctx) return;
  const duel = game?.duel ?? game?.victoryDuel;
  const clip = duel ? showdown?.clip : disco?.clip;
  let offset = duel
    ? duel.time + (game?.outro ?? 0)
    : game?.phase === "fight" && game.slots?.prize === "disco"
      ? skyRules.disco - game.slots.remaining
      : undefined;
  if (
    specialSource &&
    (offset === undefined || specialSource.buffer !== clip)
  ) {
    specialSource.stop();
    specialSource.disconnect();
    specialSource = undefined;
    duelVolume = undefined;
    battleGain.gain.setTargetAtTime(1, ctx.currentTime, 0.095);
  }
  if (duel?.stage === "bar") {
    if (!silentBar) {
      silentBar = true;
      duelVolume?.gain.setTargetAtTime(0, ctx.currentTime, 0.045);
      battleGain.gain.setTargetAtTime(0, ctx.currentTime, 0.045);
    }
    return;
  }
  if (silentBar) {
    silentBar = false;
    battleGain.gain.setTargetAtTime(1, ctx.currentTime, 0.095);
  }
  if (duelVolume && game?.victoryDuel) {
    duelVolume.gain.setTargetAtTime(
      0,
      ctx.currentTime + Math.max(0, splitTime - game.outro),
      0.6,
    );
    duelVolume = undefined;
  }
  if (specialSource || offset === undefined || !clip) return;
  if (game?.victoryDuel && game.outro >= splitTime) return;
  if (duel && offset >= loopEnd)
    offset = loopStart + ((offset - loopStart) % (loopEnd - loopStart));
  if (offset >= clip.duration) return;
  const source = ctx.createBufferSource();
  source.buffer = clip;
  const volume = ctx.createGain();
  volume.gain.value = duel ? 0.87 : 0.59;
  source.connect(volume).connect(bus);
  battleGain.gain.setTargetAtTime(0.025, ctx.currentTime, 0.035);
  if (duel) {
    source.loop = true;
    source.loopStart = loopStart;
    source.loopEnd = loopEnd;
    duelVolume = volume;
  }
  source.start(ctx.currentTime + Math.max(0, -offset), Math.max(0, offset));
  specialSource = source;
}

export function updateFeedingAudio(game: Game) {
  feeding?.update(game);
}

function stopFeeding() {
  feeding?.stop();
  feeding = undefined;
}

function loadVoice(
  c: AudioContext,
  url: URL,
  prepare?: (clip: AudioBuffer) => void,
) {
  // Keep the decode local so a late response can't enable another edition's cues.
  const line: { clip?: AudioBuffer } = {};
  fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error("Voice HTTP " + r.status);
      return r.arrayBuffer();
    })
    .then((bytes) => c.decodeAudioData(bytes))
    .then((clip) => {
      prepare?.(clip);
      line.clip = clip;
    })
    .catch(() => console.warn("Voice clip unavailable"));
  return line;
}

// Two consecutive clips, each as long as a cut. Attacks match the eye pop,
// brow snap and final jaw accent. Play at centre even for offscreen kills.
export function playSnort(stage: number) {
  if (!ctx) return;
  const c = ctx,
    now = c.currentTime,
    clip = snort?.clip;
  const buffer = clip ?? hog;
  if (!buffer) return;
  const source = c.createBufferSource(),
    gain = c.createGain();
  source.buffer = buffer;
  source.connect(gain).connect(bus);
  gain.gain.setValueAtTime(clip ? 1.1 : 0.88, now);
  gain.gain.linearRampToValueAtTime(1, now + reactionSeconds - 0.064);
  gain.gain.linearRampToValueAtTime(0, now + reactionSeconds);
  active.add(source);
  source.onended = () => {
    active.delete(source);
    source.disconnect();
    gain.disconnect();
  };
  source.start(
    now,
    clip ? (stage - 1) * reactionSeconds : 1.72,
    reactionSeconds,
  );
  for (const [node, quiet, normal] of [
    [level, 0.109, 0.29],
    [effects, 0.24, 1],
  ] as const) {
    node.gain.cancelScheduledValues(now);
    node.gain.setTargetAtTime(quiet, now, 0.019);
    node.gain.setTargetAtTime(normal, now + reactionSeconds - 0.053, 0.059);
  }
}

// Suspend the audio clock as a unit so even a partial reload, gulp or beat
// transition resumes at exactly the frame where play stopped.
export function pauseAudio() {
  void ctx?.suspend();
}
export function stopEffects() {
  updateSpecialMusic();
  stopFeeding();
  ride?.stop();
  ride = undefined;
  for (const n of active) n.stop();
  active.clear();
  resetBreath();
  if (!ctx) return;
  const now = ctx.currentTime;
  effects.gain.cancelScheduledValues(now);
  effects.gain.setValueAtTime(1, now);
  level.gain.cancelScheduledValues(now);
  level.gain.setValueAtTime(0.29, now);
}
export function endAudio(menu: boolean) {
  updateSpecialMusic();
  music?.stop(menu);
  if (menu || ride) stopEffects();
  if (menu) snort = festive = undefined;
}
export function updateRideAudio(g: Game, muted: boolean) {
  if (!ctx || muted || g.phase !== "ride" || !g.ride) {
    if (ride) stopEffects();
    return;
  }
  if (ride?.ride !== g.ride) {
    ride?.stop();
    ride = rideAudio(ctx, effects, noise, g.edition, g.ride, (type) =>
      sound(type, g, 0, 0, 0),
    );
  }
  ride.update();
}
// Santa replaces a dead pig in the same slot. His scene takes precedence
// over the live pig count when resuming or enabling audio mid-fight.
function playWinter(g: Game) {
  const night = g.night;
  if (!night) return;
  if (g.phase === "won") music?.play("winter", "won", g.outro);
  else if (night.stage === "quiet")
    music?.play("winter", "quiet", 4.2 - night.timer);
  else if (night.stage === "santa") music?.play("winter", "santa");
  else {
    const alive = g.bs.filter((b) => !b.dead).length;
    if (alive)
      music?.play(
        "winter",
        alive === 3 ? "trio" : alive === 2 ? "duo" : "solo",
      );
  }
}

// Opening the audio device can block the main thread on first use. Keep it
// silent during startup and defer all sample requests until a user gesture.
let standby: AudioContext | undefined;
export function prepareAudio() {
  if (!window.AudioContext || ctx || standby) return;
  try {
    standby = new AudioContext();
    if (standby.state === "running") void standby.suspend();
  } catch {
    // Some mobile browsers require a gesture even to construct the context.
  }
}

export function resumeEffects() {
  if (!window.AudioContext) return;
  if (!ctx) {
    const c = (ctx = standby ?? new AudioContext());
    standby = undefined;
    bus = c.createDynamicsCompressor();
    bus.threshold.value = -16;
    bus.ratio.value = 7;
    bus.connect(c.destination);
    effects = c.createGain();
    effects.connect(bus);
    noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const raw = noise.getChannelData(0);
    for (let j = 0; j < raw.length; j++) raw[j] = Math.random() * 2 - 1;
    fetch(new URL("../assets/audio/howl.mp3", import.meta.url))
      .then((r) => r.arrayBuffer())
      .then((a) => c.decodeAudioData(a))
      .then((b) => (howl = b))
      .catch(() => console.warn("Howl unavailable"));
    level = c.createGain();
    level.gain.value = 0.29;
    battleGain = c.createGain();
    level.connect(battleGain).connect(bus);
    music = new BattleMusic(c, level);
    fetch(new URL("../assets/audio/revolver.mp3", import.meta.url))
      .then((r) => r.arrayBuffer())
      .then((a) => c.decodeAudioData(a))
      .then((b) => (report = b))
      .catch(() => console.warn("Revolver sample unavailable"));
    fetch(new URL("../assets/audio/hog.mp3", import.meta.url))
      .then((r) => r.arrayBuffer())
      .then((a) => c.decodeAudioData(a))
      .then((b) => (hog = b))
      .catch(() => console.warn("Animal sample unavailable"));
  }
  void ctx.resume();
}

export function playAudio(edition: Edition, game: Game, fresh: boolean) {
  resumeEffects();
  if (!ctx) return;
  if (fresh) stopEffects();
  if (game.defeat) return;
  exertion ??= loadVoice(
    ctx,
    new URL("../assets/audio/runner.wav", import.meta.url),
  );
  if (edition === "classic") {
    showdown ??= loadVoice(
      ctx,
      new URL("../assets/audio/last-draw.mp3", import.meta.url),
      prepareDuelLoop,
    );
    disco ??= loadVoice(
      ctx,
      new URL("../assets/audio/hog-disco.mp3", import.meta.url),
    );
    festive = undefined;
    snort ??= loadVoice(
      ctx,
      new URL("../assets/audio/outrage.wav", import.meta.url),
    );
  } else {
    snort = undefined;
    festive ??= loadVoice(
      ctx,
      new URL("../assets/audio/violent-night.mp3", import.meta.url),
    );
  }
  if (game.afterFight) return;
  if (game.feeding && game.feeding.stage !== "wake") {
    feeding ??= feedingAudio(ctx, effects, game);
    return;
  }
  stopFeeding();
  if (game.night) playWinter(game);
  else {
    music?.setStage(game.bs.filter((b) => b.dead).length);
    music?.play(edition);
  }
}
export function sound(
  type: string,
  g: Game,
  x: number,
  id: number,
  z: number,
  height = 0,
) {
  if (!ctx || type === "rage" || type === "win") return;
  if (g.victoryDuel && type !== "gib") return;
  if (type === "pant") {
    const clip = exertion?.clip;
    if (!clip || g.duel) return;
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    const length = clip.duration / 4;
    source.buffer = clip;
    // The sample holds a short exhale and a softer inhale. Tempo, level
    // and pitch follow exertion without scheduling future breaths.
    source.playbackRate.value = 0.85 + 0.25 * x + 0.016 * (id - 1.5);
    gain.gain.value = 0.18 + 0.52 * x;
    source.connect(gain).connect(effects);
    active.add(source);
    source.onended = () => {
      active.delete(source);
      source.disconnect();
      gain.disconnect();
    };
    source.start(ctx.currentTime, length * id, length);
    return;
  }

  const e = createEffect(
    { c: ctx, effects, active, noise, hog, report },
    type,
    g,
    x,
    id,
    z,
    height,
  );
  if (g.night && winterCue(e)) return;
  if (type === "gib") return deathCue(e);
  if (farmCue(e) || duelCue(e) || weaponCue(e)) return;
  attackCue(e);
}

// A winter sample can replace the whole event or precede a shared attack.
function winterCue({
  type,
  g,
  id,
  c,
  now,
  release,
  boss,
  pan,
  cue,
}: Effect): boolean {
  function sample(
    offset: number,
    duration: number,
    volume: number,
    rate = 1,
    pa = false,
  ) {
    if (!festive?.clip) return;
    const src = c.createBufferSource(),
      amp = c.createGain();
    src.buffer = festive.clip;
    src.playbackRate.value = rate;
    amp.gain.value = volume;
    if (pa) {
      const band = c.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = 1160;
      band.Q.value = 0.7;
      const distortion = c.createWaveShaper();
      distortion.curve = Float32Array.from({ length: 256 }, (_, i) =>
        Math.tanh((i / 128 - 1) * 6),
      );
      src.connect(band).connect(distortion).connect(amp);
    } else src.connect(amp);
    amp.connect(pan);
    active.add(src);
    src.onended = () => active.delete(src);
    src.start(now, offset, duration);
  }
  if (type === "crunch") {
    pan.pan.value = id ? 0.13 : -0.13;
    const run = g.runner.drive;
    sample(
      10.24,
      0.63,
      0.28 + 0.1 * run,
      0.9 + 0.13 * run + Math.random() * 0.15,
    );
    return true;
  }
  if (type === "blast") {
    cue(noise, 0, 0.62, 0.55, 3500, 100);
    cue(null, 0, 0.59, 0.63, 113, 28);
    return true;
  }
  if (type === "throw") {
    cue(noise, 0, 0.28, 0.19, 2200, 240);
    return true;
  }
  if (type === "Merry Christmas, dinner!") {
    sample(2.98, 2.52, 0.46, 0.91, true);
    return true;
  }
  if (type === "cough") {
    sample(6.39, 0.94, 0.52, 0.86);
    return true;
  }
  if (type === "blackout" || type === "SANTA HRYAPA") {
    playWinter(g);
    return true;
  }
  // The laugh and the answering grunt are already in the entrance cue.
  if (type === "HO… HO… HONK!") return true;
  if (boss && !release && type !== "hoof" && type !== "launch")
    sample(8, 1.49, 0.22, 0.8 + Math.random() * 0.28);
  if (type === "gib") stopEffects();

  return false;
}
function deathCue({ g, id, c, now, pan, cue, polish }: Effect) {
  if (g.victoryDuel) {
    music?.setStage(3);
    pan.pan.value = 0;
    cue(noise, 0, 1.4, 0.26, 3700, 480, 0, 0.67, 0.59);
    cue(null, 0, 1.3, 0.14, 640, 89, 0, 1, 0.42);
    cue(noise, impactTime, 1.07, 0.17, 4400, 330, 0, 0.71, 0.19);
    // A single onset when the slug stops. Let the low end decay unbroken.
    cue(null, splitTime, 2.64, 0.61, 106, 23);
    cue(noise, splitTime, 2.68, 0.45, 7200, 94, 0, 0.72);
    cue(noise, splitTime, 2.76, 0.54, 650, 61, 0, 0.38, 0.061);
    if (g.victoryDuel.stage === "bar") polish(5.6);
    if (g.victoryDuel.stage !== "shoot") return;
    cue(noise, gunLanding, 0.24, 0.32, 4900, 420);
    cue(null, gunLanding, 0.54, 0.104, 1190, 1130);
    cue(null, gunLanding, 0.25, 0.063, 2740, 2540);
    cue(noise, gunLanding + gunBounce, 0.14, 0.12, 3400, 590);
    cue(null, gunLanding + gunBounce, 0.29, 0.038, 1190, 1130);
    return;
  }
  if (g.night) {
    cue(null, 0.11, 0.85, 0.85, 89, 25);
    playWinter(g);
    const cry = howl ?? hog;
    if (cry) {
      const source = c.createBufferSource(),
        gain = c.createGain();
      source.buffer = cry;
      source.playbackRate.value = [0.95, 0.79, 1.08][id] ?? 1;
      gain.gain.value = 0.48;
      source.connect(gain).connect(pan);
      active.add(source);
      source.onended = () => active.delete(source);
      source.start(now + 0.11, 0, howl ? howl.duration : 2.7);
    }
  } else {
    // The reaction camera cues the snort and ducks the mix once per shot.
    music?.setStage(g.bs.filter((b) => b.dead).length);
  }
  cue(null, 0.11, 0.68, 0.77, 138, 29);
  cue(noise, 0.11, 0.59, 0.78, 4650, 170);
  for (let j = 0; j < 12; j++) {
    const at = 0.19 + j * 0.117 + Math.random() * 0.09;
    cue(noise, at, 0.21, 0.23, 1200 + Math.random() * 1800, 120);
    cue(null, at, 0.147, 0.147, 130 + Math.random() * 90, 49);
  }
}

// Four short grunts from the battle sample. Each has a soft edge so the
// next letter can start while the previous grunt is still fading out.
const grunts = [
  [0.211, 1.35, 0.61],
  [3.793, 1.22, 0.44],
  [2.106, 1.32, 0.48],
  [3.576, 1.4, 0.51],
];
export function printGrunt(index: number) {
  if (!ctx || !hog) return;
  const [offset, rate, volume] = grunts[index % grunts.length];
  const start = ctx.currentTime;
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = hog;
  source.playbackRate.value = rate;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.008);
  gain.gain.setValueAtTime(volume, start + 0.05);
  gain.gain.linearRampToValueAtTime(0, start + 0.108);
  source.connect(gain).connect(effects);
  active.add(source);
  source.onended = () => active.delete(source);
  // Some decoders trim the MP3 encoder delay.
  source.start(start, offset - (hog.duration < 5.02 ? 0.018 : 0));
  source.stop(start + 0.11);
}

// A coin's metal impact, a spring, reel pawls and the three brakes.
export function slotSound(kind: SlotSound, index = 0) {
  if (!ctx) return;
  const c = ctx;
  function hit(
    wave: "noise" | "triangle" | "sine",
    start: number,
    hz: number,
    end: number,
    life: number,
    level: number,
    attack = 0.0025,
  ) {
    const t = c.currentTime + start;
    const amp = c.createGain();
    let source, pitch;
    if (wave === "noise") {
      const filter = c.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 1.35;
      source = c.createBufferSource();
      source.buffer = noise;
      source.connect(filter).connect(amp);
      pitch = filter.frequency;
    } else {
      source = c.createOscillator();
      source.type = wave;
      source.connect(amp);
      pitch = source.frequency;
    }
    pitch.setValueAtTime(hz, t);
    pitch.exponentialRampToValueAtTime(end, t + life);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(level, t + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + life);
    amp.connect(effects);
    active.add(source);
    source.onended = () => {
      active.delete(source);
      source.disconnect();
      amp.disconnect();
    };
    source.start(t);
    source.stop(t + life + 0.004);
  }
  switch (kind) {
    case "whistle":
      hit("sine", 0, 1850, 270, skyRules.fall, 0.095, 0.94);
      hit("noise", 0, 4200, 480, skyRules.fall, 0.72, skyRules.fall - 0.055);
      break;
    case "land":
    case "burst":
      hit("triangle", 0, 155, 26, 0.55, 0.79);
      hit("noise", 0, kind === "burst" ? 6400 : 1600, 90, 0.63, 1.15);
      hit("noise", 0.13, 4200, 700, 0.36, 0.59);
      break;
    case "shatter":
      hit("triangle", 0, 196, 50, 0.32, 0.38);
      hit("noise", 0, 2700, 350, 0.4, 0.68);
      for (let i = 0; i < 5; i++) {
        const t = 0.06 + i * 0.07 + 0.013 * i * i;
        const hz = 1700 + ((i * 371) % 830);
        hit("sine", t, hz, hz * 0.95, 0.15, 0.06 - i * 0.009);
        hit("noise", t, 6400, 900, 0.06, 0.21 - i * 0.03);
      }
      break;
    case "turret":
      hit("noise", 0, 4400, 170, 0.17, 0.45);
      hit("triangle", 0, 166, 55, 0.17, 0.26);
      break;
    case "coin":
      hit("sine", 0, 1650, 1640, 0.17, 0.092);
      hit("sine", 0.004, 2620, 2600, 0.22, 0.043);
      hit("noise", 0, 5700, 3200, 0.05, 0.22);
      break;
    case "pull":
      hit("noise", 0, 2400, 280, 0.29, 0.45);
      hit("triangle", 0.13, 180, 51, 0.21, 0.23);
      break;
    case "ratchet":
      hit("noise", 0, 2200, 880, 0.048, 0.125);
      break;
    case "clack":
      hit("triangle", 0, 235 + index * 15, 58, 0.17, 0.29);
      hit("noise", 0.003, 3400, 880, 0.08, 0.51);
      break;
    case "miss":
      hit("triangle", 0.08, 145, 54, 0.36, 0.19);
      break;
    case "uncork":
      hit("triangle", 0, 270, 920, 0.056, 0.18);
      hit("noise", 0.002, 1800, 3900, 0.045, 0.36);
      break;
    case "gulp":
      hit("sine", 0, index === 1 ? 260 : 224, 96, 0.115, 0.22);
      hit("sine", 0.051, 145, index === 1 ? 465 : 388, 0.093, 0.13);
      hit("noise", 0.018, 900, 520, 0.15, 0.23);
      break;
    case "heal":
    case "minigun":
    case "jackpot":
      hit("noise", 0.065, 550, 6300, 0.54, 0.31);
      hit(
        "sine",
        0.055,
        kind === "heal" ? 400 : 170,
        kind === "heal" ? 1250 : 720,
        0.36,
        0.13,
      );
      break;
  }
}
