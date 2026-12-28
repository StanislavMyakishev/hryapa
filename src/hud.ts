import { spin } from "./spin";
import { guns } from "./night";
import {
  type Game,
  names,
  reloadTime,
  waveSpeed,
  waveLags,
  feedingTiming,
} from "./sim";
import { slotRules } from "./slots";
import { appleSpot, barn, distance, local, world, type Pt } from "./yard";
import { makeCockpit, prepareCockpit } from "./cockpit";

const $ = (id: string) => document.getElementById(id)!;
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
  const { result, power } = game.slots;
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
  ammo.classList.toggle("charged", power > 0);
  ammo.classList.toggle("loading", p.reload > 0);
  const night = game.night;
  // The revolver shows each cartridge and the reload on its cylinder.
  const revolver = !night?.gun;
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
  if (p.reload)
    ammo.style.setProperty("--ready", (1 - p.reload / reloadTime) * 100 + "%");
}

const action = $("spin-btn") as HTMLButtonElement;
function slotHud(game: Game, touch: boolean) {
  const { slots, p } = game;
  const { wallet, flash, spin, result, power } = slots;
  const { cost, x, z, boost } = slotRules;
  const ready = wallet >= cost,
    near = slots.near(p);
  const busy = !!(spin || result),
    playing = game.phase === "fight";
  label("coins", String(wallet));
  $("wallet").classList.toggle("collected", flash > 0);
  $("wallet").classList.toggle("ready", ready);
  action.hidden = !near || busy || !playing;
  if (action.disabled === ready) action.disabled = !ready;
  label(
    "spin-btn",
    ready
      ? (touch ? "SPIN · " : "[E] SPIN · ") + cost
      : "NEED " + (cost - wallet) + " MORE",
  );
  $("cross").hidden = slots.focused(p);

  const guide = $("machine-guide");
  guide.hidden =
    !playing || busy || near || (!ready && game.t > 7.5 && flash <= 0);
  if (!guide.hidden) {
    const dx = x - p.x,
      dz = z - p.z;
    $("machine-arrow").style.transform =
      "rotate(" + (Math.atan2(dx, -dz) - p.yaw) + "rad)";
    label(
      "slot-hint",
      ready ? "SPIN · " + Math.round(Math.hypot(dx, dz)) + "m" : "SLOTS",
    );
  }

  const pane = $("slot-feedback");
  pane.hidden = !busy;
  if (busy) {
    const kind = result?.type ?? "rolling";
    if (pane.dataset.kind !== kind) pane.dataset.kind = kind;
    const titles = {
      rolling: "SPINNING",
      heal: result?.gained ? "+" + result.gained + " HP" : "FULL HP",
      power: "2× DAMAGE",
      miss: "NO WIN",
    };
    label("slot-result", titles[kind]);
  }
  const timer = $("boost-time");
  timer.hidden = power <= 0;
  if (power > 0) {
    timer.classList.toggle("ending", power <= 2 + 1e-8);
    label(
      "boost-time",
      "2× DMG · " + Math.max(1, Math.ceil(power - 1e-8)) + "s",
    );
    timer.style.setProperty("--time", (power / boost) * 100 + "%");
  }
}

$("bosses").innerHTML = names
  .map(
    (n) =>
      '<div class="boss"><span>' +
      n +
      '</span><div class="bar"><i></i></div></div>',
  )
  .join("");
const gate = world(0, barn.h + 0.6);
function guideTo(p: Game["p"], goal: Pt, title: string) {
  const guide = $("barn-guide");
  guide.hidden = false;
  const dx = goal.x - p.x,
    dz = goal.z - p.z;
  guide.querySelector("span")!.style.transform =
    "rotate(" + (Math.atan2(dx, -dz) - p.yaw) + "rad)";
  const text = title + " · " + Math.round(Math.hypot(dx, dz)) + "m";
  const caption = guide.querySelector("b")!;
  if (caption.textContent !== text) caption.textContent = text;
}
function barnGuide({ p }: Game) {
  const q = local(p);
  if (
    distance(p, gate) < 3 ||
    (Math.abs(q.x) < barn.w && Math.abs(q.z) < barn.h)
  )
    $("barn-guide").hidden = true;
  else guideTo(p, gate, "BARN");
}

function feedingHud(g: Game, touch: boolean) {
  const { p, bs } = g;
  const { stage } = g.feeding!;
  const fetch = stage === "fetch";
  const take = g.canTakeApples;
  $("interact").hidden = !take;
  if (take) label("interact", touch ? "TAKE APPLES" : "[E] TAKE APPLES");
  $("spin-btn").hidden = true;
  $("distance").hidden = true;
  label("warning", "");
  const hide = take || stage === "wake";
  $("objective").hidden = hide;
  label(
    "notice",
    hide
      ? ""
      : fetch
        ? "Get the apples from the barn"
        : "Bring them the apples",
  );
  const q = local(p);
  if (hide) $("barn-guide").hidden = true;
  else if (fetch) {
    if (
      distance(p, gate) < 3 ||
      (Math.abs(q.x) < barn.w && Math.abs(q.z) < barn.h)
    )
      guideTo(p, appleSpot, "APPLES");
    else guideTo(p, gate, "BARN");
  } else if (Math.abs(q.x) < barn.w && Math.abs(q.z) < barn.h) {
    guideTo(p, gate, "YARD");
  } else {
    const closest = bs.reduce((a, b) =>
      distance(a, p) < distance(b, p) ? a : b,
    );
    guideTo(p, closest, "PIGS");
  }
}
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const canvas = $("cockpit") as HTMLCanvasElement;
const cockpit = makeCockpit(canvas);
function barnHud(g: Game, touch: boolean) {
  prepareCockpit(g.edition);
  const key = touch ? "" : "[E] ";
  const action = g.canTakePhoto ? "TAKE PHOTO" : g.canRide ? "RIDE" : "";
  $("interact").hidden = !action;
  if (action) label("interact", key + action);
  if (g.phase === "photo") label("keep", key + "KEEP PHOTO");
  if (g.phase === "explore") barnGuide(g);
  if (g.ride) {
    const { dashboard, blackout } = g.ride;
    cockpit(g.edition, g.ride, reduced.matches);
    canvas.style.transform = `translate(-50%, ${100 * (1 - dashboard)}%)`;
    $("ride-fade").style.opacity = String(blackout);
  }
}
export function hud(g: Game, touch: boolean, hit: number, notice: number) {
  const panel = $("hud");
  const trip = g.feeding?.arrival;
  const phase = trip ? "arrival" : g.phase;
  if (panel.dataset.phase !== phase) panel.dataset.phase = phase;
  panel.toggleAttribute(
    "data-drawing",
    !g.feeding && g.drawTime < feedingTiming.draw,
  );
  if (trip) {
    const line = trip.dialogue;
    label("speaker", line?.speaker ?? "");
    label("dialogue", line?.line ?? "");
    $("trip-fade").style.opacity = String(trip.blackout);
    $("skip-trip").hidden = !trip.inCar;
    return;
  }
  const tip = g.feeding
    ? g.feeding.stage === "fetch" && g.feeding.age < 6 && !g.canTakeApples
      ? touch
        ? "Left pad to walk · Drag right to look"
        : "WASD to walk · Mouse to look"
      : ""
    : phase === "fight" &&
        g.t < 6 &&
        !g.shotsFired &&
        !g.bs.some((b) => b.act === "Spin")
      ? touch
        ? "Left pad to move · Drag FIRE to aim and shoot"
        : "WASD to move · Mouse to aim · Hold left click to fire"
      : "";
  $("control-tip").hidden = !tip;
  label("control-tip", tip);
  if (g.feeding) return feedingHud(g, touch);
  $("objective").hidden = true;
  if (g.afterFight) return barnHud(g, touch);
  $("interact").hidden = true;
  $("barn-guide").hidden = true;
  meters(g);
  const n = g.night,
    santa = n?.stage === "santa";
  $("arsenal").hidden = !n;
  if (n) label("arsenal", guns[n.gun].toUpperCase() + " ›");
  slotHud(g, touch);
  const p = g.p;
  $("shade").style.boxShadow =
    p.ifr > 0 ? "inset 0 0 15vh rgba(255,0,0," + p.ifr + ")" : "";
  $("distance").hidden = !g.shot(true);
  const now = g.t + g.outro;
  label("cross", hit > now ? "×" : "+");
  if (now > notice) label("notice", "");
  let danger = "";
  for (const b of g.bs) {
    const item = $("bosses").children[b.i] as HTMLElement;
    item.hidden = !!santa && b.i !== 1;
    const bar = item.querySelector("i")!;
    item.style.opacity = b.dead ? ".38" : "1";
    bar.style.width = b.hp / (santa ? 3.2 : 1.6) + "%";
    bar.style.background = b.level ? "#ff5337" : "";
    const title =
      (santa ? "Santa Hryapa" : names[b.i]) +
      (b.dead ? " ×" : b.level ? " ⚡" : "");
    if (item.firstElementChild!.textContent !== title)
      item.firstElementChild!.textContent = title;
    if (!b.dead && b.act === "Spin" && b.time < spin.active) {
      danger = names[b.i] + " · Spin · Back away";
    }
    if (
      !b.dead &&
      b.act !== "Spin" &&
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
    if (!b.dead && b.act === "Finish") danger = "Hit the red target";
  }
  label(
    "warning",
    n?.stage === "quiet" ? "Listen…" : n?.freeze ? "FROZEN" : danger,
  );
}
