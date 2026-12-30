import * as T from "three";
import type { Arrival } from "./arrival";
import { carPose } from "./friend-car";
import { pickupTiming } from "./day-one";
import { overnightTiming } from "./feeding";
import {
  bake,
  baseMaterial,
  box,
  cyl,
  group,
  shape,
} from "../../render/shapes";
import { gateDistance, roadOffset } from "../barn/departure";
import { world } from "../yard";

// The car faces local -X. We sit behind the front passenger looking out
// towards -Z, with the road crossing the bottom edge of the side window.
function cabin(parent: T.Group) {
  const shell = group(parent);
  const vinyl = 0x533527,
    seal = 0x191717,
    piping = 0xa27855;
  const door = group(shell, 0, 0, -0.55);
  box(door, vinyl, 0, 0.69, 0, 2.4, 0.72, 0.105);
  box(door, 0x331e18, 0, 0.963, 0.055, 2.4, 0.14, 0.019);
  for (let i = -23; i <= 23; i++) {
    box(door, 0x62402d, i * 0.044, 0.957, 0.067, 0.041, 0.12, 0.008);
  }
  for (const [y, w, c] of [
    [0.89, 0.012, piping],
    [1.028, 0.008, 0xb7a58d],
    [1.054, 0.052, 0x493227],
    [1.08, 0.009, 0x926749],
    [1.091, 0.017, seal],
    [1.1, 0.004, 0x998276],
    [1.542, 0.043, seal],
    [1.579, 0.036, vinyl],
    [1.61, 0.035, piping],
  ])
    box(door, c, 0, y, y < 1.04 ? 0.065 : 0, 2.4, w, y < 1.04 ? 0.017 : 0.11);
  box(shell, 0x483a31, 0, 1.67, -0.21, 2.5, 0.115, 1.45);
  const pillar = (x: number, angle: number, width: number) => {
    const post = group(door, x, 1.31, 0);
    post.rotation.z = angle;
    box(post, seal, 0, 0, 0, width + 0.048, 0.57, 0.094);
    box(post, 0x553f30, 0, 0, 0.045, width, 0.53, 0.045);
    for (const side of [-1, 1])
      box(post, piping, side * width * 0.48, 0, 0.069, 0.005, 0.51, 0.005);
  };
  pillar(-0.586, -0.055, 0.108);
  box(door, seal, -0.585, 1.43, 0.082, 0.068, 0.078, 0.032);
  box(door, 0x948e80, -0.585, 1.424, 0.104, 0.054, 0.012, 0.014);
  box(door, 0x261f20, -0.603, 1.196, 0.117, 0.044, 0.476, 0.006).rotation.z =
    -0.082;
  pillar(0.583, 0.27, 0.18);
  box(door, 0x493a30, 1, 1.31, 0, 0.8, 0.63, 0.12);
  // Quarter glass, lock pin, recessed chrome door release and window crank.
  box(door, seal, 0.335, 1.302, 0, 0.022, 0.456, 0.045).rotation.z = 0.07;
  box(door, 0x968679, 0.331, 1.303, 0.024, 0.005, 0.433, 0.005).rotation.z =
    0.07;
  cyl(door, seal, -0.378, 1.108, 0.033, 0.009, 0.05);
  cyl(door, 0x9a8f7e, -0.378, 1.119, 0.033, 0.004, 0.051);
  cyl(door, seal, -0.378, 1.144, 0.033, 0.011, 0.021);
  box(door, 0x9f8465, -0.259, 0.96, 0.076, 0.157, 0.061, 0.015);
  box(door, seal, -0.259, 0.96, 0.086, 0.145, 0.052, 0.016);
  box(door, 0x8c8275, -0.276, 0.957, 0.101, 0.096, 0.021, 0.016).rotation.y =
    -0.14;
  box(door, 0xd1c4a8, -0.276, 0.966, 0.111, 0.094, 0.006, 0.004).rotation.y =
    -0.14;
  for (const [x, y, z, r, color] of [
    [0.149, 0.948, 0.08, 0.034, seal],
    [0.149, 0.948, 0.093, 0.02, 0xb5a98e],
    [0.046, 0.994, 0.117, 0.022, seal],
  ]) {
    cyl(door, color, x, y, z, r, 0.026).rotation.x = Math.PI / 2;
  }
  box(door, 0x938776, 0.096, 0.971, 0.096, 0.115, 0.018, 0.012).rotation.z =
    -0.418;
  box(door, 0xcac1ab, 0.1, 0.98, 0.103, 0.101, 0.003, 0.004).rotation.z =
    -0.418;

  const seat = group(shell, -0.452, 0, -0.179);
  seat.rotation.y = 0.034;
  for (const d of [-1, 1])
    cyl(seat, 0x8e816b, 0, 1.245, d * 0.082, 0.009, 0.15);
  // Round the corners of the vinyl headrest and seat back, leaving their
  // broad faces flat like the low-poly dashboard trim.
  const cushion = new T.BoxGeometry(1, 1, 1, 6, 6, 8);
  const points = cushion.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const p = new T.Vector3().fromBufferAttribute(points, i);
    const core = p.clone().clampScalar(-0.32, 0.32);
    p.sub(core).setLength(0.18).add(core);
    points.setXYZ(i, p.x, p.y, p.z);
  }
  cushion.computeVertexNormals();
  for (const [y, w, h, d] of [
    [0.89, 0.171, 0.67, 0.556],
    [1.368, 0.15, 0.169, 0.39],
  ]) {
    shape(seat, cushion, 0x59372a, 0, y, 0, w, h, d);
    shape(seat, cushion, 0x86563d, -0.018, y, 0, 0.008, h + 0.006, d + 0.006);
    for (let i = -2; i <= 2; i++)
      box(seat, 0x2d1b14, w / 2, y, (i * d) / 7, 0.003, h * 0.7, 0.003);
  }
  const upholstery = baseMaterial.clone();
  bake(shell, upholstery);

  // A hint of green tint on the glass.
  const glass = new T.Mesh(
    new T.PlaneGeometry(1.15, 0.445),
    new T.MeshBasicMaterial({
      color: 0xb8c9a5,
      transparent: true,
      opacity: 0.043,
      depthWrite: false,
    }),
  );
  glass.position.set(0, 1.31, -0.577);
  parent.add(glass);
  return upholstery;
}

// Follow the exit road backwards, then pull left so the passenger's window
// faces the gate. Ease out the forward motion as the car turns across the lane.
function onRoad(remaining: number) {
  const bend = 6;
  const u = Math.max(0, 1 - remaining / bend);
  const d = gateDistance + remaining + 3.26 * u * u;
  return world(roadOffset(d) - 1.05 * u * u, d);
}

export function arrivalView(scene: T.Scene) {
  const car = group(scene);
  car.name = "Back seat";
  const upholstery = cabin(car);
  function position(
    camera: T.PerspectiveCamera,
    trip: Arrival,
    reduced: boolean,
  ) {
    const t = trip.progress;
    const remaining =
      (t < 0.7 ? 0.83 - t : Math.max(0, 0.96 - t) ** 2 / 0.52) *
      (reduced ? 32 : 54);
    const here = onRoad(remaining);
    const behind = onRoad(remaining + 0.08);
    car.position.set(here.x, 0, here.z);
    car.rotation.y = Math.atan2(here.z - behind.z, behind.x - here.x);
    const motion = reduced ? 0 : Math.min(1, remaining / 3);
    const shade = Math.sin(remaining * 0.79) + Math.sin(remaining * 1.35);
    upholstery.color.setScalar(1 - motion * 0.19 * Math.max(0, shade));
    const jitter =
      motion * (Math.sin(t * 82) * 0.005 + Math.sin(t * 147) * 0.0026);
    // Lean closer to the window as the driver points out the faces.
    const lean =
      reduced || trip.returning
        ? 0
        : T.MathUtils.smoothstep(trip.time, 13.5, 17) *
          (1 - T.MathUtils.smoothstep(trip.time, 20.5, 24.5));
    camera.fov = 64 - 4 * lean;
    camera.position
      .set(
        0,
        1.284 + jitter,
        0.047 + 0.16 * (1.85 / camera.aspect - 1) - 0.09 * lean,
      )
      .applyQuaternion(car.quaternion)
      .add(car.position);
    camera.rotation.set(
      -0.104 + jitter * 0.34,
      0.115 + motion * 0.03 * Math.sin(t * 8) + 0.073 * lean,
      jitter * 0.44,
      "YXZ",
    );
    camera.quaternion.premultiply(car.quaternion);
  }
  function home(camera: T.PerspectiveCamera, time: number, reduced: boolean) {
    const pos = carPose(pickupTiming.back, time);
    car.rotation.y = pos.yaw + Math.PI / 2;
    car.position.set(0.66, 0, 0.43).applyQuaternion(car.quaternion);
    car.position.x += pos.x;
    car.position.z += pos.z;
    upholstery.color.setScalar(1);
    const turn = T.MathUtils.smoothstep(
      time,
      overnightTiming.drive,
      overnightTiming.fade,
    );
    const bob = reduced ? 0 : Math.sin(time * 16) * 0.005 * turn;
    camera.fov = 64;
    camera.position
      .set(0, 1.284 + bob, 0.047 + 0.16 * (1.85 / camera.aspect - 1))
      .applyQuaternion(car.quaternion)
      .add(car.position);
    camera.rotation.set(
      -0.085,
      0.08 - (reduced ? 0.08 : 0.22) * turn,
      bob,
      "YXZ",
    );
    camera.quaternion.premultiply(car.quaternion);
  }
  return { car, position, home };
}
