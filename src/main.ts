import { clamp } from "./shared/math";
import { version } from "../package.json";
import { setupFactory } from "./level5/factory";
import { Reaction } from "./farm/reaction";
import { guns } from "./farm/winter/night";
import { drawSmoke } from "./player/smoking/smoke";
import {
  endAudio,
  playSnort,
  prepareAudio,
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

import { Game } from "./farm/sim";
import {
  classicCustomers,
  prepareWinter,
  ready,
  draw,
  burst,
  render,
  mark,
  runoff,
  setEdition,
  graphics,
} from "./farm/view";
import { $ } from "./ui/dom";
import { setupSplatter } from "./ui/splatter";
import { pauseOptions } from "./ui/pause";
import { setupTeam } from "./ui/team";
import { setupFarmInput } from "./ui/farm-input";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const touch = matchMedia("(pointer:coarse)").matches;
type Screen = "menu" | "play" | "pause" | "lost" | "complete";
let state: Screen = "menu";
let typing: ReturnType<typeof printStats> | undefined;
let edition: Edition = "classic";
let reaction = new Reaction();
let g = new Game(edition),
  mute = false,
  notice = 0;
const fps = setupFPS();
const { lensSwitch, updateLens, showPauseHelp } = pauseOptions(() => g, touch);
const { splat, clear: clearSplatter } = setupSplatter();

function message(s: string) {
  $("notice").textContent = s;
  notice = g.t + 1.45;
}
function event(name: string, x = 0, y = 0, z = 0, id = -1) {
  if (name === "farm") {
    input.clear();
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
    input.clear();
    clearSplatter();
  }
  if (name === "barn") {
    endAudio(false);
    clearSplatter();
    $("shade").style.boxShadow = "";
    input.clear();
  }
  if (name === "launch") {
    notice = 0;
    $("notice").textContent = "";
  }
  if (name === "gib") {
    reaction.queue(g);
    if (g.victoryDuel) clearSplatter();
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
function mode(s: Screen) {
  fps.reset();
  typing = undefined;
  if (s !== "play") {
    if (s === "pause") pauseAudio();
    // The barn reveal already stopped the battle music and cached the rematch.
    else if (s === "complete") stopEffects();
    else endAudio(s === "menu");
    clearSplatter();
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
  input.clear();
  $("shade").style.boxShadow = "";
  $("panel").hidden = s === "menu" || s === "play";
  $("panel-main").hidden = false;
  $("pause-help").hidden = true;
  $("how-to-play").hidden = s !== "pause";
  lensSwitch.hidden = s !== "pause";
  if (s === "play") return;

  input.release();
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
      else g.beginFeeding("day-one");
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
  input.resume();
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
$("sound").onclick = () => {
  mute = !mute;
  if (mute) stopEffects();
  $("wav").setAttribute(
    "d",
    mute ? "M15 9l6 6M15 15l6-6" : "M15 8q4 4 0 8M18 5q7 7 0 14",
  );
  $("sound").setAttribute("aria-pressed", String(mute));
};
window.onblur = pause;
document.onvisibilitychange = () => {
  fps.reset();
  if (document.hidden) pause();
};
addEventListener("resize", () => {
  if (touch && innerHeight > innerWidth) pause();
});
$("game-version").textContent = "v" + version;

const team = setupTeam(
  () => edition,
  () => mute,
);
const input = setupFarmInput(render.domElement, touch, {
  get playing() {
    return state === "play";
  },
  get game() {
    return g;
  },
  get reacting() {
    return reaction.active;
  },
  get teamOpen() {
    return team.open;
  },
  message,
  pause,
  closeHelp: () => showPauseHelp(false),
  toggleFPS: () => fps.toggle(),
});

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
    input.sample(dt, reducedMotion.matches);
    acc += dt;
    while (acc >= 1 / 60) {
      reaction.step(g);
      input.consumePress();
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

  if (team.open) team.draw(dt, g.t);
  else if (state === "menu" || state === "play")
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
