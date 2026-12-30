import { rideTiming, type Departure } from "../farm/barn/departure";
import type { Edition } from "../farm/edition";

// A four-stroke V-twin fires twice in two revolutions, with alternating gaps.
// A low exhaust pulse, ringing pipe and filtered combustion noise decay at
// different rates. Wrap each tail into the buffer for a seamless idle loop.
function engine(ctx: AudioContext) {
  const rate = Math.min(24000, ctx.sampleRate);
  const buffer = ctx.createBuffer(1, Math.round(1.5 * rate), rate);
  const data = buffer.getChannelData(0);
  for (let n = 0; n < 24; n++) {
    const start = Math.round(((n - (n % 2) * 0.125) * data.length) / 24);
    const strength = 0.8 + Math.random() * 0.2;
    let hiss = 0;
    for (let j = 0; j < rate * 0.106; j++) {
      const t = j / rate;
      hiss = 0.76 * hiss + 0.24 * (Math.random() * 2 - 1);
      const phase = 2 * Math.PI * (46 * t + 0.56 * (1 - Math.exp(-126 * t)));
      const pulse = Math.sin(phase) * Math.exp(-47 * t);
      const pipe = 0.39 * Math.sin(phase * 2.73) * Math.exp(-79 * t);
      const grit = 1.1 * hiss * Math.exp(-130 * t);
      data[(start + j) % data.length] += strength * (pulse + pipe + grit);
    }
  }
  return buffer;
}

export function rideAudio(
  ctx: AudioContext,
  output: AudioNode,
  noise: AudioBuffer,
  edition: Edition,
  ride: Pick<Departure, "opening" | "throttle" | "speed" | "distance" | "time">,
  emit: (type: "bells" | "gate-stop") => void,
  continuous = false,
) {
  function loop(buffer: AudioBuffer, type: BiquadFilterType, offset: number) {
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();
    filter.type = type;
    filter.Q.value = 0.8;
    amp.gain.value = 0;
    source.loop = true;
    source.buffer = buffer;
    source.connect(filter).connect(amp).connect(output);
    source.start(ctx.currentTime, offset);
    return {
      follow(gain: number, pitch: number, cutoff: number) {
        const now = ctx.currentTime;
        amp.gain.setTargetAtTime(gain, now, 0.035);
        source.playbackRate.setTargetAtTime(pitch, now, 0.045);
        filter.frequency.setTargetAtTime(cutoff, now, 0.065);
      },
      stop() {
        source.stop();
        source.disconnect();
        filter.disconnect();
        amp.disconnect();
      },
    };
  }

  const wind = loop(noise, "lowpass", 0);
  const vehicle =
    edition === "winter"
      ? loop(noise, "bandpass", 1.34)
      : loop(engine(ctx), "lowpass", 0);
  let nextBell = rideTiming.seated,
    gateOpen = ride.opening === 1;
  function update() {
    const { time, opening } = ride;
    const speed = continuous ? ride.throttle * 16 : ride.speed;
    const run = ride.throttle;
    const fade = continuous
      ? 1
      : Math.max(0, Math.min(1, (rideTiming.end - time) / 0.65));
    const gust = 0.91 + 0.09 * Math.sin(time * 5.3);
    wind.follow(run * fade * 0.43 * gust, 0.84 + run * 0.32, 160 + 1580 * run);
    if (!gateOpen && opening === 1) {
      gateOpen = true;
      emit("gate-stop");
    }
    if (edition === "winter") {
      const scrape = 0.83 + 0.17 * Math.sin(ride.distance * 2.6);
      vehicle.follow(
        Math.sqrt(run) * fade * 0.31 * scrape,
        0.62 + run * 0.43,
        1340 + 2400 * run,
      );
      if (time >= nextBell && fade === 1) {
        emit("bells");
        nextBell = time + (0.54 + Math.random() * 0.38) / (1 + run);
      }
      return;
    }
    // Crank, catch, then drop the revs briefly on each upshift.
    const crank = continuous ? 1 : time - rideTiming.seated - 0.11;
    const shift = speed >= 10.6 ? 10.6 : speed >= 5.4 ? 5.4 : 0;
    const rev = 1 + 0.271 * speed - shift * 0.156 + 0.025 * Math.sin(19 * time);
    const catchUp = 0.48 * Math.exp(-Math.max(0, crank - 0.35) * 7);
    const gain = crank < 0 ? 0 : crank < 0.35 ? 0.21 : 0.45 + 0.12 * run;
    const pitch =
      crank < 0.35 ? 0.31 + Math.max(0, crank) * 0.91 : rev + catchUp;
    vehicle.follow(gain * fade, pitch, 740 + run * 1980);
  }
  return {
    ride,
    update,
    stop() {
      vehicle.stop();
      wind.stop();
    },
  };
}
