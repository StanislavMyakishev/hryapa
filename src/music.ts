import type { Edition } from "./edition";

const winter = new URL("./assets/audio/pig-bells.mp3", import.meta.url);
const tracks = [
  {
    main: new URL("./assets/audio/battle-jungle.mp3", import.meta.url),
    chase: new URL("./assets/audio/chase-jungle.mp3", import.meta.url),
    finale: new URL("./assets/audio/finale-jungle.mp3", import.meta.url),
    bpm: 174,
  },
  {
    main: new URL("./assets/audio/battle-dub.mp3", import.meta.url),
    chase: new URL("./assets/audio/chase-dub.mp3", import.meta.url),
    finale: new URL("./assets/audio/finale-dub.mp3", import.meta.url),
    bpm: 168,
  },
  {
    main: new URL("./assets/audio/battle-rave.mp3", import.meta.url),
    chase: new URL("./assets/audio/chase-rave.mp3", import.meta.url),
    finale: new URL("./assets/audio/finale-rave.mp3", import.meta.url),
    bpm: 176,
  },
];
type Track = (typeof tracks)[number];

// Each stage is a complete, time-aligned stereo mix. The shared beat and
// grunts stay at constant gain through a linear crossfade. Match the first
// mix to the previous combat level while leaving headroom for the voice.
const mixGain = 0.78;
const levels = [
  [mixGain, 0, 0],
  [0, mixGain, 0],
  [0, 0, mixGain],
  [0, 0, 0],
];

function schedule(
  ctx: AudioContext,
  output: AudioNode,
  track: Track,
  buffer: AudioBuffer,
  at: number,
) {
  const start = Math.max(at, ctx.currentTime);
  const end = start + buffer.duration;
  function playMix(data: AudioBuffer, when: number, volume: number) {
    const source = ctx.createBufferSource();
    const fader = ctx.createGain();
    source.buffer = data;
    fader.gain.value = volume;
    source.connect(fader).connect(output);
    source.start(when, when - start);
    return { source, fader };
  }
  const main = playMix(buffer, start, mixGain);
  const mixes = [main];
  let closed = false;
  let ramp = { from: levels[0], to: levels[0], when: start, until: start };
  const beat = 60 / track.bpm;

  function blend(stage: number, joining = false) {
    // A kill can beat the download. Keep the strongest available mix
    // playing until the requested one joins, even if a file is missing.
    while (stage > 0 && stage < 3 && !mixes[stage]) stage--;
    const target = levels[stage];
    if (ramp.to === target) return;
    const now = ctx.currentTime;
    const immediate = start >= now || (joining && now - start < 0.1);
    const when = immediate
      ? now
      : start + Math.ceil((now - start + 0.04) / beat) * beat;
    const until = immediate ? now : when + beat * (stage === 3 ? 4 : 3);
    // A second kill can arrive mid-fade. Start from the gain actually audible
    // at this instant, then change arrangements on the next beat.
    const progress =
      now >= ramp.until
        ? 1
        : Math.max(0, (now - ramp.when) / (ramp.until - ramp.when));
    const from = immediate
      ? target
      : ramp.from.map((v, i) => v + (ramp.to[i] - v) * progress);
    for (const [i, mix] of mixes.entries()) {
      if (!mix) continue;
      const gain = mix.fader.gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(from[i], now);
      if (!immediate) {
        gain.setValueAtTime(from[i], when);
        gain.linearRampToValueAtTime(target[i], until);
      }
    }
    ramp = { from, to: target, when, until };
  }

  function addMix(index: 1 | 2, data: AudioBuffer, stage: number) {
    if (
      closed ||
      mixes[index] ||
      stage === 3 ||
      data.numberOfChannels !== 2 ||
      Math.abs(data.duration - buffer.duration) > 0.06
    )
      return;
    const when = Math.max(start, ctx.currentTime + 0.03);
    if (when >= end - 0.1) return;
    mixes[index] = playMix(data, when, 0);
    blend(stage, true);
  }

  function release() {
    closed = true;
    main.source.onended = null;
    for (const mix of mixes) {
      if (!mix) continue;
      mix.source.stop();
      mix.source.disconnect();
      mix.fader.disconnect();
    }
  }
  return { track, source: main.source, start, end, blend, addMix, release };
}

type Song = ReturnType<typeof schedule>;

export class BattleMusic {
  private edition?: Edition;
  private stage = 0;
  private revision = 0;
  private readonly buffers = new Map<URL, AudioBuffer | Promise<AudioBuffer>>();
  private loop?: AudioBufferSourceNode;
  private current?: Song;
  private next?: Song;
  private order: Track[] = [];
  private last?: Track;

  constructor(
    private readonly ctx: AudioContext,
    private readonly output: AudioNode,
  ) {}

  private buffer(url: URL) {
    const cached = this.buffers.get(url);
    if (cached) return cached;
    const loading = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error("Music HTTP " + response.status);
        return response.arrayBuffer();
      })
      .then((bytes) => this.ctx.decodeAudioData(bytes))
      .then((data) => {
        // An old decode must never refill the cache after leaving the game.
        if (this.buffers.get(url) === loading) this.buffers.set(url, data);
        return data;
      })
      .catch((error) => {
        if (this.buffers.get(url) === loading) this.buffers.delete(url);
        throw error;
      });
    this.buffers.set(url, loading);
    return loading;
  }

  private retain(...urls: URL[]) {
    for (const url of this.buffers.keys())
      if (!urls.includes(url)) this.buffers.delete(url);
  }

  // A queued song stays at the front of the shuffle bag until it starts.
  private peek() {
    if (!this.order.length) {
      this.order = [...tracks];
      for (let n = this.order.length - 1; n > 0; n--) {
        const j = Math.floor(Math.random() * (n + 1));
        [this.order[n], this.order[j]] = [this.order[j], this.order[n]];
      }
      if (this.order[0] === this.last) {
        const j = 1 + Math.floor(Math.random() * (this.order.length - 1));
        [this.order[0], this.order[j]] = [this.order[j], this.order[0]];
      }
    }
    return this.order[0];
  }

  private promote(song: Song) {
    this.current = song;
    this.last = this.order.shift();
    this.next = undefined;
    void this.queue(song);
  }

  private async loadMix(song: Song, index: 1 | 2) {
    const revision = this.revision;
    try {
      const url = index === 1 ? song.track.chase : song.track.finale;
      song.addMix(index, await this.buffer(url), this.stage);
    } catch (error) {
      if (revision === this.revision)
        console.warn("Optional combat mix unavailable", error);
    }
  }

  private async queue(after?: Song) {
    const revision = this.revision;
    for (let attempt = 0; attempt < tracks.length; attempt++) {
      const track = this.peek();
      if (after)
        this.retain(
          after.track.main,
          after.track.chase,
          after.track.finale,
          track.main,
          track.chase,
          track.finale,
        );
      let data: AudioBuffer;
      try {
        data = await this.buffer(track.main);
      } catch (error) {
        if (revision !== this.revision || after !== this.current) return;
        this.order.shift();
        console.warn("Skipping unavailable music track", error);
        continue;
      }
      if (revision !== this.revision || after !== this.current) return;
      if (this.stage === 3) return;
      const song = schedule(
        this.ctx,
        this.output,
        track,
        data,
        after?.end ?? this.ctx.currentTime,
      );
      song.source.onended = () => {
        song.release();
        if (this.current !== song || this.stage === 3) return;
        if (this.next) this.promote(this.next);
        else {
          this.current = undefined;
          void this.queue();
        }
      };
      if (after) this.next = song;
      else this.promote(song);
      void this.loadMix(song, 1);
      if (this.stage > 0) void this.loadMix(song, 2);
      return;
    }
  }

  winterPitch(low: boolean) {
    if (this.loop)
      this.loop.playbackRate.setTargetAtTime(
        low ? 0.76 : 1,
        this.ctx.currentTime,
        0.45,
      );
  }
  private async playWinter() {
    const revision = this.revision;
    try {
      const loaded = this.buffer(winter);
      // A rematch can start synchronously from the decoded loop.
      const data = loaded instanceof Promise ? await loaded : loaded;
      if (revision !== this.revision) return;
      const source = (this.loop = this.ctx.createBufferSource());
      source.buffer = data;
      source.loop = true;
      // Added grit and low-end punch on the original Pig Bells loop.
      const drive = this.ctx.createWaveShaper(),
        bass = this.ctx.createBiquadFilter();
      drive.curve = Float32Array.from(
        { length: 512 },
        (_, j) => Math.tanh((j / 255.5 - 1) * 1.8) * 0.72,
      );
      bass.type = "lowshelf";
      bass.frequency.value = 130;
      bass.gain.value = 2;
      source.connect(drive).connect(bass).connect(this.output);
      source.start();
    } catch (error) {
      if (revision === this.revision)
        console.warn("Winter music unavailable", error);
    }
  }

  play(edition: Edition) {
    if (this.edition === edition || this.stage === 3) return;
    if (this.edition) this.stop(true);
    this.edition = edition;
    if (edition === "winter") void this.playWinter();
    else void this.queue();
  }

  setStage(dead: number) {
    const stage = Math.max(0, Math.min(3, Math.floor(dead)));
    if (stage === this.stage) return;
    // Keep the opening preload to two mixes per song. The first kill
    // starts fetching the finale for both sides of a playlist boundary.
    const needFinale = this.stage === 0 && stage < 3;
    this.stage = stage;
    for (const song of [this.current, this.next]) {
      if (!song) continue;
      song.blend(stage);
      if (needFinale) void this.loadMix(song, 2);
    }
  }

  stop(menu: boolean) {
    this.revision++;
    if (this.next && this.ctx.currentTime >= this.next.start)
      this.last = this.order.shift();
    this.loop?.stop();
    this.loop?.disconnect();
    this.loop = undefined;
    this.current?.release();
    this.next?.release();
    this.current = this.next = undefined;
    if (menu) this.buffers.clear();
    else this.retain(this.edition === "winter" ? winter : this.peek().main);
    this.edition = undefined;
    this.stage = 0;
  }
}
