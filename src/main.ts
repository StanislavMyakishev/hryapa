import { version } from "../package.json";
import { setupFactory } from "./level5/factory";
import { outlet } from "./farm/combat/spray";
import { Reaction } from "./farm/reaction";
import { guns } from "./farm/winter/night";
import { splodge } from "./render/pixels";
import { drawSmoke } from "./player/smoking/smoke";
import {
  endAudio,
  playSnort,
  prepareAudio,
  resumeEffects,
  pauseAudio,
  playAudio,
  printGrunt,
  slotSound,
  stopEffects,
  sound,
  updateSpecialMusic,
  updateFeedingAudio,
  updateRideAudio,
} from "./audio/audio";
import { hud } from "./farm/hud";
import { printStats } from "./ui/stats";
import { setupFullscreen } from "./ui/fullscreen";
import { setupFPS } from "./ui/fps";
import type { Edition } from "./farm/edition";
import { names, clamp, controls, range } from "./farm/actors";
import { Game } from "./farm/sim";
import {
  classicCustomers,
  prepareWinter,
  ready,
  draw,
  burst,
  render,
  mark,
  menuPose,
  teamHit,
  runoff,
  setEdition,
  graphics,
} from "./farm/view";
const $ = (id: string) => document.getElementById(id)!;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const touch = matchMedia("(pointer:coarse)").matches;
type Screen = "menu" | "play" | "pause" | "lost" | "complete";
let state: Screen = "menu";
let typing: ReturnType<typeof printStats> | undefined;
let edition: Edition = "classic";
let reaction = new Reaction();
let g = new Game(edition),
  mute = false,
  notice = 0,
  tap = false,
  mouse = false,
  locked = false;
const keys = new Set<string>(),
  pointers = new Map<number, { id: string; x: number; y: number }>();
const el = render.domElement;
let lastUnlock = -Infinity;
let retryLock = 0;
let retryOnInput = false;

// Esc can temporarily block a new lock even on a trusted Skip Intro click.
// Keep mouse look live while unlocked. A fresh input can restore capture
// in browsers that require another gesture.
function captureMouse(retry = false) {
  if (touch || state !== "play" || document.pointerLockElement) return;
  retryOnInput = retry;
  try {
    el.requestPointerLock()?.catch(() => {
      // Windowed mouse look also works when the browser refuses capture.
    });
  } catch {
    retryOnInput = false;
  }
}

const fps = setupFPS();
const lensPreference = "hryapa.fisheye";
const lensSwitch = $("fisheye");
let fisheye = true;
try {
  fisheye = localStorage.getItem(lensPreference) !== "off";
} catch {
  // The standalone HTML can run with storage disabled.
}
function updateLens() {
  g.hand.mount.fisheye = fisheye;
  lensSwitch.setAttribute("aria-pressed", String(fisheye));
  lensSwitch.querySelector("span")!.textContent = fisheye ? "ON" : "OFF";
}
lensSwitch.onclick = () => {
  fisheye = !fisheye;
  updateLens();
  try {
    localStorage.setItem(lensPreference, fisheye ? "on" : "off");
  } catch {
    // The in-memory choice still survives retries and edition switches.
  }
};
const smear = document.createElement("canvas");
smear.id = "smear";
smear.width = 900;
smear.height = 480;
$("shade").after(smear);
const ink = smear.getContext("2d")!;
function splat(color: string, light = false, liquid = false) {
  ink.clearRect(0, 0, 900, 480);
  for (let i = 0; i < (light ? 32 : 94); i++) {
    const x = (i % 2 ? 70 : 830) + (Math.random() - 0.5) * 410,
      y = Math.random() * 480,
      r = Math.random() ** 3 * (light ? 13 : 44) + 1;
    if (liquid) {
      splodge(ink, x, y, r, color, 4);
      if (r > 14)
        splodge(
          ink,
          x - 4,
          y - r * 0.46,
          r * 0.19,
          color === "#888609ce" ? "#daca45a0" : "#cf8a4180",
          4,
        );
      continue;
    }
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
  if (name === "farm") {
    clear();
    return;
  }
  if (name === "wake" && !mute) playAudio(edition, g, false);
  if (g.night) {
    if (name === "SANTA HRYAPA") {
      const b = g.bs[1];
      burst(b.x, 3, b.z, "gib", g.p);
    }
    if (name === "equip") message(guns[g.night.gun]);
    if (name === "break") message("Weak spot exposed!");
    if (name === "rage") message("Enraged!");
    if (name === "finish") message("Shoot the glowing target!");
    if (
      [
        "Timber!",
        "AMMO + MEAT",
        "+25 HP",
        "+4 MEAT",
        "Collect meat from kills",
        "HO… HO… HONK!",
        "SANTA HRYAPA",
        "Hiccups",
        "Gut lasso · sidestep",
        "Indigestion · back away",
        "Merry Christmas, dinner!",
      ].includes(name)
    )
      message(name);
  }
  if (
    name === "hit" ||
    name === "crit" ||
    name === "dust" ||
    name === "far" ||
    name === "ricochet"
  ) {
    if (name === "crit" || name === "hit") {
      const impact = mark(id, x, y, z, name === "crit");
      x = impact.x;
      y = impact.y;
      z = impact.z;
      if (Math.hypot(x - g.p.x, z - g.p.z) < (name === "crit" ? 6 : 3.2))
        splat("#670301ac", true);
    }
    burst(x, y, z, name, g.p);
  }
  if (name === "lose" && g.defeat) {
    endAudio(false);
    clear();
    smear.getAnimations().forEach((a) => a.cancel());
  }
  if (name === "barn") {
    endAudio(false);
    smear.getAnimations().forEach((a) => a.cancel());
    $("shade").style.boxShadow = "";
    clear();
  }
  if (name === "launch") {
    notice = 0;
    $("notice").textContent = "";
  }
  if (name === "gib") {
    reaction.queue(g);
    if (g.victoryDuel) smear.getAnimations().forEach((a) => a.cancel());
    else splat("#750600a8");
    notice = 0;
    $("notice").textContent = "";
  }
  if (name === "drenched")
    splat(g.night ? "#c5a147ce" : "#888609ce", false, true);
  if (name === "soiled") splat("#6b3809db", false, true);
  if (name === "ouch") splat("#780901cd");
  if (!mute) sound(name, g, x, id >= 0 ? id : y, z, y);
}
function clear() {
  aimMouse = false;
  g.hand.cancel();
  g.input = controls();
  keys.clear();
  pointers.clear();
  tap = false;
  mouse = false;
  $("stick").firstElementChild!.removeAttribute("style");
}
function pauseHelp() {
  const walk = touch
    ? "Left pad to walk · Drag farther to sprint · Drag right to look"
    : "WASD to walk · Hold Shift to sprint · Mouse or arrows to look";
  if (g.feeding) {
    const hint =
      g.feeding.stage === "fetch" ? "Check the barn." : "Follow the snores.";
    return `<p>${walk}${touch ? "" : " · E to interact"}</p>
      <p><strong>FEED THE PIGS</strong> · ${hint}</p>`;
  }
  if (g.afterFight) {
    if (g.ride)
      return "<p>The ride out of the barn is automatic. Resume to continue.</p>";
    const action = touch ? "Tap RIDE" : "Press E";
    const vehicle = edition === "winter" ? "sleigh" : "motorcycle";
    return `<p>${walk}</p><p><strong>LEAVE THE FARM</strong> · ${action} near the ${vehicle} to leave the farm.</p>`;
  }
  const guide = touch
    ? "Left pad to move · Drag right to aim · Hold FIRE and drag to shoot"
    : "WASD to move · Mouse, right drag or arrows to aim · Hold left click to fire<br>Space to jump · R to reload · Esc to pause · F for FPS";
  const sights = touch
    ? "<br>Tap AIM to steady your weapon · Push the stick farther to sprint."
    : "<br>Right mouse to aim · Shift to sprint · Z/X to lean · H for HUD · B for camera";
  const cigarette = touch ? "the cigarette button" : "C";
  const switchWeapon = touch ? "Tap the weapon name" : "Press Q or 1–6";
  return `<p><strong>CONTROLS</strong> · ${guide}${sights}</p>
    <p><strong>CIGARETTE</strong> · ${touch ? "Tap" : "Press"} ${cigarette} to light up. Hold to inhale. Release to exhale. Moving burns it faster.</p>
    ${
      g.night
        ? `<p><strong>VIOLENT NIGHT</strong> · ${switchWeapon} to switch. Collect meat after kills. Shoot presents, tanks and the tree trunk. ${touch ? "Tap the cigarette" : "Press C"} again to flick it into fuel early. Watch the barn after the third kill.</p>
    <p><strong>Revolver</strong> · Reload one round at a time. Fire during insertion to close after that round.</p>
    <p><strong>Break the gold spots</strong> within ${range} m for extra damage. Hit the final red target to win.</p>
    <p>Back away from rolls, jump waves and dodge rear blasts. The barn blocks lasers and spray. Acid can clear its roof.</p>`
        : `<p><strong>Reload one round at a time.</strong> ${touch ? "Tap RELOAD" : "Press R"} to top up. Once the first round comes up, ${touch ? "tap FIRE" : "click"} to close after the current round. Hold to shoot when ready.</p>`
    }
    ${g.slots ? `<p><strong>HOG SPIN</strong> · Watch for a falling machine. Face it and ${touch ? "tap SPIN" : "press E"} for a free spin. Shoot the right reel to lock your symbol, or let it stop by itself.</p>` : ""}`;
}

function showPauseHelp(open: boolean) {
  $("panel-main").hidden = open;
  $("pause-help").hidden = !open;
  if (open) {
    const text = $("help-text");
    text.innerHTML = pauseHelp();
    text.scrollTop = 0;
    text.focus({ preventScroll: true });
  } else $("how-to-play").focus();
}

function mode(s: Screen) {
  fps.reset();
  typing = undefined;
  if (s !== "play") {
    if (s === "pause") pauseAudio();
    // The barn reveal already stopped the battle music and cached the rematch.
    else if (s === "complete") stopEffects();
    else endAudio(s === "menu");
    smear.getAnimations().forEach((a) => a.cancel());
  }
  state = s;
  if (s !== "play") document.body.removeAttribute("data-reaction");
  document.body.dataset.state = s;
  $("next-level").textContent = "CONTINUE TO LEVEL 2";
  $("next-level").hidden = s !== "complete" || edition !== "classic";
  $("ok").classList.toggle("primary", $("next-level").hidden);
  $("restart").hidden = s !== "pause" || (!g.feeding && g.phase !== "explore");
  $("restart").textContent = g.feeding ? "SKIP INTRO" : "FIGHT AGAIN";
  $("screen-note").hidden = true;
  clear();
  $("shade").style.boxShadow = "";
  $("panel").hidden = s === "menu" || s === "play";
  $("panel-main").hidden = false;
  $("pause-help").hidden = true;
  $("how-to-play").hidden = s !== "pause";
  lensSwitch.hidden = s !== "pause";
  if (s === "play") return;
  clearTimeout(retryLock);
  retryOnInput = false;
  if (locked || document.pointerLockElement === el)
    lastUnlock = performance.now();
  if (document.pointerLockElement === el) document.exitPointerLock();
  locked = false;
  if (s === "menu") {
    setEdition(edition);
    g = new Game(edition);
    return;
  }
  $("panel-title").textContent = {
    pause: "PAUSED",
    lost: "YOU DIED",
    complete: "LEVEL 1 STATS",
  }[s];
  const kills =
    g.bs.filter((b) => b.dead).length + Number(g.night?.stage === "santa");
  const score = `<p>${kills} / ${g.night ? 4 : 3} bosses down &nbsp; · &nbsp; ${Math.floor(g.t)} seconds</p>`;
  const info = $("info");
  if (s === "complete") {
    typing = printStats(info, g.t, g.shotsFired, g.slots?.spins, (index) => {
      if (!mute) printGrunt(index);
    });
    if (g.photoTaken) {
      const photo = $("snapshot").cloneNode() as HTMLImageElement;
      photo.removeAttribute("id");
      info.prepend(photo);
    }
  } else {
    info.innerHTML = s === "lost" || g.afterFight ? score : "";
  }
  $("ok").textContent =
    s === "pause" ? "RESUME" : s === "complete" ? "PLAY AGAIN" : "FIGHT AGAIN";
}
function play(fresh = state !== "pause") {
  if (fresh) {
    reaction = new Reaction();
    g = new Game(edition);
    if (edition === "classic") {
      if (state === "lost" || state === "pause") g.startAmbush();
      else g.beginFeeding("car");
    }
    updateLens();
    g.event = event;
    g.slotSound = (kind, index) => {
      if (!mute) slotSound(kind, index);
    };
    acc = notice = 0;
    if (g.night) message("Break the gold spots");
    else $("notice").textContent = "";
  }

  mode("play");
  captureMouse(true);
  const cooldown = 1400 - (performance.now() - lastUnlock);
  if (!touch && cooldown > 0)
    retryLock = window.setTimeout(() => captureMouse(true), cooldown);
  if (!mute) playAudio(edition, g, fresh);
}
function pause() {
  if (state === "play") mode("pause");
}
function selectEdition(next: Edition) {
  edition = next;
  setEdition(next);
}
setupFullscreen();
selectEdition(edition);
for (const [id, next] of [
  ["start", "winter"],
  ["classic", "classic"],
] as const) {
  const button = $(id);
  button.onclick = () => {
    selectEdition(next);
    play();
  };
  button.onpointerenter = (e) => {
    if (state === "menu" && e.pointerType === "mouse") setEdition(next);
  };
  button.onfocus = () => setEdition(next);
  button.onpointerleave = button.onblur = () => setEdition(edition);
}
$("arsenal").onpointerdown = (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (state === "play") g.night?.cycle(g);
};
$("arsenal").onclick = (e) => {
  if (!e.detail && state === "play") g.night?.cycle(g);
};
$("smoke").onpointerdown = (e) => {
  if (e.button !== 0 || state !== "play" || reaction.active) return;
  e.preventDefault();
  e.stopPropagation();
  $("smoke").setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { id: "smoke", x: e.clientX, y: e.clientY });
  g.smoke();
};
$("smoke").onclick = (e) => {
  if (state === "play" && !reaction.active && e.detail === 0) g.smoke();
};
function interact() {
  if (state !== "play" || reaction.active) return;
  if (g.feeding) g.takeApples();
  else if (g.phase === "fight") g.trySpin();
  else if (g.phase === "photo") g.keepPhoto();
  else if (g.takePhoto() || g.tryRide()) clear();
}
for (const id of ["spin-btn", "interact", "keep"]) {
  $(id).onpointerdown = (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    interact();
  };
  $(id).onclick = (e) => {
    if (e.detail === 0) interact();
  };
}
$("next-level").onclick = async () => {
  if (
    state !== "complete" ||
    g.phase !== "complete" ||
    edition !== "classic" ||
    document.getElementById("cup")
  )
    return;
  typing = undefined;
  stopEffects();
  const dialog = document.createElement("dialog");
  dialog.id = "cup";
  dialog.setAttribute("aria-label", "Level 2 • Hog Cup");
  dialog.textContent = "LOADING HOG CUP…";
  const life = new AbortController();
  dialog.onclose = () => {
    life.abort();
    dialog.remove();
    mode("menu");
  };
  document.body.append(dialog);
  dialog.showModal();
  try {
    const { startCup } = await import("./ride/race-main");
    if (dialog.open) await startCup(dialog, life.signal, mute);
  } catch (error) {
    console.error(error);
    if (!dialog.open) return;
    dialog.remove();
    life.abort();
    $("next-level").textContent = "RETRY LEVEL 2";
  }
};
$("ok").onclick = () => play();
$("restart").onclick = () => play(true);
$("back").onclick = () => mode("menu");
$("pause").onclick = pause;
$("how-to-play").onclick = () => showPauseHelp(true);
$("help-back").onclick = () => showPauseHelp(false);
$("skip-fall").onpointerdown = (e) => {
  if (state !== "play" || e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();
  g.defeat?.skip();
};
$("skip-trip").onpointerdown = (e) => {
  if (state !== "play" || e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();
  captureMouse(true);
  g.feeding?.arrival?.skip();
};
$("sound").onclick = () => {
  mute = !mute;
  if (mute) stopEffects();
  $("wav").setAttribute(
    "d",
    mute ? "M15 9l6 6M15 15l6-6" : "M15 8q4 4 0 8M18 5q7 7 0 14",
  );
  $("sound").setAttribute("aria-pressed", String(mute));
};
document.onpointerlockchange = () => {
  if (document.pointerLockElement === el) {
    clearTimeout(retryLock);
    retryOnInput = false;
    if (state !== "play") return document.exitPointerLock();
    locked = true;
  } else if (locked) pause();
};
window.onblur = pause;
document.onvisibilitychange = () => {
  fps.reset();
  if (document.hidden) pause();
};
addEventListener("resize", () => {
  if (touch && innerHeight > innerWidth) pause();
});
function look(dx: number, dy: number, k: number) {
  if (!g.canMove || g.duel || reaction.active) return;
  const free = g.hand.active(g);
  if (free) k *= 1 - g.hand.focus * 0.3;
  const pitch = clamp(g.p.pitch - dy * k, -1.34, 1.34);
  if (free) g.hand.turn(g, dx * k, pitch - g.p.pitch);
  g.p.yaw += dx * k;
  g.p.pitch = pitch;
}
$("game-version").textContent = "v" + version;
const team = $("team") as HTMLDialogElement;
let summer = new Game("classic");
const turns = names.map(() => 0);
const teamPose = { turns, shakeStarted: -Infinity };
$("team-open").onclick = () => {
  summer = new Game("classic");
  turns.fill(0);
  teamPose.shakeStarted = -Infinity;
  runoff.clear();
  team.showModal();
  if (!mute) resumeEffects();
  setEdition("classic");
};
team.onclose = () => {
  stopEffects();
  setEdition(edition);
};

// Nudge a near miss toward the nearest cheek without steering a forward shot.
function teamAim(b: (typeof summer.bs)[number]) {
  const origin = outlet(b);
  let angle = b.angle,
    nearest = Infinity;
  for (const other of summer.bs) {
    if (other === b) continue;
    const dx = other.x + 2.25 * Math.sin(other.face) - origin.x;
    const dz = other.z + 2.25 * Math.cos(other.face) - origin.z;
    const delta = Math.atan2(dx, dz) - b.angle;
    const offset = Math.atan2(Math.sin(delta), Math.cos(delta));
    const distance = Math.hypot(dx, dz);
    if (Math.abs(offset) < 0.85 && distance < nearest) {
      nearest = distance;
      angle = b.angle + clamp(offset, -0.38, 0.38);
    }
  }
  return angle;
}

function updateTeam(dt: number) {
  summer.t = g.t;
  for (const b of summer.bs) {
    Object.assign(b, menuPose(b.i, summer.t, turns[b.i]));
    b.angle = b.face + (b.act === "Rear blast" ? Math.PI : 0);
  }
  if (summer.bs.some((b) => b.act !== "Idle") || summer.spray.packets.length)
    runoff.prepare(summer.bs);
  // Keep the Classic spray cadence even when rendering below 30 fps.
  const steps = Math.ceil(dt * 60);
  for (let j = 0; j < steps; j++) {
    const now = summer.t - dt + ((j + 1) * dt) / steps;
    for (const b of summer.bs) {
      if (b.act !== "Spray" && b.act !== "Rear blast") continue;
      const previous = b.time;
      b.time += dt / steps;
      if (b.time > 1.05) b.act = "Idle";
      else summer.spray.emit(b, previous, now, teamAim(b));
    }
    summer.spray.advance(
      dt / steps,
      now,
      summer.p,
      () => {},
      () => {},
      runoff.catchDrop,
    );
  }
}
names.forEach((name, i) => {
  const member = document.createElement("button");
  const role = document.createElement("span");
  role.textContent = i === 2 ? "CPO" : "нейрослопяра";
  if (i !== 2) role.lang = "ru";
  member.append(name, role);
  $("members").append(member);
  let start = 0,
    angle = 0,
    startY = 0,
    dragged = false;
  member.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    member.setPointerCapture(e.pointerId);
    dragged = false;
    startY = e.clientY;
    start = e.clientX;
    angle = turns[i];
  };
  member.onpointermove = (e) => {
    if (!member.hasPointerCapture(e.pointerId)) return;
    if (Math.hypot(e.clientX - start, e.clientY - startY) > 6) dragged = true;
    if (dragged)
      turns[i] = angle + ((e.clientX - start) * Math.PI) / member.clientWidth;
  };
  member.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      turns[i] += e.key === "ArrowLeft" ? -0.3 : 0.3;
    }
  };
  member.onclick = (e) => {
    if (e.detail && dragged) return;
    const selected = summer.bs[i];
    let target = i;
    let rear = Math.cos(selected.face) < 0;
    if (
      e.detail &&
      e.clientY <
        member.getBoundingClientRect().bottom - member.clientHeight * 0.2
    ) {
      runoff.prepare(summer.bs);
      ({ i: target, rear } = teamHit(e.clientX, e.clientY, i));
    }
    if (names[target] === "Dilyara") {
      teamPose.shakeStarted = summer.t;
      return;
    }
    const b = summer.bs[target];
    b.act = rear ? "Rear blast" : "Spray";
    b.time = -0.001;
    if (!mute) {
      resumeEffects();
      sound("release " + b.act, summer, b.x, target, b.z);
    }
  };
});

document.onkeydown = (e) => {
  if (team.open) return;
  if (e.code === "Escape" && !$("pause-help").hidden) {
    e.preventDefault();
    showPauseHelp(false);
    return;
  }
  if (e.code === "KeyF" && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    if (!e.repeat) fps.toggle();
    return;
  }
  if (e.code === "Escape" || e.code === "KeyP") {
    pause();
    return;
  }
  if (state !== "play") return;
  e.preventDefault();
  if (g.defeat) {
    if (!e.repeat && e.code === "Space") g.defeat.skip();
    return;
  }
  if (g.feeding?.arrival) {
    if (!e.repeat && e.code === "Space") {
      captureMouse(true);
      g.feeding.arrival.skip();
    }
    return;
  }
  if (reaction.active) {
    if (
      [
        "KeyW",
        "ShiftLeft",
        "ShiftRight",
        "KeyS",
        "KeyD",
        "KeyA",
        "ArrowLeft",
        "ArrowRight",
        "ArrowDown",
        "ArrowUp",
      ].includes(e.code)
    )
      keys.add(e.code);
    return;
  }
  if (
    retryOnInput &&
    !e.repeat &&
    ["KeyW", "KeyA", "KeyS", "KeyD"].includes(e.code)
  )
    captureMouse();
  if (!e.repeat && e.code === "KeyE") return interact();
  if (!g.canMove && !g.feeding) return;
  keys.add(e.code);
  if (!g.canMove) return;
  if (!e.repeat && e.code === "Space") g.input.jump = true;
  if (!e.repeat && e.code === "KeyB" && !g.duel && g.phase === "fight") {
    g.hand.mount.enabled = !g.hand.mount.enabled;
    message(
      g.hand.mount.enabled ? "BODYCAM" : g.night ? "CROSSHAIR" : "FREE AIM",
    );
  }
  if (!e.repeat && e.code === "KeyH" && g.hand.mount.active(g)) {
    g.hand.mount.minimal = !g.hand.mount.minimal;
  }
  if (!e.repeat && e.code === "KeyR") g.input.reload = true;
  if (!e.repeat && e.code === "KeyQ") g.night?.cycle(g);
  if (!e.repeat && /^Digit[1-6]$/.test(e.code))
    g.night?.cycle(g, Number(e.code.at(-1)) - 1);
  if (!e.repeat && e.code === "KeyC") g.smoke();
};
document.onkeyup = (e) => keys.delete(e.code);
let aimMouse = false;
document.onmousedown = (e) => {
  if (retryOnInput && e.target === el) captureMouse();
  if (
    state === "play" &&
    e.button === 2 &&
    !touch &&
    !reaction.active &&
    e.target === el
  )
    aimMouse = true;
  if (
    state === "play" &&
    e.button === 0 &&
    !touch &&
    !reaction.active &&
    e.target === el
  )
    mouse = tap = true;
};
document.oncontextmenu = (e) => {
  if (state === "play") e.preventDefault();
};
document.onmouseup = (e) => {
  if (e.button === 0) mouse = false;
  if (e.button === 2) aimMouse = false;
};
document.onmousemove = (e) => {
  if (
    !touch &&
    state === "play" &&
    (locked || e.target === el || mouse || e.buttons & 2)
  )
    look(e.movementX, e.movementY, 0.0024);
};
document.onpointerdown = (e) => {
  if (state !== "play" || g.feeding?.arrival || reaction.active) return;
  const target = e.target as HTMLElement;
  if (g.phase === "photo" && e.button === 0 && !target.closest("#pause")) {
    e.preventDefault();
    return interact();
  }
  if (e.pointerType === "mouse") return;
  const id = target.closest("button,#stick")?.id || "look";
  if (!g.canMove && !(g.feeding && id === "stick")) return;
  if (id === "pause" || id === "spin-btn") return;
  target.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { id, x: e.clientX, y: e.clientY });
  if (id === "sights") g.hand.latched = !g.hand.latched;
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
    g.input.sprint = r > innerHeight * (g.input.sprint ? 0.133 : 0.158);
    $("stick").firstElementChild!.setAttribute(
      "style",
      "transform:translate(" + (x / r) * 70 + "%," + (y / r) * 70 + "%)",
    );
  } else if (q.id === "look" || q.id === "fire" || q.id === "sights") {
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
        g.input.sprint = false;
        $("stick").firstElementChild!.removeAttribute("style");
      }
      pointers.delete(e.pointerId);
    };
let last = performance.now(),
  acc = 0;
const factoryFrame = setupFactory(render, () => mute, classicCustomers);
function frame(now: number) {
  const dt = clamp((now - last) / 1000, 0, 0.1);
  last = now;
  if (factoryFrame(dt)) {
    requestAnimationFrame(frame);
    return;
  }
  if (state === "pause" && !document.hidden) graphics.observeClock(dt, true);
  if (state === "play") {
    if (!touch && (g.canMove || g.feeding)) {
      look(
        +keys.has("ArrowRight") - +keys.has("ArrowLeft"),
        +keys.has("ArrowDown") - +keys.has("ArrowUp"),
        dt * 1.45,
      );
      g.input.x = +keys.has("KeyD") - +keys.has("KeyA");
      g.input.z = +keys.has("KeyW") - +keys.has("KeyS");
    }
    g.hand.mount.tilt = +keys.has("KeyX") - +keys.has("KeyZ");
    g.hand.reduced = reducedMotion.matches;
    g.hand.held = !touch && aimMouse;
    if (!touch)
      g.input.sprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
    g.input.fire = tap || mouse;
    g.input.firePressed = tap;
    g.input.smoke = keys.has("KeyC");
    for (const pointer of pointers.values()) {
      if (pointer.id === "fire") g.input.fire = true;
      if (pointer.id === "smoke") g.input.smoke = true;
    }
    acc += dt;
    while (acc >= 1 / 60) {
      reaction.step(g);
      tap = false;
      acc -= 1 / 60;
    }
    document.body.toggleAttribute("data-reaction", reaction.active);
    if (reaction.active && reaction.cue) {
      if (!mute) playSnort(reaction.stage);
      reaction.cue = false;
    }
    if (!mute) updateSpecialMusic(reaction.active ? undefined : g);
    if (g.feeding) updateFeedingAudio(g);
    if (g.phase === "ride") updateRideAudio(g, mute);
    hud(g, touch, notice);
    if (!g.afterFight && !g.defeat) drawSmoke(g);
    if (g.phase === "lost" && (!g.defeat || g.defeat.done)) {
      if (g.defeat) stopEffects();
      mode("lost");
    }
    if (g.phase === "complete") mode("complete");
  } else if (state === "menu") g.t += dt;
  else if (typing && !document.hidden && typing(dt)) typing = undefined;
  if (team.open) {
    updateTeam(dt);
    draw(summer, true, dt, undefined, undefined, teamPose);
  } else if (state === "menu" || state === "play")
    draw(g, state !== "play", dt, state === "play" ? reaction : undefined);
  if (state === "menu") runoff.warmPart();
  if (state === "menu" || state === "play")
    fps.frame(now, state === "play" ? graphics : undefined);
  requestAnimationFrame(frame);
}
prepareAudio();
// Render the first menu with the same typeface as the rest of the game.
Promise.all([ready, document.fonts.load('18px "Jersey 10"').catch(() => {})])
  .then(() => {
    document.body.style.visibility = "";
    requestAnimationFrame((now) => {
      frame(now);
      const loading = $("farm-loading");
      if (reducedMotion.matches) loading.remove();
      else {
        const fade = loading.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 200,
          fill: "forwards",
        });
        fade.onfinish = () => loading.remove();
      }
      requestAnimationFrame(() => void prepareWinter());
    });
  })
  .catch((e) => {
    document.body.style.visibility = "";
    document.body.textContent = "Could not load the farm. Reload to try again.";
    console.error(e);
  });
