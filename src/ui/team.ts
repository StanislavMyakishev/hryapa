import { clamp } from "../shared/math";
import { outlet } from "../farm/combat/spray";
import { sound, resumeEffects, stopEffects } from "../audio/audio";
import { Game } from "../farm/sim";
import type { Edition } from "../farm/edition";
import { names } from "../farm/actors";
import { setEdition, menuPose, teamHit, runoff, draw } from "../farm/view";
import { $ } from "./dom";

export function setupTeam(selected: () => Edition, muted: () => boolean) {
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
    if (!muted()) resumeEffects();
    setEdition("classic");
  };
  team.onclose = () => {
    stopEffects();
    setEdition(selected());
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

  function updateTeam(dt: number, time: number) {
    summer.t = time;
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
      if (!muted()) {
        resumeEffects();
        sound("release " + b.act, summer, b.x, target, b.z);
      }
    };
  });

  return {
    get open() {
      return team.open;
    },
    draw(dt: number, time: number) {
      updateTeam(dt, time);
      draw(summer, true, dt, undefined, undefined, teamPose);
    },
  };
}
