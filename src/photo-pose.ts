import * as T from "three";
import { classicHand, classicShirt } from "./classic-hands";
import { trousers } from "./jacket";
import { group, bake } from "./shapes";

const { smoothstep: ease, lerp } = T.MathUtils;

// The camera looks down past the collar. Local +Y points up the shirt,
// +Z faces out from the chest and +X is the wearer's left.
export function photoPose(eye: T.Group, scene: T.Group, photo: T.Group) {
  const chest = group(eye, 16, -8, -107);
  const tilt = 1.036;
  chest.rotation.set(-tilt, 0, Math.PI);
  const jeans = group(chest, -46);
  trousers(jeans);
  bake(jeans);
  chest.add(classicShirt);
  classicShirt.scale.setScalar(250);

  // The left palm and print travel together until the fingers let go.
  const card = group(scene);
  const pinch = group(card, -43.5, -16, 0);
  const left = classicHand(pinch, "PhotoGrip");
  left.scale.setScalar(206);
  card.scale.setScalar(0.49);
  const pocket = new T.Vector3();
  const palm = group(scene);
  const right = classicHand(palm, "TearGrip");
  right.scale.setScalar(107);
  const tear = group(palm);
  const water = new T.Mesh(
    new T.SphereGeometry(1, 10, 7),
    new T.MeshStandardMaterial({
      color: 0xb9e8ff,
      transparent: true,
      opacity: 0.62,
      roughness: 0.16,
    }),
  );
  water.scale.set(0.85, 0.51, 0.65);
  const glint = new T.Mesh(
    new T.SphereGeometry(0.21, 6, 4),
    new T.MeshBasicMaterial({ color: 0xffffff }),
  );
  glint.position.set(-0.31, 0.27, 0.39);
  tear.add(water, glint);

  return (t: number, size: number, hp: number, reduced: boolean) => {
    // Brush the wet lower lid outwards and let the wrist turn away.
    const reach = ease(t, 0.42, 1.06);
    const wipe = ease(t, 1.02, 1.49);
    const away = ease(t, 1.5, 1.93);
    const bend = Math.sin(Math.PI * wipe);
    palm.visible = t > 0.42 && t < 1.92;
    palm.position.set(
      42 - 32 * reach + 9 * wipe + 32 * away,
      -78 + 77 * reach - 3 * wipe - 79 * away,
      4 + 42 * reach - 14 * wipe - 27 * away,
    );
    palm.rotation.set(
      -0.18 + 0.12 * wipe,
      -0.88 + 0.33 * reach - 0.26 * wipe,
      0.51 + 0.4 * reach - 0.29 * wipe,
      "ZXY",
    );
    right.pose(hp, bend);
    tear.visible = t > 1.19;
    tear.position.set(
      0.49 - 0.14 * bend,
      0.2 + 0.33 * bend,
      (hp < 20 ? -1.65 : hp < 60 ? -0.43 : 0.15) - 2.7 * bend,
    );
    tear.scale.setScalar(1.48 * ease(t, 1.19, 1.36));

    const settle = ease(t, 0, 0.56);
    const lower = ease(t, 0.51, 1.23);
    const align = ease(t, 1.59, 2.39);
    const tip = ease(t, 2.08, 2.54);
    const insert = ease(t, 2.63, 3.04);
    const open = ease(t, 2.52, 2.715);
    const withdraw = ease(t, 2.58, 3.035);
    const still = 1 - align;
    const tremor = reduced ? 0 : 0.13 * Math.sin(t * 15) * settle * still;

    // Hold the print at a constant size. Bring the card to the eye, then
    // extend the arm a little as the right hand comes up.
    const distance = lerp(49 / Math.max(0.54, size), 59, settle) + 10 * lower;
    card.position.set(
      -2 * settle - 13 * lower + tremor,
      3 * (1 - settle) - 12 * lower,
      100 - distance,
    );

    // Guide the leading edge under the lip. The lower edge stays angled
    // away from the shirt so the fingers can slide free behind the print.
    const angle = 0.25 * (1 - ease(t, 2.6, 2.95));
    pocket.set(
      36,
      16.5 - 35 * insert,
      13 * (1 - tip) + 16 * Math.sin(angle) + 1.12 * (1 - insert),
    );
    pocket
      .applyQuaternion(chest.quaternion)
      .add(chest.position)
      .add(eye.parent!.position);
    card.position.lerp(pocket, align);
    card.rotation.set(
      -0.11 * lower * still - (0.23 + (tilt + angle - 0.23) * tip) * align,
      0.1 * lower * still,
      (0.052 + 0.04 * settle + 0.08 * lower + tremor * 0.012) * still,
    );
    photo.visible = t < 3.05;
    photo.scale.copy(card.scale);
    photo.position.copy(card.position);
    photo.quaternion.copy(card.quaternion);

    pinch.visible = t < 3.12;
    pinch.position.set(
      -42 - 43 * withdraw,
      -19 - 159 * withdraw,
      10 * ease(t, 2.77, 2.98),
    );
    pinch.rotation.z = 0.32 - 0.15 * withdraw;
    left.pose(hp, open);
  };
}
