import { classicHand } from "./classic-hands";
import * as T from "three";
import { bottlePose, makeGrip } from "./grip";
import { chambers, showRounds } from "./revolver";
import { bake, box, cyl, group } from "./shapes";
import { slotRules, type HogSlots } from "./slots";

const smooth = (x: number) => T.MathUtils.smoothstep(x, 0, 1);
const mix = T.MathUtils.lerp;

// Pivot about the bottle's lip. Pausing, healing and replaying use the same
// simulation clock as the slot machine and never schedule browser timers.
export function healingBottle(camera: T.Camera) {
  const drink = group(camera),
    left = group(drink, 0, -0.099, -0.035);
  left.scale.x = -1;
  drink.name = "Drink";
  const restore = makeGrip(left, bottlePose);
  const painted = classicHand(drink, "BottleGrip");
  painted.scale.x = -1;
  painted.rotation.y = -0.44;
  painted.position.set(0, -0.054, -0.054).applyQuaternion(painted.quaternion);
  const jar = group(drink);
  const ring = (y: number, r: number, h: number, c: number) =>
    cyl(jar, c, 0, y, 0, r, h);
  // Ruby tonic in a faceted pharmacy bottle. The pale edges stay visible
  // as the red liquid recedes and the player sees the base of the bottle.
  ring(-0.152, 0.061, 0.215, 0x53898b);
  ring(-0.265, 0.063, 0.017, 0x163746);
  ring(-0.257, 0.064, 0.008, 0xbcecd7);
  ring(-0.271, 0.048, 0.009, 0x42737a);
  ring(-0.046, 0.058, 0.022, 0x95d2c2);
  ring(-0.032, 0.046, 0.017, 0x58a399);
  ring(-0.022, 0.03, 0.032, 0x357778);
  ring(-0.015, 0.031, 0.011, 0xe39c30);
  ring(-0.006, 0.035, 0.01, 0xffd66e);
  ring(0, 0.036, 0.006, 0xd4ffec);
  ring(0.003, 0.026, 0.004, 0x143232);
  const tonic = new T.Mesh(
    new T.CylinderGeometry(0.062, 0.062, 1, 12),
    new T.MeshBasicMaterial({ color: 0xe32a3a }),
  );
  drink.add(tonic);
  tonic.name = "Tonic";
  const stopper = group(drink);
  cyl(stopper, 0xb5662d, 0, 0.013, 0, 0.024, 0.021);
  cyl(stopper, 0xf5c371, 0, 0.024, 0, 0.025, 0.004);
  cyl(stopper, 0x8e2918, 0, 0.016, 0, 0.025, 0.006);
  bake(stopper).name = "Cork";
  const face = group(jar, 0, -0.1, 0);
  face.rotation.y = 0.4;
  box(face, 0x76161a, 0, 0, 0.055, 0.092, 0.088, 0.015);
  box(face, 0xffe6aa, 0, 0, 0.063, 0.087, 0.08, 0.008);
  box(face, 0xfff5dc, 0, 0, 0.067, 0.077, 0.074, 0.005);
  box(face, 0xe32027, 0, 0, 0.071, 0.055, 0.019, 0.004);
  box(face, 0xe32027, 0, 0, 0.071, 0.019, 0.056, 0.004);
  box(face, 0xff8368, -0.006, 0.019, 0.074, 0.005, 0.014, 0.002);
  for (const a of [-0.61, 1.3, 2.1, 3.54]) {
    const shine = group(jar);
    shine.rotation.y = a;
    box(shine, 0xfeffe8, 0, -0.082, 0.062, 0.007, 0.051, 0.003);
    box(shine, 0x9fe5dc, 0.003, -0.12, 0.062, 0.005, 0.013, 0.003);
  }
  bake(jar).name = "Medicine";
  const sparks = group(camera);
  sparks.name = "Healing";
  const flecks: T.Group[] = [];
  const mint = new T.MeshBasicMaterial({ color: 0xb6ffe0 });
  for (let i = 0; i < 4; i++) {
    const cross = group(sparks);
    box(cross, 0xffffff, 0, 0, 0, 0.018, 0.006, 0.003);
    box(cross, 0xffffff, 0, 0, 0, 0.006, 0.018, 0.003);
    bake(cross, mint);
    flecks.push(cross);
  }

  return (
    win: HogSlots["result"],
    hp: number,
    reduced: boolean,
    classic: boolean,
  ) => {
    const age = win?.type === "heal" ? slotRules.hold - win.left : -1;
    drink.visible = age >= 0 && age < 1.65;
    sparks.visible = drink.visible && age > 0.68 && age < 1.47;
    if (!drink.visible) return;
    painted.visible = classic && painted.children.length > 0;
    left.visible = !painted.visible;
    if (left.visible) restore(hp);
    const up = smooth(age / 0.31) * (1 - smooth((age - 1.28) / 0.37));
    const tip = smooth((age - 0.37) / 0.38) * (1 - smooth((age - 1.13) / 0.37));
    const gulp =
      smooth((age - 0.72) / 0.115) -
      smooth((age - 0.84) / 0.12) +
      smooth((age - 0.99) / 0.115) -
      smooth((age - 1.11) / 0.11);
    const bounce = reduced ? 0 : gulp;
    if (painted.visible) painted.pose(hp, bounce);
    drink.position.set(
      mix(-0.27, -0.026, tip),
      mix(-0.56, -0.014, up) - 0.151 * tip + 0.006 * bounce,
      mix(-0.49, -0.202, tip),
    );
    drink.rotation.set(
      0.16 + tip * 1.68 + 0.13 * bounce,
      0.19 + 0.65 * tip,
      -0.14 + 0.14 * tip,
      "YXZ",
    );
    const pop = Math.max(0, age - 0.28);
    stopper.visible = pop < 0.19;
    stopper.position.set(-pop * 0.48, pop * 1.56 - pop * pop * 3.3, 0);
    stopper.rotation.z = pop * 8;
    const fill =
      1 -
      0.49 * smooth((age - 0.68) / 0.16) -
      0.51 * smooth((age - 0.93) / 0.2);
    tonic.visible = fill > 0.001;
    tonic.scale.y = 0.214 * fill;
    tonic.position.y = -0.259 + 0.107 * fill;
    if (sparks.visible)
      flecks.forEach((s, i) => {
        const u = (age - 0.68 - i * 0.082) / 0.54;
        s.visible = u > 0 && u < 1;
        if (!s.visible) return;
        s.position.set(
          -0.21 - 0.05 * i + (reduced ? 0 : 0.017 * Math.sin(u * 4 + i)),
          -0.144 - (i % 2) * 0.036 + (reduced ? 0 : 0.132 * u),
          -0.404,
        );
        s.scale.setScalar(Math.sin(Math.PI * u) * (0.83 + 0.24 * (i % 2)));
      });
  };
}

// Drive the six chamber lights and arcs independently of the left hand.
export function chargedBarrel(gun: T.Group, cylinder: T.Group) {
  // Blue porcelain inlays, a copper conductor, charged cartridge heads and
  // two writhing arcs from the hammer to the muzzle, attached to the gun.
  const plates = group(gun),
    caps = group(cylinder);
  const aqua = 0x70f6ff,
    blue = 0x0979fd,
    white = 0xe0ffff;
  box(plates, blue, 0, 0.054, -0.171, 0.051, 0.016, 0.298);
  box(plates, aqua, 0, 0.062, -0.171, 0.019, 0.004, 0.298);
  for (const x of [-1, 1]) {
    box(plates, blue, x * 0.045, 0.026, -0.234, 0.005, 0.023, 0.209);
    box(plates, aqua, x * 0.048, 0.026, -0.234, 0.002, 0.006, 0.208);
    for (let i = 0; i < 3; i++) {
      const z = -0.181 - i * 0.024;
      box(plates, aqua, x * 0.045, 0.002, z, 0.003, 0.022, 0.009).rotation.x =
        0.44;
    }
  }
  for (const z of [-0.32, -0.302, -0.146]) {
    box(plates, aqua, 0, 0.008, z, 0.09, 0.093, 0.008);
    box(plates, white, 0, 0.057, z, 0.058, 0.008, 0.008);
  }
  box(plates, white, 0, 0.079, -0.317, 0.017, 0.016, 0.035);
  for (const { x, y } of chambers)
    cyl(caps, aqua, x * 0.001, y * 0.001, 0.078, 0.012, 0.007).rotation.x =
      Math.PI / 2;
  const neon = new T.MeshBasicMaterial({ vertexColors: true });
  bake(plates, neon).name = "Charged";
  const heads = bake(caps, neon);
  heads.name = "Charged chambers";
  const geo = new T.BufferGeometry(),
    xyz: number[] = [],
    rgb: number[] = [],
    idx: number[] = [];
  const count = 11;
  // Each pair of edges has a white hot core and a blue rim.
  for (let k = 0; k < 2; k++)
    for (let i = 0; i <= count; i++) {
      const start = xyz.length / 3;
      for (let j = 0; j < 4; j++) {
        xyz.push(0, 0, 0);
        if (j === 0 || j === 3) rgb.push(0.006, 0.15, 1);
        else rgb.push(0.71, 1, 1);
        const n = start + j;
        if (i && j < 3) idx.push(n - 4, n - 3, n, n - 3, n + 1, n);
      }
    }
  const attr = new T.Float32BufferAttribute(xyz, 3);
  geo.setAttribute("position", attr);
  geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  geo.setIndex(idx);
  const arcs = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  arcs.name = "Lightning";
  arcs.frustumCulled = false;
  gun.add(arcs);
  let frame = -1;
  function lightUp(t: number, lowMotion: boolean, overload: boolean) {
    const sample = lowMotion ? 0 : Math.floor(t * 13);
    const key = sample * 2 + Number(overload);
    if (frame === key) return;
    frame = key;
    for (let k = 0; k < 2; k++)
      for (let i = 0; i <= count; i++) {
        const u = i / count,
          arch = Math.sin(Math.PI * u),
          wave = Math.sin(i * 31.1 + sample * 1.77 + k * 4.54);
        const x = k
          ? -0.034 - arch * (0.058 + 0.017 * wave)
          : -0.011 + arch * 0.019 * Math.cos(i * 6.79 + sample);
        const y = k
          ? 0.026 + arch * (0.006 + 0.027 * Math.sin(i * 2.39 + sample * 0.92))
          : 0.069 + arch * (0.016 + 0.019 * wave + (i % 2 ? 0.02 : 0));
        for (let j = 0; j < 4; j++) {
          const w =
            (j === 0 ? -1 : j === 1 ? -0.3 : j === 2 ? 0.3 : 1) *
            (overload ? 0.008 : 0.0055) *
            (1 - 0.32 * u);
          attr.setXYZ(
            (k * (count + 1) + i) * 4 + j,
            x,
            y + w,
            0.007 - u * 0.329,
          );
        }
      }
    attr.needsUpdate = true;
  }

  return (power: number, ammo: number, t: number, reduced: boolean) => {
    plates.visible = caps.visible = arcs.visible = power > 0;
    if (power <= 0) return;
    // Two soft pulses in the last two seconds, tied to the gameplay clock.
    const tail = Math.min(2, power);
    const dip = reduced ? 0 : Math.sin(Math.PI * tail) ** 2;
    neon.color.setScalar(1 - 0.55 * dip);
    arcs.material.color.setScalar(1 - 0.42 * dip);
    showRounds(heads, ammo);
    lightUp(t, reduced, !reduced && power > slotRules.boost - 0.33);
  };
}
