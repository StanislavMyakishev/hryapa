import type { Game } from "../sim";
import {
  type Boss,
  type Action,
  catchingBreath,
  throatOpen,
  range,
  pullReach,
  offset,
  jumpMotion,
  slam,
  specials,
} from "../actors";
import { distance as dist, coverFor, depth, width } from "../yard";
import { blast } from "./roll";
import { closeSpinner, spin } from "./spin";
import { Corrida, corrida } from "./corrida";
import { Finale } from "./finale";

const attackWindup = 1.18;

export function startAttack(g: Game, b: Boss, act: Action, leap = false) {
  const { blocked, inside } = coverFor(g.edition);
  // Let a finished gulp settle through the next windup.
  if (catchingBreath(b, g.t)) b.gaspAt = b.chokeAt = -Infinity;
  b.act = act;
  if (act === "Spin") {
    b.crushed = false;
    b.yawSpeed = 0;
    b.nextSpin = g.t + spin.cooldown;
  }
  if (act === "Roll") {
    b.crushed = false;
    b.rolls++;
    b.rollTurns = g.night ? 1 : blast.turns;
    // Keep about ten seconds for other attacks after either roll ends.
    g.nextRoll = g.t + (g.night ? 12.5 : 16);
  }
  const jump = act === "Slam" || act === "Shockwave";
  b.time =
    act === "Blast"
      ? -blast.windup
      : act === "Spin"
        ? -spin.windup
        : jump
          ? -(jumpMotion.air + jumpMotion.crouch)
          : act === "Rear blast"
            ? -2.65
            : act === "Triple spray"
              ? -1.65
              : -attackWindup;
  b.angle = b.face + (act === "Rear blast" ? Math.PI : 0);
  b.from = b.face;
  b.speed = 0;
  b.aim = { x: g.p.x, z: g.p.z };
  if (jump) {
    g.nextJump = g.t + 7.5;
    b.jumps++;
    b.jumpDelay = 7 + b.i * 1.35;
    b.takeoff = { x: b.x, z: b.z };
    b.landing = b.takeoff;
    const d = dist(b, g.p),
      a = Math.atan2(g.p.x - b.x, g.p.z - b.z);
    if (
      leap &&
      d > slam.radius &&
      hasExit(g, b, act) &&
      // A distant pig can still close the gap without landing in hit range.
      ((!g.night && d > slam.leap + slam.radius) ||
        !g.pools.some((q) => q.kind === "acid")) &&
      !blocked(b, g.p)
    ) {
      const length = Math.min(slam.leap, d - 3);
      for (const skew of [0, 0.38, -0.38, 0.68, -0.68]) {
        const target = offset(b, a + skew, length);
        if (
          Math.abs(target.x) > width - 5 ||
          Math.abs(target.z) > depth - 5 ||
          g.slots?.blocks(target, true) ||
          blocked(b, target, 4.7) ||
          inside(target, 4.7)
        )
          continue;
        if (
          g.bs.some(
            (o) =>
              o !== b &&
              !o.dead &&
              [0.25, 0.5, 0.75, 1].some(
                (u) => dist(o, offset(b, a + skew, u * length)) < 6.45,
              ),
          )
        )
          continue;
        b.landing = target;
        break;
      }
    }
  }
  if (act === "Acid rain") aimAcid(b);
  g.event(act, b.x, b.i, b.z);
}

export function aimAcid(b: Boss) {
  const { blocked, acidPath } = coverFor(b.edition);
  const high = blocked(b, b.aim) || b.level > 0;
  b.paths = [-1, 0, 1].map((k) =>
    acidPath(b, offset(b.aim, b.face + Math.PI / 2, k * 4), high ? 14 : 6),
  );
}

// Sample reachable lanes before combining a special with lingering hazards.
function hasExit(g: Game, b: Boss, act: Action) {
  const p = g.p;
  const { inside, wall } = coverFor(g.edition);
  // Acid follows the player during windup. A patch that dries before
  // aim locks leaves the entire flight time available to cross it.
  const pools =
    act === "Acid rain"
      ? g.pools.filter((q) => q.kind === "acid" || q.life > attackWindup)
      : g.pools;
  for (let i = 0; i < 16; i++) {
    const yaw = (i * Math.PI) / 8;
    let safe = true;
    for (let j = 1; j <= 7; j++) {
      const q = offset(p, yaw, j);
      if (
        Math.abs(q.x) > width - 0.5 ||
        q.z > depth - 0.5 ||
        q.z < 0.5 - depth ||
        inside(q, 0.4) ||
        g.bs.some((o) => !o.dead && dist(o, q) < 3.45) ||
        pools.some(
          (o) => dist(o, q) < o.radius + 0.15 && dist(o, q) < dist(o, p),
        )
      ) {
        safe = false;
        break;
      }
      if (j >= 4) {
        if (g.spray.threatens(q, j / 8.8)) continue;
        const angle = Math.atan2(q.x - b.x, q.z - b.z);
        const behind = wall(b, Math.sin(angle), Math.cos(angle)) < dist(q, b);
        const delta = Math.atan2(p.x - b.x, p.z - b.z) - angle;
        if (
          !behind &&
          (act === "Spray" || act === "Rear blast") &&
          Math.abs(Math.sin(delta)) * dist(b, q) < 1.9
        )
          continue;
        if (act === "Laser eyes" && !behind && Math.sin(delta) > 0.28) continue;
        if (act === "Acid rain" && Math.abs(Math.cos(yaw - angle)) < 0.6)
          continue;
        if (pools.every((o) => dist(o, q) > o.radius + 0.3) && safe)
          return true;
      }
    }
  }
  return false;
}

// Reserve shared attacks before any individual pig spends its turn.
// The order here determines which openings take priority.
export function planAttacks(g: Game, dt: number) {
  const p = g.p;
  const { blocked } = coverFor(g.edition);
  const live = g.bs.filter((b) => !b.dead);
  for (const b of live) {
    if (throatOpen(b, g.t - dt) && !throatOpen(b, g.t))
      g.event("gulp", b.x, b.i, b.z);
  }
  if (
    g.opening &&
    g.t >= 0.85 &&
    live.length === 3 &&
    live.every((b) => b.act === "Idle")
  ) {
    g.opening = false;
    g.start(g.bs[1], "Slam");
  }
  // Do not steal the recovery after spraying for a scheduled move.
  const ready = (b: Boss) => b.act === "Idle" && !catchingBreath(b, g.t);
  const due = live.length === 2 && g.t >= g.nextCorrida - 1e-8;
  // A distant patch can outlast the opening for the next phase.
  const clear =
    !g.shove &&
    !g.spray.packets.length &&
    !g.pools.some((q) => q.kind === "acid" || dist(q, p) < q.radius + 0.3);
  if (g.finale) {
    if (g.finale.step(g, dt)) g.finale = undefined;
    if (g.phase !== "fight" || g.duel) return;
  } else if (
    live.length === 1 &&
    g.t >= g.nextFinale - 1e-8 &&
    clear &&
    ready(live[0]) &&
    // Start within revolver range so the jets can catch a late retreat.
    dist(live[0], p) <= range &&
    !blocked(live[0], p)
  ) {
    g.finale = new Finale(g, live[0]);
    g.nextFinale = Infinity;
  } else if (g.corrida) {
    if (g.corrida.step(g, dt)) g.corrida = undefined;
  } else if (due && clear && live.every(ready)) {
    g.corrida = Corrida.begin(g, live);
    if (g.corrida) g.nextCorrida = g.t + corrida.cooldown;
  }
  // Preserve the first opening after a kill and let idle pigs reposition
  // when the player is behind cover. Resume normal attacks if still boxed in.
  const reserved =
    !!g.finale ||
    (live.length === 1 &&
      Number.isFinite(g.nextFinale) &&
      g.t < g.nextFinale + 2) ||
    !!g.corrida ||
    (live.length === 2 &&
      g.t >= g.nextCorrida - corrida.afterKill - 1e-8 &&
      g.t < g.nextCorrida + 2);
  // Reserve the next safe opening. Recheck distance and the escape lane
  // every tick so leaving the pig immediately releases its turn.
  const pendingSpin = !g.night && !reserved && closeSpinner(g, live, dt);
  const spinner =
    pendingSpin && !g.spray.packets.length && live.every(ready)
      ? pendingSpin
      : undefined;
  if (spinner) g.start(spinner, "Spin");
  const spinning = live.find((o) => o.act === "Spin");
  const clearing =
    spinning && spinning.time < spin.active
      ? spinning
      : live.find((o) => o.act === "Blast");
  g.trio -= dt;
  if (!pendingSpin && live.length === 3 && g.trio <= 0 && live.every(ready)) {
    for (const b of live) g.start(b, "Triple spray");
    g.trio = 17;
  }
  // Give suction a guaranteed turn when a clear, escapable lane opens.
  const roller =
    !reserved &&
    !pendingSpin &&
    g.t >= g.nextRoll &&
    !g.pools.some((q) => q.kind === "acid")
      ? live
          .filter(
            (o) =>
              !o.dead &&
              o.act !== "Finish" &&
              dist(o, p) < pullReach &&
              !blocked(o, p) &&
              hasExit(g, o, "Roll"),
          )
          .sort((a, b) => a.rolls - b.rolls || dist(a, p) - dist(b, p))[0]
      : undefined;
  if (roller && live.every(ready)) g.start(roller, "Roll");
  // Reserve a clear takeoff and landing for the least recent jumper.
  const jumper =
    !reserved &&
    !pendingSpin &&
    g.t >= g.nextJump &&
    (g.trio > 0 || live.length !== 3) &&
    live.every(ready)
      ? live
          .filter((o) => !blocked(o, p))
          .sort((a, b) => a.jumpDelay - b.jumpDelay)[0]
      : undefined;
  if (jumper)
    g.start(
      jumper,
      jumper.i === 0 ? "Shockwave" : "Slam",
      jumper.i !== 0 && g.scheduledJumps++ % 3 === 0,
    );

  return {
    live,
    spinner,
    clearing,
    allowIndividual: !reserved && !pendingSpin && !spinning && !roller,
  };
}
export type AttackPlan = NonNullable<ReturnType<typeof planAttacks>>;

export function chooseAttack(
  g: Game,
  b: Boss,
  plan: AttackPlan,
  d: number,
  hidden: boolean,
  delta: number,
) {
  const { blocked } = coverFor(g.edition);
  const { live } = plan;
  const p = g.p;
  if (
    plan.allowIndividual &&
    b.wait <= 0 &&
    (g.t < g.nextJump || live.every((o) => blocked(o, p))) &&
    g.t > 4 &&
    (!hidden || b.i === 2) &&
    Math.abs(delta) < 0.72 &&
    g.t > g.next &&
    (g.trio > 0 || live.length !== 3) &&
    live.filter((x) => x.act !== "Idle").length < 2
  ) {
    const choice = b.turn++ % 5;
    let act: Action =
      choice === 3
        ? "Rear blast"
        : choice === 1 || (choice === 4 && b.level)
          ? (specials[b.i] as Action)
          : d < 7 && choice === 4
            ? "Slam"
            : "Spray";
    if (g.night?.stage === "santa")
      act = (
        [
          "Laser eyes",
          "Acid rain",
          "Shockwave",
          "Rear blast",
          "Spray",
        ] as Action[]
      )[(b.turn - 1) % 5];
    if (hidden) act = "Acid rain";

    if (
      live.some(
        (o) =>
          o.act === "Roll" ||
          o.act === "Blast" ||
          o.act === "Slam" ||
          o.act === "Shockwave",
      ) ||
      ((act === "Slam" || act === "Shockwave") &&
        live.some((o) => o.act !== "Idle"))
    ) {
      b.turn--;
      return;
    }
    if (
      (act === "Laser eyes" ||
        act === "Acid rain" ||
        act === "Spray" ||
        act === "Rear blast" ||
        g.pools.length > 0 ||
        g.spray.packets.length > 0) &&
      !hasExit(g, b, act) &&
      g.t - g.next < 2
    ) {
      b.wait = 0.42;
      b.turn--;
      return;
    }
    g.start(b, act, act === "Slam" && b.jumps % 2 === 1);
    g.next = g.t + 1.55;
  }
}
