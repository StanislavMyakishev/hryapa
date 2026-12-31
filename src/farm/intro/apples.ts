import * as T from "three";
import { feedingTiming } from "./feeding";
import { pickup } from "./apple-placement";
import { meal, places, type DayOne } from "./day-one";
import { classicHand } from "../../player/classic-hands";
import { farmHandPart } from "../../player/farm-hands";
import {
  bake,
  baseMaterial,
  box,
  cyl,
  group,
  shape,
} from "../../render/shapes";
import { appleStand, dayTrough } from "../yard";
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

function basketApple(root: T.Group, i: number) {
  return apple(root, i, (i - 1) * 0.15, 0.03, 0.078);
}

function basket(full = true) {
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
  if (full) places.forEach((_, i) => basketApple(g, i));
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

// The basket and wrist share the foreground camera. At full reach the fruit
// has the same screen position and size as its first frame in the trough.
function feedingHand(cam: T.PerspectiveCamera, load: T.Group) {
  const grip = group(cam);
  grip.name = "Apple grip";
  grip.visible = false;
  const hand = farmHandPart("AppleReach");
  const sleeve = farmHandPart("BenchFlannel");
  sleeve.position.set(0, 0.012, 0);
  hand.add(sleeve);
  grip.add(hand);
  const skin = hand.getObjectByName("HandAppleReach") as T.Mesh;
  const nails = hand.getObjectByName("NailsAppleReach") as T.Mesh;
  const tip = new T.Vector3(-0.071, -0.252, 0.01);
  const palm = new T.Vector3(0, -0.134, 0.077);
  function pose(close: number, reach: number, roll: number) {
    hand.position.lerpVectors(tip, palm, reach);
    hand.rotation.set(
      -0.18 - reach * 0.05,
      -0.24 - reach * 1.14,
      -0.95 + roll,
      "ZYX",
    );
    hand.position.applyQuaternion(hand.quaternion);
    skin.morphTargetInfluences![0] = nails.morphTargetInfluences![0] = close;
  }
  // Keep the apples separate so grabbing the middle one leaves a gap.
  const glow = baseMaterial.clone();
  glow.emissive.setHex(0x932700);
  const gold = new T.MeshBasicMaterial({ color: 0xffdc77, side: T.BackSide });
  const contents = places.map((_, i) => {
    const piece = basketApple(load, i);
    piece.name = "Basket apple " + i;
    const mesh = bake(piece);
    const held = piece.clone();
    held.position.set(0, 0, 0);
    grip.add(held);
    const rim = new T.Mesh(fruit, gold);
    rim.name = "Apple highlight " + i;
    rim.scale.setScalar(1.09);
    piece.add(rim);
    return { piece, mesh, held, rim };
  });
  const idle = new T.Vector3();
  const target = new T.Vector3(),
    start = new T.Vector3();
  const inverse = new T.Quaternion();
  const { smoothstep, lerp } = T.MathUtils;
  return (day: DayOne | undefined) => {
    const placement = day?.placement;
    const drag = placement?.grip;
    grip.visible = !!placement?.active;
    const hover = placement?.hovered ?? -1;
    const reach = smoothstep(drag?.age ?? 0, 0, pickup.reach);
    const retract = smoothstep(drag?.withdraw ?? 0, 0, pickup.withdraw);
    const back = drag?.returning ? smoothstep(retract, 0, 0.52) : 0;
    const leave = drag?.returning ? smoothstep(retract, 0.52, 1) : retract;
    for (let i = 0; i < contents.length; i++) {
      const { piece, held, mesh, rim } = contents[i];
      held.visible =
        drag?.index === i && reach === 1 && !drag.placed && back < 1;
      piece.visible =
        !held.visible && !placement?.apples.some((a) => a.index === i);
      rim.visible = i === hover;
      mesh.material = rim.visible ? glow : baseMaterial;
    }
    if (!placement?.active) return;

    // The fingertips follow the pointer. Keep the palm closer to the camera
    // and off to the left so the highlighted apple stays visible.
    const depthAtRest = 0.5;
    const height =
      2 * depthAtRest * Math.tan(T.MathUtils.degToRad(cam.fov / 2));
    const x = drag && !drag.withdraw ? drag.startX : placement.handX;
    const y = drag && !drag.withdraw ? drag.startY : placement.handY;
    idle.set(x * height, (0.5 - y) * height, -depthAtRest);
    const roll = 0.59 * (1 - smoothstep(y, 0.38, 0.75));
    if (!drag) {
      grip.position.copy(idle);
      grip.scale.setScalar(0.68);
      pose(0, 0, roll);
      return;
    }
    const lift = smoothstep(drag.age, pickup.reach, pickup.reach + pickup.lift);
    const piece = contents[drag.index].piece;
    start
      .copy(piece.position)
      .multiply(load.scale)
      .applyQuaternion(load.quaternion)
      .add(load.position);
    target
      .set(dayTrough.x + drag.x, 1.12, dayTrough.z)
      .sub(cam.position)
      .applyQuaternion(inverse.copy(cam.quaternion).invert());
    const depth = Math.max(0.35, -target.z);
    const scale = 0.67 / depth;
    target.multiplyScalar(scale);
    const stretch = lift * (1 - back);
    const aim = smoothstep(drag.forward, 0, pickup.overRail);
    const forward = stretch * aim;
    grip.position.copy(start);
    grip.position.x += (0.13 * drag.x - 0.36) * stretch;
    grip.position.y += 0.16 * stretch;
    grip.position.z += 0.09 * stretch;
    grip.position.lerp(target, forward);
    grip.position.y += 0.045 * Math.sin(stretch * Math.PI);
    const free = 1 - reach + leave;
    if (drag.placed && placement.apples.length === contents.length)
      idle.set(-0.15, -0.62, -0.45);
    grip.position.lerp(idle, free);
    grip.scale.setScalar(
      lerp(lerp(0.8, (0.15 / piece.scale.x) * scale, forward), 0.68, free),
    );
    const close = smoothstep(
      drag.age,
      pickup.reach - 0.035,
      pickup.reach + 0.07,
    );
    const release = drag.placed
      ? smoothstep(retract, 0, 0.38)
      : smoothstep(leave, 0, 0.55);
    pose(close * (1 - release), 1 - free, roll * free);
  };
}

export function carryApples(cam: T.PerspectiveCamera) {
  const load = group(cam);
  load.name = "Apple basket";
  load.scale.setScalar(0.8);
  load.add(basket(false));
  const hold = group(load, 0, handleY, -0.04);
  const hand = classicHand(hold, "BasketGrip");
  const left = feedingHand(cam, load);
  load.visible = false;
  return (g: Game, reduced: boolean) => {
    const f = g.feeding;
    load.visible =
      !!f &&
      !g.practice &&
      !f.day?.chores.active &&
      (f.stage === "carry" ||
        (f.stage === "wake" && f.age < feedingTiming.rise));
    if (!load.visible || !f) {
      left(undefined);
      return;
    }
    const drop = f.stage === "wake" ? f.age / feedingTiming.rise : 0;
    const lift =
      f.stage === "carry" ? T.MathUtils.smoothstep(f.age, 0, 0.36) : 1;
    const release = T.MathUtils.smoothstep(drop, 0.04, 0.48);
    const open = reduced ? 0 : Math.max(1 - lift, release);
    hand.pose(100, open);
    hand.position.set(0.03 * open, 0.094 * open, 0.043 * open);
    const placement = f.day?.placement;
    const ready = T.MathUtils.smoothstep(placement?.lift ?? 0, 0, 1);
    const sway = reduced || ready ? 0 : Math.sin(f.time * 2.8);
    const bob =
      reduced || ready
        ? 0
        : Math.sin(f.time * 9) * Math.min(1, Math.hypot(g.input.x, g.input.z));
    hold.rotation.x = 0.26;
    hold.position.x = 0.137 * ready;
    const empty = T.MathUtils.smoothstep(f.day?.elapsed ?? -1, 0, 0.6);
    const down = reduced ? 0 : 1 - lift + drop * drop + empty;
    load.position.set(
      0.279 - 0.005 * sway + 0.036 * ready,
      -0.383 + 0.008 * bob - down * 0.62 + ready * 0.118,
      -0.63 - 0.05 * ready,
    );
    load.rotation.set(
      0.055 - down * 0.44 + 0.29 * ready,
      -0.31,
      0.09 - 0.016 * sway,
    );
    left(f.day);
  };
}

export function troughApples(parent: T.Group) {
  const fruit = places.map((_, i) => {
    const piece = apple(parent, i, 0, 0, 0);
    bake(piece);
    piece.name = "Trough apple " + i;
    return piece;
  });
  const { smoothstep, lerp, clamp } = T.MathUtils;
  return (day: DayOne | undefined, reduced: boolean) => {
    for (let i = 0; i < fruit.length; i++) {
      const piece = fruit[i];
      const drop = day?.placement.apples.find((a) => a.index === i);
      piece.visible = !!drop;
      if (!drop || !day) continue;
      const { seat, age, x } = drop;
      const place = places[seat];
      const bite = smoothstep(
        day.ages[seat],
        meal.bites[0] - 0.19,
        meal.bites[0] + 0.07,
      );
      piece.visible = bite < 1;
      if (!piece.visible) continue;
      const fall = clamp(age / pickup.fall, 0, 1);
      const roll = smoothstep(age, 0.04, 0.82);
      const bounce = clamp((age - pickup.fall) / 0.2, 0, 1);
      piece.position.set(
        lerp(x, place.x, roll) - 0.55 * Math.sin(place.face) * bite,
        1.12 - 0.31 * fall * fall + 0.48 * bite,
        place.z - 0.55 * Math.cos(place.face) * bite,
      );
      if (!reduced) piece.position.y += 0.055 * Math.sin(Math.PI * bounce);
      piece.scale.setScalar(0.15 * (1 - smoothstep(bite, 0.55, 1)));
      piece.rotation.z =
        0.15 + (reduced ? 0 : ((place.x - x) * (1 - roll)) / 0.15);
    }
  };
}
