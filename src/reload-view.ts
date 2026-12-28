import * as T from "three";
import { loadingHand } from "./classic-hands";
import { makeGrip, type HandPose } from "./grip";
import { reloadTiming } from "./reload";
import { chambers } from "./revolver";
import { bake, cyl, group, orb } from "./shapes";
import type { Game } from "./sim";

const { smoothstep: ease } = T.MathUtils;
const sector = Math.PI / 3;

// Damaged skin, exposed tendons and bone follow the same pinch and press.
// Mirror the common hand rig and bring the thumb up under the cartridge.
const cartridgeGrip: HandPose = {
  fingers: [
    [
      [40, -91, 128],
      [52, -77, 23],
      [30, -55, -33],
      [-14, -47, -58],
      [-55, -56, -63],
    ],
    [
      [48, -109, 132],
      [55, -103, 20],
      [23, -87, -27],
      [-14, -89, 1],
      [-12, -97, 44],
    ],
    [
      [45, -125, 137],
      [55, -132, 30],
      [28, -121, -14],
      [-7, -127, 10],
      [2, -133, 49],
    ],
    [
      [32, -141, 144],
      [46, -164, 54],
      [24, -152, 15],
      [-1, -155, 35],
      [6, -158, 65],
    ],
    [
      [6, -103, 139],
      [-34, -91, 91],
      [-57, -99, 47],
      [-65, -109, -21],
      [-55, -112, -69],
    ],
  ],
  flex(i, v) {
    const tip = ease(-v.z, 0, 60);
    if (i === 0) v.y -= 24 * tip;
    if (i === 4) {
      v.x += 16 * tip;
      v.y -= 8 * tip;
    }
  },
};

// Local +Z points toward the player. The origin is the primer at the rear.
function brass(live: boolean) {
  const part = new T.Group();
  const band = (z: number, radius: number, length: number, color: number) => {
    cyl(part, color, 0, 0, z, radius, length).rotation.x = Math.PI / 2;
  };
  band(-0.034, 0.015, 0.06, 0xe7a244);
  band(-0.057, 0.0154, 0.004, 0xffd77e);
  band(-0.009, 0.0152, 0.004, 0x895326);
  band(-0.004, 0.017, 0.007, 0xffcb70);
  band(0, 0.008, 0.002, 0x854328);
  band(0.001, 0.005, 0.002, live ? 0xefe1ab : 0x372322);
  if (live) orb(part, 0xc36a39, 0, 0, -0.063, 0.014, 0.014, 0.024);
  else band(-0.064, 0.012, 0.002, 0x2d1f19);
  return bake(part);
}

export function makeLoader(pistol: T.Group) {
  const root = group(pistol);
  root.name = "Reload";
  const spent = brass(false);
  const cases = chambers.map(() => {
    const shell = spent.clone();
    shell.name = "Spent case";
    root.add(shell);
    return shell;
  });
  const reach = group(root);
  const round = brass(true);
  round.name = "Fresh round";
  reach.add(round);
  const palm = group(reach, 0, 0, 0.032);
  const fallback = group(palm, -0.055, 0.084, 0.059);
  fallback.scale.x = -1;
  const fingers = makeGrip(fallback, cartridgeGrip);
  let painted: T.Object3D | undefined;

  return (g: Game, drum: T.Group, reduced: boolean) => {
    const load = g.loading;
    root.visible = !!load;
    if (!load) return;
    const { elapsed, remaining, stroke, initial, closing } = load;
    const open = ease(elapsed, 0.1, 0.29) * ease(remaining, 0.07, 0.232);
    drum.position.x = -0.166 * open;

    // Present the next empty hole at nine o'clock. Each click replaces the
    // loose round with the seated mesh before the drum indexes one chamber.
    const index = g.p.ammo > initial ? 1 - ease(stroke, 0.025, 0.165) : 0;
    drum.rotation.z += (open + index) * sector;
    for (let i = 0; i < cases.length; i++) {
      const age = elapsed - 0.285 - (i - initial) * 0.016;
      const shell = cases[i];
      shell.visible = !reduced && i >= initial && age >= 0 && age < 0.38;
      if (!shell.visible) continue;
      const drop = Math.max(0, age - 0.064);
      const a = (i + 3 - initial) * sector;
      shell.position.set(
        drum.position.x + Math.cos(a) * 0.05 - drop * (0.32 + i * 0.11),
        drum.position.y + Math.sin(a) * 0.05 + drop * (0.58 - 9 * drop),
        0.071 + 0.097 * ease(age, 0, 0.074) + drop * 0.24,
      );
      shell.rotation.set(drop * (9 + i * 2), -drop * 8, 0);
    }

    // Withdraw empty, pick up a single cartridge below the frame, then
    // align its tip before driving it straight into the exposed chamber.
    const inserted = g.p.ammo > initial;
    const returning = inserted && stroke < 0.18;
    const u = returning
      ? 1 - ease(stroke, 0.025, 0.18)
      : closing
        ? 0
        : ease(stroke, inserted ? 0.18 : 0.055, 0.306);
    // A healing sip occupies the left hand. Keep indexing the drum.
    reach.visible = u > 0 && g.slots.result?.type !== "heal";
    if (!reach.visible) return;
    const slide = returning
      ? ease(stroke, 0, 0.095)
      : 1 - ease(stroke, 0.31, reloadTiming.insert);
    const low = 1 - u;
    round.visible = !returning;
    reach.position.set(
      drum.position.x - 0.05 - 0.29 * low,
      drum.position.y - 0.204 * low * low,
      0.071 + slide * 0.104 + 0.018 * low,
    );
    reach.rotation.set(0.18 * low, -0.91 * low, -0.12 * low);
    if (!painted && g.p.hp >= 80) {
      painted = loadingHand();
      if (painted) palm.add(painted);
    }
    const scanned = !!painted && g.p.hp >= 80;
    if (painted) painted.visible = scanned;
    fallback.visible = !scanned;
    // Release the rim as the cartridge slides in. Follow through with the
    // index pad, then pull the open grip clear before the next insertion.
    const press = returning ? 1 - ease(stroke, 0.04, 0.18) : 1 - slide;
    if (scanned) {
      palm.rotation.set(
        -0.35 + 0.12 * press,
        2.38 + 0.22 * press,
        -0.85 - 0.15 * press,
        "ZXY",
      );
      palm.position.set(
        -0.004 - 0.02 * press,
        0.001 - 0.013 * press,
        -0.003 + 0.015 * press,
      );
    } else {
      palm.rotation.set(-0.26, -0.1, -0.38);
      palm.position.set(0, 0, 0.006 + 0.014 * press);
      fingers(g.p.hp, press);
    }
  };
}
