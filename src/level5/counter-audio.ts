const url = new URL("../assets/counter-fx.wav", import.meta.url);
// Each one-second slot in the bank starts with the corresponding effect.
const slots = {
  slide: 0,
  lift: 1,
  gulp: 2,
  steps: 3,
  tip: 4,
  miss: 5,
  perfect: 6,
};

export function counterAudio() {
  let ctx: AudioContext | undefined, bank: AudioBuffer | undefined;
  const active = new Set<AudioBufferSourceNode>();
  function prepare(context: AudioContext) {
    if (ctx) return;
    ctx = context;
    void fetch(url)
      .then((r) => r.arrayBuffer())
      .then((bytes) => context.decodeAudioData(bytes))
      .then((buffer) => {
        bank = buffer;
      })
      .catch((error) => console.warn("Counter sounds unavailable", error));
  }
  function play(
    cue: keyof typeof slots,
    volume: number,
    pan: number,
    rate = 1,
  ) {
    if (!ctx || !bank) return;
    const source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      position = ctx.createStereoPanner();
    source.buffer = bank;
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    position.pan.value = pan;
    source.connect(gain).connect(position).connect(ctx.destination);
    source.onended = () => active.delete(source);
    active.add(source);
    source.start(0, slots[cue], 0.95);
  }
  function stop() {
    for (const s of active) s.stop();
    active.clear();
  }
  return { prepare, play, stop };
}
