import { classicHand } from "./classic-hands";
import * as T from "three";
import { smoking } from "./cigarette";
import { makeGrip, type HandPose } from "./grip";
import { bake, baseMaterial, box, cyl, group, tip } from "./shapes";

const { smoothstep: ease } = T.MathUtils;
const hinge = new T.Vector3(-35, -80, 84);
const turn = new T.Euler(0.04, 0.03, 0.36);
const strike: HandPose = {
  fingers: [
    [
      [40, -91, 128],
      [54, -69, 35],
      [39, -70, -2],
      [4, -72, -10],
      [-33, -73, 0],
    ],
    [
      [48, -109, 132],
      [56, -105, 39],
      [35, -106, 0],
      [-7, -106, -8],
      [-46, -105, 8],
    ],
    [
      [45, -125, 137],
      [55, -139, 46],
      [33, -139, 3],
      [-9, -139, -6],
      [-46, -139, 14],
    ],
    [
      [32, -141, 144],
      [47, -167, 62],
      [29, -167, 26],
      [-7, -168, 16],
      [-41, -167, 30],
    ],
    [
      [6, -103, 139],
      [-35, -80, 84],
      [-53, -48, 66],
      [-48, -19, 44],
      [-30, -2, 31],
    ],
  ],
  flex(i, v) {
    if (i === 4 && v.y > -80) v.sub(hinge).applyEuler(turn).add(hinge);
  },
};

// Flip-top in worn brass. The origin is the wick, so the flame can touch
// the moving end of the paper even when the wrist turns.
export function makeLighter(parent: T.Group) {
  const prop = group(parent);
  prop.name = "Lighter";
  const hand = group(prop, 0.014, 0, -0.032);
  hand.scale.x = -1;
  const thumb = makeGrip(hand, strike);
  const painted = classicHand(prop, "LighterGrip");
  const lighter = group(prop);
  const target = new T.Vector3();
  const metal = baseMaterial.clone();
  metal.metalness = 0.34;
  metal.roughness = 0.48;
  const brass = 0xd09043,
    edge = 0xffcf78,
    patina = 0x714027,
    steel = 0xada99f;
  const body = group(lighter, 0.014);
  // Thin stepped rims catch the light along the seam and the bevel.
  function shell(g: T.Group, h: number) {
    box(g, brass, 0, 0, 0, 0.074, h, 0.043);
    box(g, patina, 0, 0, 0, 0.081, h - 0.006, 0.036);
    box(g, 0x76281b, 0, 0, 0.022, 0.066, h - 0.012, 0.003);
    for (const s of [-1, 1]) {
      box(g, edge, 0.035 * s, 0, 0.021, 0.003, h - 0.004, 0.003);
      box(g, edge, 0, s * (h / 2 - 0.003), 0.021, 0.073, 0.003, 0.003);
      box(g, brass, 0.037 * s, 0, 0, 0.005, h - 0.004, 0.039);
    }
  }
  shell(group(body, 0, -0.091), 0.108);
  box(body, 0x241d19, 0, -0.036, 0, 0.076, 0.006, 0.04);
  box(body, steel, 0, -0.021, 0, 0.06, 0.035, 0.028);
  box(body, 0x343135, 0.017, -0.011, 0, 0.029, 0.026, 0.031);
  for (const z of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++)
        cyl(
          body,
          0x342d28,
          -0.024 + i * 0.01,
          -0.011 - j * 0.012,
          0.014 * z,
          0.0036,
          0.002,
        ).rotation.x = Math.PI / 2;
    box(body, 0xf5ebca, -0.014, -0.003, 0.014 * z, 0.035, 0.002, 0.002);
  }
  cyl(body, 0x2a1812, -0.014, -0.001, 0, 0.005, 0.009);
  for (const z of [-1, 1])
    cyl(body, patina, 0.019, -0.009, 0.013 * z, 0.006, 0.004).rotation.x =
      Math.PI / 2;
  const wheel = group(lighter, 0.033, -0.009);
  cyl(wheel, 0x443f38, 0, 0, 0, 0.014, 0.021).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    box(
      wheel,
      steel,
      Math.cos(a) * 0.014,
      Math.sin(a) * 0.014,
      0,
      0.002,
      0.004,
      0.021,
    ).rotation.z = a;
  }
  wheel.name = "Spark wheel";
  bake(wheel, metal);
  cyl(body, brass, -0.04, -0.035, 0, 0.006, 0.045).rotation.x = Math.PI / 2;
  const lid = group(lighter, -0.026, -0.035);
  shell(group(lid, 0.04, 0.027), 0.052);
  lid.name = "Lid";
  bake(lid, metal);
  bake(body, metal);

  const flame = group(prop);
  flame.name = "Flame";
  const hot = new T.MeshBasicMaterial({ vertexColors: true });
  tip(flame, 0xff6821, 0, 0.027, 0, 0.012, 0.057);
  tip(flame, 0xffc42c, 0.001, 0.02, 0.004, 0.009, 0.041);
  tip(flame, 0xfff6b2, 0.002, 0.012, 0.008, 0.006, 0.025);
  cyl(flame, 0x9eb7ff, 0, 0.002, 0, 0.007, 0.006);
  bake(flame, hot);
  const sparks = group(lighter);
  for (let i = 0; i < 8; i++) {
    const a = (i - 4) * 0.33;
    box(
      sparks,
      i % 2 ? 0xff862e : 0xfff6ac,
      0.012 + Math.sin(a) * 0.045,
      0.04 * Math.cos(a),
      Math.sin(i) * 0.013,
      0.002,
      0.007,
      0.002,
    ).rotation.z = -a;
  }
  bake(sparks, hot);

  return (
    age: number,
    hp: number,
    end: T.Vector3,
    reduced: boolean,
    classic: boolean,
  ) => {
    prop.visible = age >= 0 && age < 1.81;
    if (!prop.visible) return;
    const drop = ease(age, 1.38, 1.81);
    const open =
      ease(age, smoking.open - 0.05, smoking.open + 0.12) -
      ease(age, smoking.close - 0.08, smoking.close + 0.05);
    painted.visible = classic;
    hand.visible = !classic;
    if (classic) {
      // The narrow edge sits in the curled fingers. The wheel faces the
      // thumb, with the hinge beyond the knuckles on the opposite side.
      lighter.rotation.y = -Math.PI / 2;
      const click = ease(age, smoking.strike - 0.06, smoking.strike + 0.09);
      const cock = ease(age, smoking.open + 0.01, smoking.strike - 0.105);
      const thumbRoll = 1 - cock + click;
      // Quadratic arc over the teeth, shared by the nail and both damage layers.
      painted.pose(hp, thumbRoll * thumbRoll, 2 * thumbRoll * (1 - thumbRoll));
      lid.rotation.z = 2.06 * open;
      wheel.rotation.z = -1.65 * ease(click, 0.04, 0.82);

      const lift = ease(age, 0, 0.4);
      const bring = ease(age, smoking.strike + 0.035, smoking.light);
      const retreat = ease(age, 1.1, 1.49);
      const touch = bring * (1 - retreat);
      const snap = reduced ? 0 : Math.sin(open * Math.PI);
      const scale = 0.84 - 0.23 * touch;
      prop.scale.setScalar(scale);
      prop.rotation.set(
        0.19 + 0.18 * lift - 0.15 * snap + 0.06 * touch,
        -0.2 - 0.21 * lift + 0.19 * touch + 0.16 * drop,
        -0.26 + 0.09 * lift - 0.04 * click + 0.12 * touch - 0.1 * drop,
        "ZXY",
      );
      prop.position.set(
        -0.34 + 0.112 * lift - 0.012 * retreat - 0.07 * drop,
        -0.49 + 0.394 * lift - 0.09 * retreat - 0.39 * drop,
        -0.48 - 0.064 * lift + 0.093 * retreat,
      );
      // Meet the tip in 3D, allowing for the scale and tilt of the wrist.
      target
        .set(0, -0.035 * scale, 0)
        .applyQuaternion(prop.quaternion)
        .add(end);
      prop.position.lerp(target, touch);
    } else {
      lighter.rotation.y = 0;
      const rise = ease(age, 0, 0.44);
      const reach =
        ease(age, 0.67, smoking.light) * (1 - ease(age, 1.14, 1.41));
      const click = ease(age, smoking.strike - 0.05, smoking.strike + 0.1);
      thumb(hp, click);
      lid.rotation.z = 2.49 * open;
      wheel.rotation.z = -2.2 * click;
      prop.position.set(
        -0.262 - 0.12 * (1 - rise),
        -0.49 + 0.4 * rise - 0.48 * drop,
        -0.49 - 0.05 * rise,
      );
      prop.position.lerp(end, reach);
      prop.position.x -= 0.011 * reach;
      prop.position.y -= 0.032 * reach;
      prop.position.z -= 0.016 * reach;
      prop.rotation.set(
        0.08,
        -0.29 + 0.17 * reach,
        0.12 - 0.18 * rise + 0.16 * reach - 0.32 * drop,
        "XYZ",
      );
      prop.scale.setScalar(0.91 - 0.17 * reach);
    }
    const fire = age - smoking.strike;
    sparks.visible = !reduced && fire >= 0 && fire < 0.135;
    sparks.scale.setScalar(0.38 + fire * 8);
    flame.visible = fire > 0.046 && age < smoking.close - 0.04;
    const flicker = reduced
      ? 0
      : 0.11 * Math.sin(74 * age) + 0.055 * Math.cos(103 * age);
    flame.scale.y = ease(fire, 0.04, 0.13) * (1 + flicker);
    flame.rotation.z = flicker;
    if (classic && flame.visible)
      return target
        .set(0, 0.021 * prop.scale.y, 0)
        .applyQuaternion(prop.quaternion)
        .add(prop.position);
  };
}
