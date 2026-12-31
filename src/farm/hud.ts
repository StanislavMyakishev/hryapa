import { strap } from "./range/gallery";
import { feedingTiming } from "./intro/feeding";
import { dayList, rideHome } from "./intro/day-list";
import { craneStart, glareTime, hogThrow } from "./duel/duel";
import { guns } from "./winter/night";
import { setSightRange } from "../player/camera/handheld-view";
import { nutcrackerReload } from "../player/weapon/reload";
import { names, throatDamage, waveSpeed, waveLags } from "./actors";
import type { Game } from "./sim";
import { skyRules } from "./hog-spin/sky-spin";
import { makeCockpit, prepareCockpit } from "./barn/cockpit";
import { $ } from "../ui/dom";

const label = (id: string, value: string) => {
  const element = $(id);
  if (element.textContent !== value) element.textContent = value;
};

const health = $("health"),
  ammo = $("ammo");
let lastGame: Game | undefined,
  previousHP = -1;
function meters(game: Game) {
  const p = game.p;
  const result = game.slots?.result;
  health.classList.toggle(
    "drinking",
    result?.type === "heal" && result.left > 0.34,
  );
  if (lastGame !== game || p.hp !== previousHP) {
    health.classList.toggle("hurt", lastGame === game && p.hp < previousHP);
    health.classList.toggle("critical", p.hp < 20);
    health.style.setProperty("--hp", p.hp + "%");
    health.setAttribute("aria-valuenow", String(p.hp));
    label("hp", String(p.hp));
    previousHP = p.hp;
    lastGame = game;
  }
  ammo.classList.toggle("loading", p.reload > 0);
  const night = game.night;
  // The revolver shows each cartridge and the reload on its cylinder.
  const revolver = !night?.gun && !game.duel;
  if (ammo.hidden !== revolver) ammo.hidden = revolver;
  let rounds = p.ammo + " / 6";
  if (p.reload) rounds = "RELOADING";
  else if (night?.gun) {
    rounds =
      night.gun === 2
        ? night.barrels + " / 2"
        : night.gun === 3
          ? night.meat + " MEAT"
          : "∞";
  }
  label("rounds", rounds);
  if (p.reload && !revolver)
    ammo.style.setProperty(
      "--ready",
      (1 - p.reload / nutcrackerReload) * 100 + "%",
    );
}

const action = $("spin-btn") as HTMLButtonElement;
function slotHud(game: Game, touch: boolean) {
  const { slots, p } = game;
  $("slot-hud").hidden = !slots;
  if (!slots) {
    action.hidden = $("shield").hidden = true;
    $("cross").hidden = false;
    $("cross").classList.remove("on-reel");
    return;
  }
  const { spin, result } = slots;
  const ready = slots.ready,
    near = slots.near(p);
  const busy = !!(spin || result),
    playing = game.phase === "fight";
  $("shield").hidden = !slots.shield;
  if (slots.shield) label("shield", "+" + slots.shield);
  action.hidden = !near || busy || !playing;
  label("spin-btn", touch ? "SPIN · FREE" : "[E] SPIN · FREE");
  $("cross").hidden = slots.focused(p);
  $("cross").classList.toggle(
    "on-reel",
    !!(slots.aiming && slots.hit(p)?.reel),
  );

  const pane = $("slot-feedback");
  pane.hidden = !busy;
  if (busy) {
    const kind = result?.type ?? "rolling";
    if (pane.dataset.kind !== kind) pane.dataset.kind = kind;
    const titles = {
      rolling: "SPINNING",
      heal: slots.shield
        ? "LIVING WATER"
        : result?.gained
          ? "+" + result.gained + " HP"
          : "FULL HP",
      minigun: "MINIGUN",
      disco: "HOG DISCO",
      jackpot: "JACKPOT",
      miss: "NO WIN",
    };
    label("slot-result", titles[kind]);
  }
  const offer = $("spin-ready");
  offer.hidden = !ready || busy;
  if (!offer.hidden && slots.drop) {
    const left = skyRules.boot + skyRules.ready - slots.drop.age;
    offer.classList.toggle("ending", left <= 2 + 1e-8);
    label("spin-seconds", Math.max(1, Math.ceil(left - 1e-8)) + "s");
    offer.style.setProperty("--time", (100 * left) / skyRules.ready + "%");
  }
  const timer = $("boost-time");
  const { prize, remaining } = slots;
  timer.hidden = !prize;
  if (!prize) return;
  const title = prize === "minigun" ? "∞" : prize === "disco" ? "DISCO" : "777";
  timer.classList.toggle("ending", remaining <= 2);
  label(
    "boost-time",
    title + " · " + Math.max(1, Math.ceil(remaining - 1e-8)) + "s",
  );
  timer.style.setProperty("--time", (100 * remaining) / skyRules[prize] + "%");
}

$("bosses").innerHTML = names
  .map(
    (n) =>
      '<div class="boss"><span>' +
      n +
      '</span><div class="bar"><i></i></div></div>',
  )
  .join("");

function feedingHud(g: Game, touch: boolean) {
  const jobs = g.feeding?.day?.chores;
  const job = jobs?.nearby(g);
  let action = "";
  if (g.canPractice) action = "TAKE REVOLVER";
  else if (g.canGetIn) action = "GET IN";
  else if (jobs?.active) action = "LEAVE";
  else if (job === "sweep") action = "SWEEP";
  else if (job === "repair") action = "FIX BIKE";
  else if (g.canTakeApples) action = "TAKE APPLES";
  else if (g.canFeedPigs) action = "FEED PIGS";
  $("interact").hidden = !action;
  if (action) label("interact", (touch ? "" : "[E] ") + action);
  $("spin-btn").hidden = true;
  $("distance").hidden = true;
  label("warning", "");
  label("notice", "");
}
function objective(g: Game, touch: boolean) {
  const panel = $("objective");
  if (g.practice) {
    panel.hidden = true;
    $("interact").hidden = g.practice.leaving;
    label("interact", touch ? "LEAVE" : "[E] LEAVE");
    return;
  }
  const jobs = g.feeding?.day?.chores;
  if (jobs?.active) {
    panel.hidden = false;
    $("hud").style.setProperty("--bench-cut", String(jobs.cut));
    const sweep = jobs.sweep;
    const title =
      jobs.active === "sweep"
        ? sweep.done
          ? "Barn swept"
          : "Sweep the barn · " + (1 + sweep.row) + "/" + sweep.rows.length
        : jobs.repair.title;
    label("objective-title", title);
    label("objective-step", jobs.hint(touch));
    return;
  }
  const placement = g.feeding?.day?.placement;
  if (placement?.active) {
    panel.hidden = false;
    label(
      "objective-title",
      "Feed the pigs · " + placement.apples.length + "/3",
    );
    const grip = placement.grip;
    let hint = touch ? "Drag an apple up" : "Reach for an apple";
    if (grip)
      hint = grip.released ? "" : grip.overTrough ? "Release" : "Drag up";
    else if (!touch && placement.hovered >= 0) hint = "Hold LMB to grab";
    label("objective-step", hint);
    return;
  }
  panel.hidden = !g.canMove || (g.phase !== "feeding" && g.phase !== "explore");
  if (panel.hidden) return;
  if (g.feeding) {
    const { stage, day, previousWork } = g.feeding;
    if (day) {
      panel.hidden = true;
      return;
    }
    label("objective-title", "Feed the pigs");
    label(
      "objective-step",
      previousWork
        ? ""
        : stage === "carry"
          ? "Bring the apples to the pigs"
          : "Take the basket in the barn",
    );
  } else {
    label("objective-title", "Leave the farm");
    label(
      "objective-step",
      g.night
        ? "Find the sleigh in the barn"
        : "Find the motorcycle in the barn",
    );
  }
}
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const tipDuration = 10;
function controlTip(g: Game, touch: boolean) {
  const tip = $("control-tip");
  const elapsed = g.feeding?.farmTime ?? g.t;
  const remaining = tipDuration - elapsed;
  tip.hidden =
    remaining <= 1e-8 ||
    !!g.feeding?.previousWork ||
    g.canPractice ||
    g.feeding?.stage === "fed" ||
    g.feeding?.day?.placement.active === true ||
    !g.canMove ||
    !(g.feeding || (g.night && g.phase === "fight"));
  if (tip.hidden) return;
  const text = g.feeding
    ? touch
      ? "Left pad to walk · Drag right to look"
      : "WASD to walk · Mouse to look"
    : touch
      ? "Left pad to move · Drag FIRE to aim and shoot"
      : "WASD to move · Mouse to aim · Hold left click to fire";
  label("control-tip", text);
  tip.style.opacity = reduced.matches
    ? "1"
    : String(Math.min(1, remaining / 0.5));
}
const canvas = $("cockpit") as HTMLCanvasElement;
const cockpit = makeCockpit(canvas);
function barnHud(g: Game, touch: boolean) {
  prepareCockpit(g.edition);
  const key = touch ? "" : "[E] ";
  const action = g.canTakePhoto ? "TAKE PHOTO" : g.canRide ? "RIDE" : "";
  $("interact").hidden = !action;
  if (action) label("interact", key + action);
  if (g.phase === "photo") label("keep", key + "KEEP PHOTO");
  if (g.ride) {
    const { dashboard, blackout } = g.ride;
    cockpit(g.edition, g.ride, reduced.matches);
    canvas.style.transform = `translate(-50%, ${100 * (1 - dashboard)}%)`;
    $("ride-fade").style.opacity = String(blackout);
  }
}
function cylinder(id: string) {
  const panel = $(id);
  const rounds = Array.from({ length: 6 }, () =>
    panel.appendChild(document.createElement("i")),
  );
  return (count: number, panic: boolean) => {
    panel.classList.toggle("empty", panic);
    rounds.forEach((pip, i) => pip.classList.toggle("spent", i >= count));
    const text = count + " rounds";
    if (panel.getAttribute("aria-label") !== text)
      panel.setAttribute("aria-label", text);
  };
}
const yourGun = cylinder("your-gun"),
  theirGun = cylinder("their-gun");

const marker = $("hit-mark");
function hitMarker(game: Game, now: number) {
  const { time, damage } = game.lastHit;
  const age = now - time;
  const strength = Math.min(1, damage / throatDamage);
  const duration = 0.15 + 0.085 * strength;
  const active = age < duration;
  marker.toggleAttribute("hidden", !active);
  if (!active) return;
  marker.style.setProperty("--size", String(0.7 + 0.3 * strength));
  marker.style.color = `rgb(255, ${Math.round(247 - 199 * strength ** 1.5)}, ${Math.round(217 - 185 * strength)})`;
  marker.style.opacity = String(Math.min(1, (duration - age) / 0.075));
}

export function hud(g: Game, touch: boolean, notice: number) {
  const panel = $("hud");
  const camera = g.hand.mount;
  panel.toggleAttribute("data-mounted", camera.active(g));
  panel.toggleAttribute(
    "data-clean",
    !touch && camera.active(g) && camera.minimal,
  );
  panel.toggleAttribute(
    "data-danger",
    g.p.hp < 30 || g.p.ifr > 0 || !!g.loading,
  );
  panel.toggleAttribute("data-duel", !!g.duel || !!g.victoryDuel);
  panel.toggleAttribute(
    "data-draw",
    !!g.victoryDuel || (!!g.duel && !g.duel.aiming),
  );
  panel.toggleAttribute(
    "data-eyes",
    !!g.duel && g.duel.time >= 0 && g.duel.time < glareTime && !reduced.matches,
  );
  panel.toggleAttribute("data-lean-ready", !!g.duel?.canDodge);
  label("jump", g.duel ? "DODGE" : "JUMP");
  const d = g.duel;
  const throwing = d?.stage === "throw";
  label("fire", throwing ? "THROW" : "FIRE");
  panel.toggleAttribute(
    "data-no-shot",
    !!d && (throwing ? !d.canThrow : !g.p.ammo),
  );
  $("duel-line").hidden =
    !d || d.time < craneStart || d.aiming || d.stage === "bar";
  $("duel-ammo").hidden = !d?.aiming || d.stage !== "shoot";
  if (d) {
    const name = names[d.boss.i].toUpperCase();
    label("duel-name", name);
    label("duel-speaker", name);
    yourGun(g.p.ammo, d.panic === "player");
    theirGun(d.pigAmmo, d.panic === "pig");
  }
  const dodge =
    d?.teaching ||
    (throwing &&
      d.canDodge &&
      d.age >= hogThrow + 0.74 &&
      d.age < hogThrow + 1.38);
  panel.toggleAttribute("data-teaching", !!dodge);
  $("duel-key").hidden = !dodge && !d?.canThrow;
  if (dodge || d?.canThrow) {
    label("duel-action", touch ? "TAP" : "PRESS");
    label(
      "duel-control",
      dodge ? (touch ? "DODGE" : "SPACE") : touch ? "THROW" : "LMB",
    );
    label("duel-hint", dodge ? " TO DODGE" : " TO THROW");
    $("duel-hint").hidden = touch;
  }
  const trip = g.feeding?.arrival;
  const practice = g.practice;
  const phase =
    trip || practice?.mounting
      ? "arrival"
      : g.overnight !== undefined
        ? "overnight"
        : g.feeding?.day?.showingCar
          ? "pickup"
          : practice
            ? "range"
            : g.phase;
  dayList(g, phase === "feeding", reduced.matches);
  rideHome(g.overnight);
  if (panel.dataset.phase !== phase) panel.dataset.phase = phase;
  panel.toggleAttribute("data-at-range", g.canPractice);
  panel.toggleAttribute("data-working", !!g.feeding?.day?.chores.active);
  panel.toggleAttribute("data-placing", !!g.feeding?.day?.placement.active);
  $("skip-fall").hidden = !g.defeat || g.defeat.fromDuel;
  if (g.defeat) {
    const t = g.defeat.time;
    const dark = Math.max(0, Math.min(1, (t - 4) / 0.6));
    const red = Math.max(0, 0.68 - t * 1.1);
    $("shade").style.boxShadow = "inset 0 0 17vh rgba(160,0,0," + red + ")";
    panel.style.setProperty("--fade-out", String(dark * 0.86));
    return;
  }
  panel.toggleAttribute(
    "data-drawing",
    !g.feeding && g.drawTime < feedingTiming.draw,
  );
  if (phase === "pickup" || phase === "overnight") return;
  if (practice?.mounting) {
    const t = practice.time;
    const speaking = t > 0.29 && t < strap.lens - 0.18;
    label("speaker", speaking ? "You" : "");
    label(
      "dialogue",
      speaking
        ? "One day I’m gonna catch one hell of a shootout on this thing."
        : "",
    );
    $("trip-fade").style.opacity = String(
      Math.max(0, 1 - t * 6, 1 - (strap.lens - t) * 7),
    );
    $("skip-trip").hidden = true;
    return;
  }
  if (trip) {
    const line = trip.dialogue;
    label("speaker", line?.speaker ?? "");
    label("dialogue", line?.line ?? "");
    $("trip-fade").style.opacity = String(trip.blackout);
    $("skip-trip").hidden = !trip.inCar;
    return;
  }
  objective(g, touch);
  controlTip(g, touch);
  if (g.feeding && !practice) return feedingHud(g, touch);
  if (g.afterFight) return barnHud(g, touch);
  if (!practice) {
    $("interact").hidden = true;
    meters(g);
  }
  const n = g.night,
    santa = n?.stage === "santa";
  $("arsenal").hidden = !n;
  if (n) label("arsenal", guns[n.gun].toUpperCase() + " ›");
  if (!practice) slotHud(g, touch);
  const p = g.p;
  $("shade").style.boxShadow =
    p.ifr > 0 ? "inset 0 0 15vh rgba(255,0,0," + p.ifr + ")" : "";
  const h = g.hand,
    free = h.active(g);
  $("cross").classList.toggle("free-aim", free);
  $("sights").hidden = !touch || !free;
  $("sights").setAttribute("aria-pressed", String(h.latched));
  // Share the same aim ray between the front sight and the distance prompt.
  const outOfRange = !!g.shot(true);
  $("distance").hidden = !outOfRange;
  setSightRange(outOfRange);
  if (
    free &&
    h.markTime === g.lastHit.time &&
    g.weaponTime - h.markTime < 0.26
  ) {
    const focus = h.focus;
    const fov = h.reduced ? 72 - 10 * focus : 77 - 17 * focus;
    const focal = (innerHeight * 0.5) / Math.tan((fov * Math.PI) / 360);
    marker.style.left =
      Math.cos(h.markPitch) * Math.tan(h.markX) * focal + "px";
    marker.style.top = -Math.tan(h.markY) * focal + "px";
  } else {
    marker.style.left = marker.style.top = "";
  }
  const now = g.weaponTime + g.outro;
  hitMarker(g, now);
  if (practice) return;
  if (now > notice) label("notice", "");
  let danger = "";
  for (const b of g.bs) {
    const item = $("bosses").children[b.i] as HTMLElement;
    item.hidden = (!!santa && b.i !== 1) || (!!g.duel && !!b.dead);
    const bar = item.querySelector("i")!;
    item.style.opacity = b.dead ? ".38" : "1";
    bar.style.width = b.hp / (santa ? 3.2 : 1.6) + "%";
    bar.style.background = b.level ? "#ff5337" : "";
    const title =
      (santa ? "Santa Hryapa" : names[b.i]) +
      (b.dead ? " ×" : b.level ? " ⚡" : "");
    if (item.firstElementChild!.textContent !== title)
      item.firstElementChild!.textContent = title;
    // Classic signals attacks through the pigs, sound and ground markers.
    if (!n || b.dead) continue;
    if (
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
            ? (santa ? "Santa" : names[b.i]) + " · Roll & pull · Back away"
            : b.act === "Shockwave"
              ? arrival !== null && arrival < 0.56
                ? "Ground wave · Jump"
                : "Ground wave"
              : b.act);
    }
    if (b.act === "Finish") danger = "Hit the red target";
  }
  label(
    "warning",
    n?.stage === "quiet" ? "Listen…" : n?.freeze ? "FROZEN" : danger,
  );
}
