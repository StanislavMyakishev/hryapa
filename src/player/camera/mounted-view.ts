import * as T from "three";
import { projectLens } from "./lens";
import { skyRules } from "../../farm/hog-spin/sky-spin";
import { firstPersonBody } from "../first-person-body";
import { copyTriggerHand } from "../classic-hands";
import { feedingTiming } from "../../farm/intro/feeding";
import { nutcrackerReload } from "../weapon/reload";
import { followReloadAim } from "../weapon/reload-view";
import type { Game } from "../../farm/sim";
const aim = new T.Quaternion(),
  pose = new T.Quaternion(),
  local = new T.Quaternion(),
  localCarry = new T.Quaternion();
const wrist = new T.Vector3(),
  e = new T.Euler(0, 0, 0, "YXZ");
const { smoothstep } = T.MathUtils;
let palm: ReturnType<typeof copyTriggerHand>;

let body: ReturnType<typeof firstPersonBody>;
export function retractSupport() {
  body?.hide();
  if (palm) palm.visible = false;
}

export function mountedPose(
  g: Game,
  cam: T.PerspectiveCamera,
  arm: T.Group,
  kick: number,
  reduced: boolean,
) {
  const h = g.hand,
    m = h.mount,
    u = h.focus,
    v = 1 - u;
  const steady = h.active(g),
    t = g.weaponTime;
  const load =
    g.loading ??
    (g.night?.gun === 2 && g.p.reload > 0
      ? { elapsed: nutcrackerReload - g.p.reload, remaining: g.p.reload }
      : undefined);
  const brace = load
    ? 1 -
      smoothstep(load.elapsed, 0, 0.225) * smoothstep(load.remaining, 0, 0.22)
    : reduced
      ? 1
      : smoothstep(g.drawTime, 0, feedingTiming.draw);
  cam.position.x += m.dx;
  cam.position.y += m.dy;
  cam.position.z += m.dz;
  // The wide angle compensates for the lens enlarging the center of the image.
  // Keep the base Classic field of view and the same sight zoom without it.
  if (m.fisheye) cam.fov += reduced ? 14 : 22;
  cam.fov -= (reduced ? 6 : 14) * u;
  cam.rotation.y += h.lead - m.pan;
  cam.rotation.x += m.pitch - h.lift;
  cam.rotation.z = m.roll;
  if (!steady || !arm.visible) return;
  const heavy = g.slots?.prize === "minigun";
  const gun = h.carry.visibleGun(g);
  const long = gun === 2 || gun === 3;
  const b = m.body;
  const fold = smoothstep(b.fold, 0, 1);
  // Free the barrel by shortening the reach first, then pivot up at the wrist.
  const tuck = b.tuck;
  const loose = v * (reduced ? 0 : 1);

  // Express the world-space muzzle direction in the moving camera's coordinates.
  // Counter-rotate the wrists to keep the front sight on the ray as the rig banks.
  const recoil = reduced ? 0 : kick;
  // The strong hand cants outwards as the elbows move. The roll stays
  // around the sight line so it cannot change the point of impact.
  const cant = (0.45 - 0.24 * u) * h.lead + (0.09 - 0.04 * u) * h.lift;
  aim.setFromEuler(
    e.set(
      g.p.pitch + h.y,
      -g.p.yaw - h.x,
      m.roll * (0.32 + 0.34 * u) - cant,
      "YXZ",
    ),
  );
  local.copy(cam.quaternion).invert().multiply(aim);
  const gait = g.gait;
  const stride = reduced ? 0 : gait.effort;
  const leftRight = reduced ? 0 : gait.swingArm;
  const dip = reduced ? 0 : gait.bob;
  // Looking down, extend the arms clear of the belt.
  const down = smoothstep(-g.p.pitch, 0.52, 1.31);
  const low =
    v * (0.105 + 0.064 * stride + 0.012 * Math.abs(m.lean) - 0.148 * down);
  const sway = reduced ? 0 : 0.007 * Math.sin(t * 2.85 + 0.22);
  const reach = 0.38 * h.lead * h.lead + 0.32 * h.lift * h.lift;
  wrist.set(
    v * (0.178 + 0.043 * down + 0.035 * leftRight - 0.123 * h.lead) +
      loose * b.side.grip,
    -0.084 -
      low -
      v * (0.095 * h.lift + sway + 0.024 * dip + 0.31 * m.clip) +
      0.012 * recoil +
      loose * 0.78 * b.rise.grip,
    -0.571 -
      0.1 * u +
      reach +
      0.018 * recoil +
      v * 0.028 * stride +
      b.depth.grip,
  );
  pose.setFromEuler(
    e.set(
      (0.09 - 0.093 * down + 0.12 * h.lift) * v +
        recoil * (0.38 - 0.12 * u) +
        0.029 * dip * v,
      (0.207 + 0.038 * leftRight - 0.155 * h.lead) * v,
      v * (-0.186 + 0.052 * leftRight - 0.095 * m.lean) -
        0.084 * recoil +
        loose * (0.74 * b.side.grip - 0.26 * b.rise.grip),
      "YXZ",
    ),
  );
  if (long) {
    // Match the top of each front post to the same shot ray as the revolver.
    const height = gun === 2 ? 0.1005 : 0.17;
    wrist.y -= height - 0.084;
    wrist.z += 0.095;
    wrist.x += 0.036 * v;
  } else if (gun) {
    // Leave the throwing lane visible beside the fist. At release the
    // arm follows through while the projectile travels independently.
    const bar = gun === 1;
    const remaining = g.night?.lastGun === gun ? g.p.cd : 0;
    const cycle = remaining / (bar ? 0.47 : gun === 4 ? 1.23 : 0.86);
    const swing = reduced ? 0 : Math.sin(Math.PI * cycle);
    const strike = bar ? swing : 0;
    const toss = bar ? 0 : swing;
    wrist.x += (bar ? 0.163 : 0.145) * u + 0.08 - 0.31 * strike - 0.126 * toss;
    wrist.y +=
      (bar ? -0.025 * u : 0.111 - 0.051 * u) - 0.085 * strike + 0.145 * toss;
    wrist.z += 0.08 * u - 0.13 * swing;
    pose.setFromEuler(
      e.set(
        (bar ? 0.14 - 1.29 * strike : -0.12 + 0.84 * toss) + 0.034 * dip,
        0.16 + 0.43 * strike,
        -0.2 - 0.16 * v + 0.55 * strike + 0.27 * toss,
        "YXZ",
      ),
    );
  }
  if (heavy) {
    const raising = reduced
      ? 0
      : smoothstep(
          g.slots.remaining,
          skyRules.minigun - 0.26,
          skyRules.minigun,
        );
    const firing = reduced ? 0 : Math.exp(-Math.max(0, t - m.firedAt) * 29);
    const judder = firing * Math.sin((t - m.firedAt) * 93);
    // The trigger hand is 20 cm to the right of the rotor axis. Brace
    // both handles and line up the fixed front post with the shot ray.
    wrist.set(
      0.2 + v * (0.112 + 0.034 * leftRight) + loose * 1.35 * b.side.grip,
      -0.169 +
        v * (-0.063 - 0.078 * stride + 0.132 * down - 0.023 * dip) +
        loose * b.rise.grip -
        0.46 * raising +
        0.008 * judder,
      -0.64 - 0.065 * u + 0.04 * stride * v + 0.021 * firing + b.depth.grip,
    );
    pose.setFromEuler(
      e.set(
        (0.082 + 0.025 * dip - 0.045 * down) * v -
          0.48 * raising +
          0.019 * judder,
        (0.079 + 0.025 * leftRight - 0.11 * h.lead) * v,
        -0.085 * v + 0.021 * judder * h.side + loose * b.side.grip,
        "YXZ",
      ),
    );
  }
  // Lower the carried weapon on a forward run. Return to the sights with
  // the existing aim blend, independent of collision and reload handling.
  const carry =
    h.carry.amount *
    loose *
    (1 - fold) *
    (1 - 0.84 * down) *
    (heavy ? 0.58 : gun === 1 || gun > 3 ? 0.45 : 1);
  if (carry > 0.0001) {
    wrist.x += carry * (0.064 * leftRight - 0.041);
    wrist.y -= carry * (0.083 + 0.033 * dip);
    wrist.z += carry * (0.07 - 0.032 * leftRight);
    pose.multiply(
      localCarry.setFromEuler(
        e.set(
          carry * (-0.29 + 0.065 * dip),
          carry * (0.19 + 0.13 * leftRight),
          -0.25 * carry,
          "YXZ",
        ),
      ),
    );
  }
  const swap = reduced ? 0 : h.carry.dip;
  if (swap > 0) {
    wrist.x += 0.12 * swap;
    wrist.y -= 0.64 * swap;
    wrist.z += 0.095 * swap;
    pose.multiply(
      localCarry.setFromEuler(
        e.set(-0.88 * swap, 0.12 * swap, -0.26 * swap, "YXZ"),
      ),
    );
  }
  wrist.z += (0.39 + 0.1 * u) * tuck;
  wrist.applyQuaternion(local);
  pose.premultiply(local);
  if (g.loading) followReloadAim(arm, local);
  arm.position.lerp(wrist, brace);
  arm.quaternion.slerp(pose, brace);
  if (tuck > 0.0001) {
    const held = arm.position;
    held.z += 0.39 * tuck * (1 - brace);
    held.x += ((heavy ? 0.45 : 0.174) - held.x) * fold;
    held.y += ((heavy ? -0.47 : -0.242) - held.y) * fold;
    // Cosine gives the remaining forward projection of the barrels.
    // A linear angle would let the muzzle enter the wall halfway through.
    const tipAngle = Math.acos(1 - b.fold);
    arm.rotateX(tipAngle * (heavy ? 1.09 : 1));
    arm.rotateZ(-0.32 * fold);
  }
  if (!palm) palm = copyTriggerHand(arm);
  if (!palm) return;
  // The supporting hand releases before the cylinder opens.
  const grip =
    (gun && !long) || g.cigarette || g.slots?.result?.type === "heal"
      ? 0
      : smoothstep(brace, 0.56, 1) * (1 - smoothstep(fold, 0.04, 0.47));
  palm.visible = grip > 0.01;
  if (heavy) {
    palm.visible = true;
    palm.scale.set(-1, 1, 1);
    palm.position.set(-0.4, 0, 0);
    palm.rotation.set(0, 0, 0);
    palm.pose(g.p.hp, 1);
  } else if (long && palm.visible) {
    palm.scale.set(-1, 1, 1);
    palm.position.set(-0.02, -0.124 - 0.32 * (1 - grip), -0.313);
    palm.rotation.set(-0.09, 0.095, -0.12);
    palm.pose(g.p.hp, 1);
  } else if (palm.visible) {
    palm.scale.set(-1.03, 1.02, 1.03);
    palm.position.set(
      -0.023 - 0.31 * (1 - grip),
      -0.056 - 0.41 * (1 - grip),
      -0.052 + 0.07 * (1 - grip),
    );
    palm.rotation.set(0.087, 0.083, -0.16 - 0.27 * (1 - grip));
    // The free arm swings with the opposite leg, then returns to the
    // revolver before ignition. Keep both hands on the longer weapons.
    const release = h.carry.amount * loose * grip * (1 - swap);
    palm.pose(g.p.hp, 1 + 0.7 * release);
    if (release > 0) {
      const beat = (0.54 * gait.shift - 3.8 * m.spine.p) * gait.forward;
      local.copy(arm.quaternion).invert();
      wrist
        .set(
          -0.31 + 0.044 * beat,
          -0.346 + 0.132 * beat + 0.09 * down,
          -0.404 - 0.1 * beat,
        )
        .sub(arm.position)
        .applyQuaternion(local);
      pose
        .setFromEuler(
          e.set(-0.32 + 0.09 * beat, 0.64, -0.58 + 0.04 * beat, "YXZ"),
        )
        .premultiply(local);
      palm.position.lerp(wrist, release);
      palm.quaternion.slerp(pose, release);
    }
  }
  body ??= firstPersonBody(cam, arm, palm);
  body?.pose(g);
}

// The hit belongs to the pre-kick aim ray. Reproject to include the lens and bank.
const ray = new T.Vector3();
export function projectMark(g: Game, cam: T.PerspectiveCamera) {
  const h = g.hand;
  if (g.lastHit.time !== h.markTime || g.weaponTime - h.markTime > 0.26) return;
  const yaw = h.markYaw,
    pitch = h.markPitch;
  ray
    .set(Math.sin(yaw), Math.tan(pitch), -Math.cos(yaw))
    .normalize()
    .multiplyScalar(10)
    .add(cam.position)
    .project(cam);
  if (h.mount.fisheye)
    projectLens(ray, cam.aspect, h.mount.lensX, h.mount.lensY);
  const marker = document.getElementById("hit-mark")!;
  marker.style.left = ray.x * innerWidth * 0.5 + "px";
  marker.style.top = -ray.y * innerHeight * 0.5 + "px";
}
