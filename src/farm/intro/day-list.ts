import { smoothStep } from "../../shared/math";
import { $ } from "../../ui/dom";
import { farmExit } from "../barn/departure";
import type { Game } from "../sim";
import type { DayOne } from "./day-one";
import { overnightTiming as ride } from "./feeding";

const root = $("day-list");
const feed = $("day-feed"),
  bike = $("day-bike"),
  sweep = $("day-sweep"),
  range = $("day-range");
const lift = $("day-lift");
const arrow = lift.querySelector("svg")!;
let current: DayOne | undefined;
// Use the farm clock so a pause can't swallow the check mark. Start it
// when the list returns after the close-up, even if the task ended earlier.
const crossed = new Map<HTMLElement, number>();
function row(el: HTMLElement, done: boolean, t: number, reduced: boolean) {
  if (!done || el.hidden) return;
  if (!crossed.has(el)) {
    crossed.set(el, t);
    el.classList.add("done");
  }
  const age = t - crossed.get(el)!;
  if (age >= 1.6) {
    el.hidden = true;
    return;
  }
  el.style.setProperty(
    "--stroke",
    String(reduced ? 1 : smoothStep((age - 0.08) / 0.42)),
  );
  el.style.setProperty("--collapse", String(smoothStep((age - 1.08) / 0.52)));
}
function text(el: HTMLElement, value: string) {
  if (el.textContent !== value) el.textContent = value;
}
export function dayList(g: Game, onFoot: boolean, reduced: boolean) {
  const visit = g.feeding;
  if (!visit?.day && current) {
    current = undefined;
    crossed.clear();
  }
  const day = visit?.day;
  const visible =
    onFoot && !!day && !day.chores.active && !day.placement.active;
  if (root.hidden === visible) root.hidden = !visible;
  if (!visible || !day || !visit) return;
  if (current !== day) {
    current = day;
    crossed.clear();
    for (const el of [feed, bike, sweep, range]) {
      el.hidden = false;
      el.classList.remove("done");
      el.removeAttribute("style");
    }
  }
  const t = visit.farmTime;
  row(feed, visit.stage === "fed", t, reduced);
  row(bike, day.chores.repair.done, t, reduced);
  row(sweep, day.chores.sweep.done, t, reduced);
  row(range, day.gallery.holes.length > 0, t, reduced);
  text(
    $("feed-hint"),
    visit.stage === "fetch"
      ? "Basket in the barn"
      : visit.stage === "fed"
        ? "Pigs fed"
        : day.behindRail(g.p)
          ? "Come around to the front"
          : "Fill the trough",
  );
  const ready = visit.readyToLeave && feed.hidden && bike.hidden;
  if (lift.hidden === ready) lift.hidden = !ready;
  if (!ready) return;
  const dx = farmExit.x - g.p.x,
    dz = farmExit.z - g.p.z;
  const near = g.canGetIn;
  text(
    $("lift-action"),
    day.waiting
      ? near
        ? "Get in the car"
        : "Meet your friend"
      : "Ride on the way",
  );
  text(
    $("lift-distance"),
    near ? "End day 1" : "Front gate · " + Math.ceil(Math.hypot(dx, dz)) + " m",
  );
  arrow.style.visibility = near ? "hidden" : "";
  if (!near)
    arrow.style.transform =
      "rotate(" + (Math.atan2(dx, -dz) - g.p.yaw) + "rad)";
}

const fade = $("ride-home");
export function rideHome(time?: number) {
  if (time === undefined) {
    if (!fade.hidden) fade.hidden = true;
    return;
  }
  fade.hidden = false;
  const door = 1 - smoothStep(Math.abs(time - ride.seat) / 0.36);
  const dark = smoothStep((time - ride.fade) / (ride.dark - ride.fade));
  fade.style.opacity = String(Math.max(door, dark));
  fade.style.setProperty(
    "--title",
    String(smoothStep((time - ride.dark + 0.1) / 0.32)),
  );
}
