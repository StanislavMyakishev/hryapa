import { classicHand } from "../../player/classic-hands";
import * as T from "three";
import { bake, box, cyl, group } from "../../render/shapes";
import { slotRules, type HogSlots } from "./slots";

const smooth = (x: number) => T.MathUtils.smoothstep(x, 0, 1);
const mix = T.MathUtils.lerp;

// Pivot about the bottle's lip. Pausing, healing and replaying use the same
// simulation clock as the slot machine and never schedule browser timers.
export function healingBottle(camera: T.Camera) {
  const drink = group(camera);
  drink.name = "Drink";
  const hand = classicHand(drink, "BottleGrip");
  hand.rotation.y = -0.65;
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

  return (win: HogSlots["result"], hp: number, reduced: boolean) => {
    const age = win?.type === "heal" ? slotRules.hold - win.left : -1;
    drink.visible = age >= 0 && age < 1.65;
    sparks.visible = drink.visible && age > 0.68 && age < 1.47;
    if (!drink.visible) return;
    const up = smooth(age / 0.31) * (1 - smooth((age - 1.28) / 0.37));
    const tip = smooth((age - 0.37) / 0.38) * (1 - smooth((age - 1.13) / 0.37));
    const gulp =
      smooth((age - 0.72) / 0.115) -
      smooth((age - 0.84) / 0.12) +
      smooth((age - 0.99) / 0.115) -
      smooth((age - 1.11) / 0.11);
    const bounce = reduced ? 0 : gulp;
    hand.pose(hp, bounce);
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
