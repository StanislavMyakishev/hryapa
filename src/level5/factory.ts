import { finishRun } from "./level5-records";
import { setupTelevision } from "./television";
import { setupCounter, type Customers } from "./cream-counter";
import { pourAudio } from "./pour-audio";
import * as T from "three";
import { group, bake, orb, box, cyl, ring } from "../render/shapes";
const song = new URL("../assets/pie-shift.wav", import.meta.url).href;

const colors = [0xf14d45, 0x33c6fb, 0xffbc22, 0x58dd72];
const laneWidth = 1.75;
const laneX = (n: number) => (n - 1.5) * laneWidth;
const pieRadius = 0.67;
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
// Start and length in eighth notes. Leave room to release before the next pie.
const holds = new Map<number, [number, number]>([
  [0, [10, 4]],
  [2, [0, 4]],
  [3, [8, 6]],
  [4, [4, 3]],
  [5, [10, 4]],
  [7, [8, 6]],
  [8, [0, 3]],
  [9, [8, 4]],
  [10, [0, 3]],
  [11, [8, 6]],
]);
const durations: number[] = [];
const speed = 2.7;
phrases.forEach((phrase, section) => {
  for (const [i, lane] of [...phrase].entries()) {
    const [head, length] = holds.get(section) ?? [-1, 0];
    if (lane === "-" || (i > head && i <= head + length)) continue;
    durations.push(i === head ? (length * 30) / 76 : 0);
    beats.push(((4 + section * 8 + i / 2) * 60) / 76);
    chart.push(Number(lane));
  }
});
function build() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 16 / 9, 0.05, 60);
  scene.background = new T.Color(0x48272a);
  scene.fog = new T.FogExp2(0x60332b, 0.043);
  camera.position.set(0, 6.7, 10.6);
  camera.lookAt(0, 0.99, 1.6);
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
  stream.name = "rhythm-stream";
  const crust = group(scene);
  cyl(crust, 0x241a1c, 0, 0.05, 0, 0.73, 0.02);
  cyl(crust, 0xb4592e, 0, 0.16, 0, pieRadius, 0.2);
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
    const length = durations[i] * speed;
    if (length) {
      const pan = group(root);
      const mid = length / 2;
      for (const end of [0, length]) {
        cyl(pan, 0xb4592e, 0, 0.16, end, pieRadius, 0.2);
        cyl(pan, 0xe29d57, 0, 0.26, end, 0.6, 0.03);
        for (let j = 0; j <= 12; j++) {
          const a = (j * Math.PI) / 12;
          orb(
            pan,
            0xe2954e,
            0.616 * Math.cos(a),
            0.31,
            end + (end ? 1 : -1) * 0.616 * Math.sin(a),
            0.095,
            0.075,
            0.097,
          );
        }
      }
      box(pan, 0xb4592e, 0, 0.16, mid, 1.34, 0.2, length);
      box(pan, 0xe29d57, 0, 0.26, mid, 1.2, 0.03, length);
      for (const side of [-1, 1]) {
        box(pan, 0xcc7138, side * 0.616, 0.29, mid, 0.16, 0.13, length);
        for (let j = 0.14; j < length; j += 0.175)
          orb(pan, 0xf2a958, side * 0.616, 0.32, j, 0.087, 0.065, 0.102);
      }
      for (let j = 0.56; j < length - 0.25; j += 0.48)
        box(pan, colors[lane], 0, 0.284, j, 0.17, 0.01, 0.17).rotation.y =
          Math.PI / 4;
      for (const z of [0, length])
        ring(pan, colors[lane], 0, 0.29, z, 0.36, 0.038).rotation.x =
          Math.PI / 2;
      bake(pan);
    } else root.add(i ? crust.clone() : crust);
    const filling = i ? cream.clone() : cream;
    root.add(filling);
    let ribbon;
    if (length) {
      ribbon = group(root);
      box(ribbon, white, 0, 0.315, 0, 1.13, 0.086, 1);
      bake(ribbon);
      const cap = cream.clone();
      root.add(cap);
      return { root, filling, ribbon, cap };
    }
    return { root, filling };
  });
  const streaks = Array.from({ length: 48 }, () => {
    const mark = cream.clone();
    scene.add(mark);
    return { mark, start: 0, end: 0, lane: 0 };
  });
  return { hall, scene, camera, carriage, body, tread, pies, stream, streaks };
}
export function setupFactory(
  render: T.WebGLRenderer,
  muted: () => boolean,
  customers: () => Customers,
) {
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
    "../assets/pie-prize.jpg",
    import.meta.url,
  ).href;
  canvas.after(prize);
  const frame = prize.querySelector<HTMLElement>(".prize-frame")!;
  const back = frame.querySelector<HTMLElement>(".prize-back")!;
  let yaw = 0,
    pitch = 0,
    px = 0,
    py = 0;
  function rotate() {
    // WebKit can paint both faces through the clipped TV screen.
    back.hidden = Math.cos((yaw * Math.PI) / 180) >= 0;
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
  music.volume = 0.5525;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let world: ReturnType<typeof build>,
    lane = 1,
    next = 0,
    hits = 0,
    record: ReturnType<typeof finishRun>,
    streak = 0,
    waiting = true,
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
  const tolerance = pieRadius / speed;
  let active = -1;
  const progress = new Float32Array(chart.length);
  function finishHold(t: number, release = false) {
    if (active < 0) return;
    const elapsed = t - beats[active];
    const duration = durations[active];
    progress[active] = Math.min(1, Math.max(0, elapsed / duration));
    if (elapsed >= duration - (release ? tolerance : 0)) {
      progress[active] = 1;
      hits++;
      streak++;
    } else if (release) {
      streak = 0;
    } else return;
    active = -1;
    feedback = t;
    paintedUntil = t + 0.1;
  }
  function release() {
    finishHold(music.currentTime, true);
    held = false;
    effect.stop(true);
  }
  function expire(t: number) {
    if (!paused) finishHold(t);
    while (next < chart.length && t > beats[next] + tolerance) {
      feedback = t;
      streak = 0;
      next++;
    }
  }
  function pour() {
    if (paused || done || active >= 0) return;
    const first = waiting;
    beginTrack();
    const t = music.currentTime;
    expire(t);
    held = true;
    if (!music.muted) effect.play();
    until = t + 0.16;
    // Adjacent lanes can both be under the nozzle on fast beats.
    if (
      chart[next] !== lane &&
      chart[next + 1] === lane &&
      Math.abs(t - beats[next + 1]) <= tolerance
    ) {
      next++;
      streak = 0;
    }
    if (
      next < chart.length &&
      Math.abs(t - beats[next]) <= tolerance &&
      chart[next] === lane
    ) {
      if (durations[next]) {
        active = next++;
        paintLane = -1;
        draw();
        return;
      }
      filled.add(next++);
      hits++;
      streak++;
      feedback = splash = t;
      paintedUntil = t + 0.16;
    } else {
      streak = 0;
      feedback = first ? -1 : t;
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
    if (active < 0 && pouring && t >= paintedUntil) {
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
      mark.position.set(laneX(track), 0.034, ((start + end) / 2 - t) * speed);
      mark.scale.set(0.26, 0.22, 0.33 + (end - start) * 2.29);
    }
    const x = laneX(lane);
    carriage.position.x +=
      (x - carriage.position.x) *
      (reduced.matches ? 1 : 1 - Math.exp(-dt * 29));
    body.position.y = reduced.matches ? 0 : 0.044 * Math.sin(t * Math.PI * 4);
    stream.visible = pouring;
    const offset = t - splash < 0.16 ? (t - beats[next - 1]) * speed : 0;
    stream.rotation.x = offset * 0.56;
    stream.position.z = -offset;
    stream.scale.y = offset ? 1 : 1.13;
    stream.position.y = offset ? 0 : -0.23;
    tread.position.z = -((t * speed) % 0.45);
    pies.forEach(({ root, filling, ribbon, cap }, i) => {
      const z = (beats[i] - t) * speed;
      root.visible = z < 7 && z + durations[i] * speed > -5;
      root.position.z = z;
      if (ribbon && cap) {
        const length = progress[i] * durations[i] * speed;
        filling.visible =
          ribbon.visible =
          cap.visible =
            length > 0 || active === i;
        cap.position.z = length;
        ribbon.scale.z = Math.max(0.01, length);
        ribbon.position.z = length / 2;
        return;
      }
      filling.visible = filled.has(i);
      const amount = Math.min(1, Math.max(0, (t - beats[i] + 0.08) * 7));
      filling.scale.set(amount, 1, amount);
    });
    render.render(scene, camera);
    c.drawImage(render.domElement, 0, 0, 800, 450);
    label("LEVEL 5   /   PIE SHIFT", 119, 35, 29, "#ffc450");
    label(hits + " / " + chart.length + "    x" + streak, 700, 35, 32);
    const upcoming = durations[next] && beats[next] - t < 1.6;
    if (!paused && !done && (active >= 0 || upcoming)) {
      const x = lane < 2 ? 644 : 156;
      label(active >= 0 ? "HOLD!" : "HOLD NEXT", x, 114, 32, "#ffdf78");
      if (active >= 0) {
        c.fillStyle = "#24101b";
        c.fillRect(x - 79, 122, 158, 17);
        c.fillStyle = "#ffcc58";
        c.fillRect(x - 76, 125, 152 * progress[active], 11);
      }
    } else if (age < 0.4)
      label(
        streak ? "FILLED!" : "MISS",
        lane < 2 ? 644 : 156,
        114,
        29,
        streak ? "#ffde64" : "#ff7167",
      );
    if (done) {
      c.fillStyle = "#1a0e20ee";
      c.fillRect(0, 396, 800, 54);
      label(
        hits + " / " + chart.length + " PIES    •    BEST  " + record.best,
        record.improved ? 306 : 400,
        433,
        30,
        "#ffdf78",
      );
      if (record.improved) label("NEW RECORD!", 555, 433, 30, "#91ffce");
      return;
    }
    for (let i = 0; i < 4; i++) {
      const left = 134 + i * 134;
      c.fillStyle = "#" + colors[i].toString(16);
      c.fillRect(left, 416, 128, 31);
      label(String(i + 1), left + 64, 441, 27);
    }
    if (waiting || paused) {
      label(
        paused ? "PAUSED" : "← → MOVE   /   TAP OR SPACE   /   HOLD LONG PIES",
        400,
        374,
        28,
      );
    }
  }
  function beginTrack() {
    if (!waiting) return;
    waiting = false;
    playTrack();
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
    active = -1;
    progress.fill(0);
    filled.clear();
    hits = next = streak = 0;
    lane = 1;
    world.carriage.position.x = laneX(lane);
    waiting = true;
    paused = done = false;
    pause.textContent = "PAUSE";
    canvas.focus();
    draw();
  }
  function toggle() {
    if (done) return start();
    effect.stop();
    paused = !paused;
    held = held && active >= 0;
    if (!paused && held && !music.muted) effect.play();
    if (paused) music.pause();
    else if (!waiting) playTrack();
    pause.textContent = paused ? "RESUME" : "PAUSE";
    canvas.focus();
    draw();
  }
  music.onended = () => {
    if (!dialog.open || done || waiting) return;
    // A long pie may finish between the last animation frame and ended.
    finishHold(music.currentTime, true);
    record = finishRun("pie-shift", hits);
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
  const counter = setupCounter(render, muted, () => {
    world ??= build();
    return [world.hall, world.carriage, customers()];
  });
  const television = setupTelevision(muted, (rhythm) => {
    if (!rhythm) return counter.prepare();
    music.muted = muted();
    music.playbackRate = 1.16;
    // The first lane change or pour is the playback gesture.
    music.preload = "auto";
    if (!music.muted) effect.prepare();
    return {
      warm() {
        if (world) return;
        world = build();
        void render.compileAsync(world.scene, world.camera);
      },
      open() {
        world ??= build();
        dialog.showModal();
        start();
      },
    };
  });
  pause.onclick = toggle;
  dialog.onclose = () => {
    effect.stop();
    music.pause();
  };
  canvas.onpointerdown = (e) => {
    if (done || paused) return;
    const bounds = canvas.getBoundingClientRect();
    if (active >= 0) return;
    const u = (e.clientX - bounds.left) / bounds.width;
    const v = (e.clientY - bounds.top) / bounds.height;
    let column = (u * 800 - 132) / 134;
    if (v * 450 < 410) {
      // Project the touch onto the top of the pies, accounting for perspective.
      const ray = new T.Raycaster();
      ray.setFromCamera(new T.Vector2(2 * u - 1, 1 - 2 * v), world.camera);
      const point = ray.ray.intersectPlane(
        new T.Plane(new T.Vector3(0, 1, 0), -0.3),
        new T.Vector3(),
      );
      if (point) column = point.x / laneWidth + 2;
    }
    lane = Math.max(0, Math.min(3, Math.floor(column)));
    canvas.setPointerCapture(e.pointerId);
    pour();
  };
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      release;
  dialog.onkeyup = (e) => {
    if (e.code === "Space") {
      release();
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
    if (e.code === "Space" && e.target === canvas) {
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
    else if (e.code === "ArrowRight" || e.code === "KeyD")
      lane = Math.min(3, lane + 1);
    else if (/^[1-4]$/.test(e.key)) lane = Number(e.key) - 1;
    else return;
    beginTrack();
    if (active >= 0 && lane !== chart[active])
      finishHold(music.currentTime, true);
  };
  window.addEventListener("blur", () => {
    if (dialog.open && !paused && !done) toggle();
  });
  return (dt: number) => {
    if (television(dt)) return true;
    if (!dialog.open) return counter.frame(dt);
    if (!waiting && !paused && !done) draw(dt);
    return true;
  };
}
