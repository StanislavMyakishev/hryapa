import * as T from "three";
import { feedingTiming } from "./feeding";
import { meal, places, tossTime, type DayOne } from "./day-one";
import { classicHand } from "../../player/classic-hands";
import {
  bake,
  baseMaterial,
  box,
  cyl,
  group,
  shape,
} from "../../render/shapes";
import { appleStand } from "../yard";
import type { Game } from "../sim";

// A dimple for the stalk, broad shoulders and a narrower base.
const fruit = new T.LatheGeometry(
  [
    [0, -0.74],
    [0.46, -0.86],
    [0.79, -0.55],
    [0.99, 0.06],
    [0.95, 0.48],
    [0.69, 0.86],
    [0.33, 0.94],
    [0, 0.69],
  ].map(([x, y]) => new T.Vector2(x, y)),
  10,
);
const leaf = new T.SphereGeometry(1, 4, 2);
const reds = [0xbf1820, 0xf1421a, 0xe82014, 0xb00f20, 0xff5d1e];

export function apple(
  root: T.Group,
  i: number,
  x: number,
  y: number,
  z: number,
) {
  const a = group(root, x, y, z);
  a.rotation.set(
    0.13 * Math.sin(i),
    Math.sin(i * 5) * 0.7,
    Math.cos(i * 2) * 0.31,
  );
  a.scale.setScalar(0.066 + 0.004 * Math.cos(i * 3));
  shape(a, fruit, reds[i % reds.length], 0, 0, 0, 1, 1, 1);
  box(a, 0x50280f, 0.072, 1.01, 0, 0.099, 0.58, 0.1).rotation.z = -0.28;
  const sprig = group(a, 0.1, 1.08);
  sprig.rotation.set(0.27, i * 2.4, 0.3);
  shape(sprig, leaf, i % 2 ? 0x78972b : 0x99b82e, 0.53, 0, 0, 0.62, 0.1, 0.3);
  // A fleck of reflected light on one upper facet.
  box(a, 0xffc674, -0.26, 0.66, 0.75, 0.17, 0.24, 0.045).rotation.set(
    -0.6,
    -0.31,
    0.08,
    "YXZ",
  );
  return a;
}

const handleY = 0.235;

function basket(portions = 3) {
  const g = new T.Group();
  box(g, 0x552c1d, 0, -0.097, 0, 0.476, 0.124, 0.334);
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const y = -0.132 + 0.055 * j;
      const wood = [0x9e542d, 0xbe7340, 0xe3a85c][j];
      box(g, wood, 0, y, sign * 0.17, 0.494, 0.051, 0.014);
      box(g, wood, sign * 0.24, y, 0, 0.014, 0.051, 0.33);
    }
    for (const edge of [-1, 1]) {
      const z = sign * 0.181;
      box(g, 0x884022, edge * 0.207, -0.076, z, 0.045, 0.172, 0.012);
      for (const y of [-0.133, -0.02])
        box(g, 0xedb35a, edge * 0.207, y, z * 1.04, 0.012, 0.012, 0.006);
    }
    box(
      g,
      0x98552d,
      sign * 0.254,
      (handleY - 0.087) / 2,
      -0.04,
      0.021,
      handleY + 0.147,
      0.063,
    );
    cyl(g, 0x442918, sign * 0.267, -0.05, -0.04, 0.017, 0.011).rotation.z =
      Math.PI / 2;
  }
  cyl(g, 0xc98a49, 0, handleY, -0.04, 0.033, 0.559).rotation.z = Math.PI / 2;
  for (let i = 0; i < Math.min(portions * 3, 6); i++)
    apple(g, i, ((i % 3) - 1) * 0.15, 0.003, i < 3 ? -0.083 : 0.085);
  if (portions === 3) {
    apple(g, 6, 0.14, 0.101, 0.016);
    apple(g, 7, -0.14, 0.093, 0.031);
    apple(g, 8, 0, 0.098, -0.014);
  }
  return bake(g);
}

let model: ReturnType<typeof basket> | undefined;

export function appleCrate(root: T.Group) {
  const crate = group(root, appleStand.x, 0, appleStand.z);
  const stand = group(crate);
  box(stand, 0x43251c, 0, 0.39, 0, 0.93, 0.77, 0.64);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const y = 0.082 + i * 0.154;
      const tint = i % 2 ? 0xae673a : 0x94502b;
      box(stand, tint, 0, y, side * 0.324, 0.971, 0.143, 0.03);
      box(stand, tint, side * 0.475, y, 0, 0.03, 0.143, 0.65);
    }
    for (const edge of [-1, 1]) {
      box(stand, 0xc68a50, side * 0.43, 0.4, edge * 0.35, 0.095, 0.8, 0.042);
      for (const y of [0.08, 0.71])
        box(stand, 0x432c24, side * 0.43, y, edge * 0.373, 0.03, 0.03, 0.016);
    }
    box(stand, 0xe5ae67, 0, 0.39, side * 0.356, 0.105, 0.972, 0.04).rotation.z =
      side * 0.757;
  }
  box(stand, 0xb57a42, 0, 0.79, 0, 1, 0.047, 0.74);
  bake(stand);
  const pickup = (model ??= basket()).clone();
  pickup.position.y = 1.063;
  pickup.rotation.y = -0.15;
  pickup.scale.setScalar(1.55);
  const warm = baseMaterial.clone();
  warm.emissive.setHex(0x371404);
  pickup.material = warm;
  crate.add(pickup);
  return { crate, pickup };
}

export function carryApples(cam: T.Camera) {
  const load = group(cam);
  load.name = "Apple basket";
  load.scale.setScalar(0.8);
  const carried = (model ??= basket()).clone();
  const levels = [
    basket(0).geometry,
    basket(1).geometry,
    basket(2).geometry,
    carried.geometry,
  ];
  load.add(carried);
  // BasketGrip is posed around the middle of the horizontal bar (+X).
  const hold = group(load, 0, handleY, -0.04);
  const hand = classicHand(hold, "BasketGrip");
  load.visible = false;
  return (g: Game, reduced: boolean) => {
    const f = g.feeding;
    load.visible =
      !!f &&
      (f.stage === "carry" ||
        (f.stage === "wake" && f.age < feedingTiming.rise));
    if (!load.visible || !f) return;
    const drop = f.stage === "wake" ? f.age / feedingTiming.rise : 0;
    const lift =
      f.stage === "carry" ? T.MathUtils.smoothstep(f.age, 0, 0.36) : 1;
    const release = T.MathUtils.smoothstep(drop, 0.04, 0.48);
    const open = reduced ? 0 : Math.max(1 - lift, release);
    hand.pose(100, open);
    hand.position.set(0.03 * open, 0.094 * open, 0.043 * open);
    const sway = reduced ? 0 : Math.sin(f.time * 2.8);
    const bob = reduced
      ? 0
      : Math.sin(f.time * 9) * Math.min(1, Math.hypot(g.input.x, g.input.z));
    const pour = f.day?.elapsed ?? -1;
    const tip =
      T.MathUtils.smoothstep(pour, 0, 0.5) -
      T.MathUtils.smoothstep(pour, 1.04, 1.61);
    // Let the handle turn inside the grip so the elbow stays by the hip.
    hold.rotation.x = 0.26 + 0.9 * tip;
    const portions =
      pour < 0
        ? 3
        : 3 -
          Math.floor(
            T.MathUtils.clamp((pour - meal.release) / (3 * meal.stagger), 0, 3),
          );
    carried.geometry = levels[portions];
    const empty =
      portions === 0 ? T.MathUtils.smoothstep(pour, 1.04, meal.pour) : 0;
    const down = reduced ? 0 : 1 - lift + drop * drop + empty;
    load.position.set(
      0.279 - 0.005 * sway,
      -0.383 + 0.008 * bob - down * 0.62 + tip * 0.12,
      -0.63 - 0.05 * tip,
    );
    load.rotation.set(
      0.055 - down * 0.44 - tip * 0.73,
      -0.31,
      0.09 - 0.016 * sway + tip * 0.32,
    );
  };
}

export function troughApples(parent: T.Group) {
  const bunch = new T.Group();
  const models = meal.bites.map((_, i) => {
    const piece = apple(bunch, i + 1, 0, 0, 0);
    return bake(piece);
  });
  const portions = places.map(({ x, z, face }) =>
    models.map((model, i) => {
      const piece = model.clone();
      parent.add(piece);
      const offset = (i - 1) * 0.55;
      const landing = new T.Vector3(
        x + offset * Math.cos(face),
        0.82,
        z - offset * Math.sin(face) * 0.56,
      );
      return { piece, landing, face };
    }),
  );
  const { clamp, smoothstep, lerp } = T.MathUtils;
  return (day: DayOne | undefined, cam: T.Camera, reduced: boolean) => {
    for (let id = 0; id < portions.length; id++) {
      const age = day?.ages[id] ?? -1;
      for (let i = 0; i < meal.bites.length; i++) {
        const { piece, landing, face } = portions[id][i];
        const elapsed = (day?.elapsed ?? -1) - tossTime(id, i);
        const bite = smoothstep(
          age,
          meal.bites[i] - 0.19,
          meal.bites[i] + 0.07,
        );
        piece.visible = elapsed >= 0 && bite < 1;
        if (!piece.visible) continue;

        // The basket is rendered in camera space. Start at its tilted lip
        // and finish in world space so the player can leave after the pour.
        const travel = clamp(elapsed / meal.flight, 0, 1);
        piece.position
          .set(0.077, -0.28, -0.85)
          .applyQuaternion(cam.quaternion)
          .add(cam.position)
          .lerp(landing, travel);
        // Lift the fruit past the back board into the open mouth before
        // hiding it behind the closing jaw.
        piece.position.y += 0.95 * travel * (1 - travel) + 0.48 * bite;
        piece.position.x -= Math.sin(face) * bite * 0.55;
        piece.position.z -= Math.cos(face) * bite * 0.55;
        const bounce = clamp((elapsed - meal.flight) / 0.21, 0, 1);
        if (!reduced) piece.position.y += 0.073 * Math.sin(Math.PI * bounce);
        piece.scale.setScalar(
          lerp(0.057, 0.17, travel) * (1 - smoothstep(bite, 0.55, 1)),
        );
        piece.rotation.set(
          0.21 + (reduced ? 0 : 5.9 * (1 - travel)),
          i * 2.4,
          0.35 * (i - 1),
        );
      }
    }
  };
}
