import { contacts } from "./roll";
import { pressure } from "./spray";
import type { Game } from "./sim";
let ctx: AudioContext | undefined,
  bus: DynamicsCompressorNode,
  hog: AudioBuffer | undefined,
  report: AudioBuffer | undefined,
  noise: AudioBuffer;
let music: AudioBuffer | undefined,
  howl: AudioBuffer | undefined,
  theme: AudioBufferSourceNode | undefined,
  level: GainNode | undefined,
  wanted = false;
export function score(play: boolean) {
  wanted = play;
  if (!play) {
    theme?.stop();
    theme = undefined;
    level = undefined;
    return;
  }
  if (!ctx || !music || theme) return;
  theme = ctx.createBufferSource();
  theme.buffer = music;
  theme.loop = true;
  level = ctx.createGain();
  level.gain.value = 0.29;
  theme.connect(level).connect(bus);
  theme.start();
}
const active = new Set<AudioScheduledSourceNode>();
export function silence() {
  score(false);
  for (const n of active) n.stop();
  active.clear();
}
export function unlock() {
  if (!window.AudioContext) return;
  if (!ctx) {
    const c = (ctx = new AudioContext());
    bus = c.createDynamicsCompressor();
    bus.threshold.value = -16;
    bus.ratio.value = 7;
    bus.connect(c.destination);
    noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const raw = noise.getChannelData(0);
    for (let j = 0; j < raw.length; j++) raw[j] = Math.random() * 2 - 1;
    fetch(new URL("./assets/audio/howl.mp3", import.meta.url))
      .then((r) => r.arrayBuffer())
      .then((a) => c.decodeAudioData(a))
      .then((b) => (howl = b))
      .catch(() => console.warn("Howl unavailable"));
    fetch(new URL("./assets/audio/pig-bells.mp3", import.meta.url))
      .then((r) => r.arrayBuffer())
      .then((a) => c.decodeAudioData(a))
      .then((b) => {
        music = b;
        score(wanted);
      })
      .catch(() => console.warn("Music unavailable"));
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
export function sound(
  type: string,
  g: Game,
  x: number,
  id: number,
  z: number,
  height = 0,
) {
  if (!ctx || type === "rage" || type === "win") return;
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
    "Roll",
    "hoof",
    "launch",
    "Rear blast",
  ].includes(attack);
  const pan = c.createStereoPanner(),
    p = g.p;
  const impact = ["hit", "crit", "gib", "far", "dust"].includes(type);
  const distance = Math.hypot(x - p.x, z - p.z);
  if (boss || impact || type === "splash")
    pan.pan.value = Math.tanh(
      ((x - p.x) * Math.cos(p.yaw) + (z - p.z) * Math.sin(p.yaw)) / 7,
    );
  pan.connect(bus);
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
      filter.type = "lowpass";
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
    env.gain.exponentialRampToValueAtTime(0.0001, start + d);
    env.connect(pan);
    active.add(src);
    src.onended = () => active.delete(src);
    src.start(start, offset);
    src.stop(start + d);
  }
  function squeal(offset: number, rate: number, d: number, level: number) {
    if (hog)
      cue(hog, 0, d, level, 7600, 3800, offset, rate, Math.min(0.22, d * 0.34));
    else cue(noise, 0, d, 0.35, 220, 1700, 0, 1, 0.2);
  }
  if (release && attack === "Rear blast") {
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
    if (level) {
      level.gain.cancelScheduledValues(now);
      level.gain.setTargetAtTime(0.08, now, 0.04);
      level.gain.setTargetAtTime(0.29, now + 1.38, 0.35);
    }
    const cry = howl ?? hog;
    if (cry) {
      const source = c.createBufferSource(),
        gain = c.createGain();
      source.buffer = cry;
      source.playbackRate.value = [0.95, 0.79, 1.08][id] ?? 1;
      gain.gain.value = 0.95;
      source.connect(gain).connect(pan);
      active.add(source);
      source.onended = () => active.delete(source);
      source.start(now, 0, howl ? howl.duration : 2.7);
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
  } else if (type === "shot") {
    if (report) {
      const shot = c.createBufferSource(),
        gain = c.createGain();
      shot.buffer = report;
      shot.playbackRate.value = 0.965 + Math.random() * 0.07;
      gain.gain.value = 0.91;
      shot.connect(gain).connect(pan);
      active.add(shot);
      shot.onended = () => active.delete(shot);
      shot.start();
    } else cue(noise, 0, 0.49, 0.87, 11000, 260);
    cue(null, 0, 0.23, 0.49, 142, 36);
    cue(noise, 0.16, 0.069, 0.17, 7800, 1200);
    cue(null, 0.17, 0.047, 0.061, 1610, 1080);
  } else if (impact) {
    const delay = 0.028 + distance / 340,
      gain = 1 / (1 + distance * 0.062);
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
    for (const at of contacts) {
      cue(noise, at, 0.42, 0.4, 1100, 95);
      cue(null, at, 0.32, at > 1.5 ? 0.6 : 0.42, 106, 33);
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
