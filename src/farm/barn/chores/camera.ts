import * as T from "three";
import { wrapAngle } from "../../../shared/math";
import { barn, world } from "../../yard";
import { aisle } from "./sweeping";
import { bench, eye } from "./bench";
import type { Chores } from "./chores";

export function choreCamera(
  cam: T.PerspectiveCamera,
  jobs: Chores,
  reduced: boolean,
) {
  const { lerp, smoothstep } = T.MathUtils;
  if (jobs.atBench) {
    const pos = world(bench.x, bench.z);
    cam.fov = bench.fov;
    cam.position.set(pos.x, 0.085 + bench.y + eye, pos.z);
    cam.rotation.set(-Math.PI / 2, barn.yaw, 0, "YXZ");
    return;
  }
  if (
    jobs.active === "repair" &&
    jobs.blend >= 0.5 &&
    (jobs.repair.testing || jobs.repair.power < 0.45)
  ) {
    const pos = world(1.6, 0.08);
    cam.fov = 48;
    cam.position.set(pos.x, 1.185, pos.z);
    cam.rotation.set(0, barn.yaw + Math.PI / 2, 0, "YXZ");
    return;
  }
  const sweeping = jobs.active === "sweep";
  // A resumed job can start at the far wall. Cut over the parked vehicle.
  if (jobs.fromBench && jobs.blend < 0.5) return;
  const b = jobs.fromBench
    ? 1
    : sweeping || jobs.repair.done
      ? jobs.camera
      : reduced
        ? 0
        : smoothstep(jobs.blend, 0, 0.5);
  const show = reduced ? 0 : smoothstep(jobs.repair.power, 0.72, 2.1);
  const stride = reduced
    ? 0
    : Math.sin(Math.PI * smoothstep(jobs.sweep.moving, 0.34, 1.16));
  const x = sweeping
    ? aisle.x
    : lerp(1.7, 1.54, show) + 0.75 * Math.sin(Math.PI * show);
  const z = sweeping ? jobs.sweep.floorZ + aisle.back : lerp(0.13, 3.8, show);
  const y = sweeping ? aisle.height + 0.046 * stride : lerp(1.23, 1.88, show);
  const pos = world(x, z);
  const pitch = sweeping ? -aisle.pitch : -0.141;
  const yaw = barn.yaw + (sweeping ? 0 : lerp(Math.PI / 2, 0.53, show));
  cam.fov = lerp(cam.fov, sweeping ? aisle.fov : lerp(48, 56, show), b);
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
