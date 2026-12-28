import "./television.css";
import { paintRoom } from "./tv-room";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const greeting = new URL("./assets/audio/multiverse.wav", import.meta.url).href;

// A short transport clunk followed by the tape head picking up static.
function loadTape() {
  if (!window.AudioContext) return;
  const ctx = new AudioContext();
  const noise = ctx.createBuffer(
    1,
    Math.floor(ctx.sampleRate * 0.88),
    ctx.sampleRate,
  );
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / ctx.sampleRate;
    const knock = (at: number) => (t < at ? 0 : Math.exp(-(t - at) * 55));
    samples[i] =
      (Math.random() - 0.5) *
      (0.35 * knock(0) + 0.24 * knock(0.17) + 0.055 * (1 - t / 0.88));
  }
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  filter.frequency.value = 2200;
  source.buffer = noise;
  source.connect(filter).connect(ctx.destination);
  source.onended = () => void ctx.close();
  source.start(ctx.currentTime + (reduced.matches ? 0 : 2.55));
  return () => {
    if (ctx.state !== "closed") void ctx.close();
  };
}

function broadcastArt(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d")!;
  const backdrop = document.createElement("canvas");
  backdrop.width = 640;
  backdrop.height = 360;
  const bg = backdrop.getContext("2d")!;
  const sky = bg.createLinearGradient(0, 0, 0, 360);
  for (const [at, color] of [
    [0, "#08132f"],
    [0.42, "#241c56"],
    [0.68, "#712261"],
    [0.76, "#db5f80"],
    [0.77, "#28134a"],
    [1, "#080f2b"],
  ] as const)
    sky.addColorStop(at, color);
  bg.fillStyle = sky;
  bg.fillRect(0, 0, 640, 360);
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * 640,
      y = Math.random() * 259;
    bg.fillStyle = i % 3 ? "#dceaff85" : "#fff7e3";
    bg.fillRect(x, y, 2, 2);
    if (i % 18 === 0) {
      bg.fillRect(x - 3, y, 8, 2);
      bg.fillRect(x, y - 3, 2, 8);
    }
  }
  const sun = bg.createLinearGradient(0, 173, 0, 278);
  sun.addColorStop(0, "#ffdd83");
  sun.addColorStop(1, "#fe426d");
  bg.fillStyle = sun;
  for (let j = 0; j < 90; j += 2) {
    if (j > 32 && j % 10 < j * 0.07) continue;
    const dx = Math.sqrt(90 ** 2 - (90 - j) ** 2);
    bg.fillRect(320 - dx, 183 + j, dx * 2, 2);
  }
  for (let layer = 0; layer < 2; layer++) {
    bg.fillStyle = layer ? "#120c2c" : "#331647";
    for (let i = 0; i < 640; i += 3) {
      const offset = layer * 61 + i;
      const ridge =
        14 * Math.sin(offset * 0.039) +
        8 * Math.sin(offset * 0.086) +
        4 * Math.cos(offset * 0.18);
      const y = Math.min(
        275,
        245 + layer * 17 + ridge + 35 * Math.cos((i - 320) * 0.009),
      );
      bg.fillRect(i, y, 3, 278 - y);
    }
  }
  bg.strokeStyle = "#9667d8";
  bg.beginPath();
  for (let i = -16; i <= 16; i++) {
    bg.moveTo(320 + i * 20, 278);
    bg.lineTo(320 + i * 96, 360);
  }
  bg.stroke();
  return (time: number, tracking: boolean) => {
    c.drawImage(backdrop, 0, 0);
    c.fillStyle = "#a674d7";
    for (let i = 0; i < 9; i++) {
      const y = (i + time * 0.6) % 9;
      c.fillRect(0, 278 + y * y, 640, 1);
    }
    if (!time) return;
    const line = (time * 81) % 360;
    c.drawImage(backdrop, 0, line, 637, 3, 3, line, 637, 3);
    c.fillStyle = "#fff6ec15";
    c.fillRect(0, line, 640, 2);
    if (tracking) {
      for (let j = 0; j < 360; j += 4) {
        c.fillStyle = Math.random() > 0.5 ? "#130927" : "#515787";
        c.fillRect(0, j, 640, 4);
        for (let i = 0; i < 35; i++) {
          c.fillStyle = Math.random() > 0.5 ? "#babdd0" : "#242a50";
          c.fillRect(Math.random() * 640, j, Math.random() * 17, 2);
        }
      }
    }
  };
}

export function setupTelevision(
  muted: () => boolean,
  play: (rhythm: boolean) => void,
) {
  const dialog = document.querySelector<HTMLDialogElement>("#factory-choice")!;
  const room = document.getElementById("tv-room")!;
  const form = dialog.querySelector("form")!;
  const intro = document.getElementById("broadcast")!;
  const skip = document.getElementById("tv-skip")!;
  const question = document.getElementById("factory-question")!;
  const answers = document.getElementById("tv-answers")!;
  const yes = document.getElementById("choose-rhythm")!;
  const no = document.getElementById("choose-counter")!;
  const exit = document.getElementById("tv-exit")!;
  const caption = document.getElementById("tv-caption")!;
  const clock = document.getElementById("tape-time")!;
  const voice = new Audio();
  voice.dataset.tape = "voice";
  let context: AudioContext | undefined;
  let loop: Promise<AudioBuffer> | undefined;
  let bed: AudioBufferSourceNode | undefined;
  let gain: GainNode | undefined;
  let ready = false;
  function stopMusic() {
    ready = false;
    bed?.stop();
    bed = undefined;
    gain = undefined;
  }
  function prepareMusic() {
    if (!window.AudioContext) return;
    const ctx = (context ??= new AudioContext());
    void ctx.resume();
    const source = (bed = ctx.createBufferSource());
    source.loop = true;
    gain = ctx.createGain();
    source.connect(gain).connect(ctx.destination);
    loop ??= fetch(new URL("./assets/audio/night-tape.wav", import.meta.url))
      .then((response) => response.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data));
    void loop
      .then((buffer) => {
        if (bed === source) source.buffer = buffer;
      })
      .catch(() => {
        loop = undefined;
      });
  }
  const cassette = document.getElementById("cassette")!;
  const level = document.getElementById("level5")!;
  const shell = cassette.querySelector(".tape-shell")!;
  const screens = [
    dialog,
    document.getElementById("factory")!,
    document.getElementById("cream-counter")!,
  ];
  let step: "intro" | "elton" | "hero" | "end" = "intro";
  let artwork: ReturnType<typeof broadcastArt> | undefined;
  let stop: ReturnType<typeof loadTape>;
  let elapsed = 0,
    painted = -1,
    silent = false;
  let pullback: Animation[] = [];
  let returning = false;
  function finishZoom() {
    if (returning) {
      returning = false;
      dialog.close();
      room.hidden = true;
    }
    cassette.hidden = true;
    document.body.classList.remove("tv-zoom");
    for (const animation of pullback) animation.cancel();
    pullback = [];
  }
  function zoom() {
    if (reduced.matches) return;
    const sx = dialog.offsetWidth / room.clientWidth,
      sy = dialog.offsetHeight / room.clientHeight;
    const timing: KeyframeAnimationOptions = {
      duration: 1050,
      endDelay: returning ? 1650 : 0,
      easing: "cubic-bezier(.44,0,.2,1)",
      fill: "both",
    };
    document.body.classList.add("tv-zoom");
    for (const node of document.querySelectorAll(
      "body > canvas[data-engine], #shade, #menu",
    )) {
      pullback.push(
        node.animate(
          [
            { transform: "scale(1)" },
            { transform: "scale(" + sx + "," + sy + ")" },
          ],
          timing,
        ),
      );
    }
    const bezel = room.animate(
      [
        { transform: "scale(" + 1 / sx + "," + 1 / sy + ")" },
        { transform: "scale(1)" },
      ],
      timing,
    );
    pullback.push(bezel);
    // Anchor the cassette label to the actual button in the scaled menu.
    const button = level.getBoundingClientRect();
    const cx = (button.x + button.width / 2 - innerWidth / 2) * sx;
    const cy = (button.y + button.height / 2 - innerHeight / 2) * sy;
    const slot =
      (parseFloat(room.style.getPropertyValue("--deck")) / 100 - 0.5) *
      room.clientHeight;
    const tapeTiming: KeyframeAnimationOptions = {
      duration: 1770,
      delay: 930,
      fill: "forwards",
    };
    cassette.hidden = false;
    const initial = (button.width * sx) / (cassette.offsetWidth * 0.44);
    const start =
      "translate(-50%,-50%) translate(" +
      cx +
      "px," +
      cy +
      "px) scale(" +
      initial +
      ")";
    const end = "translate(-50%,-50%) translateY(" + slot + "px) ";
    const tape = cassette.animate(
      [
        { transform: start, opacity: 1, offset: 0, easing: "ease-out" },
        {
          transform:
            "translate(-50%,-50%) translateY(3vh) rotate(-7deg) scale(1.48)",
          offset: 0.38,
          easing: "ease-in-out",
        },
        {
          transform:
            "translate(-50%,-50%) translateY(8vh) rotate(3deg) scale(1.42)",
          offset: 0.56,
          easing: "ease-in-out",
        },
        {
          transform: end + "perspective(90vh) rotateX(77deg)",
          offset: 0.86,
          opacity: 1,
        },
        {
          transform: end + "perspective(90vh) rotateX(85deg) scale(.93)",
          offset: 0.96,
          opacity: 1,
        },
        { transform: end + "rotateX(90deg) scale(.93)", opacity: 0 },
      ],
      tapeTiming,
    );
    pullback.push(
      tape,
      level.animate([{ opacity: 0 }, { opacity: 0 }], tapeTiming),
      shell.animate(
        [
          { transform: "scale(.42,.27)", opacity: 0 },
          { transform: "scale(1)", opacity: 1, offset: 0.29 },
          { opacity: 1 },
        ],
        tapeTiming,
      ),
    );
    if (returning) {
      // Run both timelines backwards from the instant the tape seats.
      for (const animation of pullback) {
        animation.currentTime = 2700;
        animation.playbackRate = -1.65;
        animation.play();
      }
      bezel.onfinish = finishZoom;
    } else tape.onfinish = finishZoom;
  }
  function fit() {
    const active = screens.find((s) => s.hasAttribute("open"));
    room.hidden = !active;
    if (active) paintRoom(room, active);
  }
  const resize = new ResizeObserver(fit);
  resize.observe(room);
  for (const screen of screens) {
    resize.observe(screen);
    screen.addEventListener("close", () => {
      if (screen === dialog && !dialog.open) {
        finishZoom();
        stopMusic();
        voice.pause();
        stop?.();
        stop = undefined;
      }
      fit();
    });
  }
  function eject() {
    if (returning) return;
    finishZoom();
    voice.pause();
    stopMusic();
    stop?.();
    stop = undefined;
    for (const screen of screens.slice(1)) {
      if (screen instanceof HTMLDialogElement && screen.open) screen.close();
    }
    if (reduced.matches) {
      dialog.close();
      return;
    }
    returning = true;
    intro.hidden = form.hidden = true;
    if (!dialog.open) dialog.showModal();
    fit();
    zoom();
  }
  form.onsubmit = (event) => {
    event.preventDefault();
    eject();
  };
  for (const screen of screens.slice(1)) {
    screen.querySelector<HTMLButtonElement>("button:last-child")!.onclick =
      eject;
  }
  function show(next: "elton" | "hero" | "end") {
    finishZoom();
    step = next;
    voice.pause();
    stop?.();
    stop = undefined;
    dialog.classList.remove("tracking");
    intro.hidden = true;
    form.hidden = false;
    question.textContent =
      next === "elton"
        ? "DO YOU LIKE ELTON JOHN?"
        : next === "hero"
          ? "DO YOU LIKE GUITAR HERO?"
          : "WE HAVE NOTHING TO OFFER YOU.";
    answers.hidden = next === "end";
    (next === "end" ? exit : yes).focus();
  }
  voice.onended = () => {
    if (dialog.open && step === "intro") show("elton");
  };
  skip.onclick = () => show("elton");
  function answer(value: boolean) {
    if (step === "elton") return show(value ? "hero" : "end");
    if (step !== "hero") return;
    stopMusic();
    dialog.close();
    play(value);
    fit();
  }
  yes.onclick = () => answer(true);
  no.onclick = () => answer(false);
  level.onclick = () => {
    elapsed = 0;
    painted = -1;
    step = "intro";
    intro.hidden = false;
    form.hidden = true;
    caption.textContent = "";
    artwork ??= broadcastArt(dialog.querySelector("canvas")!);
    dialog.classList.toggle("tracking", !reduced.matches);
    dialog.showModal();
    fit();
    skip.focus();
    zoom();
    silent = muted();
    if (!silent) {
      prepareMusic();
      stop = loadTape();
      if (!voice.src) voice.src = greeting;
      voice.currentTime = 0;
      void voice.play().catch(() => {
        silent = true;
      });
    }
  };
  return (dt: number) => {
    if (!dialog.open || returning) return false;
    elapsed += dt;
    const frame = Math.floor(elapsed * 18);
    if (frame === painted) return true;
    painted = frame;
    const time = (silent ? elapsed : voice.currentTime) - 2.7;
    const volume = step === "intro" && time > -0.12 ? 0.22 : 0.73;

    const tracking = step === "intro" && !reduced.matches && elapsed < 3.17;
    dialog.classList.toggle("tracking", tracking);
    if (!reduced.matches || frame < 3)
      artwork?.(reduced.matches ? 0 : elapsed, tracking);
    if (bed?.buffer && gain && !tracking && !pullback.length && !ready) {
      ready = true;
      gain.gain.value = 0;
      bed.start();
    }
    if (ready && gain && context)
      gain.gain.setTargetAtTime(volume, context.currentTime, 0.23);
    const seconds = Math.max(0, Math.floor(elapsed - 2.7));
    const counter =
      "SP  00:" +
      String(Math.floor(seconds / 60) % 60).padStart(2, "0") +
      ":" +
      String(seconds % 60).padStart(2, "0");
    if (clock.textContent !== counter) clock.textContent = counter;
    if (step === "intro") {
      const line =
        time < 0.65
          ? ""
          : time < 4.2
            ? "Welcome to the Level Five Multiverse."
            : time < 8.35
              ? "This is where our wildest ideas come to life."
              : "Enjoy.";
      if (caption.textContent !== line) caption.textContent = line;
      if ((silent && elapsed >= 12.7) || elapsed > 17) show("elton");
    }
    return true;
  };
}
