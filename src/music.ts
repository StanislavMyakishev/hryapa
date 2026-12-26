import type { Edition } from "./edition";

const winter = new URL("./assets/audio/pig-bells.mp3", import.meta.url);
const tracks = [
  {
    main: new URL("./assets/audio/battle-jungle.mp3", import.meta.url),
    chase: new URL("./assets/audio/chase-jungle.mp3", import.meta.url),
    bpm: 174,
  },
  {
    main: new URL("./assets/audio/battle-dub.mp3", import.meta.url),
    chase: new URL("./assets/audio/chase-dub.mp3", import.meta.url),
    bpm: 168,
  },
  {
    main: new URL("./assets/audio/battle-rave.mp3", import.meta.url),
    chase: new URL("./assets/audio/chase-rave.mp3", import.meta.url),
    bpm: 176,
  },
];
type Track = (typeof tracks)[number];

// The two channels of each chase file are separate mono arrangements, aligned
// sample for sample with the stereo track. Keep the master volume unchanged.
const levels = [
  [1, 0, 0],
  [0.925, 0.265, 0],
  [0.851, 0, 0.265],
  [0, 0, 0],
];

function schedule(
  ctx: AudioContext,
  output: AudioNode,
  track: Track,
  buffer: AudioBuffer,
  at: number,
) {
  const source = ctx.createBufferSource();
  const dry = ctx.createGain();
  source.buffer = buffer;
  source.connect(dry);
  dry.connect(output);
  const start = Math.max(at, ctx.currentTime);
  const end = start + buffer.duration;
  source.start(start);

  const gains = [dry];
  let layer: AudioBufferSourceNode | undefined,
    splitter: ChannelSplitterNode | undefined;
  let closed = false;
  let ramp = { from: levels[0], to: levels[0], when: start, until: start };
  const beat = 60 / track.bpm;

  function blend(stage: number, joining = false) {
    // Stay at full strength if the optional arrangement is unavailable.
    if (!layer && stage !== 3) return;
    const now = ctx.currentTime;
    const target = levels[stage];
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
    for (const [i, node] of gains.entries()) {
      const gain = node.gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(from[i], now);
      if (!immediate) {
        gain.setValueAtTime(from[i], when);
        gain.linearRampToValueAtTime(target[i], until);
      }
    }
    ramp = { from, to: target, when, until };
  }

  function addLayer(data: AudioBuffer, stage: number) {
    if (
      closed ||
      data.numberOfChannels !== 2 ||
      Math.abs(data.duration - buffer.duration) > 0.06
    )
      return;
    const at = Math.max(start, ctx.currentTime + 0.03);
    if (at >= end - 0.1) return;
    layer = ctx.createBufferSource();
    splitter = ctx.createChannelSplitter(2);
    layer.buffer = data;
    layer.connect(splitter);
    for (let channel = 0; channel < 2; channel++) {
      const node = ctx.createGain();
      node.gain.value = 0;
      splitter.connect(node, channel);
      node.connect(output);
      gains.push(node);
    }
    layer.start(at, at - start);
    blend(stage, true);
  }

  function release() {
    closed = true;
    source.onended = null;
    source.stop();
    source.disconnect();
    layer?.stop();
    layer?.disconnect();
    splitter?.disconnect();
    for (const node of gains) node.disconnect();
  }
  return { track, source, start, end, blend, addLayer, release };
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

  private async queue(after?: Song) {
    const revision = this.revision;
    for (let attempt = 0; attempt < tracks.length; attempt++) {
      const track = this.peek();
      if (after)
        this.retain(
          after.track.main,
          after.track.chase,
          track.main,
          track.chase,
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
      const song = schedule(
        this.ctx,
        this.output,
        track,
        data,
        after?.end ?? this.ctx.currentTime,
      );
      song.source.onended = () => {
        song.release();
        if (this.current !== song) return;
        if (this.next) this.promote(this.next);
        else {
          this.current = undefined;
          void this.queue();
        }
      };
      if (after) this.next = song;
      else this.promote(song);
      try {
        song.addLayer(await this.buffer(track.chase), this.stage);
      } catch (error) {
        if (revision === this.revision)
          console.warn("Optional music layer unavailable", error);
      }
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
    this.stage = stage;
    this.current?.blend(stage);
    this.next?.blend(stage);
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
