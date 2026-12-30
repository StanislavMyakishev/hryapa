import * as T from "three";
import { group, bake, cyl, box } from "../render/shapes";
import { type Pursuer } from "./brawl";
import type { Ride } from "./course";

const smooth = T.MathUtils.smoothstep;
export function makeAmbusher(
  root: T.Group,
  tilt: T.Group,
  machine: T.Group,
  body: T.Object3D,
  head: T.Object3D,
  race = false,
) {
  tilt.rotation.y = Math.PI;
  const shoulder = body.getObjectByName("upper3")!,
    forearm = body.getObjectByName("lower3")!;
  const bat = group(tilt);
  cyl(bat, 0x211926, 0, 0.03, 0, 0.047, 0.39);
  cyl(bat, 0xd5351b, 0, 0.715, 0, 0.066, 1.08);
  cyl(bat, 0x992415, 0, 0.982, 0, 0.092, 0.68);
  for (const y of [0.72, 1.14, 1.24]) cyl(bat, 0xffdba6, 0, y, 0, 0.095, 0.044);
  for (const y of [-0.08, 0.04, 0.16])
    cyl(bat, 0x925c36, 0, y, 0, 0.051, 0.035);
  cyl(bat, 0x37242b, 0, 1.328, 0, 0.083, 0.045);
  bake(bat);
  const taillight = new T.Mesh(
    new T.BoxGeometry(0.37, 0.105, 0.086),
    new T.MeshBasicMaterial({ color: 0xff3717 }),
  );
  taillight.position.set(0, 0.728, -1.215);
  machine.add(taillight);
  const brace = group(machine);
  box(brace, 0x11131b, 0, 0.727, -1.16, 0.45, 0.16, 0.13);
  box(brace, 0xfab74e, 0, 0.53, -1.2, 0.34, 0.184, 0.023);
  for (let i = -2; i <= 2; i++)
    box(brace, 0x211322, i * 0.049, 0.53, -1.217, 0.028, 0.093, 0.017);
  bake(brace);
  const signal = group(root);
  const diamond = group(signal);
  diamond.rotation.z = Math.PI / 4;
  box(diamond, 0x180f1d, 0, 0, 0, 0.487, 0.487, 0.029);
  box(diamond, 0xff3521, 0, 0, 0.02, 0.43, 0.43, 0.024);
  box(signal, 0xfff0cc, 0, 0.062, 0.047, 0.081, 0.217, 0.024);
  box(signal, 0xffffda, 0, -0.129, 0.047, 0.08, 0.08, 0.024);
  bake(signal, new T.MeshBasicMaterial({ vertexColors: true }));
  const timer = new T.Mesh(
    new T.RingGeometry(0.362, 0.403, 48),
    new T.MeshBasicMaterial({ color: 0xffc33e, side: T.DoubleSide }),
  );
  signal.add(timer);
  const up = new T.Vector3(0, 1, 0),
    dir = new T.Vector3();
  return (r: Ride, p: Pursuer, age: number, slip: number, motion: number) => {
    const u = p.wind < 0 ? 0 : (p.wind + age) / p.deadline;
    const turn =
      race && p.wind < 0
        ? 0
        : (0.27 + 0.73 * smooth(p.gap, -3.3, -0.38)) *
          (1 - smooth(u, 1.21, 1.63));
    const sweep = smooth(u, 0.845, 1.083),
      lift = smooth(u, 0, 0.45) * (1 - smooth(u, 1.11, 1.51));
    const swing = Math.sin(sweep * Math.PI);
    head.position.x = 1.24 * turn;
    head.position.z = 1.83 - 0.49 * turn;
    head.rotation.y = (2.18 + 0.16 * sweep) * turn;
    head.rotation.z += 0.17 * lift - 0.31 * swing;
    head.rotation.x += 0.12 * lift;
    shoulder.rotation.z = 0.42 + 0.85 * lift + 0.23 * swing;
    shoulder.rotation.x = 0.45 - 0.26 * lift;
    forearm.rotation.x = -1.24 + 0.78 * sweep;
    // The local hoof socket follows both joints through the wind-up.
    forearm.localToWorld(bat.position.set(0.13, -1.27, 0.13));
    tilt.worldToLocal(bat.position);
    const pitch = 0.88 + 0.48 * lift - 1.42 * sweep * lift;
    const azimuth = -0.82 + 1.12 * sweep;
    dir.set(
      Math.cos(azimuth) * Math.cos(pitch),
      Math.sin(pitch),
      Math.sin(azimuth) * Math.cos(pitch),
    );
    bat.quaternion.setFromUnitVectors(up, dir);
    bat.visible = slip < 0.45;
    signal.visible =
      !r.crash && p.age < 0 && p.gap >= -2.1 && !p.leaving && u < 1;
    if (signal.visible) {
      signal.position.set(0, 2.78 + 0.1 * motion * Math.sin(13 * r.time), 0);
      signal.scale.setScalar(0.78 + 0.18 * u);
      timer.geometry.setDrawRange(0, Math.ceil(48 * (1 - u)) * 6);
    }
  };
}
