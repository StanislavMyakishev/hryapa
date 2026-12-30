import { finishRun } from "./level5-records";
import { setupTelevision } from "./television";
import { setupCounter, type Customers } from "./cream-counter";
import { pourAudio } from "./pour-audio";
import * as T from "three";
import {
  colors,
  laneWidth,
  laneX,
  pieRadius,
  chart,
  durations,
  speed,
  beats,
} from "./pie-chart";
import { pieView } from "./pie-view";

const song = new URL("../assets/pie-shift.wav", import.meta.url).href;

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
  let world: ReturnType<typeof pieView>,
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
    world ??= pieView();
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
        world = pieView();
        void render.compileAsync(world.scene, world.camera);
      },
      open() {
        world ??= pieView();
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
