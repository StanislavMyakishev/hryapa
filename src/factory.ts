import { pourAudio } from "./pour-audio";
import * as T from "three";
import { group, bake, orb, box, cyl, ring } from "./shapes";
const song = new URL("./assets/pie-shift.wav", import.meta.url).href;

const colors = [0xf14d45, 0x33c6fb, 0xffbc22, 0x58dd72];
const laneX = (n: number) => (n - 1.5) * 1.75;
// Times follow the source track so playback speed and pause stay in sync.
const chart: number[] = [],
  beats: number[] = [];
// Two choruses around a verse. Each character spans an eighth note.
const phrases = [
  "1-1-2-3-2-1-0---",
  "1-1-2-3-2-1-0-1-",
  "2-2-3-2-1-0-1-2-",
  "1-1-2-3-2-1-0---",
  "0-1-2-3-2-1-0-1-",
  "2-3-2-101-2-3-2-",
  "1-0-1-232-1-0-1-",
  "2-3-2-1-0-1-2---",
  "1-1-232-1-0-1-2-",
  "1-1-232-1-0-101-",
  "2-2-321-0-1-232-",
  "1-1-232-1-0-1---",
];
phrases.forEach((phrase, section) => {
  for (const [i, lane] of [...phrase].entries()) {
    if (lane === "-") continue;
    beats.push(((4 + section * 8 + i / 2) * 60) / 76);
    chart.push(Number(lane));
  }
});
function build() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 16 / 9, 0.05, 60);
  scene.background = new T.Color(0x48272a);
  scene.fog = new T.FogExp2(0x60332b, 0.043);
  camera.position.set(0, 5.25, 8.7);
  camera.lookAt(0, 1.42, 0.65);
  scene.add(new T.HemisphereLight(0xffefe3, 0x987373, 1.7));
  const sun = new T.DirectionalLight(0xffebce, 2.2);
  sun.position.set(-4, 8, 5);
  scene.add(sun);
  const rim = new T.DirectionalLight(0xffb875, 2);
  rim.position.set(4, 4, -5);
  scene.add(rim);
  const steel = 0x51606b,
    dark = 0x24212a,
    gold = 0xffb724,
    red = 0xa83422,
    white = 0xfff6dc;
  const hall = group(scene);
  box(hall, 0x674331, 0, -1, 0, 30, 0.4, 30);
  for (let i = -16; i <= 16; i++) {
    box(hall, i % 2 ? 0x893828 : 0x9e4735, i * 0.62, 3, -6, 0.6, 10, 0.3);
    box(hall, 0x442d28, i * 0.62, 2, -5.8, 0.045, 10, 0.12);
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const x = s * (4.4 + j * 1.1);
      cyl(hall, j % 2 ? steel : red, x, 2, -3.6, 0.41, 8);
      for (let k = 0; k < 6; k++) cyl(hall, dark, x, k * 1.4, -3.6, 0.45, 0.12);
    }
    for (let j = 0; j < 8; j++) {
      const z = j * 1.25 - 5;
      box(hall, steel, s * 4.1, 0.02, z, 0.1, 1.8, 0.1);
      box(hall, 0x845131, s * 5.2, -0.25, z, 1.1, 1.1, 1.15);
      box(hall, 0xb87c41, s * 5.2, -0.25, z + 0.58, 1.2, 0.15, 0.1).rotation.z =
        0.76;
    }
    box(hall, gold, s * 4.1, 0.93, 0, 0.12, 0.12, 15);
    box(hall, gold, s * 4.1, 0.42, 0, 0.09, 0.09, 15);
    box(hall, 0x39211e, s * 1.9, 2.5, -5.5, 0.25, 7, 0.25);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++)
        box(
          hall,
          0xffcb82,
          s * (0.42 + 0.5 * i),
          1.6 + j * 0.65,
          -5.7,
          0.45,
          0.59,
          0.1,
        );
  }
  box(hall, steel, 0, 4.55, -0.56, 16, 0.22, 0.35);
  box(hall, gold, 0, 4.56, -0.37, 16, 0.07, 0.03);
  const tread = group(scene);
  for (let i = 0; i < 4; i++) {
    const x = laneX(i);
    box(hall, dark, x, -0.23, 0, 1.75, 0.4, 15);
    for (const s of [-1, 1])
      box(hall, colors[i], x + s * 0.82, 0.03, 0, 0.07, 0.1, 15);
    for (let j = -16; j <= 16; j++)
      box(tread, 0x44404a, x, 0, j * 0.45, 1.55, 0.06, 0.41);
    box(hall, colors[i], x, 0.06, 0, 1.55, 0.04, 0.16);
    ring(hall, colors[i], x, 0.075, 0, 0.68, 0.047).rotation.x = Math.PI / 2;
  }
  bake(hall);
  bake(tread);
  const carriage = group(scene),
    body = group(carriage);
  box(carriage, steel, 0, 3.32, -0.54, 0.18, 2.45, 0.18);
  box(carriage, red, 0, 4.48, -0.5, 0.9, 0.42, 0.55);
  box(carriage, steel, 0, 2, -0.4, 2.05, 0.14, 0.4);
  for (const s of [-1, 1])
    box(carriage, steel, s * 0.96, 3.2, -0.45, 0.08, 2.45, 0.09);
  box(carriage, dark, 0, 2.05, -0.36, 1.32, 0.2, 0.56);
  bake(carriage);
  carriage.add(body);
  const pink = 0xb32885,
    skin = 0xe99567;
  orb(body, pink, 0, 2.77, -0.06, 0.61, 0.8, 0.42);
  orb(body, white, 0, 2.83, 0.21, 0.33, 0.62, 0.22);
  for (let j = 0; j < 3; j++) orb(body, gold, 0, 2.56 + j * 0.19, 0.431, 0.046);
  for (const s of [-1, 1]) {
    orb(body, skin, s * 0.21, 2.04, 0.03, 0.26, 0.23, 0.26);
    orb(body, 0x67276b, s * 0.51, 2.13, 0.37, 0.31, 0.29, 0.61).rotation.y =
      s * 0.44;
    orb(body, 0x56215f, s * 0.78, 1.72, 0.8, 0.21, 0.54, 0.24).rotation.z =
      s * 0.16;
    orb(body, gold, s * 0.84, 1.33, 0.94, 0.24, 0.21, 0.39);
    box(body, dark, s * 0.84, 1.2, 0.95, 0.46, 0.1, 0.64);
    orb(body, pink, s * 0.63, 2.75, 0.1, 0.2, 0.49, 0.21).rotation.z = s * 0.4;
    orb(body, pink, s * 0.75, 2.47, 0.37, 0.19, 0.19, 0.43);
    orb(body, skin, s * 0.76, 2.42, 0.74, 0.19, 0.19, 0.21);
    for (let j = 0; j < 4; j++)
      orb(body, gold, s * (0.49 + j * 0.065), 3.12 - j * 0.14, 0.25, 0.041);
  }
  orb(body, skin, 0, 3.61, 0.12, 0.49, 0.55, 0.44);
  orb(body, skin, 0, 3.52, 0.55, 0.12, 0.13, 0.14);
  orb(body, 0x582330, 0, 3.33, 0.498, 0.14, 0.07, 0.05);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const angle = (i * Math.PI * 2) / 5;
      box(
        body,
        0xffce33,
        s * 0.224 + Math.sin(angle) * 0.223,
        3.72 + Math.cos(angle) * 0.223,
        0.57,
        0.105,
        0.17,
        0.054,
      ).rotation.z = Math.PI / 4 - angle;
      orb(
        body,
        i % 2 ? white : 0xff9fef,
        s * (0.42 + 0.084 * i),
        3.12 + 0.056 * i,
        0.08,
        0.146,
        0.15,
        0.13,
      );
    }
    box(body, gold, s * 0.245, 2.9, 0.406, 0.115, 0.77, 0.07).rotation.z =
      -s * 0.48;
    for (let i = 0; i < 6; i++)
      orb(body, white, s * (0.106 + i * 0.056), 2.63 + i * 0.103, 0.45, 0.032);
    orb(body, skin, s * 0.48, 3.6, 0.1, 0.1, 0.16, 0.12);
    orb(body, dark, s * 0.224, 3.72, 0.535, 0.213, 0.19, 0.09);
    ring(body, gold, s * 0.224, 3.72, 0.575, 0.2, 0.039);
    box(
      body,
      white,
      s * 0.224 - 0.056,
      3.78,
      0.626,
      0.09,
      0.04,
      0.02,
    ).rotation.z = 0.61;
    orb(body, gold, s * 0.5, 3.43, 0.16, 0.063);
  }
  box(body, gold, 0, 3.75, 0.56, 0.14, 0.05, 0.04);
  for (let j = -3; j <= 3; j++)
    orb(body, 0x14777a, j * 0.137, 4.09 - j * j * 0.024, 0.12, 0.21, 0.23, 0.4);
  orb(body, 0x23adaa, -0.13, 4.17, 0.23, 0.41, 0.19, 0.32).rotation.z = 0.25;
  bake(body);
  const stream = group(carriage);
  cyl(stream, white, 0, 1.11, 0, 0.09, 1.6);
  for (let j = 0; j < 6; j++)
    orb(
      stream,
      white,
      Math.cos(j * 2) * 0.21,
      0.36 + (j % 3) * 0.045,
      Math.sin(j * 2) * 0.2,
      0.07,
    );
  bake(stream);
  const crust = group(scene);
  cyl(crust, 0x241a1c, 0, 0.05, 0, 0.73, 0.02);
  cyl(crust, 0xb4592e, 0, 0.16, 0, 0.67, 0.2);
  cyl(crust, 0xe29d57, 0, 0.26, 0, 0.6, 0.03);
  ring(crust, 0xcc7138, 0, 0.28, 0, 0.616, 0.086).rotation.x = Math.PI / 2;
  for (let j = 0; j < 28; j++)
    orb(
      crust,
      0xe2954e,
      0.62 * Math.cos((j * Math.PI) / 14),
      0.32,
      0.62 * Math.sin((j * Math.PI) / 14),
      0.08,
      0.055,
      0.083,
    );
  bake(crust);
  const cream = group(scene);
  orb(cream, white, 0, 0.294, 0, 0.59, 0.066, 0.59);
  bake(cream);
  const pies = chart.map((lane, i) => {
    const root = group(scene, laneX(lane), 0, 0);
    root.add(i ? crust.clone() : crust);
    const filling = i ? cream.clone() : cream;
    root.add(filling);
    return { root, filling };
  });
  const streaks = Array.from({ length: 48 }, () => {
    const mark = cream.clone();
    scene.add(mark);
    return { mark, start: 0, end: 0, lane: 0 };
  });
  return { scene, camera, carriage, body, tread, pies, stream, streaks };
}
export function setupFactory(render: T.WebGLRenderer, muted: () => boolean) {
  const dialog = document.querySelector<HTMLDialogElement>("#factory")!;
  const canvas = dialog.querySelector("canvas")!,
    c = canvas.getContext("2d")!;
  c.imageSmoothingEnabled = false;
  const pause = dialog.querySelector("button")!;
  const prize = document.createElement("div");
  prize.id = "pie-prize";
  prize.hidden = true;
  prize.innerHTML = `
    <strong>YOU'VE WON YOUR PRIZE!</strong>
    <div class="prize-frame">
      <img draggable="false" alt="Your prize, a cream pie">
      <div class="prize-back">★<br>PIE SHIFT<br>LEVEL 5</div>
    </div>
    <span>COME BACK SOON!</span>
    <div class="prize-help">DRAG OR USE ← → TO ROTATE</div>`;
  prize.querySelector("img")!.src = new URL(
    "./assets/pie-prize.jpg",
    import.meta.url,
  ).href;
  canvas.after(prize);
  const frame = prize.querySelector<HTMLElement>(".prize-frame")!;
  let yaw = 0,
    pitch = 0,
    px = 0,
    py = 0;
  function rotate() {
    frame.style.transform = `rotateX(${pitch}deg) rotateY(${yaw}deg)`;
  }
  prize.onpointerdown = (e) => {
    prize.setPointerCapture(e.pointerId);
    px = e.clientX;
    py = e.clientY;
  };
  prize.onpointermove = (e) => {
    if (!prize.hasPointerCapture(e.pointerId)) return;
    yaw += ((e.clientX - px) * 480) / prize.clientWidth;
    pitch = Math.max(
      -48,
      Math.min(48, pitch - ((e.clientY - py) * 160) / prize.clientHeight),
    );
    px = e.clientX;
    py = e.clientY;
    rotate();
  };
  const effect = pourAudio();
  const music = new Audio();
  music.preload = "none";
  music.src = song;
  music.volume = 0.65;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let world: ReturnType<typeof build>,
    lane = 1,
    next = 0,
    hits = 0,
    streak = 0,
    paused = false,
    done = false;
  const filled = new Set<number>();
  function label(
    text: string,
    x: number,
    y: number,
    size: number,
    color = "#fff4db",
  ) {
    c.font = size + 'px "Jersey 10",monospace';
    c.textAlign = "center";
    c.lineWidth = 5;
    c.strokeStyle = "#200e12";
    c.strokeText(text, x, y);
    c.fillStyle = color;
    c.fillText(text, x, y);
  }
  let held = false,
    until = 0,
    feedback = -1,
    splash = -1,
    markIndex = 0,
    paintedUntil = 0,
    paintLane = -1;
  const tolerance = 0.18;
  function expire(t: number) {
    while (next < chart.length && t > beats[next] + tolerance) {
      feedback = t;
      streak = 0;
      next++;
    }
  }
  function pour() {
    if (paused || done) return;
    const t = music.currentTime;
    expire(t);
    held = true;
    if (!music.muted) effect.play();
    until = t + 0.16;
    if (
      next < chart.length &&
      Math.abs(t - beats[next]) <= tolerance &&
      chart[next] === lane
    ) {
      filled.add(next++);
      hits++;
      streak++;
      feedback = splash = t;
      paintedUntil = t + 0.16;
    } else {
      streak = 0;
      feedback = t;
      paintedUntil = t;
      paintLane = -1;
    }
    draw();
  }
  function draw(dt = 0) {
    const t = music.currentTime;
    expire(t);
    const { carriage, body, tread, pies, stream, scene, camera, streaks } =
      world;
    const age = t - feedback;
    const pouring = held || t < until;
    if (pouring && t >= paintedUntil) {
      if (paintLane !== lane || t > paintedUntil + 0.12) {
        markIndex = (markIndex + 1) % streaks.length;
        const stripe = streaks[markIndex];
        stripe.start = t;
        stripe.lane = paintLane = lane;
      }
      streaks[markIndex].end = t;
      paintedUntil = t;
    }
    for (const { mark, start, end, lane: track } of streaks) {
      mark.visible = end >= 0 && t - end < 2;
      if (!mark.visible) continue;
      mark.position.set(laneX(track), 0.034, ((start + end) / 2 - t) * 2.7);
      mark.scale.set(0.26, 0.22, 0.33 + (end - start) * 2.29);
    }
    const x = laneX(lane);
    carriage.position.x +=
      (x - carriage.position.x) *
      (reduced.matches ? 1 : 1 - Math.exp(-dt * 29));
    body.position.y = reduced.matches ? 0 : 0.044 * Math.sin(t * Math.PI * 4);
    stream.visible = pouring;
    const offset = t - splash < 0.16 ? (t - beats[next - 1]) * 2.7 : 0;
    stream.rotation.x = offset * 0.56;
    stream.position.z = -offset;
    stream.scale.y = offset ? 1 : 1.13;
    stream.position.y = offset ? 0 : -0.23;
    tread.position.z = -((t * 2.7) % 0.45);
    pies.forEach(({ root, filling }, i) => {
      const z = (beats[i] - t) * 2.7;
      root.visible = z < 6 && z > -5;
      root.position.z = z;
      filling.visible = filled.has(i);
      const amount = Math.min(1, Math.max(0, (t - beats[i] + 0.08) * 7));
      filling.scale.set(amount, 1, amount);
    });
    render.render(scene, camera);
    c.drawImage(render.domElement, 0, 0, 800, 450);
    label("LEVEL 5   /   PIE SHIFT", 119, 35, 29, "#ffc450");
    label(hits + " / " + chart.length + "    x" + streak, 700, 35, 32);
    if (age < 0.4)
      label(
        streak ? "FILLED!" : "MISS",
        400,
        63,
        29,
        streak ? "#ffde64" : "#ff7167",
      );
    if (done) {
      label("PIE SHIFT   /   " + hits + " OF " + chart.length, 400, 432, 27);
      return;
    }
    for (let i = 0; i < 4; i++) {
      const left = 165 + i * 118;
      c.fillStyle = "#" + colors[i].toString(16);
      c.fillRect(left, 404, 112, 42);
      if (lane === i) {
        c.strokeStyle = "white";
        c.lineWidth = 4;
        c.strokeRect(left, 404, 112, 42);
      }
      label(String(i + 1), left + 56, 435, 30);
    }
    if (t < 2 || paused) {
      label(
        paused ? "PAUSED" : "← → MOVE   /   SPACE TO FILL   /   TAP LANES",
        400,
        375,
        33,
      );
    }
  }
  function playTrack() {
    void music.play().catch((error) => {
      // Closing or pausing before the first audio buffer cancels playback.
      if (error.name === "AbortError") return;
      paused = true;
      pause.textContent = "RESUME";
      draw();
      console.error(error);
    });
  }
  function start() {
    prize.hidden = true;
    music.currentTime = 0;
    music.muted = muted();
    music.playbackRate = 1.16;
    if (!music.muted) effect.prepare();
    held = false;
    until = paintedUntil = 0;
    feedback = splash = paintLane = -1;
    for (const stripe of world.streaks) stripe.end = -1;
    filled.clear();
    hits = next = streak = 0;
    lane = 1;
    world.carriage.position.x = laneX(lane);
    paused = done = false;
    pause.textContent = "PAUSE";
    canvas.focus();
    draw();
    playTrack();
  }
  function toggle() {
    if (done) return start();
    held = false;
    effect.stop();
    paused = !paused;
    if (paused) music.pause();
    else playTrack();
    pause.textContent = paused ? "RESUME" : "PAUSE";
    canvas.focus();
    draw();
  }
  music.onended = () => {
    effect.stop();
    held = false;
    done = true;
    yaw = -9;
    pitch = 3;
    rotate();
    prize.hidden = false;

    pause.textContent = "REPLAY";
    draw();
  };
  document.getElementById("level5")!.onclick = () => {
    world ??= build();
    dialog.showModal();
    start();
  };
  pause.onclick = toggle;
  dialog.querySelectorAll("button")[1].onclick = () => dialog.close();
  dialog.onclose = () => {
    effect.stop();
    music.pause();
  };
  canvas.onpointerdown = (e) => {
    if (done || paused) return;
    const bounds = canvas.getBoundingClientRect();
    lane = Math.max(
      0,
      Math.min(
        3,
        Math.floor(
          (((e.clientX - bounds.left) * 800) / bounds.width - 162) / 118,
        ),
      ),
    );
    canvas.setPointerCapture(e.pointerId);
    pour();
  };
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      () => {
        held = false;
        effect.stop(true);
      };
  dialog.onkeyup = (e) => {
    if (e.code === "Space") {
      held = false;
      effect.stop(true);
    }
  };
  dialog.onkeydown = (e) => {
    if (done && e.code.startsWith("Arrow")) {
      e.preventDefault();
      if (e.code === "ArrowLeft") yaw -= 12;
      if (e.code === "ArrowRight") yaw += 12;
      if (e.code === "ArrowUp") pitch = Math.min(48, pitch + 8);
      if (e.code === "ArrowDown") pitch = Math.max(-48, pitch - 8);
      rotate();
      return;
    }
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) pour();
      return;
    }
    if (e.code === "Escape") return;
    if (e.code === "KeyP") {
      e.preventDefault();
      if (!e.repeat) toggle();
      return;
    }
    if (done || paused || e.repeat) return;
    if (e.code === "ArrowLeft" || e.code === "KeyA")
      lane = Math.max(0, lane - 1);
    if (e.code === "ArrowRight" || e.code === "KeyD")
      lane = Math.min(3, lane + 1);
    if (/^[1-4]$/.test(e.key)) lane = Number(e.key) - 1;
  };
  window.addEventListener("blur", () => {
    if (dialog.open && !paused && !done) toggle();
  });
  return (dt: number) => {
    if (!dialog.open) return false;
    if (!paused && !done) draw(dt);
    return true;
  };
}
