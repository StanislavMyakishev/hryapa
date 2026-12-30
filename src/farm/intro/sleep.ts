import {
  CanvasTexture,
  MathUtils,
  NearestFilter,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  type Vector3,
} from "three";
import type { pig } from "../art";
import { feedingTiming, sleepCycle } from "./feeding";
import type { RollPose } from "../combat/roll";
import type { Game } from "../sim";

type Feeding = NonNullable<Game["feeding"]>;
const { smoothstep, lerp } = MathUtils;

// Draw a rising trail once. Each pig advances its own sprite through the same
// sheet, so the three letters cost a single draw and no per-frame uploads.
const frames = 36,
  cell = 54;
function sleepSheet() {
  const sheet = document.createElement("canvas");
  sheet.width = cell;
  sheet.height = cell * frames;
  const ink = sheet.getContext("2d")!;
  const glyph = document.createElement("canvas");
  glyph.width = glyph.height = 13;
  const pen = glyph.getContext("2d")!;
  for (const border of [1, 0]) {
    for (let row = 0; row < 11; row++) {
      const bar = row < 2 || row >= 9;
      pen.fillStyle = border ? "#24141a" : row >= 9 ? "#ffc75d" : "#fff3c9";
      pen.fillRect(
        (bar ? 1 : 10 - row) - border,
        row + 1 - border,
        (bar ? 11 : 3) + 2 * border,
        1 + 2 * border,
      );
    }
  }
  ink.imageSmoothingEnabled = false;
  for (let frame = 0; frame < frames; frame++) {
    for (let letter = 0; letter < 3; letter++) {
      const age = (frame / frames + letter / 3) % 1;
      const size = Math.round(6 + age * 12);
      const x = Math.round(1 + 34 * age);
      const y = Math.round(46 - 44 * age);
      ink.globalAlpha =
        smoothstep(age, 0, 0.1) * (1 - smoothstep(age, 0.76, 1));
      ink.drawImage(glyph, x, frame * cell + y, size, size);
    }
  }
  const map = new CanvasTexture(sheet);
  map.magFilter = map.minFilter = NearestFilter;
  map.generateMipmaps = false;
  map.colorSpace = SRGBColorSpace;
  map.repeat.y = 1 / frames;
  return map;
}

export function sleepMarks(actors: ReturnType<typeof pig>[]) {
  const sheet = sleepSheet();
  const marks = actors.map(({ root }, id) => {
    const map = id === 0 ? sheet : sheet.clone();
    const mark = new Sprite(
      new SpriteMaterial({ map, fog: false, depthWrite: false }),
    );
    mark.center.set(0.5, 0);
    mark.position.set(0.42, 5.21, 1.6);
    mark.visible = false;
    root.add(mark);
    return { mark, map };
  });
  return (feeding: Feeding | undefined, camera: Vector3, reduced: boolean) => {
    for (let id = 0; id < marks.length; id++) {
      const { mark, map } = marks[id];
      mark.visible = !!feeding && feeding.stage !== "wake";
      if (!mark.visible || !feeding) continue;
      const phase = reduced ? 0.13 : sleepCycle(id, feeding.time);
      map.offset.y = 1 - (Math.floor(phase * frames) + 1) / frames;
      const distance = actors[id].root.position.distanceTo(camera);
      mark.scale.setScalar(MathUtils.clamp(distance * 0.165, 1.8, 4.55));
    }
  };
}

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
    pitch: 0,
    recoil: 0,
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
    : -Math.cos(sleepCycle(id, feeding.time) * Math.PI * 2);
  // The root sits at ground level, so the shoulder rises without lifting the flank.
  root.scale.y = 1 + 0.049 * breath * asleep;
  head.position.z += 0.085 * breath * asleep;
  head.rotation.x = lerp(head.rotation.x, 0.11 + 0.052 * breath, asleep);
  head.rotation.z += (id === 1 ? -1 : 1) * 0.046 * breath * asleep;
  const morph = mesh.morphTargetInfluences!;
  morph[0] = 1 - smoothstep(wake, 0, 0.14);
  morph[1] = lerp(morph[1], 0.74 - 0.22 * breath, asleep);
  morph[2] = 0.29 * (1 + breath) * asleep;
}
