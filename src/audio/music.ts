import type { Edition } from "../farm/edition";

const winter = new URL("../assets/audio/pig-bells.mp3", import.meta.url);
// One stereo master. Only the four 32-beat combat sections loop.
const winterCues = {
  trio: [0, 16],
  duo: [16, 32],
  solo: [32, 48],
  quiet: [48, 52.2],
  santa: [52.2, 68.2],
  won: [68.2, 70.2],
} as const;
type WinterCue = keyof typeof winterCues;

const tracks = [
  {
    main: new URL("../assets/audio/battle-jungle.mp3", import.meta.url),
    chase: new URL("../assets/audio/chase-jungle.mp3", import.meta.url),
    finale: new URL("../assets/audio/finale-jungle.mp3", import.meta.url),
    bpm: 174,
  },
  {
    main: new URL("../assets/audio/battle-dub.mp3", import.meta.url),
    chase: new URL("../assets/audio/chase-dub.mp3", import.meta.url),
    finale: new URL("../assets/audio/finale-dub.mp3", import.meta.url),
    bpm: 168,
  },
  {
    main: new URL("../assets/audio/battle-rave.mp3", import.meta.url),
    chase: new URL("../assets/audio/chase-rave.mp3", import.meta.url),
    finale: new URL("../assets/audio/finale-rave.mp3", import.meta.url),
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
  private winterCue?: WinterCue;
  private winterStart = 0;
  private readonly winterVoices = new Map<AudioBufferSourceNode, GainNode>();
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

  private async playWinter(cue: WinterCue, elapsed: number) {
    if (this.winterCue === cue) return;
    this.winterCue = cue;
    const revision = ++this.revision;
    const requested = this.ctx.currentTime;
    try {
      const loaded = this.buffer(winter);
      const data = loaded instanceof Promise ? await loaded : loaded;
      if (revision !== this.revision) return;
      const now = this.ctx.currentTime;
      const [start, end] = winterCues[cue];
      const loop = cue !== "quiet" && cue !== "won";
      // The first three arrangements share a downbeat. Keep the same note
      // on a kill, including after any number of laps around the loop.
      if (!this.winterVoices.size || cue === "santa") this.winterStart = now;
      const offset = loop
        ? (now - this.winterStart) % (end - start)
        : elapsed + (now - requested);

      // Use a short splice so the major and minor thirds never sustain together.
      const fade = 0.035;
      for (const [source, gain] of this.winterVoices) {
        const current = gain.gain.value;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(current, now);
        gain.gain.linearRampToValueAtTime(0, now + fade);
        source.stop(now + fade);
      }
      if (offset >= end - start) return;
      const source = this.ctx.createBufferSource();
      const fader = this.ctx.createGain();
      source.buffer = data;
      source.connect(fader).connect(this.output);
      const attack = this.winterVoices.size ? fade : 0.008;
      this.winterVoices.set(source, fader);
      source.onended = () => {
        source.disconnect();
        fader.disconnect();
        this.winterVoices.delete(source);
      };
      fader.gain.setValueAtTime(0, now);
      fader.gain.linearRampToValueAtTime(1, now + attack);
      if (loop) {
        source.loop = true;
        source.loopStart = start;
        source.loopEnd = end;
        source.start(now, start + offset);
      } else {
        source.start(now, start + offset, end - start - offset);
      }
    } catch (error) {
      if (revision === this.revision) {
        this.winterCue = undefined;
        console.warn("Winter music unavailable", error);
      }
    }
  }

  play(edition: Edition, cue: WinterCue = "trio", elapsed = 0) {
    if (this.edition && this.edition !== edition) this.stop(true);
    if (edition === "winter") {
      this.edition = edition;
      void this.playWinter(cue, elapsed);
    } else if (!this.edition && this.stage !== 3) {
      this.edition = edition;
      void this.queue();
    }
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
    for (const [source, fader] of this.winterVoices) {
      source.onended = null;
      source.stop();
      source.disconnect();
      fader.disconnect();
    }
    this.winterVoices.clear();
    this.winterCue = undefined;
    this.current?.release();
    this.next?.release();
    this.current = this.next = undefined;
    if (menu) this.buffers.clear();
    else this.retain(this.edition === "winter" ? winter : this.peek().main);
    this.edition = undefined;
    this.stage = 0;
  }
}
