import { reactionSeconds } from "./reaction";
import {
  barStart,
  craneStart,
  gunBounce,
  gunLanding,
  hogInsert,
  impactTime,
  noon,
  pickup,
  splitTime,
  tumbleStart,
} from "./duel";
import type { Edition } from "./edition";
import { BattleMusic } from "./music";
import type { SlotSound } from "./slots";
import { skyRules } from "./sky-spin";
import { blast, contacts } from "./roll";
import { pressure } from "./spray";
import type { Game } from "./sim";
import { rideTiming } from "./departure";
import { rideAudio } from "./ride-audio";
import { feedingAudio } from "./feeding-audio";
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
let inhale: AudioParam | undefined;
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
    : game?.phase === "fight" && game.slots.prize === "disco"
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
  inhale = undefined;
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
    fetch(new URL("./assets/audio/howl.mp3", import.meta.url))
      .then((r) => r.arrayBuffer())
      .then((a) => c.decodeAudioData(a))
      .then((b) => (howl = b))
      .catch(() => console.warn("Howl unavailable"));
    level = c.createGain();
    level.gain.value = 0.29;
    battleGain = c.createGain();
    level.connect(battleGain).connect(bus);
    music = new BattleMusic(c, level);
    fetch(new URL("./assets/audio/revolver.mp3", import.meta.url))
      .then((r) => r.arrayBuffer())
      .then((a) => c.decodeAudioData(a))
      .then((b) => (report = b))
      .catch(() => console.warn("Revolver sample unavailable"));
    fetch(new URL("./assets/audio/hog.mp3", import.meta.url))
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
    new URL("./assets/audio/runner.wav", import.meta.url),
  );
  if (edition === "classic") {
    showdown ??= loadVoice(
      ctx,
      new URL("./assets/audio/last-draw.mp3", import.meta.url),
      prepareDuelLoop,
    );
    disco ??= loadVoice(
      ctx,
      new URL("./assets/audio/hog-disco.mp3", import.meta.url),
    );
    festive = undefined;
    snort ??= loadVoice(
      ctx,
      new URL("./assets/audio/outrage.wav", import.meta.url),
    );
  } else {
    snort = undefined;
    festive ??= loadVoice(
      ctx,
      new URL("./assets/audio/violent-night.mp3", import.meta.url),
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
  const c = ctx,
    now = c.currentTime,
    release = type.startsWith("release "),
    attack = release ? type.slice(8) : type;
  const boss = [
    "Spray",
    "Triple spray",
    "Slam",
    "Shockwave",
    "Laser eyes",
    "Acid rain",
    "Spin",
    "Charge",
    "lock charge",
    "wind up jets",
    "jet sweep",
    "launch apple",
    "return apple",
    "apple burst",
    "apple smack",
    "clash",
    "skid",
    "spin land",
    "gasp",
    "gulp",
    "Roll",
    "Blast",
    "hoof",
    "launch",
    "Rear blast",
  ].includes(attack);
  const pan = c.createStereoPanner(),
    p = g.p;
  const impact = ["hit", "crit", "gib", "far", "dust", "ricochet"].includes(
    type,
  );
  const breath = type === "puff" || type === "exhale";
  // The key may be released, or the ember soaked, mid-draw.
  if (
    inhale &&
    (breath || type === "hiss" || (g.phase !== "fight" && !g.feeding))
  ) {
    const volume = inhale.value;
    inhale.cancelScheduledValues(now);
    inhale.setValueAtTime(volume, now);
    inhale.linearRampToValueAtTime(0, now + 0.045);
    inhale = undefined;
  }
  const distance = Math.hypot(x - p.x, z - p.z);
  if (boss || impact || type === "splash")
    pan.pan.value = Math.tanh(
      ((x - p.x) * Math.cos(p.yaw) + (z - p.z) * Math.sin(p.yaw)) / 7,
    );
  pan.connect(effects);
  function cue(
    buffer: AudioBuffer | null,
    at: number,
    d: number,
    level: number,
    f: number,
    end: number,
    offset = 0,
    rate = 1,
    attack = 0.005,
  ) {
    const start = now + at,
      env = c.createGain(),
      src = buffer ? c.createBufferSource() : c.createOscillator();
    let freq: AudioParam;
    if (src instanceof AudioBufferSourceNode) {
      src.buffer = buffer;
      src.playbackRate.value = rate;
      const filter = c.createBiquadFilter();
      filter.type = breath ? "bandpass" : "lowpass";
      freq = filter.frequency;
      src.connect(filter).connect(env);
    } else {
      freq = src.frequency;
      src.connect(env);
    }
    freq.setValueAtTime(f, start);
    freq.exponentialRampToValueAtTime(end, start + d);
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(level, start + attack);
    if (breath) {
      if (type === "puff") inhale = env.gain;
      env.gain.linearRampToValueAtTime(level * 0.72, start + d * 0.7);
      env.gain.linearRampToValueAtTime(0, start + d);
    } else env.gain.exponentialRampToValueAtTime(0.0001, start + d);
    env.connect(pan);
    active.add(src);
    src.onended = () => active.delete(src);
    src.start(start, offset);
    src.stop(start + d);
  }
  function polish(start: number) {
    for (let i = 0; i < 5; i++)
      cue(noise, start + 0.31 * i, 0.32, 0.052, 1900, 3100, 0, 0.7, 0.095);
  }
  function squeal(offset: number, rate: number, d: number, level: number) {
    if (hog)
      cue(hog, 0, d, level, 7600, 3800, offset, rate, Math.min(0.22, d * 0.34));
    else cue(noise, 0, d, 0.35, 220, 1700, 0, 1, 0.2);
  }
  if (g.night) {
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
      return;
    }
    if (type === "blast") {
      cue(noise, 0, 0.62, 0.55, 3500, 100);
      cue(null, 0, 0.59, 0.63, 113, 28);
      return;
    }
    if (type === "throw") {
      cue(noise, 0, 0.28, 0.19, 2200, 240);
      return;
    }
    if (type === "Merry Christmas, dinner!") {
      sample(2.98, 2.52, 0.46, 0.91, true);
      return;
    }
    if (type === "cough") {
      sample(6.39, 0.94, 0.52, 0.86);
      return;
    }
    if (type === "blackout" || type === "SANTA HRYAPA") {
      playWinter(g);
      return;
    }
    // The laugh and the answering grunt are already in the entrance cue.
    if (type === "HO… HO… HONK!") return;
    if (boss && !release && type !== "hoof" && type !== "launch")
      sample(8, 1.49, 0.22, 0.8 + Math.random() * 0.28);
    if (type === "gib") stopEffects();
  }
  if (type === "hiss") {
    cue(noise, 0, 0.54, 0.42, 10500, 1800);
    cue(noise, 0.055, 0.17, 0.22, 3500, 400);
  } else if (type === "lighter-open" || type === "lighter-close") {
    const open = type === "lighter-open";
    pan.pan.value = -0.24;
    cue(noise, 0, 0.053, 0.2, 8200, 1400);
    cue(null, 0, 0.07, 0.048, 860, 570);
    // The open lid rings longer than the latch snapping shut.
    cue(null, 0.005, open ? 0.24 : 0.08, 0.035, 2510, 2490);
    cue(null, 0.005, open ? 0.15 : 0.055, 0.016, 4130, 4100);
    cue(noise, open ? 0.061 : 0.018, 0.044, 0.13, 5600, 680, 0.38);
  } else if (type === "lighter-strike") {
    pan.pan.value = -0.22;
    for (const t of [0, 0.025, 0.044, 0.059, 0.07])
      cue(noise, t, 0.035, 0.14, 8900, 2100, 5 * t, 1, 0.002);
    cue(noise, 0.078, 0.33, 0.18, 2300, 320, 0.61, 1, 0.03);
  } else if (breath) {
    const offset = Math.random();
    if (type === "puff")
      cue(noise, 0, 1.85, 0.068, 1850, 3650, offset, 1, 0.13);
    else cue(noise, 0, 0.85, 0.095, 1270, 540, offset, 1, 0.09);
  } else if (type === "flick") {
    pan.pan.setValueAtTime(-0.15, now);
    pan.pan.linearRampToValueAtTime(-0.52, now + 0.16);
    cue(noise, 0, 0.048, 0.12, 6800, 1350, 1.2);
    cue(noise, 0.02, 0.2, 0.084, 3300, 620, 0.85, 1, 0.038);
  } else if (type === "photo") {
    // A thumb brushes the print, then the paper flexes and snaps flat.
    cue(noise, 0, 0.19, 0.15, 1600, 6200, 0, 1, 0.042);
    for (const t of [0.072, 0.099, 0.118, 0.168])
      cue(noise, t, 0.052, 0.12, 7900, 1300, t * 5);
    cue(noise, 0.142, 0.224, 0.23, 4100, 350, 1.1, 1, 0.027);
    cue(null, 0.165, 0.061, 0.054, 370, 122);
  } else if (type === "keep") {
    // Breath, a sleeve brushing the cheek, then paper against the pocket lining.
    cue(noise, 0.14, 0.96, 0.13, 420, 1630, 0.13, 0.74, 0.42);
    cue(noise, 1.07, 0.48, 0.19, 2150, 380, 0.5, 0.94, 0.11);
    cue(noise, 1.65, 0.71, 0.16, 1670, 260, 1.13, 0.7, 0.19);
    cue(noise, 2.39, 0.64, 0.19, 3900, 850, 0.06, 0.8, 0.2);
    cue(noise, 2.86, 0.37, 0.28, 1240, 150, 0.5, 1, 0.09);
    cue(null, 2.94, 0.18, 0.07, 105, 50);
  } else if (type === "mount") {
    const sit = rideTiming.seated;
    cue(noise, 0.02, 0.23, 0.35, 1830, 170);
    cue(noise, 0.19, 0.57, 0.26, 970, 3190, 1.21, 0.85, 0.21);
    cue(noise, sit - 0.078, 0.31, 0.48, 1450, 205);
    cue(null, sit - 0.067, 0.26, 0.21, 137, 41);
    if (g.edition === "classic") {
      cue(noise, sit + 0.064, 0.19, 0.28, 5900, 540, 0.68);
      cue(null, sit + 0.073, 0.116, 0.087, 817, 217);
      cue(noise, sit + 0.128, 0.43, 0.27, 1540, 470, 0.25, 1, 0.22);
    }
  } else if (type === "bells") {
    // Loose clappers bouncing against the inharmonic modes of a sleigh bell.
    pan.pan.value = Math.random() - 0.5;
    for (const t of [0, 0.041 + Math.random() * 0.038]) {
      const pitch = 0.945 + Math.random() * 0.11;
      const strength = t ? 0.019 : 0.032;
      cue(noise, t, 0.044, 0.066, 7400, 1620, 0.41);
      for (const hz of [1680, 2476, 3532, 5176]) {
        const f = pitch * hz;
        cue(
          null,
          t,
          555 / hz,
          (strength * 1800) / hz,
          f,
          f * 0.997,
          0,
          1,
          0.002,
        );
      }
    }
  } else if (type === "apples") {
    cue(noise, 0, 0.32, 0.28, 1800, 420);
    cue(null, 0.06, 0.14, 0.12, 340, 128);
    cue(null, 0.16, 0.09, 0.085, 510, 210);
  } else if (type === "wake") {
    squeal(1.47, 1.05, 0.86, 0.78);
    cue(noise, 0.12, 0.64, 0.38, 720, 140);
    cue(null, 0.52, 0.34, 0.37, 135, 36);
  } else if (type === "exit-gate") {
    cue(noise, 0, 0.17, 0.28, 5240, 730);
    cue(null, 0.04, 0.26, 0.098, 488, 133);
    cue(noise, 0.088, 1.55, 0.37, 720, 245, 0, 1, 0.42);
    for (let j = 0; j < 11; j++) {
      const t = 0.094 + 0.131 * j;
      const hinge = 232 + Math.sin(j * 0.42) * 157;
      cue(noise, t, 0.24, 0.23, 1520, 274, t);
      cue(null, t, 0.227, 0.042, hinge, hinge * 0.82);
    }
  } else if (type === "gate-stop") {
    for (const t of [0, 0.074]) {
      cue(noise, t, 0.34, 0.47, 2370, 130);
      cue(null, t, 0.31, 0.22, 111, 32);
    }
  } else if (type === "barn") {
    // Latch, rolling door runners and the thud against the end stops.
    cue(noise, 0.27, 0.23, 0.38, 4900, 360);
    cue(null, 0.29, 0.28, 0.09, 610, 245);
    cue(noise, 0.4, 2.3, 0.44, 690, 145, 0, 1, 0.62);
    for (let i = 0; i < 13; i++) {
      const t = 0.47 + (2.08 * Math.acos(1 - i / 6)) / Math.PI;
      cue(noise, t, 0.21, 0.14, 1220, 230);
      cue(null, t, 0.15, 0.045, 110, 63);
    }
    cue(noise, 2.65, 0.34, 0.58, 1600, 120);
    cue(null, 2.65, 0.42, 0.22, 107, 34);
  } else if (release && attack === "Rear blast") {
    for (let j = 0; j < 14; j++) {
      const t = j * 0.078,
        force = pressure(t);
      cue(noise, t, 0.205, 0.08 + 0.39 * force, 340 + 1800 * force, 165);
      cue(null, t, 0.12, 0.038 + 0.125 * force, 70 + 65 * force, 39);
    }
  } else if (type === "splash" || type === "drenched" || type === "soiled") {
    const vol = type !== "splash" ? 0.7 : 0.42 / (1 + 0.08 * distance);
    cue(noise, 0, 0.26, vol, 4300, 380);
    for (let j = 0; j < 4; j++)
      cue(
        null,
        0.017 * j,
        0.08,
        vol * 0.19,
        210 + Math.random() * 180,
        610 + Math.random() * 290,
      );
  } else if (release && (attack === "Spray" || attack === "Triple spray")) {
    const gain = (attack === "Spray" ? 0.68 : 0.38) / (1 + distance * 0.029);
    for (let i = 0; i < 3; i++) {
      const start = (i * 11) / 30;
      cue(noise, start, 0.41, gain, 1550, 270, 0, 1, 0.083);
      for (let j = 0; j < 6; j++) {
        const tone = 100 + Math.random() * 120;
        cue(
          null,
          start + j * 0.046,
          0.107,
          gain * 0.24,
          tone,
          tone * (1.1 + Math.random() * 1.7),
        );
      }
    }
  } else if (type === "gib") {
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
  } else if (type === "hoof" || type === "launch") {
    const force = type === "hoof" ? 0.16 : 0.58;
    cue(noise, 0, 0.26, force, 980, 110);
    cue(null, 0, 0.21, force, 108, 38);
    if (type === "launch") squeal(1.47, 0.76, 1.18, 0.69);
  } else if (type === "run for gun") {
    squeal(1.47, 1.32, 0.77, 0.8);
    for (let i = 0; i < 17; i++) {
      const at = 0.69 + i * 0.181 + (i % 2) * 0.043;
      cue(noise, at, 0.19, 0.18, 1760, 250);
      cue(null, at, 0.16, 0.17, 136, 45);
    }
    cue(noise, 3.55, 0.55, 0.23, 2200, 270, 0, 0.7, 0.08);
    cue(noise, pickup, 0.21, 0.29, 4300, 470);
    cue(null, pickup, 0.38, 0.087, 1540, 1480);
    cue(noise, pickup + 0.14, 0.42, 0.15, 2650, 420);
  } else if (type === "draw revolver") {
    for (const at of [
      0,
      1.09,
      2.25,
      hogInsert,
      craneStart,
      craneStart + 0.98,
    ]) {
      cue(null, at, 0.54, 0.29, 86, 44);
      cue(null, at + 0.21, 0.44, 0.17, 72, 39);
      cue(noise, at, 1.57, 0.1, 760, 210, 0, 0.52, 0.61);
    }
    cue(
      noise,
      tumbleStart,
      barStart - tumbleStart,
      0.24,
      380,
      1850,
      0,
      0.66,
      1.07,
    );
    for (let i = 0; i < 4; i++) {
      const bounce = tumbleStart + (i * (barStart - tumbleStart)) / 4;
      cue(noise, bounce, 0.47, 0.12, 3200, 560);
      cue(noise, bounce + 0.065, 0.19, 0.09, 5200, 1100);
    }
    polish(barStart + 0.12);
    cue(null, barStart + 1.48, 0.61, 0.066, 2530, 2500);
    cue(null, barStart + 1.48, 0.24, 0.033, 4450, 4380);
    for (const at of [noon - 2, noon - 1, noon]) {
      cue(noise, at, 0.086, 0.36, 5200, 1100);
      cue(null, at, 0.094, 0.1, 1060, 640);
    }
    cue(null, noon, 2.4, 0.22, 493, 487);
    cue(null, noon, 1.5, 0.098, 1270, 1255);
    for (const at of [craneStart, craneStart + 0.06]) {
      cue(noise, at, 0.37, 0.21, 2100, 420);
      cue(null, at + 0.38, 0.13, 0.12, 1360, 460);
      cue(noise, at + 0.4, 0.11, 0.36, 5600, 1350);
    }
  } else if (type === "body fall") {
    cue(null, 0, 0.36, 0.51, 118, 32);
    cue(noise, 0, 0.48, 0.54, 970, 135);
  } else if (type === "fallen gun") {
    cue(noise, 0, 0.19, 0.42, 4700, 670);
    cue(null, 0, 0.39, 0.18, 1630, 1510);
    cue(null, 0.22, 0.13, 0.1, 1870, 1630);
  } else if (type === "approach") {
    for (let i = 0; i < 6; i++) {
      const t = i * 0.244;
      cue(noise, t, 0.21, 0.08 + 0.026 * i, 1450, 260);
      cue(null, t, 0.13, 0.08 + 0.025 * i, 140, 51);
    }
  } else if (type === "inspect") {
    squeal(1.47, 0.74, 0.89, 0.79);
  } else if (type === "six bullets") {
    pan.pan.value = 0.6;
    squeal(1.47, 0.64, 1.1, 0.64);
  } else if (type === "empty gun") {
    const click = g.duel?.panic ? 0.36 : 0;
    for (const at of [click, click + 0.11]) {
      cue(noise, at, 0.055, 0.27, 6800, 1500);
      cue(null, at, 0.095, 0.14, 1460, 910);
    }
  } else if (type === "flip gun" || type === "throw gun") {
    const flip = type === "flip gun";
    cue(noise, 0, flip ? 0.5 : 0.85, 0.3, 380, 2700, 0, 0.73, 0.24);
    if (flip) cue(null, 0.54, 0.2, 0.15, 1900, 1140);
    else
      for (const at of [0.21, 0.66, 1.1])
        cue(noise, at, 0.26, 0.17, 2700, 320, 0, 0.9, 0.06);
  } else if (type === "gasp") {
    const level = 1 / (1 + distance * 0.09);
    cue(noise, 0, 0.39, 0.61 * level, 480, 2500, 0, 1, 0.135);
    cue(noise, 0.25, 0.29, 0.26 * level, 1650, 420, 0, 1, 0.055);
    if (hog)
      cue(
        hog,
        0,
        0.51,
        0.51 * level,
        1300,
        3600,
        3.47,
        [0.58, 0.68, 0.78][id],
        0.09,
      );
  } else if (type === "gulp") {
    const level = 1 / (1 + distance * 0.12);
    const pitch = 0.88 + id * 0.1;
    cue(noise, 0, 0.13, 0.43 * level, 1200, 270, 0, 1, 0.026);
    cue(null, 0, 0.16, 0.28 * level, 178 * pitch, 86 * pitch, 0, 1, 0.036);
    cue(null, 0.082, 0.14, 0.19 * level, 92 * pitch, 226 * pitch, 0, 1, 0.046);
    cue(noise, 0.13, 0.16, 0.33 * level, 690, 170, 0, 1, 0.032);
  } else if (type === "angry snort") {
    squeal(1.47, 0.72, 0.62, 0.89);
    cue(noise, 0.07, 0.33, 0.21, 850, 150);
  } else if (type === "lean" || type === "whistle past") {
    const pass = type === "whistle past";
    cue(
      noise,
      0,
      0.43,
      pass ? 0.24 : 0.16,
      pass ? 3900 : 810,
      190,
      0,
      0.8,
      0.1,
    );
    if (pass) cue(null, 0, 0.23, 0.064, 1580, 260);
  } else if (type === "boot" || type === "land boot") {
    const land = type === "land boot";
    pan.pan.value = land ? 0 : id ? 0.13 : -0.13;
    const run = g.runner.drive;
    const r = 0.87 + Math.random() * 0.22;
    cue(
      noise,
      0,
      0.142,
      land ? 0.23 : 0.069 + 0.078 * run,
      810,
      89,
      0.06,
      r,
      0.008,
    );
    cue(null, 0, 0.085, land ? 0.16 : 0.034 + 0.052 * run, 112 * r, 44 * r);
    cue(noise, 0.025, 0.21, land ? 0.085 : 0.037, 2150, 265, 0.17, r, 0.032);
    cue(noise, 0.1, 0.133, 0.024, 5900, 900, 0.28, r, 0.025);
  } else if (type === "shot" || type === "duel shot") {
    if (g.duel) pan.pan.value = type === "duel shot" ? 0.6 : -0.6;
    if (g.slots.prize === "minigun") {
      cue(noise, 0, 0.102, 0.55, 5700, 230);
      cue(null, 0, 0.095, 0.54, 155, 43);
      cue(noise, 0.035, 0.044, 0.17, 8500, 1800);
      return;
    }
    if (g.slots.power > 0) {
      cue(noise, 0, 0.068, 0.18, 6600, 1600);
      cue(null, 0.024, 0.058, 0.092, 1460, 123);
    }
    if (report) {
      const shot = c.createBufferSource(),
        gain = c.createGain();
      shot.buffer = report;
      shot.playbackRate.value = g.duel
        ? type === "duel shot"
          ? 0.48
          : 0.62
        : 0.965 + Math.random() * 0.07;
      gain.gain.value = 0.91;
      shot.connect(gain).connect(pan);
      active.add(shot);
      shot.onended = () => active.delete(shot);
      shot.start();
    } else cue(noise, 0, 0.49, 0.87, 11000, 260);
    if (g.hand.mount.active(g)) {
      cue(noise, 0.042, 0.32, 0.124, 2950, 250, 0.1, 0.74, 0.003);
      cue(noise, 0.117, 0.53, 0.065, 1660, 240, 0.12, 0.97, 0.014);
    }
    cue(null, 0, 0.23, 0.49, 142, 36);
    cue(noise, 0.16, 0.069, 0.17, 7800, 1200);
    cue(null, 0.17, 0.047, 0.061, 1610, 1080);
  } else if (impact) {
    const delay = 0.028 + distance / 340,
      gain = 1 / (1 + distance * 0.062);
    if (type === "ricochet") {
      cue(noise, delay, 0.055, 0.45 * gain, 9200, 2200);
      cue(null, delay, 0.19, 0.22 * gain, 2200, 1500);
      cue(null, delay, 0.12, 0.09 * gain, 4200, 3600);
      return;
    }
    if (type === "dust") {
      if (distance < 37)
        cue(noise, delay, 0.21, 0.38 * gain, height > 0.05 ? 4600 : 2100, 380);
      return;
    }
    const critical = type === "crit";
    const strength = gain * (critical ? 1.32 : type === "far" ? 0.37 : 1);
    for (let k = 0; k < (critical ? 7 : 3); k++) {
      const t = delay + k * 0.047,
        s = 170 + Math.random() * 190;
      cue(noise, t, 0.18, 0.39 * strength, 500 + Math.random() * 2000, 110);
      cue(null, t, 0.105, 0.21 * strength, s, s * 0.3);
    }
    if (type !== "far" && hog) {
      const rate = [0.7, 0.84, 1.04][id] ?? 0.78;
      cue(
        hog,
        delay + 0.04,
        critical ? 1.16 : 0.54,
        critical ? 0.83 : 0.44,
        7400,
        3300,
        (critical ? 1.48 : 3.47) + Math.random() * 0.16,
        rate * (0.96 + Math.random() * 0.09),
        0.056,
      );
    }
  } else if (type === "load" && g.loading) {
    // The latch, then the spent brass. Only schedule sounds for this stage.
    cue(noise, 0, 0.12, 0.37, 7600, 720);
    cue(null, 0.04, 0.1, 0.17, 510, 146);
    for (let i = 0; i < 6 - g.p.ammo; i++) {
      const at = 0.29 + i * 0.031;
      cue(noise, at, 0.065, 0.16, 8400, 1350);
      cue(null, at, 0.08, 0.045, 2400 + 137 * i, 1530);
    }
  } else if (type === "seat round") {
    cue(noise, 0, 0.074, 0.38, 7800, 680);
    cue(null, 0, 0.073, 0.105, 1650 + 45 * g.p.ammo, 780);
    cue(noise, 0.051, 0.067, 0.18, 3600, 380);
  } else if (type === "lock cylinder") {
    cue(noise, 0, 0.13, 0.5, 7200, 300);
    cue(null, 0, 0.1, 0.24, 450, 104);
  } else if (type === "load") {
    for (const t of [
      0, 0.061, 0.28, 0.315, 0.37, 0.45, 0.68, 0.735, 0.824, 1.095, 1.134,
    ]) {
      const snap = t === 0 || t === 1.095;
      cue(noise, t, snap ? 0.19 : 0.076, snap ? 0.48 : 0.23, 8700, 520);
      cue(
        null,
        t,
        snap ? 0.1 : 0.065,
        snap ? 0.19 : 0.065,
        snap ? 540 : 1720 + Math.random() * 1300,
        snap ? 138 : 1350,
      );
    }
  } else if (type === "wind up jets") {
    squeal([1.54, 0.06, 2.13][id], 0.7, 0.76, 0.76);
    cue(noise, 0.25, 0.68, 0.38, 120, 1100);
  } else if (type === "jet sweep") {
    cue(noise, 0, 0.68, 0.5, 1100, 270, 0, 1, 0.29);
    cue(null, 0.14, 0.12, 0.32, 250, 86);
    cue(noise, 0.35, 0.42, 0.55, 230, 2600);
  } else if (type === "launch apple") {
    cue(null, 0, 0.14, 0.34, 87, 398);
    cue(noise, 0, 0.16, 0.3, 420, 1300);
    cue(null, 0.06, 0.27, 0.08, 480, 940);
  } else if (type === "return apple") {
    cue(noise, 0, 0.19, 0.52, 2300, 260);
    cue(null, 0, 0.31, 0.41, 1250, 350);
  } else if (type === "apple burst" || type === "apple smack") {
    const gain = type === "apple burst" ? 0.54 : 1;
    cue(noise, 0, 0.4, 0.92 * gain, 1350, 90);
    cue(null, 0, 0.3, 0.79 * gain, 144, 42);
    if (type === "apple smack")
      squeal([1.54, 0.06, 2.13][id], 1.28, 0.45, 0.69);
  } else if (type === "Charge") {
    squeal([1.54, 0.06, 2.13][id], 0.75, 0.48, 0.65);
  } else if (type === "lock charge") {
    cue(noise, 0, 0.36, 0.52, 1600, 140);
    cue(null, 0, 0.22, 0.42, 168, 51);
    squeal([1.54, 0.06, 2.13][id], 1.28, 0.59, 0.78);
  } else if (type === "release Charge") {
    cue(noise, 0, 0.51, 0.64, 220, 1650, 0, 1, 0.12);
    cue(null, 0, 0.26, 0.52, 119, 38);
  } else if (type === "skid") {
    cue(noise, 0, 0.46, 0.45, 2400, 90);
  } else if (type === "clash") {
    cue(noise, 0, 0.55, 0.87, 1300, 95);
    cue(null, 0, 0.51, 0.72, 156, 32);
    cue(null, 0.07, 0.29, 0.39, 390, 116);
    squeal([1.54, 0.06, 2.13][id], 0.63, 0.92, 0.85);
  } else if (attack === "Spin" && !release) {
    squeal([1.54, 0.06, 2.13][id], 1.12, 0.64, 0.84);
    cue(noise, 0, 0.66, 0.52, 200, 1900, 0, 1, 0.53);
  } else if (attack === "Spin") {
    for (const at of [0, 0.25, 0.5, 0.75]) {
      cue(noise, at, 0.31, 0.42, 3200, 130, 0, 1, 0.075);
      cue(null, at, 0.21, 0.21, 148, 48);
    }
  } else if (attack === "spin land") {
    cue(noise, 0, 0.43, 0.48, 1200, 120);
    cue(null, 0, 0.39, 0.48, 114, 39);
  } else if (type === "Blast") {
    cue(noise, 0, blast.windup, 0.65, 310, 4600, 0, 1, 0.32);
    cue(null, 0, blast.windup, 0.31, 70, 260, 0, 1, 0.32);
  } else if (attack === "Blast") {
    // Crack, low pressure thump, then clods falling back onto the yard.
    cue(noise, 0, 0.34, 0.78, 9600, 620);
    cue(null, 0, 0.93, 0.88, 117, 26);
    cue(noise, 0.018, 1.65, 0.94, 2100, 68, 0, 0.76, 0.042);
    cue(null, 0.078, 0.67, 0.46, 67, 33);
    for (const t of [0.19, 0.27, 0.37, 0.46, 0.61, 0.75])
      cue(noise, t, 0.16, 0.18, 2900, 160);
  } else if (boss && !release) {
    squeal(
      [1.54, 0.06, 2.13][id],
      [0.66, 0.86, 1.12][id],
      1.45,
      attack === "Triple spray" ? 0.48 : 0.76,
    );
    if (attack === "Laser eyes") cue(null, 0, 1.25, 0.13, 250, 1340, 0, 1, 1.1);
    if (attack === "Roll") cue(noise, 0, 1.48, 0.65, 140, 2700, 0, 1, 1.15);
  } else if (boss && attack === "Roll") {
    cue(noise, 0, 0.45, 0.34, 800, 125);
    if (g.night) {
      for (const at of contacts) {
        cue(noise, at, 0.42, 0.4, 1100, 95);
        cue(null, at, 0.32, at > 1.5 ? 0.6 : 0.42, 106, 33);
      }
    } else {
      cue(
        noise,
        0,
        blast.pullTime,
        0.56,
        240,
        2600,
        0,
        0.76,
        blast.pullTime - 0.19,
      );
      cue(noise, 0.12, 2.85, 0.35, 430, 1350, 0, 0.88, 1.17);
      cue(noise, blast.pullTime - 0.05, 0.31, 0.53, 910, 110);
    }
  } else if (boss && attack === "Laser eyes") {
    cue(null, 0, 1.4, 0.15, 1440, 143);
    cue(noise, 0, 1.35, 0.24, 4500, 900);
  } else if (boss && ["Shockwave", "Slam"].includes(attack)) {
    cue(noise, 0, 1.15, 0.88, 1700, 60);
    cue(null, 0, 0.68, 0.78, 136, 36);
    cue(noise, 0.055, 0.55, 0.44, 2800, 160);
    for (const t of [0.09, 0.17, 0.27, 0.39])
      cue(noise, t, 0.14, 0.21, 1620, 200);
  } else {
    const count = boss ? 18 : type === "break" ? 10 : 3;
    for (let k = 0; k < count; k++) {
      const t = k * 0.053,
        s = type.includes("Rear") ? 83 : 170 + Math.random() * 190;
      cue(noise, t, 0.18, 0.17, 500 + Math.random() * 2000, 110);
      cue(null, t, 0.105, 0.117, s, s * 0.3);
    }
    if (["break", "lose", "finish"].includes(type)) squeal(0.05, 0.58, 2, 0.8);
    if (type === "ouch") squeal(3.55, 0.88, 0.53, 0.47);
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
    case "power":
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
