import { tapeDisplay } from "./tape-osd";
import { bestScore } from "./level5-records";
import { shiftLength } from "./cream-shift";
import { paintRoom, waxAnimator } from "./tv-room";

const titleDuration = 3050;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const greeting = new URL("../assets/audio/multiverse.wav", import.meta.url)
  .href;

// A short transport clunk followed by the tape head picking up static.
function loadTape(ejecting = false) {
  if (!window.AudioContext) return;
  const ctx = new AudioContext();
  const noise = ctx.createBuffer(
    1,
    Math.floor(ctx.sampleRate * 2.64),
    ctx.sampleRate,
  );
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / ctx.sampleRate;
    const knock = (at: number) => (t < at ? 0 : Math.exp(-(t - at) * 55));
    const motor = Math.sin(Math.PI * Math.min(1, t / 1.26));
    const hum = Math.sin(6.283 * (91 * t + 29 * t * t));
    const noiseLevel =
      0.32 * knock(0) +
      0.18 * knock(0.13) +
      0.35 * knock(0.98) +
      0.5 * knock(1.24);
    const crackle =
      t > 1.17 ? (Math.random() < 0.003 ? 0.37 : 0.065) * (2.64 - t) * 0.75 : 0;
    samples[i] =
      (Math.random() - 0.5) * (noiseLevel + crackle + 0.042 * motor) +
      0.038 * motor * hum +
      0.12 * (knock(0.02) + knock(1.25)) * Math.sin(550 * t);
  }
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  filter.frequency.value = 2200;
  if (ejecting) samples.reverse();
  source.buffer = noise;
  source.connect(filter).connect(ctx.destination);
  // Skipping the tape can coincide with a queued ended event.
  const stop = () => {
    if (!source.onended) return;
    source.onended = null;
    void ctx.close();
  };
  source.onended = stop;
  source.start(ctx.currentTime + (reduced.matches || ejecting ? 0 : 2.56));
  return stop;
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

// Prime playback during the choice gesture for browsers that restrict
// autoplay. No track time or game time should elapse behind the title.
export function cueTrack(track: HTMLAudioElement) {
  void track.play().catch(() => {});
  track.pause();
}

export function setupTelevision(
  muted: () => boolean,
  select: (rhythm: boolean) => { warm: () => void; open: () => void },
) {
  const dialog = document.querySelector<HTMLDialogElement>("#factory-choice")!;
  const room = document.getElementById("tv-room")!;
  const form = dialog.querySelector("form")!;
  const card = document.getElementById("mode-card")!;
  const aperture = document.getElementById("tv-aperture")!;
  let tuning: Animation[] = [];
  function endCard() {
    for (const animation of tuning) animation.cancel();
    tuning = [];
    dialog.classList.remove("tuning");
    card.hidden = true;
  }
  const intro = document.getElementById("broadcast")!;
  const skip = document.getElementById("tv-skip")!;
  const question = document.getElementById("factory-question")!;
  const answers = document.getElementById("tv-answers")!;
  const yes = document.getElementById("choose-rhythm")!;
  const no = document.getElementById("choose-counter")!;
  const back = document.getElementById("tv-back")!;
  const caption = document.getElementById("tv-caption")!;
  const clock = tapeDisplay(
    dialog.querySelector<HTMLCanvasElement>("#tape-osd")!,
  );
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
    loop ??= fetch(new URL("../assets/audio/night-tape.wav", import.meta.url))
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
  let step: "intro" | "elton" | "hero" | "end" | "title" = "intro";
  let artwork: ReturnType<typeof broadcastArt> | undefined;
  let stop: ReturnType<typeof loadTape>;
  let elapsed = 0,
    painted = -1,
    silent = false;
  let pullback: Animation[] = [];
  let returning = false;
  const signal = document.createElement("canvas");
  signal.width = 640;
  signal.height = 360;
  signal.id = "eject-static";
  const staticArt = broadcastArt(signal);
  function finishZoom() {
    if (returning) {
      returning = false;
      signal.remove();
      room.after(cassette);
      room.classList.remove("loading", "ejecting");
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
    signal.style.width = dialog.offsetWidth + "px";
    signal.style.height = dialog.offsetHeight + "px";
    const sx = dialog.offsetWidth / room.clientWidth,
      sy = dialog.offsetHeight / room.clientHeight;
    // Crop only the scenery. Keep all menu controls inside the CRT.
    const cover = Math.max(sx, sy);
    const fitMenu = Math.min(sx, sy);
    const button = level.getBoundingClientRect();
    const timing: KeyframeAnimationOptions = {
      duration: 1050,
      endDelay: returning ? 2850 : 0,
      easing: "cubic-bezier(.44,0,.2,1)",
      fill: "both",
    };
    document.body.classList.add("tv-zoom");
    for (const node of document.querySelectorAll(
      "body > canvas[data-engine], #shade, #menu",
    )) {
      const scale = node.id === "menu" ? fitMenu : cover;
      pullback.push(
        node.animate(
          [{ transform: "scale(1)" }, { transform: `scale(${scale})` }],
          timing,
        ),
      );
    }
    const bezel = room.animate(
      [{ transform: `scale(${1 / fitMenu})` }, { transform: "scale(1)" }],
      timing,
    );
    pullback.push(bezel);
    // Anchor the cassette label to the actual button in the scaled menu.
    const cx = (button.x + button.width / 2 - innerWidth / 2) * fitMenu;
    const cy = (button.y + button.height / 2 - innerHeight / 2) * fitMenu;
    const slot =
      (parseFloat(room.style.getPropertyValue("--deck")) / 100 - 0.5) *
      room.clientHeight;
    const tapeTiming: KeyframeAnimationOptions = {
      duration: 2970,
      delay: 930,
      fill: "forwards",
    };
    cassette.hidden = false;
    const end = "translate(-50%,-50%) translateY(" + slot + "px) ";
    if (returning) {
      // Pull the tape toward the viewer and below the viewport before zooming in.
      for (const animation of pullback) {
        animation.currentTime = 3900;
        animation.playbackRate = -1.65;
        animation.play();
      }
      pullback.push(
        cassette.animate(
          [
            {
              transform:
                end +
                "perspective(62vh) translateZ(-10vh) rotateX(90deg) scale3d(1,1,.05) translateZ(2.2vh)",
              visibility: "visible",
            },
            {
              transform:
                end +
                "perspective(62vh) translateZ(-7vh) rotateX(89deg) translateZ(2.2vh)",
              offset: 0.12,
              easing: "ease-out",
            },
            {
              transform:
                end +
                "perspective(62vh) translateZ(5vh) rotateX(76deg) translateZ(2.2vh)",
              offset: 0.47,
              easing: "ease-in-out",
            },
            {
              transform:
                end +
                "perspective(62vh) translateZ(17vh) rotateX(69deg) translateZ(2.2vh)",
              offset: 0.73,
              easing: "ease-in",
            },
            {
              transform:
                "translate(-50%,-50%) translateY(76dvh) perspective(62vh) translateZ(23vh) rotateX(69deg) translateZ(2.2vh)",
              visibility: "visible",
            },
          ],
          { duration: 1540, fill: "both" },
        ),
      );
      bezel.onfinish = finishZoom;
      return;
    }
    const initial = (button.width * fitMenu) / (cassette.offsetWidth * 0.44);
    const start =
      "translate(-50%,-50%) translate(" +
      cx +
      "px," +
      cy +
      "px) scale(" +
      initial +
      ")";
    const tape = cassette.animate(
      [
        {
          transform: start,
          visibility: "visible",
          offset: 0,
          easing: "ease-out",
        },
        {
          transform:
            "translate(-50%,-50%) translateY(3vh) perspective(85vh) rotateZ(-9deg) rotateY(-42deg) rotateX(41deg) scale3d(1.48,1.48,1.48)",
          offset: 0.24,
          easing: "ease-in-out",
        },
        {
          transform:
            "translate(-50%,-50%) translateY(8vh) perspective(85vh) rotateZ(5deg) rotateY(34deg) rotateX(53deg) scale3d(1.4,1.4,1.4)",
          offset: 0.47,
          easing: "ease-in-out",
        },
        {
          transform:
            end +
            "perspective(62vh) translateZ(9vh) rotateX(69deg) translateZ(2.2vh)",
          offset: 0.62,
          visibility: "visible",
        },
        {
          transform:
            end +
            "perspective(62vh) translateZ(-7vh) rotateX(89deg) translateZ(2.2vh)",
          offset: 0.9,
          visibility: "visible",
        },
        {
          transform:
            end +
            "perspective(62vh) translateZ(-10vh) rotateX(90deg) scale3d(1,1,.05) translateZ(2.2vh)",
          visibility: "hidden",
        },
      ],
      tapeTiming,
    );
    pullback.push(
      tape,
      level.animate([{ opacity: 0 }, { opacity: 0 }], tapeTiming),
      shell.animate(
        [
          { transform: "scale(.42,.27)", visibility: "hidden" },
          { transform: "scale(1)", visibility: "visible", offset: 0.17 },
          { transform: "scale(1)" },
        ],
        tapeTiming,
      ),
    );
    tape.onfinish = finishZoom;
  }
  // Paint the room at the original camera distance. Move the entire set
  // together, without redrawing the furniture or changing the CRT's shape.
  let roomW = 0,
    roomH = 0;
  function fit() {
    const active = screens.find((s) => s.hasAttribute("open"));
    room.hidden = !active;
    if (!active) return;
    if (roomW !== room.clientWidth || roomH !== room.clientHeight) {
      roomW = room.clientWidth;
      roomH = room.clientHeight;
      paintRoom(room);
    }
    const scale = active.offsetWidth / aperture.offsetWidth;
    room.style.scale = String(scale);
    return scale;
  }
  const animateWax = waxAnimator(
    room.querySelector<HTMLCanvasElement>("#lava")!,
  );
  const resize = new ResizeObserver(() => {
    if (!room.hidden) fit();
  });
  resize.observe(room);
  for (const screen of screens) {
    screen.addEventListener("close", () => {
      if (screen === dialog && !dialog.open) {
        endCard();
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
    const gameScale = room.style.scale;
    returning = true;
    if (!muted()) stop = loadTape(true);
    elapsed = 0;
    painted = -1;
    room.classList.add("loading", "ejecting");
    room.append(signal);
    staticArt(0.1, true);
    intro.hidden = form.hidden = true;
    if (!dialog.open) dialog.showModal();
    fit();
    zoom();
    if (gameScale !== "1") {
      room.append(cassette);
      pullback.push(
        room.animate([{ scale: gameScale }, { scale: 1 }], {
          duration: 560,
          easing: "ease-in-out",
        }),
      );
    }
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
    back.hidden = next === "elton";
    (next === "end" ? back : yes).focus();
  }
  voice.onended = () => {
    if (dialog.open && step === "intro") show("elton");
  };
  back.onclick = skip.onclick = () => show("elton");
  function answer(value: boolean) {
    if (step === "elton") return show(value ? "hero" : "end");
    if (step !== "hero") return;
    step = "title";
    const mode = select(value);
    form.hidden = true;
    card.hidden = false;
    card.classList.toggle("counter", !value);
    card.querySelector(".tv-label")!.textContent = value
      ? "TRACK 01  /  RHYTHM"
      : "TRACK 02  /  " + shiftLength + " SEC";
    const best = bestScore(value ? "pie-shift" : "cream-counter");
    card.querySelector(".mode-best")!.textContent = best
      ? "BEST   " +
        (value ? best + (best === 1 ? " PIE" : " PIES") : "$" + best)
      : "";
    card.querySelector(".tape-heading")!.textContent = value
      ? "PIE SHIFT"
      : "CREAM PIE COUNTER";
    card.querySelector(".mode-rule")!.textContent = value
      ? "MOVE  •  TAP  •  HOLD"
      : "POUR TO THE GOLD LINE";
    dialog.classList.add("tuning");
    const scale = fit()!;
    const timing = {
      duration: titleDuration,
      easing: "cubic-bezier(.36,0,.2,1)",
    };
    if (!reduced.matches) {
      tuning.push(
        room.animate([{ scale: 1 }, { scale }], timing),
        dialog.animate([{ scale: 1 / scale }, { scale: 1 }], timing),
      );
    }
    const title = card.animate(
      [
        { opacity: 0 },
        { opacity: 1, offset: 0.09 },
        { opacity: 1, offset: 0.92 },
        { opacity: 0 },
      ],
      { duration: timing.duration, fill: "both" },
    );
    tuning.push(title);
    // Let the browser paint the title before building the selected scene.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (dialog.open && tuning.includes(title)) mode.warm();
      }),
    );
    title.onfinish = () => {
      if (!dialog.open || !tuning.includes(title)) return;
      stopMusic();
      dialog.close();
      endCard();
      mode.open();
      fit();
    };
  }
  yes.onclick = () => answer(true);
  no.onclick = () => answer(false);
  level.onclick = () => {
    endCard();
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
    if (!room.hidden && !reduced.matches) animateWax(dt);
    if (returning) {
      elapsed += dt;
      const frame = Math.floor(elapsed * 18);
      if (frame !== painted && elapsed < 0.95) staticArt(elapsed, true);
      painted = frame;
      if (elapsed > 1.12) room.classList.remove("loading", "ejecting");
      return false;
    }
    if (!dialog.open) return false;
    elapsed += dt;
    const frame = Math.floor(elapsed * 18);
    // Let the farm render on every frame until the tape covers the menu.
    const coversMenu = pullback.length === 0;
    if (frame === painted) return coversMenu;
    painted = frame;
    const time = (silent ? elapsed : voice.currentTime) - 4.35;
    const volume =
      step === "title"
        ? 1.22 *
          Math.min(
            1,
            Math.max(0, (titleDuration - Number(tuning[0]?.currentTime)) / 600),
          )
        : step === "intro" && time > -0.12
          ? 1.04
          : 1.22;

    const tracking = step === "intro" && !reduced.matches && elapsed < 5.2;
    room.classList.toggle("loading", tracking);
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
    const seconds = Math.max(0, Math.floor(elapsed - 5.2));
    clock(seconds);
    if (step === "intro") {
      const line =
        time < 1.8
          ? ""
          : time < 5.5
            ? "Welcome to the Level Five Multiverse."
            : time < 9.1
              ? "This is where our wildest ideas come to life."
              : "Enjoy.";
      if (caption.textContent !== line) caption.textContent = line;
      if ((silent && elapsed >= 14.35) || elapsed > 19) show("elton");
    }
    return coversMenu;
  };
}
