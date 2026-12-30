import * as T from "three";
import { wrapAngle } from "../../../shared/math";
import { barn, world } from "../../yard";
import { aisle } from "./sweeping";
import { panel } from "./repair";
import type { Chores } from "./chores";

export function choreCamera(
  cam: T.PerspectiveCamera,
  jobs: Chores,
  reduced: boolean,
) {
  const b = jobs.camera;
  const sweeping = jobs.active === "sweep";
  const { lerp, smoothstep } = T.MathUtils;
  const show = reduced ? 0 : smoothstep(jobs.repair.power, 0.72, 2.1);
  const stride = reduced
    ? 0
    : Math.sin(Math.PI * smoothstep(jobs.sweep.moving, 0.34, 1.16));
  const x = sweeping
    ? aisle.x
    : lerp(panel.x + panel.eye, 1.54, show) + 0.65 * Math.sin(Math.PI * show);
  const z = sweeping
    ? jobs.sweep.floorZ + aisle.back
    : lerp(panel.z, 3.8, show);
  const y = sweeping
    ? aisle.height + 0.046 * stride
    : lerp(panel.y, 1.88, show);
  const pos = world(x, z);
  const pitch = sweeping ? -aisle.pitch : -0.141 * show;
  const yaw = barn.yaw + (sweeping ? 0 : lerp(Math.PI / 2, 0.53, show));
  cam.fov = lerp(cam.fov, sweeping ? aisle.fov : lerp(panel.fov, 56, show), b);
  cam.position.set(
    lerp(cam.position.x, pos.x, b),
    lerp(cam.position.y, 0.085 + y, b),
    lerp(cam.position.z, pos.z, b),
  );
  cam.rotation.set(
    lerp(cam.rotation.x, pitch, b),
    cam.rotation.y + b * wrapAngle(yaw - cam.rotation.y),
    0.012 * stride * b,
    "YXZ",
  );
}
