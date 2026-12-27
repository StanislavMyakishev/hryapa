import type { Race } from "./race";
import type { motor } from "./sound";

// Share the engine's audio clock. Suspending it freezes both the playback
// head and gain curves, including a fall or an incoming club swing.
export function raceMusic({ ctx, master }: ReturnType<typeof motor>) {
  const music = ctx.createGain();
  music.gain.value = 0;
  music.connect(master);
  let clip: AudioBuffer | undefined;
  let source: AudioBufferSourceNode | undefined;
  let current = 0;

  // Decode once, during the countdown. Only update() can start playback,
  // so an old promise resolving at the grid cannot revive a previous race.
  void fetch(new URL("../assets/audio/hryap-it.mp3", import.meta.url))
    .then((response) => response.arrayBuffer())
    .then((data) => ctx.decodeAudioData(data))
    .then((buffer) => {
      clip = buffer;
    })
    .catch(() => console.warn("Hog Cup music unavailable"));

  function volume(level: number) {
    if (current === level) return;
    const gain = music.gain;
    gain.setTargetAtTime(
      level,
      ctx.currentTime,
      level === 0 ? 0.016 : level < current ? 0.032 : 0.144,
    );
    current = level;
  }
  function stop() {
    if (!source) return;
    const old = source;
    source = undefined;
    volume(0);
    old.stop(ctx.currentTime + 0.11);
    old.onended = () => old.disconnect();
  }
  function update(r: Race, enabled: boolean) {
    if (!r.started || r.countdown || r.finishAt !== undefined) {
      stop();
      return;
    }
    if (!clip) return;
    if (!source && enabled) {
      source = ctx.createBufferSource();
      source.buffer = clip;
      source.loop = true;
      source.loopEnd = clip.duration;
      source.connect(music);
      source.start(ctx.currentTime, r.time % clip.duration);
    }
    const alert = r.brawl.impact < 0.47 || r.racers.some((p) => !p.leaving);
    volume(!enabled ? 0 : r.spill ? 0.44 : alert ? 0.53 : 0.89);
  }
  return { update, stop };
}
