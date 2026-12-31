import type { Game } from "../farm/sim";

type Mixer = {
  c: AudioContext;
  effects: GainNode;
  active: Set<AudioScheduledSourceNode>;
  noise: AudioBuffer;
  hog?: AudioBuffer;
  report?: AudioBuffer;
};

let inhale: AudioParam | undefined;
export function resetBreath() {
  inhale = undefined;
}

export type Effect = ReturnType<typeof createEffect>;

// Schedule all layers of one effect against a common clock and pan.
export function createEffect(
  { c, active, effects, noise, hog, report }: Mixer,
  type: string,
  g: Game,
  x: number,
  id: number,
  z: number,
  height: number,
) {
  const now = c.currentTime,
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
    "apple plop",
    "crunch",
    "trot",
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
    sustain = 0,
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
    if (sustain > 0) env.gain.setValueAtTime(level, start + sustain);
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

  return {
    type,
    g,
    c,
    now,
    id,
    height,
    active,
    noise,
    hog,
    report,
    release,
    attack,
    boss,
    breath,
    pan,
    impact,
    distance,
    cue,
    polish,
    squeal,
  };
}
