import { classicHand, pullTrigger } from "./classic-hands";
import { makeRevolver, showRounds } from "./revolver";
import { armory } from "./holiday";
import * as T from "three";
import { group } from "./shapes";
import { makeGrip } from "./grip";
import { chargedBarrel, healingBottle } from "./rewards";
import { clamp, feedingTiming, reloadTime, type Game } from "./sim";

export function revolver(cam: T.Camera) {
  const arm = group(cam);
  const { pistol, cylinder, cartridges, yoke, trigger } = makeRevolver(arm);
  const switchGun = armory(arm);
  const grip = group(arm);
  const updateGrip = makeGrip(grip);
  const painted = classicHand(arm, "right");
  const charge = chargedBarrel(pistol, cylinder);
  const drink = healingBottle(cam);
  let lowered = 0;
  function pose(
    g: Game,
    t: number,
    dt: number,
    kick: number,
    reduced: boolean,
  ) {
    const { p, slots } = g;
    arm.visible = g.drawTime >= 0;
    const gun = g.night?.gun ?? 0;
    switchGun(gun);
    pistol.visible = !gun;
    grip.position.y = pistol.visible ? -0.024 : 0;
    painted.visible = !g.night && p.hp >= 80 && painted.children.length > 0;
    grip.visible = !painted.visible;
    // Use the shot clock so returning the finger never depends on frame rate.
    const age = 0.31 - p.cd;
    const pull =
      pistol.visible && (!g.night || g.night.lastGun === 0)
        ? T.MathUtils.smoothstep(age, -0.02, 0.035) *
          (1 - T.MathUtils.smoothstep(age, 0.085, 0.23))
        : 0;
    trigger.rotation.x = -0.49 * pull;
    if (grip.visible) updateGrip(p.hp, pull);
    else pullTrigger(pull);
    const reload = 1 - p.reload / reloadTime;
    if (pistol.visible) {
      // Seat the missing rounds while the drum is swung out. The firing
      // cooldown and actual ammo count remain on the simulation clock.
      const fill = p.reload ? clamp((reload - 0.38) / 0.31, 0, 1) : 0;
      const rounds = p.ammo + Math.round((6 - p.ammo) * fill);
      showRounds(cartridges, rounds);
      charge(slots.power, rounds, t, reduced);
    }
    drink(slots.result, p.hp, reduced);
    // Keep the reels in view, but immediately raise the gun when firing.
    const goal = Number(slots.focused(p) && p.cd < 0.1);
    lowered = reduced
      ? goal
      : lowered + (goal - lowered) * (1 - Math.exp(-dt * (goal ? 12 : 19)));
    const load = Math.sin(reload * Math.PI);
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
      ((6 - p.ammo - clamp(p.cd / 0.15, 0, 1)) * Math.PI) / 3 + load * 2;
    cylinder.position.x = -0.136 * clamp(load * 2 - 0.48, 0, 1);
    yoke.visible = cylinder.position.x < 0;
    yoke.scale.x = -cylinder.position.x;
  }
  return {
    arm,
    pose,
    reset() {
      lowered = 0;
    },
  };
}
