import { MathUtils } from "three";
import type { pig } from "./art";
import { feedingTiming } from "./feeding";
import type { RollPose } from "./roll";
import type { Game } from "./sim";

type Feeding = NonNullable<Game["feeding"]>;
const { smoothstep, lerp } = MathUtils;

// Shoulder drop sampled along the turn from standing to lying down.
// The rig is asymmetric. Each side plants its lower hooves at a different height.
const left = [0, -0.13, -0.21, -0.16, 0, 0.32, 0.68, 0.98, 1, 1.04, 1.1];
const right = [0, -0.27, -0.35, -0.3, -0.11, 0.16, 0.45, 0.69, 0.96, 1, 1.03];

function riseProgress(id: number, feeding: Feeding) {
  if (feeding.stage !== "wake") return 0;
  // The pig nearest the apples startles the other two.
  const delay = id === feeding.target ? 0 : 0.05 * (id + 1);
  return feeding.age / feedingTiming.rise - delay;
}

export function restingBody(
  id: number,
  feeding: Feeding,
  reduced: boolean,
): RollPose {
  const rest = 1 - smoothstep(riseProgress(id, feeding), 0.09, 0.85);
  const direction = id === 1 ? -1 : 1;
  const heights = direction === 1 ? left : right;
  const frame = rest * (heights.length - 1);
  const i = Math.min(Math.floor(frame), heights.length - 2);
  const angle = direction * (1.55 - id * 0.023) * rest;
  return {
    angle,
    turn: angle,
    direction,
    drop: lerp(heights[i], heights[i + 1], frame - i),
    tuck: smoothstep(rest, 0, 0.8),
    lag: direction * (id === 2 ? 0.21 : 0.078) * rest,
    twist: reduced ? 0 : 0.045 * Math.sin(Math.PI * rest) * direction,
    side: 0,
    brace: 0,
    impact: 0,
  };
}

export function restingFace(
  { head, mesh, root }: ReturnType<typeof pig>,
  id: number,
  feeding: Feeding,
  reduced: boolean,
) {
  const wake = riseProgress(id, feeding);
  const asleep = 1 - smoothstep(wake, 0.09, 0.85);
  const breath = reduced
    ? 0
    : Math.sin(feeding.time * (1.73 + id * 0.14) + id * 2.15);
  // The root sits at ground level, so the shoulder rises without lifting the flank.
  root.scale.y = 1 + 0.021 * breath * asleep;
  head.rotation.x = lerp(head.rotation.x, 0.11 + 0.026 * breath, asleep);
  const morph = mesh.morphTargetInfluences!;
  morph[0] = 1 - smoothstep(wake, 0, 0.14);
  morph[1] = lerp(morph[1], 0.06 + 0.03 * breath, asleep);
  morph[2] = 0.14 * (1 + breath) * asleep;
}
