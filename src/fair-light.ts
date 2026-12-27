import * as T from "three";
import { bossHealth, type Game } from "./sim";

// The three Classic pigs share one continuous dawn-to-night scale. Damage
// already clamps HP at zero, including the last pig waiting for Finish.
export function fairPhase(g: Game) {
  if (g.edition !== "classic" || g.feeding) return 0;
  if (g.afterFight) return 3;
  const total = bossHealth * g.bs.length;
  const remaining = g.bs.reduce((sum, b) => sum + b.hp, 0);
  return (3 * (total - remaining)) / total;
}

// Morning, sunset, blue hour, moonlight. Match both scene passes without
// touching character materials or tinting the UI, hit flashes or targets.
const keys = [
  [0xffe6c6, 1.95, 0xe6e6ff, 1.7, 0xffc984, 3.8, 0xffd69a, 0x997259],
  [0xffbe94, 1.12, 0xffe0f9, 1.17, 0xff8c42, 5.3, 0xd88769, 0x955337],
  [0xffc099, 0.74, 0xc0cafa, 1.16, 0xc7abff, 2.9, 0x947297, 0x785353],
  [0xffce97, 0.65, 0x9cbde2, 0.78, 0x93d4ff, 2.25, 0x41607a, 0x4c3b39],
];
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
export function fairSky(stage: number, orbit: T.Vector4) {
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
  weights: T.Vector4,
  orbit: T.Vector4,
) {
  const temp = new T.Color();
  return (stage: number) => {
    const evening = ramp(stage - 1),
      dusk = ramp(stage - 2);
    weights.set(
      1 - stage + evening,
      stage - 2 * evening + dusk,
      evening - 2 * dusk,
      dusk,
    );
    fairSky(stage, orbit);
    const blend = (color: T.Color, j: number) => {
      color.setRGB(0, 0, 0);
      for (let k = 0; k < keys.length; k++)
        color.add(
          temp.setHex(keys[k][j]).multiplyScalar(weights.getComponent(k)),
        );
    };
    const level = (j: number) =>
      keys.reduce((sum, key, k) => sum + key[j] * weights.getComponent(k), 0);
    blend(sun.color, 0);
    sun.intensity = level(1);
    blend(fill.color, 2);
    fill.intensity = level(3);
    blend(rim.color, 4);
    rim.intensity = level(5);
    const moon = T.MathUtils.smoothstep(stage, 1.18, 2.03);
    rim.position.set(
      11 * T.MathUtils.lerp(orbit.x, orbit.z, moon),
      11 * T.MathUtils.lerp(orbit.y, orbit.w, moon),
      -11,
    );
    blend(fog.color, 6);
    blend(fill.groundColor, 7);
    fog.density = 0.0105;
  };
}
