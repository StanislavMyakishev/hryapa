import { spinPose } from "./spin";
import type { Boss } from "./sim";

export const rollTime = 1.85;
export const contacts = [0.38, 0.76, 1.14, 1.51];
const tau = Math.PI * 2;
function ease(a: number, b: number, t: number) {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}
function pulse(t: number, center: number, width: number) {
  return 1 - ease(0, width, Math.abs(t - center));
}
const neutral = {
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
  if (b.act !== "Roll") return neutral;
  const t = b.time,
    direction = (b.i + b.rolls) % 2 === 0 ? 1 : -1;
  const brace = ease(-0.97, -0.27, t) * (1 - ease(-0.19, 0.24, t));
  const lean = -0.14 * pulse(t, -0.37, 0.42);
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
