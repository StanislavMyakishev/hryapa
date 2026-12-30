import { wrapAngle, clamp } from "../../shared/math";
import type { Game } from "../sim";
import {
  type Boss,
  beam,
  offset,
  move,
  catchingBreath,
  pullReach,
  jumpMotion,
  slam,
  gravity,
  waveLags,
  waveSpeed,
} from "../actors";
import { distance as dist, coverFor } from "../yard";
import { aimAcid, chooseAttack, type AttackPlan } from "./attack-plan";
import { blast, rollTime } from "./roll";
import { spraying } from "./spray";
import { escapeLane, spin, spinPose } from "./spin";

// Compute contact and facing before moving the pig, just as the attack
// planner reads the live group before resolving turns in wait order.
export function stepBoss(g: Game, b: Boss, dt: number, plan: AttackPlan) {
  const { live, clearing, spinner } = plan;
  const { blocked, wall, waypoint } = coverFor(g.edition);
  const p = g.p;
  b.flash -= dt;
  if (b === spinner) return; // Show the entire windup before contact.
  if (b.dead) {
    b.dead += dt;
    return;
  }
  const d = dist(b, p),
    a = Math.atan2(p.x - b.x, p.z - b.z);
  if (
    b.act === "Roll" &&
    b.time >= 0 &&
    b.time < (g.night ? rollTime : blast.pullTime) &&
    d < pullReach &&
    wall(b, Math.sin(a), Math.cos(a)) >= d
  ) {
    // A full retreat gains ground early. By the end suction wins
    // against walking speed, so a last-second sidestep is too late.
    const stop = g.night ? 4.8 : blast.pullStop;
    const pull =
      dt *
      (g.night
        ? 6.45 + 0.45 * b.level
        : blast.startSpeed +
          ((blast.endSpeed - blast.startSpeed) * b.time) / blast.pullTime);
    if (d > stop + pull) {
      g.travel(p, -pull * Math.sin(a), -pull * Math.cos(a), 0.38, 0);
    } else if (g.night && !b.crushed) {
      g.hurt(16);
      b.crushed = true;
    }
  }
  if (d < 4.8 && b.lift < 2.1 && !blocked(b, p))
    g.travel(p, Math.sin(a) * (4.8 - d), Math.cos(a) * (4.8 - d), 0.38, 0);
  if (g.corrida || g.finale) return;
  const hidden = blocked(b, p),
    goal = waypoint(b, p);
  const idle = b.act === "Idle" || b.act === "Finish",
    jump = b.act === "Shockwave" || b.act === "Slam";
  const rear = b.act === "Rear blast";
  const bearing = idle ? Math.atan2(goal.x - b.x, goal.z - b.z) : a;
  const delta = wrapAngle(bearing + (rear ? Math.PI : 0) - b.face);
  const limit = idle ? 1.12 : b.time < 0 ? (rear ? 1.62 : 0.91) : 0.235;
  const canAim =
    idle ||
    (!hidden &&
      b.act !== "Roll" &&
      b.act !== "Blast" &&
      b.act !== "Spin" &&
      // The ambush is already aimed when control returns. Leave a dodge window.
      !(rear && g.drawTime <= 0) &&
      (!jump || b.time < -jumpMotion.air));
  const wanted = canAim ? clamp(delta * 4, -limit, limit) : 0;
  b.yawSpeed += clamp(wanted - b.yawSpeed, -dt * 3.1, dt * 3.1);
  if (canAim && !(spraying(b) && b.time >= 0)) b.face += b.yawSpeed * dt;
  b.angle = b.face + (rear ? Math.PI : 0);
  if (b.time < 0 && !hidden && b.act === "Acid rain") {
    b.aim = offset(b, b.face, d);
    aimAcid(b);
  }
  if (b.act === "Finish") {
    b.time += dt;
    return;
  }
  b.jumpDelay -= dt;
  if (b.act === "Idle") {
    b.wait -= dt;
    // Hold the feet still after spraying, while turning to face the player.
    if (catchingBreath(b, g.t)) return;
    const old = { x: b.x, z: b.z };
    // Leave the player room to back away from a spin or a blast.
    if (clearing) {
      const gap = dist(b, clearing);
      const step = Math.min(3.2 * dt, Math.max(0, 10.5 - gap));
      b.speed = 0;
      if (step && gap) {
        move(
          b,
          ((b.x - clearing.x) * step) / gap,
          ((b.z - clearing.z) * step) / gap,
          4.6,
          g.edition,
        );
        b.stride += dist(old, b);
      }
      return;
    }
    const targetSpeed =
      (goal !== p || d > 8.5 ? 1.88 : d < 5.9 ? -0.68 : 0) *
      Math.max(0, Math.cos(delta));
    b.speed += clamp(targetSpeed - b.speed, -dt * 2.7, dt * 1.7);
    g.travel(
      b,
      dt * b.speed * Math.sin(b.face),
      dt * b.speed * Math.cos(b.face),
      4.6,
      dt,
    );
    const stride = b.stride;
    b.stride += dist(old, b) + 0.55 * Math.abs(b.yawSpeed) * dt;
    if (Math.floor(stride / 1.21) !== Math.floor(b.stride / 1.21))
      g.event("hoof", b.x, b.i, b.z);
    for (const o of live)
      if (o !== b && dist(o, b) < 7) {
        const u = Math.atan2(b.x - o.x, b.z - o.z);
        move(b, Math.sin(u) * dt * 1.4, Math.cos(u) * dt * 1.4, 4.6, g.edition);
      }

    chooseAttack(g, b, plan, d, hidden, delta);
    return;
  }
  advanceAttack(g, b, dt, d, hidden, jump);
}

function advanceAttack(
  g: Game,
  b: Boss,
  dt: number,
  d: number,
  hidden: boolean,
  jump: boolean,
) {
  const p = g.p;
  const prev = b.time;
  b.time += dt;
  if (b.act === "Blast" && Math.abs(b.time) < 1e-8) b.time = 0;
  const t = b.time;
  if (b.act === "Spin") {
    const pose = spinPose(t);
    b.face = b.from + pose.yaw;
    b.lift = pose.lift;
  }
  if (jump) {
    const u = clamp(1 + t / jumpMotion.air, 0, 1);
    if (prev < -jumpMotion.air && t >= -jumpMotion.air)
      g.event("launch", b.x, b.i, b.z);
    b.lift = jumpMotion.rise * 4 * u * (1 - u);
    b.x = b.takeoff.x + (b.landing.x - b.takeoff.x) * u;
    b.z = b.takeoff.z + (b.landing.z - b.takeoff.z) * u;
  }
  if (t < 0) return;
  if (b.act !== "Spin") b.lift = 0;
  let end = 1.05;
  if (prev < 0 && (jump || b.act === "Blast"))
    g.impact = { time: g.t, distance: dist(p, b) };
  if (prev < 0) g.night?.release(g, b);
  if (prev < 0) g.event("release " + b.act, b.x, b.i, b.z);
  if (b.act === "Spin") {
    end = spin.active + spin.settle;
    if (t < spin.active && !b.crushed && !hidden && d < spin.radius) {
      b.crushed = true;
      const lane = escapeLane(g, b, spin.push, spin.radius);
      g.shove = {
        x: lane.x * lane.length,
        z: lane.z * lane.length,
        age: 0,
      };
      // Match the arc to the horizontal shove under the same gravity as a jump.
      if (p.y === 0) p.vy = (gravity * (spin.flight + dt)) / 2;
      g.hurt(spin.damage);
    }
    if (prev < spin.active && t >= spin.active) {
      g.impact = { time: g.t, distance: d };
      g.event("spin land", b.x, b.i, b.z);
      g.gasp(b);
    }
    if (t > end) b.face = b.from;
  } else if (b.act === "Roll") {
    end = g.night ? rollTime : blast.pullTime - 1e-8;
    // Check the route from the closest possible position. The
    // player has to fight the pull before the fuse starts.
    if (
      !g.night &&
      t > end &&
      (dist(b, p) >= blast.radius ||
        hidden ||
        escapeLane(g, b, 7, blast.radius).length > 0)
    ) {
      g.start(b, "Blast");
      // Give ordinary attacks a turn before the next scheduled jump.
      g.nextJump = Math.max(g.nextJump, g.t + blast.windup + blast.settle + 2);
      return;
    }
  } else if (b.act === "Blast") {
    end = blast.settle;
    if (prev < 0.12 && t >= 0.12) g.gasp(b);
    if (prev < 0 && d < blast.radius && !hidden) g.hurt(blast.damage);
  } else if (spraying(b)) {
    if (prev < 0) b.aim = { x: p.x, z: p.z };
    g.spray.emit(b, prev, g.t);
  } else if (b.act === "Shockwave") {
    end = b.level ? 3.5 : 2.4;
    for (const lag of waveLags(b.level))
      if (
        t >= lag &&
        Math.abs((t - lag) * waveSpeed - d) < 0.65 &&
        p.y < 0.68
      ) {
        g.hurt(13);
        if (g.night) g.night.freeze = 1.5;
      }
  } else if (b.act === "Slam") {
    if (
      t < 0.2 &&
      dist(b, p) < slam.radius &&
      !coverFor(g.edition).blocked(b, p)
    )
      g.hurt(17);
  } else if (b.act === "Acid rain") {
    end = 1.48;
    if (prev < 1.23 && t >= 1.23)
      for (const path of b.paths) {
        if (path.blocked) continue;
        const life = b.level ? 6 : 3.4;
        g.pools.push({
          ...path.impact,
          kind: "acid",
          radius: 2.05,
          life,
          owner: b.i,
        });
      }
  } else if (b.act === "Laser eyes") {
    end = b.level ? 1.32 : 1.7;
    for (const side of [-1, 1]) {
      const { o, a, len } = beam(b, side),
        x = p.x - o.x,
        z = p.z - o.z,
        r = x * Math.sin(a) + z * Math.cos(a);
      if (
        !hidden &&
        r >= 0 &&
        r < len &&
        Math.abs(x * Math.cos(a) - z * Math.sin(a)) < 0.6
      )
        g.hurt(13);
    }
  }
  if (t > end) {
    b.wait = (b.level === 2 ? 0.55 : 1.45) + b.i * 0.23;
    if (b.act === "Spray" || b.act === "Triple spray") g.gasp(b);
    b.act = "Idle";
  }
}
