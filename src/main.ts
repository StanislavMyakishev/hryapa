import "./style.css";
import { unlock, silence, sound, score } from "./audio";
import { Game, clamp, controls, names, waveSpeed, waveLags } from "./sim";
import { ready, draw, burst, render, mark } from "./view";
const $ = (s: string) => document.querySelector<HTMLElement>("#" + s)!;
const touch = matchMedia("(pointer:coarse)").matches;
let g = new Game(),
  state = "menu",
  mute = false,
  notice = 0,
  hit = 0,
  tap = false,
  mouse = false,
  locked = false;
let keys = new Set<string>(),
  pointers = new Map<number, { id: string; x: number; y: number }>();
const el = render.domElement;
const smear = document.createElement("canvas");
smear.id = "smear";
smear.width = 900;
smear.height = 480;
$("shade").after(smear);
const ink = smear.getContext("2d")!;
function splat(color: string, light = false) {
  ink.clearRect(0, 0, 900, 480);
  for (let i = 0; i < (light ? 32 : 94); i++) {
    const x = (i % 2 ? 70 : 830) + (Math.random() - 0.5) * 410,
      y = Math.random() * 480,
      r = Math.random() ** 3 * (light ? 13 : 44) + 1;
    ink.fillStyle = color;
    ink.beginPath();
    ink.ellipse(x, y, r, r * 0.79, 0, 0, 7);
    ink.fill();
    ink.fillRect(x, y, r * 0.16, r * Math.random() * 4);
  }
  smear.getAnimations().forEach((a) => a.cancel());
  smear.animate(
    [
      { opacity: 0.93, transform: "translateY(0)" },
      { opacity: 0, transform: "translateY(12%)" },
    ],
    { duration: light ? 650 : 1400 },
  );
}
for (const type of [
  "gesturestart",
  "gesturechange",
  "gestureend",
  "touchstart",
  "touchmove",
  "touchend",
]) {
  document.addEventListener(
    type,
    (e) => {
      if (state !== "play" || !e.cancelable) return;
      if (
        type.startsWith("touch") &&
        (e.target as Element).closest("#pause") &&
        (e as TouchEvent).touches.length < 2
      )
        return;
      e.preventDefault();
    },
    { passive: false, capture: true },
  );
}
function message(s: string) {
  $("notice").textContent = s;
  notice = g.t + 1.45;
}
function event(name: string, x = 0, y = 0, z = 0, id = -1) {
  if (name === "hit" || name === "crit" || name === "dust" || name === "far") {
    if (name === "crit" || name === "hit") {
      const impact = mark(id, x, y, z, name === "crit");
      x = impact.x;
      y = impact.y;
      z = impact.z;
      hit = g.t + 0.14;
      if (Math.hypot(x - g.p.x, z - g.p.z) < (name === "crit" ? 6 : 3.2))
        splat("#670301ac", true);
    }
    burst(x, y, z, name, g.p);
  }
  if (name === "launch") {
    notice = 0;
    $("notice").textContent = "";
  }
  if (name === "break") message("Weak spot exposed!");
  if (name === "rage") message("Enraged!");
  if (name === "finish") message("Shoot the glowing target!");
  if (name === "gib") {
    splat("#750600a8");
    notice = 0;
    $("notice").textContent = "";
  }
  if (name === "ouch")
    splat(
      g.bs.some((b) => b.act === "Rear blast" && b.time >= 0)
        ? "#6b3809db"
        : g.bs.some((b) => b.act.includes("pray") && b.time >= 0)
          ? "#888609ce"
          : "#780901cd",
    );

  if (!mute) sound(name, g, x, id >= 0 ? id : y, z, y);
}
function clear() {
  g.input = controls();
  keys.clear();
  pointers.clear();
  tap = false;
  mouse = false;
  $("stick").firstElementChild!.removeAttribute("style");
}
function mode(s: string) {
  if (s !== "play") {
    score(false);
    if (s !== "won" && s !== "lost") silence();
    smear.getAnimations().forEach((a) => a.cancel());
  }
  state = s;
  document.body.dataset.state = s;
  clear();
  $("shade").style.boxShadow = "";
  $("panel").hidden = s === "menu" || s === "play";
  if (s === "play") return;
  if (document.pointerLockElement) document.exitPointerLock();
  locked = false;
  if (s === "menu") {
    g = new Game();
    return;
  }
  $("panel").querySelector("h2")!.textContent = (
    {
      pause: "PAUSED",
      how: "HOW TO PLAY",
      won: "FARM CLEARED",
      lost: "YOU DIED",
    } as Record<string, string>
  )[s];
  const guide = touch
    ? "Left pad to move · Drag right to aim · Hold FIRE and drag to shoot"
    : "WASD to move · Mouse to aim · Hold left click to fire<br>Space to jump · R to reload · Esc to pause<br>Arrow keys also aim if mouse capture is blocked";
  $("info").innerHTML =
    s === "how" || s === "pause"
      ? "<p>" +
        guide +
        "</p><p><strong>Break the gold spots</strong> for extra damage. Each survivor gets angrier. Hit the final red target to win.</p><p>Black blood means move closer. Back away from rolls, jump waves and sidestep rear blasts. Use the barn against lasers and spray. Acid can clear its roof.</p>"
      : "<p>" +
        g.bs.filter((b) => b.dead).length +
        " / 3 bosses down &nbsp; · &nbsp; " +
        Math.floor(g.t) +
        " seconds</p>";
  $("ok").textContent =
    s === "pause" ? "RESUME" : s === "how" ? "START FIGHT" : "FIGHT AGAIN";
}
function play() {
  if (state !== "pause") {
    g = new Game();
    g.event = event;
    notice = hit = 0;
    message("Break the gold spots");
  }
  mode("play");
  if (!mute && window.AudioContext) {
    unlock();
    score(true);
  }
  if (!touch)
    try {
      el.requestPointerLock()?.catch(() =>
        message("Right drag to look · Left click to fire"),
      );
    } catch {
      message("Right drag to look · Left click to fire");
    }
}
function pause() {
  if (state === "play") mode("pause");
}
$("start").onclick = play;
$("ok").onclick = play;
$("back").onclick = () => mode("menu");
$("how").onclick = () => mode("how");
$("pause").onclick = pause;
$("sound").onclick = () => {
  mute = !mute;
  if (mute) silence();
  else {
    unlock();
    score(state === "play");
  }
  $("wav").setAttribute(
    "d",
    mute ? "M15 9l6 6M15 15l6-6" : "M15 8q4 4 0 8M18 5q7 7 0 14",
  );
  $("sound").setAttribute("aria-pressed", String(mute));
};
document.onpointerlockchange = () => {
  if (locked && !document.pointerLockElement) pause();
  locked = !!document.pointerLockElement;
};
window.onblur = pause;
document.onvisibilitychange = () => {
  if (document.hidden) pause();
};
addEventListener("resize", () => {
  if (touch && innerHeight > innerWidth) pause();
});
function look(dx: number, dy: number, k: number) {
  if (g.phase === "won") return;
  g.p.yaw += dx * k;
  g.p.pitch = clamp(g.p.pitch - dy * k, -1.34, 1.34);
}
document.onkeydown = (e) => {
  if (e.code === "Escape" || e.code === "KeyP") {
    pause();
    return;
  }
  if (state !== "play") return;
  e.preventDefault();
  keys.add(e.code);
  if (!e.repeat && e.code === "Space") g.input.jump = true;
  if (e.code === "KeyR") g.input.reload = true;
};
document.onkeyup = (e) => keys.delete(e.code);
document.onmousedown = (e) => {
  if (state === "play" && e.button === 0 && !touch && e.target === el)
    mouse = tap = true;
};
document.oncontextmenu = (e) => {
  if (state === "play") e.preventDefault();
};
document.onmouseup = () => (mouse = false);
document.onmousemove = (e) => {
  if (!touch && state === "play" && (locked || mouse || e.buttons === 2))
    look(e.movementX, e.movementY, 0.0024);
};
document.onpointerdown = (e) => {
  if (state !== "play" || e.pointerType === "mouse") return;
  const target = e.target as HTMLElement;
  const id = target.closest("button,#stick")?.id || "look";
  if (id === "pause") return;
  target.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { id, x: e.clientX, y: e.clientY });
  if (id === "fire") tap = true;
  if (id === "jump") g.input.jump = true;
  if (id === "reload") g.input.reload = true;
};
document.onpointermove = (e) => {
  const q = pointers.get(e.pointerId);
  if (!q) return;
  const x = e.clientX - q.x,
    y = e.clientY - q.y;
  if (q.id === "stick") {
    const r = Math.max(innerHeight * 0.09, Math.hypot(x, y));
    g.input.x = x / r;
    g.input.z = -y / r;
    $("stick").firstElementChild!.setAttribute(
      "style",
      "transform:translate(" + (x / r) * 70 + "%," + (y / r) * 70 + "%)",
    );
  } else if (q.id === "look" || q.id === "fire") {
    look(x, y, 2 / innerHeight);
    q.x = e.clientX;
    q.y = e.clientY;
  }
};
document.onlostpointercapture =
  document.onpointerup =
  document.onpointercancel =
    (e) => {
      if (pointers.get(e.pointerId)?.id === "stick") {
        g.input.x = g.input.z = 0;
        $("stick").firstElementChild!.removeAttribute("style");
      }
      pointers.delete(e.pointerId);
    };
$("bosses").innerHTML = names
  .map(
    (n) =>
      '<div class="boss"><span>' +
      n +
      '</span><div class="bar"><i></i></div></div>',
  )
  .join("");
function hud() {
  const p = g.p;
  $("leftAlive").textContent = "PIGS " + g.bs.filter((b) => !b.dead).length;
  $("health").style.setProperty("--hp", p.hp + "%");
  $("hp").textContent = String(p.hp);
  $("ammo").textContent = p.reload ? "RELOADING" : p.ammo + " / 6";
  $("shade").style.boxShadow =
    p.ifr > 0 ? "inset 0 0 15vh rgba(255,0,0," + p.ifr + ")" : "";
  $("distance").hidden = !g.shot(true);
  $("cross").textContent = hit > g.t ? "×" : "+";
  if (g.t > notice) $("notice").textContent = "";
  let danger = "";
  for (const b of g.bs) {
    const item = $("bosses").children[b.i] as HTMLElement;
    const bar = item.querySelector("i")!;
    item.style.opacity = b.dead ? ".38" : "1";
    bar.style.width = b.hp / 1.6 + "%";
    bar.style.background = b.level ? "#ff5337" : "";
    item.firstElementChild!.textContent =
      names[b.i] + (b.dead ? " ×" : b.level ? " ⚡" : "");
    if (
      !b.dead &&
      b.act !== "Idle" &&
      (b.time < 0 || b.act === "Roll" || b.act === "Shockwave")
    ) {
      const angle = Math.atan2(b.x - p.x, p.z - b.z) - p.yaw;
      const dir =
        Math.cos(angle) < 0.6 ? (Math.sin(angle) < 0 ? "◀ " : "▶ ") : "";
      const arrival =
        b.act === "Shockwave"
          ? waveLags(b.level)
              .map(
                (lag) =>
                  Math.hypot(p.x - b.x, p.z - b.z) / waveSpeed + lag - b.time,
              )
              .find((t) => t >= -0.05)
          : null;
      if (arrival === undefined) continue;
      danger =
        dir +
        (b.act === "Slam"
          ? b.landing === b.takeoff
            ? "High jump"
            : "Leap · Move away"
          : b.act === "Roll"
            ? names[b.i] + " · Roll & pull · Back away"
            : b.act === "Shockwave"
              ? arrival !== null && arrival < 0.56
                ? "Ground wave · Jump"
                : "Ground wave"
              : b.act);
    }
    if (!b.dead && b.act === "Finish") danger = "Hit the red target";
  }
  $("warning").textContent = danger;
}
let last = performance.now(),
  acc = 0;
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (state === "play") {
    if (!touch && g.phase === "fight") {
      look(
        +keys.has("ArrowRight") - +keys.has("ArrowLeft"),
        +keys.has("ArrowDown") - +keys.has("ArrowUp"),
        dt * 1.45,
      );
      g.input.x = +keys.has("KeyD") - +keys.has("KeyA");
      g.input.z = +keys.has("KeyW") - +keys.has("KeyS");
    }
    g.input.fire =
      tap || mouse || [...pointers.values()].some((p) => p.id === "fire");
    acc += dt;
    while (acc >= 1 / 60) {
      g.step(1 / 60);
      tap = false;
      acc -= 1 / 60;
    }
    hud();
    if (g.phase === "won") {
      // Hold the view on the last explosion with combat and inputs stopped.
      g.p.cd -= dt;
      for (const b of g.bs) b.dead += dt;
      if (g.bs.every((b) => b.dead >= 2.8)) mode("won");
    } else if (g.phase === "lost") mode("lost");
  } else if (state === "menu" || state === "how") g.t += dt;
  if (state === "menu" || state === "play" || state === "how")
    draw(g, state !== "play", dt);
  requestAnimationFrame(frame);
}
document.body.style.visibility = "hidden";
ready
  .then(() => {
    document.body.style.visibility = "";
    requestAnimationFrame(frame);
  })
  .catch((e) => {
    document.body.style.visibility = "";
    document.body.textContent = "Could not load the farm. Reload to try again.";
    console.error(e);
  });
