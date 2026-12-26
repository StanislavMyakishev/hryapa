import { classicRevolver } from "./classic-revolver";
import { armory } from "./holiday";
import * as T from "three";
import { bake, baseMaterial, box, cyl, group, ring } from "./shapes";
import { makeGrip } from "./grip";
import { chargedBarrel, healingBottle } from "./rewards";
import { clamp, reloadTime, type Game } from "./sim";

function winterRevolver(g: T.Group, cylinder: T.Group) {
  const steel = 0x282725,
    light = 0x655f59;
  box(g, 0x622c22, 0, -0.095, 0.045, 0.083, 0.19, 0.088).rotation.x = -0.37;
  box(g, steel, 0, 0.007, -0.14, 0.083, 0.087, 0.43);
  box(g, light, 0, 0.056, -0.12, 0.05, 0.01, 0.39);
  box(g, 0xff5023, 0, 0.072, -0.317, 0.014, 0.026, 0.032);
  for (let i = 0; i < 3; i++)
    cyl(
      cylinder,
      i === 1 ? light : steel,
      0,
      0,
      -0.106 + i * 0.073,
      0.08,
      i === 1 ? 0.118 : 0.041,
    ).rotation.x = Math.PI / 2;

  box(g, steel, 0, 0.065, 0.044, 0.032, 0.057, 0.058).rotation.x = 0.5;
  ring(g, steel, 0, -0.078, -0.058, 0.042, 0.006).rotation.y = Math.PI / 2;
  box(g, light, 0, -0.075, -0.041, 0.014, 0.052, 0.014).rotation.x = -0.19;
  box(g, 0xcb9250, 0, 0.057, -0.321, 0.016, 0.02, 0.037);
  for (const z of [-0.335, -0.316]) {
    box(g, 0x44332a, 0, 0.005, z, 0.089, 0.092, 0.01);
    box(g, 0xce9452, 0, 0.052, z, 0.06, 0.003, 0.009);
  }
  for (const side of [-1, 1]) {
    box(g, 0x94613c, 0.042 * side, 0.026, -0.231, 0.003, 0.006, 0.165);
    box(g, 0x746e64, 0.044 * side, -0.028, -0.227, 0.004, 0.004, 0.16);
    for (let i = 0; i < 3; i++)
      box(
        g,
        0x181615,
        0.043 * side,
        0.006,
        -0.186 - i * 0.024,
        0.004,
        0.021,
        0.01,
      ).rotation.x = 0.44;
  }
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    const x = Math.cos(angle),
      y = Math.sin(angle);
    cyl(
      cylinder,
      0x19181a,
      0.073 * x,
      0.073 * y,
      -0.032,
      0.016,
      0.045,
    ).rotation.x = Math.PI / 2;
    cyl(
      cylinder,
      0xffbc47,
      0.05 * x,
      0.05 * y,
      0.065,
      0.016,
      0.017,
    ).rotation.x = Math.PI / 2;
    cyl(
      cylinder,
      0xc68a39,
      0.05 * x,
      0.05 * y,
      0.074,
      0.013,
      0.004,
    ).rotation.x = Math.PI / 2;
    cyl(
      cylinder,
      0x5c3421,
      0.05 * x,
      0.05 * y,
      0.077,
      0.006,
      0.003,
    ).rotation.x = Math.PI / 2;
  }
  const metal = baseMaterial.clone();
  metal.metalness = 0.45;
  metal.roughness = 0.38;
  bake(g, metal);
  bake(cylinder, metal);
}

function model(arm: T.Group, name: string, build: typeof winterRevolver) {
  const root = group(arm);
  root.name = name;
  const cylinder = group(root, 0, -0.013, 0);
  cylinder.name = "Cylinder";
  build(group(root), cylinder);
  return { root, cylinder };
}

export function revolver(cam: T.Camera) {
  const arm = group(cam);
  const classic = model(arm, "Classic revolver", classicRevolver);
  const winter = model(arm, "Winter revolver", winterRevolver);
  const switchGun = armory(arm);
  const updateGrip = makeGrip(arm);
  const charge = chargedBarrel(arm);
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
    const gun = g.night?.gun ?? 0;
    switchGun(gun);
    classic.root.visible = g.edition === "classic";
    winter.root.visible = g.edition === "winter" && !gun;
    const { cylinder } = classic.root.visible ? classic : winter;
    updateGrip(p.hp);
    charge(cylinder, gun ? 0 : slots.power, p.ammo, t, reduced);
    drink(slots.result, p.hp, reduced);
    // Keep the reels in view, but immediately raise the gun when firing.
    const goal = Number(slots.focused(p) && p.cd < 0.1);
    lowered = reduced
      ? goal
      : lowered + (goal - lowered) * (1 - Math.exp(-dt * (goal ? 12 : 19)));
    const load = Math.sin((1 - p.reload / reloadTime) * Math.PI);
    arm.position.set(
      0.275 - load * 0.045 + lowered * 0.052,
      -0.174 -
        load * 0.12 -
        lowered * 0.085 +
        (reduced ? 0 : Math.sin(t * 3) * 0.004),
      -0.635 + kick * 0.069 + load * 0.05,
    );
    arm.rotation.set(
      0.065 + kick * 0.32 + load * 0.48 - lowered * 0.12,
      0.222 + load * 0.28,
      -0.035 + load * 0.86 - kick * 0.077,
    );
    if (gun === 1)
      arm.rotation.x -= Math.sin(Math.PI * clamp(p.cd / 0.47, 0, 1)) * 1.36;
    if (gun >= 4)
      arm.rotation.x +=
        Math.sin(Math.PI * clamp(p.cd / (gun === 4 ? 1.23 : 0.86), 0, 1)) *
        0.68;
    cylinder.rotation.z =
      ((6 - p.ammo - clamp(p.cd / 0.15, 0, 1)) * Math.PI) / 3 + load * 2;
    cylinder.position.x = -0.136 * clamp(load * 2 - 0.48, 0, 1);
  }
  return {
    arm,
    pose,
    reset() {
      lowered = 0;
    },
  };
}
