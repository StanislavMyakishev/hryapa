import * as T from "three";
import { appleHand, classicShirt } from "../../player/classic-hands";
import { bake, box, cyl, group } from "../../render/shapes";
import { strap } from "./gallery";

// Close insert from just outside the shirt. The grip travels with the case
// until it seats in the two rails, then the wrist clears the record light.
export function strapView(cam: T.PerspectiveCamera) {
  const shot = group(cam);
  shot.name = "Clip on bodycam";
  const shirt = classicShirt.children[0].clone();
  shot.add(shirt);
  const dock = group(shot);
  const black = 0x14141b,
    rubber = 0x282932,
    steel = 0x555663;
  for (const s of [-1, 1]) {
    const web = group(dock, s * 0.118, 0, 0.028);
    web.rotation.z = -s * 0.125;
    box(web, black, 0, 0, 0, 0.051, 0.54, 0.011);
    for (const edge of [-1, 1])
      box(web, steel, edge * 0.02, 0, 0.006, 0.0016, 0.54, 0.002);
    for (const y of [0.092, 0.124])
      box(web, steel, 0, y, 0.01, 0.059, 0.007, 0.013);
  }
  box(dock, black, 0, 0, 0.031, 0.255, 0.054, 0.012);
  box(dock, rubber, 0, 0.01, 0.04, 0.132, 0.164, 0.019);
  for (const s of [-1, 1])
    box(dock, steel, s * 0.045, 0.013, 0.052, 0.012, 0.154, 0.012);
  bake(dock);

  const camera = group(shot),
    shell = group(camera);
  box(shell, black, 0, 0, 0, 0.112, 0.17, 0.046);
  box(shell, rubber, 0, 0, 0.014, 0.106, 0.16, 0.03);
  box(shell, black, 0, 0.042, 0.03, 0.102, 0.074, 0.008);
  for (const [z, r, c] of [
    [0.037, 0.037, steel],
    [0.043, 0.033, black],
    [0.049, 0.027, 0x29627c],
    [0.054, 0.023, 0x0c1525],
  ]) {
    cyl(shell, c, 0, 0.042, z, r, 0.008).rotation.x = Math.PI / 2;
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++)
      box(
        shell,
        black,
        0.038 * s,
        -0.017 - i * 0.009,
        0.029,
        0.019,
        0.004,
        0.003,
      );
    for (const y of [0.071, -0.071])
      cyl(shell, steel, 0.044 * s, y, 0.035, 0.0035, 0.004).rotation.x =
        Math.PI / 2;
  }
  box(shell, 0x9fe0fc, -0.009, 0.053, 0.059, 0.01, 0.005, 0.001);
  box(shell, 0x141621, 0, -0.036, 0.03, 0.047, 0.048, 0.008);
  cyl(shell, 0xb12921, 0, -0.036, 0.037, 0.016, 0.008).rotation.x = Math.PI / 2;
  bake(shell);
  const led = group(camera);
  box(led, 0xff3318, 0.041, 0.052, 0.036, 0.009, 0.006, 0.003);
  bake(led, new T.MeshBasicMaterial({ vertexColors: true }));

  const grip = group(camera);
  const hand = appleHand(grip);
  hand.pose(100, 0);
  const ease = T.MathUtils.smoothstep;
  function draw(t: number, reduced: boolean) {
    const take = ease(t, 0.18, 1.3);
    const align = ease(t, 1.1, 2.14);
    const lock = ease(t, 2.27, strap.click);
    const release = ease(t, strap.click + 0.07, 3.37);
    const click = reduced
      ? 0
      : Math.sin((t - strap.click) * 45) *
        Math.exp(-Math.abs(t - strap.click) * 18) *
        lock;
    cam.fov = 42;
    cam.rotation.set(0, Math.PI, 0, "YXZ");
    shot.position.set(
      0,
      -0.027 + 0.052 * lock,
      -0.635 + (reduced ? 0 : 0.055 * align) + click * 0.012,
    );
    shot.rotation.y = reduced ? 0 : 0.21 * (1 - align) - 0.07;
    camera.position.set(
      -0.255 * (1 - take),
      -0.32 * (1 - take) + 0.06 * take - 0.06 * lock,
      0.081 + 0.093 * (1 - align),
    );
    camera.rotation.set(
      -0.27 * (1 - align),
      0.4 * (1 - align),
      0.26 * (1 - align),
    );
    led.visible = t > strap.click + 0.16;
    grip.position.set(
      0.003 - 0.43 * release,
      -0.038 - 0.15 * release,
      0.041 + 0.17 * release,
    );
    grip.rotation.set(0.01, -0.42 - 0.1 * release, -0.04, "YXZ");
  }
  return { shot, draw };
}
