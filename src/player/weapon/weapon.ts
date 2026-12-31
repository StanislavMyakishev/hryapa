import { clamp } from "../../shared/math";
import { feedingTiming } from "../../farm/intro/feeding";
import { makeLoader } from "./reload-view";
import { handCannon } from "./minigun";
import { skyRules } from "../../farm/hog-spin/sky-spin";
import { classicHand } from "../classic-hands";
import { makeRevolver, showRounds } from "./revolver";
import { armory } from "../../farm/winter/holiday";
import * as T from "three";
import { group } from "../../render/shapes";
import { healingBottle } from "../../farm/hog-spin/rewards";
import { nutcrackerReload } from "./reload";

import type { Game } from "../../farm/sim";

export function revolver(cam: T.Camera) {
  const arm = group(cam);
  const { pistol, cylinder, cartridges, yoke, trigger } = makeRevolver(arm);
  const switchGun = armory(arm);
  const hand = classicHand(arm, "WristR");
  const drink = healingBottle(cam);
  let loader: ReturnType<typeof makeLoader> | undefined;
  let lowered = 0;
  let cannon: ReturnType<typeof handCannon> | undefined;
  function pose(
    g: Game,
    t: number,
    dt: number,
    kick: number,
    reduced: boolean,
  ) {
    const { p, slots } = g;
    const rapid = slots?.prize === "minigun";
    if (rapid) cannon ??= handCannon(arm, cam);
    cannon?.(g, reduced);
    arm.visible = g.drawTime >= 0 && !slots?.burst;
    const gun = g.hand.carry.visibleGun(g);
    const thrown =
      gun >= 4 &&
      g.hand.mount.active(g) &&
      g.night?.lastGun === gun &&
      p.cd > (gun === 4 ? 0.36 : 0.25);
    switchGun(thrown ? 0 : gun);
    pistol.visible = !gun && !rapid;
    // Use the shot clock so returning the finger never depends on frame rate.
    const age = 0.31 - p.cd;
    const pull =
      pistol.visible && (!g.night || g.night.lastGun === 0)
        ? T.MathUtils.smoothstep(age, -0.02, 0.035) *
          (1 - T.MathUtils.smoothstep(age, 0.085, 0.23))
        : 0;
    trigger.rotation.x = -0.49 * pull;
    hand.pose(p.hp, rapid || gun ? 1 : pull);
    if (pistol.visible) showRounds(cartridges, p.ammo);
    drink(slots?.result ?? null, p.hp, reduced);
    // Keep the reels in view, but immediately raise the gun when firing.
    const goal = Number(!!slots?.focused(p) && p.cd < 0.1);
    lowered = reduced
      ? goal
      : lowered + (goal - lowered) * (1 - Math.exp(-dt * (goal ? 12 : 19)));
    const loading = g.loading;
    const load = loading
      ? T.MathUtils.smoothstep(loading.elapsed, 0, 0.32) *
        T.MathUtils.smoothstep(loading.remaining, 0, 0.25)
      : gun === 2
        ? Math.sin((p.reload / nutcrackerReload) * Math.PI)
        : 0;
    arm.position.set(
      0.275 - load * 0.045 + lowered * 0.052,
      -0.174 -
        load * (gun ? 0.12 : 0.01) -
        lowered * 0.085 +
        (reduced ? 0 : Math.sin(t * 3) * 0.004),
      -0.635 + kick * 0.069 + load * 0.05,
    );
    arm.rotation.set(
      0.065 + kick * 0.32 + load * (gun ? 0.48 : 0.17) - lowered * 0.12,
      0.222 + load * (gun ? 0.28 : -0.21),
      -0.035 + load * (gun ? 0.86 : 0.54) - kick * 0.077,
    );
    if (loading) {
      const flick = reduced
        ? 0
        : Math.sin(Math.PI * clamp((loading.elapsed - 0.19) / 0.28, 0, 1));
      arm.position.y -= (0.03 - 0.018 * flick) * load;
      arm.position.z += 0.041 * load;
      // Tip the whole grip, including the loader, about 18 degrees below
      // level while seating rounds. The ejection adds one short wrist dip.
      arm.rotation.x -= (0.55 + 0.135 * flick) * load;
      arm.rotation.y -= 0.087 * load;
      arm.rotation.z -= (0.41 - 0.12 * flick) * load;
    }
    if (arm.visible && g.drawTime < feedingTiming.draw && !reduced) {
      const down =
        1 - T.MathUtils.smoothstep(g.drawTime, 0, feedingTiming.draw);
      arm.position.y -= 0.62 * down;
      arm.position.x += 0.1 * down;
      arm.rotation.x -= 0.91 * down;
      arm.rotation.z += 0.36 * down;
    }
    if (gun === 1)
      arm.rotation.x -= Math.sin(Math.PI * clamp(p.cd / 0.47, 0, 1)) * 1.36;
    if (gun >= 4)
      arm.rotation.x +=
        Math.sin(Math.PI * clamp(p.cd / (gun === 4 ? 1.23 : 0.86), 0, 1)) *
        0.68;
    cylinder.rotation.z =
      ((6 - p.ammo - clamp(p.cd / 0.15, 0, 1)) * Math.PI) / 3;
    cylinder.position.x = 0;
    if (loading) loader ??= makeLoader(pistol);
    loader?.(g, cylinder, reduced);
    if (rapid) {
      const raise = reduced
        ? 0
        : T.MathUtils.smoothstep(
            slots.remaining,
            skyRules.minigun - 0.26,
            skyRules.minigun,
          );
      const recoil =
        reduced || p.cd <= 0 || p.cd > skyRules.shot ? 0 : p.cd / skyRules.shot;
      arm.position.set(0.309, -0.216 - 0.45 * raise, -0.635 + 0.026 * recoil);
      arm.rotation.set(0.085 - 0.42 * raise + 0.021 * recoil, 0.105, 0.018);
    }
    yoke.visible = cylinder.position.x < 0;
    yoke.scale.x = -cylinder.position.x;
  }
  return {
    arm,
    pistol,
    pose,
    reset() {
      lowered = 0;
    },
  };
}
