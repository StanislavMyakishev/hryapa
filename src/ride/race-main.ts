/// <reference types="vite/client" />
import "@fontsource/anton/latin-400.css";
import baseStyle from "./style.css?inline";
import raceStyle from "./race.css?inline";
import markup from "./cup.html?raw";
import { step } from "./course";

import { Race, teams } from "./race";
import { finish, geometry, laps, length, line } from "./circuit";
import { raceScene } from "./race-scene";

function clock(t: number) {
  const n = Math.floor(t * 100),
    pair = (v: number) => String(v).padStart(2, "0");
  return (
    Math.floor(n / 6000) +
    ":" +
    pair(Math.floor(n / 100) % 60) +
    "." +
    pair(n % 100)
  );
}
function miniMap(canvas: HTMLCanvasElement) {
  const g = canvas.getContext("2d")!,
    path = new Path2D();
  const xy = (d: number) => {
    const q = geometry(d);
    return { x: 57 + q.x * 0.66, y: 212 + q.z * 0.64, a: q.angle };
  };
  for (let d = 0; d < length; d += 3) {
    const p = xy(d);
    path.lineTo(p.x, p.y);
  }
  path.closePath();
  const start = xy(line);
  return (r: Race) => {
    g.clearRect(0, 0, 360, 420);
    g.strokeStyle = "#180e20e5";
    g.lineWidth = 21;
    g.stroke(path);
    g.strokeStyle = "#fff6da";
    g.lineWidth = 8;
    g.stroke(path);
    g.fillStyle = "#ff4726";
    g.fillRect(start.x - 16, start.y - 4, 32, 8);
    // Fan out overlapping dots on the normal to the road. Keep the
    // player's arrow on the centreline even with all four bikes abreast.
    const player = xy(r.distance);
    const dots = [player];
    for (const p of r.racers) {
      const a = xy(p.distance);
      let x = a.x,
        y = a.y;
      for (const shift of [0, 27, -27, 46, -46]) {
        x = a.x + Math.cos(a.a) * shift;
        y = a.y + Math.sin(a.a) * shift;
        if (
          x > 10 &&
          x < 350 &&
          y > 10 &&
          y < 410 &&
          dots.every((q) => Math.hypot(x - q.x, y - q.y) > 21)
        )
          break;
      }
      x = Math.max(11, Math.min(349, x));
      y = Math.max(11, Math.min(409, y));
      dots.push({ x, y, a: a.a });
      g.beginPath();
      g.arc(x, y, 10.6, 0, 2 * Math.PI);
      g.strokeStyle = "#1c1323";
      g.lineWidth = 5;
      g.stroke();
      g.fillStyle = teams[p.id].color;
      g.fill();
    }
    const a = player;
    g.save();
    g.translate(a.x, a.y);
    g.rotate(a.a);
    g.beginPath();
    g.moveTo(0, -24);
    g.lineTo(17, 17);
    g.lineTo(0, 10);
    g.lineTo(-17, 17);
    g.closePath();
    g.lineWidth = 7;
    g.strokeStyle = "#1a1021";
    g.stroke();
    g.fillStyle = "white";
    g.fill();
    g.restore();
  };
}
import { raceMusic } from "./race-music";
import { motor } from "./sound";

// Keep the race HUD and its input lifetime local to the Classic results dialog.
export async function startCup(
  dialog: HTMLDialogElement,
  signal: AbortSignal,
  muted: boolean,
) {
  const host = document.createElement("div");
  dialog.replaceChildren(host);
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${baseStyle}
${raceStyle}</style>${markup}`;
  const course = root.getElementById("course")!;
  const ride = new Race();
  const draw = await raceScene(root.querySelector("canvas")!, signal);
  if (signal.aborted || !dialog.open) return;
  const pause = root.querySelector<HTMLButtonElement>("#pause")!;
  const resume = root.querySelector<HTMLButtonElement>("#resume")!;
  const cig = root.querySelector<HTMLButtonElement>("#cig")!;
  const strike = root.querySelector<HTMLButtonElement>("#strike")!;

  const get = (id: string) => root.getElementById(id)!;
  const lights = get("lights"),
    grid = get("grid"),
    status = get("status"),
    note = get("note");
  const dial = get("speedometer"),
    speed = get("speed"),
    result = get("game-over"),
    restart = get("restart");
  const map = miniMap(get("map") as HTMLCanvasElement);
  if (matchMedia("(pointer:coarse)").matches)
    grid.querySelector("b")!.textContent = "HOLD ↑ TO RACE";
  const set = (el: HTMLElement, s: string) => {
    el.hidden = !s;
    if (el.textContent !== s) el.textContent = s;
  };
  function hud() {
    const ended = ride.finishAt !== undefined;
    grid.hidden = ride.started;
    course.classList.toggle("crashed", ended);
    course.classList.toggle("grid", !ride.started);
    if (ended && result.hidden) {
      set(
        get("outcome"),
        ["VICTORY", "2ND PLACE", "3RD PLACE", "4TH PLACE"][ride.position - 1],
      );
      const list = get("standings");
      list.replaceChildren();
      ride.standings.forEach((v, i) => {
        const row = document.createElement("li"),
          label = document.createElement("span");
        const team = v instanceof Race ? undefined : teams[v.id];
        label.textContent = i + 1 + "   " + (team?.name ?? "YOU");
        label.style.color = team?.color ?? "#fff";
        if (!team) row.classList.add("player");
        row.append(
          label,
          v.finishAt !== undefined
            ? clock(v.finishAt)
            : "−" + Math.ceil(finish - v.distance) + " M",
        );
        list.append(row);
      });
      result.hidden = false;
    }
    const n = Math.ceil(ride.countdown / 60);
    set(
      lights,
      !ride.started ? "" : n ? String(n) : ride.time < 0.81 ? "GO!" : "",
    );
    lights.classList.toggle("go", !n);
    set(get("rank"), String(ride.position));
    set(get("lap"), "LAP " + ride.lap + "/" + laps);
    set(get("clock"), clock(ride.finishAt ?? ride.time));
    set(speed, String(Math.round(ride.speed * 3.6)));
    dial.style.setProperty("--speed", String(ride.throttle));
    const q = geometry(ride.distance);
    const urgent =
      ride.speed > q.turn.pace + 1.6 &&
      q.gap < 21 + (ride.speed ** 2 - q.turn.pace ** 2) / 35;
    note.classList.toggle("urgent", urgent);
    const dir = q.turn.sign > 0 ? "›" : "‹";
    set(
      note,
      !ride.spill && ride.time > 0 && q.gap < 76 && q.gap > -10
        ? dir.repeat(q.turn.radius < 41 ? 3 : 2) +
            "  " +
            (urgent ? "BRAKE  " : "") +
            Math.round(q.turn.pace * 3.6)
        : "",
    );
    const threat = ride.racers.some((p) => !p.leaving);
    set(
      status,
      ride.spill
        ? ride.spill.age > 2.8
          ? "REMOUNT"
          : ride.spill.age > 1.3
            ? "GET UP!"
            : "WIPEOUT"
        : threat
          ? "HIT OR DODGE!"
          : ride.immune
            ? "PROTECTED"
            : ride.rubbing
              ? "RAIL"
              : ride.stunts.airborne
                ? "AIR"
                : ride.draft > 0.55
                  ? "DRAFT"
                  : "",
    );
    cig.classList.toggle("active", !!ride.cigarette);
    cig.style.setProperty("--draws", String(ride.cigarette?.left ?? 0));
    strike.classList.toggle(
      "ready",
      !ride.spill && !!ride.target && ride.brawl.swing >= 0.65,
    );
    map(ride);
  }
  const down = new Set<string>(),
    pointers = new Map<number, string>();
  let snd: ReturnType<typeof motor> | undefined;
  let music: ReturnType<typeof raceMusic> | undefined;
  let musicOn = !muted;
  const musicButton = get("music");
  musicButton.setAttribute("aria-pressed", String(musicOn));
  function toggleMusic() {
    musicOn = !musicOn;
    musicButton.setAttribute("aria-pressed", String(musicOn));
    music?.update(ride, musicOn);
  }
  musicButton.onclick = toggleMusic;
  let paused = false,
    press = false,
    attack = false;
  let previous = performance.now(),
    accumulator = 0;

  function sound() {
    snd ??= motor(ride, muted);
    music ??= raceMusic(snd);
    void snd.play();
  }
  function release() {
    down.clear();
    pointers.clear();
    press = attack = false;
  }
  grid.onclick = () => {
    sound();
    ride.started = true;
  };
  restart.onclick = retry;
  function retry() {
    if (!ride.started) return;
    paused = false;
    resume.hidden = true;
    release();
    music?.stop();
    ride.restart();
    result.hidden = true;
    accumulator = 0;
    previous = performance.now();
    sound();
    hud();
    draw(ride, 0);
  }
  function toggle() {
    if (ride.finishAt !== undefined) return;
    paused = !paused;
    release();
    resume.hidden = !paused;
    if (paused) void snd?.pause();
    else {
      sound();
      previous = performance.now();
    }
  }
  pause.onclick = resume.onclick = toggle;
  dialog.oncancel = (e) => e.preventDefault();
  get("leave").onclick = () => dialog.close();
  window.addEventListener(
    "blur",
    () => {
      if (!paused) toggle();
    },
    { signal },
  );
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden && !paused) toggle();
    },
    { signal },
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
      if (e.code === "Enter" && root.activeElement === get("leave")) return;
      if (e.code === "KeyM") {
        e.preventDefault();
        toggleMusic();
        return;
      }
      if (e.code === "KeyR" && ride.started) {
        retry();
        return;
      }
      if (ride.finishAt !== undefined) {
        if (e.code === "KeyR" || e.code === "Enter") {
          e.preventDefault();
          retry();
        }
        return;
      }
      if (e.code === "Escape") {
        e.preventDefault();
        toggle();
        return;
      }
      if (
        paused ||
        ride.finishAt !== undefined ||
        !["KeyW", "KeyS", "KeyA", "KeyD", "KeyC", "Space"].includes(e.code)
      )
        return;
      e.preventDefault();
      sound();
      if (e.code === "KeyW") ride.started = true;
      down.add(e.code);
      if (e.code === "KeyC") press = true;
      if (e.code === "Space") attack = true;
    },
    { signal },
  );
  window.addEventListener("keyup", (e) => down.delete(e.code), { signal });
  root.querySelector("canvas")!.addEventListener("pointerdown", (e) => {
    if (paused || ride.finishAt !== undefined || e.button !== 0) return;
    sound();
    attack = true;
  });
  for (const button of root.querySelectorAll<HTMLButtonElement>("[data-key]")) {
    button.addEventListener("pointerdown", (e) => {
      if (paused || ride.finishAt !== undefined) return;
      sound();
      if (button.dataset.key === "KeyW") ride.started = true;
      button.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, button.dataset.key!);
      if (button === cig) press = true;
      if (button === strike) attack = true;
    });
    button.addEventListener("lostpointercapture", (e) =>
      pointers.delete(e.pointerId),
    );
  }
  function held(code: string) {
    if (down.has(code)) return true;
    for (const key of pointers.values()) if (key === code) return true;
    return false;
  }
  const emit = (cue: string) => snd?.emit(cue);
  window.addEventListener(
    "resize",
    () => {
      if (ride.finishAt !== undefined) draw(ride, 0);
    },
    { signal },
  );
  function frame(now: number) {
    const delay = Math.max(0, (now - previous) / 1000);
    previous = now;
    if (!paused && ride.finishAt === undefined) {
      accumulator += Math.min(0.2, delay);
      while (accumulator + 1e-10 >= step) {
        ride.tick(
          {
            left: held("KeyA"),
            right: held("KeyD"),
            gas: held("KeyW"),
            brake: held("KeyS"),
            smoke: press || held("KeyC"),
            attack: attack || held("Space"),
          },
          emit,
        );
        press = attack = false;
        accumulator -= step;
      }
      snd?.update(ride.finishAt !== undefined);
      music?.update(ride, musicOn);
      hud();
      draw(ride, delay);
    }
    animation = requestAnimationFrame(frame);
  }
  hud();
  draw(ride, 0);
  root.querySelector("#loading")!.remove();
  let animation = requestAnimationFrame(frame);
  signal.addEventListener(
    "abort",
    () => {
      cancelAnimationFrame(animation);
      music?.stop();
      void snd?.ctx.close();
    },
    { once: true },
  );
}
