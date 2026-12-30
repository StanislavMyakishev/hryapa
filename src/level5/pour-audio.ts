const pourUrl = new URL("../assets/pour.wav", import.meta.url);

export function pourAudio() {
  let context: AudioContext | undefined;
  let clip: AudioBuffer | undefined;
  let playing:
    | { source: AudioBufferSourceNode; gain: GainNode; start: number }
    | undefined;

  function prepare() {
    if (!context) {
      const ctx = (context = new AudioContext());
      void fetch(pourUrl)
        .then((r) => r.arrayBuffer())
        .then((bytes) => ctx.decodeAudioData(bytes))
        .then((buffer) => {
          clip = buffer;
        })
        .catch((error) => console.warn("Pour audio unavailable", error));
    }
    if (context.state === "suspended") void context.resume();
    return context;
  }

  function stop(tap = false) {
    if (!playing || !context) return;
    const { gain, source, start } = playing;
    const end = Math.max(context.currentTime, start + (tap ? 0.16 : 0));
    gain.gain.setValueAtTime(0.9, end);
    gain.gain.linearRampToValueAtTime(0, end + 0.035);
    source.stop(end + 0.04);
    playing = undefined;
  }

  function play() {
    if (!context || !clip) return;
    stop();
    const source = context.createBufferSource(),
      gain = context.createGain();
    source.buffer = clip;
    source.loop = true;
    source.loopStart = 0.25;
    source.loopEnd = clip.duration;
    gain.gain.value = 0.9;
    source.connect(gain).connect(context.destination);
    playing = { source, gain, start: context.currentTime };
    source.start();
  }
  return { prepare, play, stop };
}
