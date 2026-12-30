import { feedingTiming } from "../intro/feeding";
import * as T from "three";
import type { Game } from "../sim";
import { skyRules } from "../hog-spin/sky-spin";

// 0: clear farm, 1: overcast arena, 2: the moonlit epilogue.
// The same wake clock that closes the doors brings in the fog. A retry or
// Skip Intro starts directly at 1, regardless of HP and the reaction camera.
export function fairPhase(g: Game) {
  if (g.edition !== "classic") return 0;
  if (g.feeding)
    return g.feeding.stage === "wake"
      ? T.MathUtils.smootherstep(g.feeding.age, 0, feedingTiming.wake)
      : 0;
  if (g.afterFight) return 2;
  const left = g.slots?.prize === "disco" ? g.slots.remaining : 0;
  const stage =
    1 + T.MathUtils.smoothstep(Math.min(left, skyRules.disco - left), 0, 0.64);
  return g.phase === "won"
    ? T.MathUtils.lerp(stage, 2, T.MathUtils.smootherstep(g.outro, 0, 2.6))
    : stage;
}

// Three's lit objects and the painted terrain both fade with view depth.
// Painted shaders work in display space, so share the same sRGB triplet.
const mist = 0xb9bdbb;
const density = 0.024;
export const fogShader = `
  const vec3 bankColor=vec3(${mist >> 16}.,${(mist >> 8) & 255}.,${mist & 255}.)/255.;
  float fogDistance(float radial,float depth,float cloud) {
    return mix(radial, max(0.,depth), cloud);
  }
  float fogOpacity(float d,float clearDensitySq,float cloud) {
    return 1.-exp(-mix(clearDensitySq,${density * density},cloud)*d*d);
  }
`;

// Key, hemispheric fill, rim, fog and bounce. On an overcast day a broad
// skylight replaces most of the direct beam, retaining warm local colours.
// Weights track day, clouds and night. Twilight tracks sunset and blue hour.
const keys = [
  [0xffe6c6, 1.95, 0xe6e6ff, 1.7, 0xffc984, 3.8, 0xffd69a, 0x997259],
  [0xfff1de, 1.5, 0xdce5f2, 1.92, 0xe1e9ee, 1.63, mist, 0x846f60],
  [0xffce97, 0.65, 0x9cbde2, 0.78, 0x93d4ff, 2.25, 0x41607a, 0x4c3b39],
  [0xffbe94, 1.12, 0xffe0f9, 1.17, 0xff8c42, 5.3, 0xd88769, 0x955337],
  [0xffc099, 0.74, 0xc0cafa, 1.16, 0xc7abff, 2.9, 0x947297, 0x785353],
];

// The farm clock and scripted shots share a timeline independent of combat HP.
// Round the changes in palette slope around sunset and blue hour. The
// coefficients still sum to one and preserve the linear time of day.
function ramp(x: number) {
  const width = 0.32;
  if (x <= -width) return 0;
  if (x >= width) return x;
  return (x + width) ** 2 / (4 * width);
}

// World directions (x, y, -1) on opposite sides of the farm. Let the discs
// overlap briefly just above the hills. The moon climbs clear of the roof.
function fairSky(stage: number, orbit: T.Vector4) {
  const rise = Math.max(0, stage - 0.8);
  orbit.set(
    -0.53 - 0.09 * stage,
    0.485 - 0.23 * stage,
    1.106 - 0.116 * rise ** 2,
    0.27 * rise,
  );
}

export function fairLights(
  sun: T.DirectionalLight,
  fill: T.HemisphereLight,
  rim: T.DirectionalLight,
  fog: T.FogExp2,
  weights: T.Vector3,
  orbit: T.Vector4,
  twilight: T.Vector2,
) {
  const temp = new T.Color();
  const weight = (k: number) =>
    k < 3 ? weights.getComponent(k) : twilight.getComponent(k - 3);
  return (stage: number, cutsceneDay?: number) => {
    let moon: number;
    if (cutsceneDay === undefined) {
      const night = Math.max(0, stage - 1);
      weights.set(Math.max(0, 1 - stage), 1 - Math.abs(1 - stage), night);
      twilight.set(0, 0);
      orbit.set(-0.53, 0.485, 0.545, 0.594 * night);
      moon = night;
    } else {
      const t = 3 * T.MathUtils.clamp(cutsceneDay, 0, 1);
      const evening = ramp(t - 1),
        dusk = ramp(t - 2);
      weights.set(1 - t + evening, 0, dusk);
      twilight.set(t - 2 * evening + dusk, evening - 2 * dusk);
      fairSky(t, orbit);
      if (cutsceneDay < 0) {
        // A low eastern sun warms the yard before it reaches the noon arc.
        const dawn = Math.min(1, -cutsceneDay);
        orbit.x += 1.07 * dawn;
        orbit.y -= 0.32 * dawn * dawn;
        twilight.x = 0.53 * dawn;
        weights.x = 1 - twilight.x;
      }
      moon = T.MathUtils.smoothstep(t, 1.18, 2.03);
    }
    const cloud = weights.y;
    const blend = (color: T.Color, j: number) => {
      color.setRGB(0, 0, 0);
      for (let k = 0; k < keys.length; k++)
        color.add(temp.setHex(keys[k][j]).multiplyScalar(weight(k)));
    };
    const level = (j: number) =>
      keys.reduce((sum, key, k) => sum + key[j] * weight(k), 0);
    blend(sun.color, 0);
    sun.intensity = level(1);
    blend(fill.color, 2);
    fill.intensity = level(3);
    blend(rim.color, 4);
    rim.intensity = level(5);
    rim.position.set(
      11 * T.MathUtils.lerp(orbit.x, orbit.z, moon),
      11 *
        (cutsceneDay === undefined
          ? orbit.y * weights.x + 0.88 * cloud + orbit.w * weights.z
          : T.MathUtils.lerp(orbit.y, orbit.w, moon)),
      -11,
    );
    blend(fog.color, 6);
    blend(fill.groundColor, 7);
    fog.density = Math.sqrt(T.MathUtils.lerp(0.0105 ** 2, density ** 2, cloud));
  };
}
