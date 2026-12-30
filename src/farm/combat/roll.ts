import { spinPose } from "./spin";
import { corrida, pawStroke } from "./corrida";
import { cannonPose, finale, spinEnd } from "./finale";
import type { Boss } from "../actors";

export const rollTime = 1.85;
export const blast = {
  pullStop: 6.6,
  pullTime: 3.7,
  turns: 8,
  startSpeed: 6.4,
  endSpeed: 9.2,
  windup: 0.4,
  radius: 11,
  damage: 16,
  settle: 1.15,
} as const;
export const contacts = [0.38, 0.76, 1.14, 1.51];
const tau = Math.PI * 2;
export function rollDirection(b: Boss) {
  return (b.i + b.rolls) % 2 === 0 ? 1 : -1;
}

function ease(a: number, b: number, t: number) {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}
function pulse(t: number, center: number, width: number) {
  return 1 - ease(0, width, Math.abs(t - center));
}

// Integral of a linear speed ramp. Only the launch and the final plant
// ease to rest, so crossing a full turn never resets the angular velocity.
function ramp(t: number, duration: number) {
  if (t <= 0) return 0;
  return t < duration ? (t * t) / (2 * duration) : t - duration / 2;
}

function rotation(t: number, turns: number) {
  const launch = 0.38,
    brake = 0.26;
  const span = blast.pullTime - (launch + brake) / 2;
  const u = (ramp(t, launch) - ramp(t - blast.pullTime + brake, brake)) / span;
  return tau * turns * u * (0.68 + 0.32 * u);
}
export const neutral = {
  pitch: 0,
  recoil: 0,
  angle: 0,
  turn: 0,
  side: 0,
  drop: 0,
  brace: 0,
  tuck: 0,
  twist: 0,
  lag: 0,
  impact: 0,
  direction: 1,
};

// One clock for bones, weak point, contact plumes, and the ray test.
// Positive Z rotation drops the left shoulder first in the boss frame.
export function rollPose(b: Boss) {
  if (b.act === "Finale") {
    const t = b.time;
    if (t >= spinEnd - 1e-8) return { ...neutral, ...cannonPose(t) };
    const turn =
      ease(0, finale.windup, t) * (1 - ease(spinEnd - 0.16, spinEnd, t));
    const wind = pulse(t, 0.73, 0.45);
    return {
      ...neutral,
      brace: turn * 0.56 + wind * 0.35,
      drop: turn * (0.33 + 0.06 * Math.sin(t * 18)) + 0.22 * wind,
      lag: turn * 0.12 * Math.sin(t * 6),
      twist: turn * 0.09 * Math.cos(t * 6),
    };
  }
  if (b.act === "Charge") {
    const t = b.time;
    const paw = pawStroke(t);
    const lock = ease(-corrida.lock, -corrida.lock + 0.16, t);
    const running = ease(0, 0.12, t);
    const brace = (0.2 + 0.22 * paw) * (1 - lock) + lock * (1 - 0.65 * running);
    return {
      ...neutral,
      brace,
      drop: 0.54 * brace + 0.11 * running * Math.cos(7 * Math.PI * t),
      twist: 0.12 * paw * (1 - lock),
      lag: 0.09 * paw * (1 - lock),
    };
  }
  if (b.act === "Brake" || b.act === "Dazed") {
    const t = b.time;
    const impact = pulse(t, 0.09, 0.18);
    const sway =
      b.act === "Dazed" ? 1 - ease(corrida.stun - 0.65, corrida.stun, t) : 0;
    const tilt = sway * Math.sin(6.7 * t);
    return {
      ...neutral,
      impact,
      brace: sway * 0.52,
      drop: 0.4 * impact + 0.45 * sway,
      angle: 0.16 * tilt,
      twist: 0.13 * tilt,
      lag: 0.22 * sway * Math.cos(8 * t),
    };
  }
  if (b.act === "Spin") {
    const { brace, impact, wobble } = spinPose(b.time);
    return {
      ...neutral,
      brace,
      impact,
      angle: 0.085 * brace + 0.105 * wobble,
      drop: 0.42 * brace + 0.27 * impact,
      twist: -0.1 * brace,
      lag: -0.12 * brace + 0.15 * wobble,
    };
  }
  if (b.act === "Blast") {
    const brace =
      ease(-blast.windup, -0.035, b.time) * (1 - ease(-0.035, 0.12, b.time));
    const impact = pulse(b.time, 0.09, 0.19);
    return {
      ...neutral,
      brace,
      impact,
      drop: 0.7 * brace + 0.13 * impact,
      lag: 0.13 * brace - 0.24 * impact,
    };
  }
  if (b.act !== "Roll") return neutral;
  const t = b.time,
    direction = rollDirection(b);
  const brace = ease(-0.97, -0.27, t) * (1 - ease(-0.19, 0.24, t));
  const lean = -0.14 * pulse(t, -0.37, 0.42);
  if (b.rollTurns > 1) {
    const tuck =
      ease(-0.12, 0.19, t) *
      (1 - ease(blast.pullTime - 0.14, blast.pullTime, t));
    // The hooves carry no alternating load while the body spins in the air.
    return {
      ...neutral,
      direction,
      brace,
      tuck,
      angle: direction * (rotation(t, b.rollTurns) + lean),
      // Clear the ground as the legs fold and extend.
      drop: 0.36 * brace + 0.24 * tuck - 0.32 * Math.sin(Math.PI * tuck),
      lag: direction * (0.1 * brace - 0.075 * tuck),
      twist: -0.06 * direction * (brace + tuck),
    };
  }
  const u = Math.min(1, Math.max(0, t / 1.52));
  const turn = tau * u - 0.26 * Math.sin(2 * tau * u);
  const settle = 0.105 * pulse(t, 1.57, 0.14) - 0.035 * pulse(t, 1.747, 0.097);
  const angle = direction * (turn + lean + settle);
  const tuck = ease(0.01, 0.38, t) * (1 - ease(1.13, 1.54, t));
  const impact = Math.max(...contacts.map((at) => pulse(t, at, 0.106)));
  const twist =
    direction *
    (0.135 * Math.sin(turn * 1.5) * tuck - 0.085 * brace + 0.052 * settle);
  const lag =
    direction *
    (0.1 * brace - 0.17 * tuck + 0.09 * Math.sin(turn * 2) * tuck + settle);
  const side = direction * (0.19 * brace - 0.53 * Math.sin(turn) - 0.12 * tuck);
  // Lower the center of mass as support passes from hooves to shoulder and back.
  const drop =
    0.36 * brace +
    tuck * (1.09 + 0.13 * Math.cos(turn) ** 2) +
    0.105 * impact +
    0.17 * pulse(t, 1.55, 0.22) -
    // Clearance for the extended legs and haunches between contacts.
    0.51 * pulse(t, 0.18, 0.18) -
    0.55 * pulse(t, 0.535, 0.19) -
    0.62 * pulse(t, 1.34, 0.245);
  return {
    pitch: 0,
    recoil: 0,
    angle,
    turn,
    side,
    drop,
    brace,
    tuck,
    twist,
    lag,
    impact,
    direction,
  };
}
export type RollPose = ReturnType<typeof rollPose>;
