import * as T from "three";
import type { Game } from "../../farm/sim";
import { mountedPose, retractSupport } from "./mounted-view";
import { followReloadAim } from "../weapon/reload-view";

const q = new T.Quaternion(),
  e = new T.Euler(0, 0, 0, "YXZ");
const base = new T.Vector3(),
  axis = new T.Quaternion();
const beadMaterial = new T.MeshBasicMaterial({ color: 0xffce68 });
const bead = new T.Mesh(new T.BoxGeometry(0.013, 0.013, 0.008), beadMaterial);
// The top of the bead meets the sight line 84 mm above the grip.
bead.position.set(0, 0.08, -0.297);
export function setSightRange(outOfRange: boolean) {
  beadMaterial.color.setHex(outOfRange ? 0x64645b : 0xffbd47);
}

export function handheldPose(
  g: Game,
  cam: T.PerspectiveCamera,
  arm: T.Group,
  kick: number,
  reduced: boolean,
) {
  const h = g.hand;
  retractSupport();
  bead.visible = false;
  if (
    h.active(g) &&
    !h.carry.visibleGun(g) &&
    g.slots?.prize !== "minigun" &&
    !g.slots?.burst
  ) {
    if (!bead.parent) arm.getObjectByName("Revolver")!.add(bead);
    bead.visible = true;
  }
  if (h.mount.active(g)) return mountedPose(g, cam, arm, kick, reduced);
  if (!h.active(g)) return;
  const u = h.focus,
    loose = 1 - u;
  const load = g.loading;
  const settle = load
    ? 1 -
      T.MathUtils.smoothstep(load.elapsed, 0, 0.2) *
        T.MathUtils.smoothstep(load.remaining, 0, 0.18)
    : 1;
  const recoil = reduced ? 0 : kick;
  const bounce = (reduced ? 0 : g.gait.effort) * loose;
  const step = g.gait.phase;
  const carry = reduced ? 0 : h.carry.amount * loose;
  cam.fov += (reduced ? 0 : 5) - u * (reduced ? 10 : 17);
  cam.rotation.y += h.lead;
  cam.rotation.x -= h.lift;
  if (!reduced) {
    cam.rotation.z = h.roll;
    cam.position.y += 0.022 * bounce * Math.sin(2 * step);
  }
  const t = g.weaponTime;

  const pivot = reduced ? 0 : Math.sin(t * 3.3) * 0.002;
  base.set(
    loose * (0.177 + Math.sin(step) * bounce * 0.021 + 0.15 * h.lead),
    -0.084 -
      loose * (0.068 + pivot + 0.013 * bounce * Math.cos(2 * step)) +
      0.028 * recoil -
      0.08 * carry,
    -0.66 - 0.038 * u + 0.072 * recoil,
  );
  axis.setFromEuler(
    e.set(
      0.053 * loose - 0.24 * carry + recoil * (0.34 - 0.14 * u),
      0.155 * loose,
      loose * (-0.112 + h.roll + 0.032 * bounce * Math.sin(step)) -
        0.087 * recoil,
      "YXZ",
    ),
  );
  q.setFromEuler(
    e.set(
      h.lift + h.y,
      -(h.lead + h.x) * Math.cos(g.p.pitch),
      -h.roll * 0.54,
      "YXZ",
    ),
  );
  base.applyQuaternion(q);
  axis.premultiply(q);
  if (load) followReloadAim(arm, q);
  arm.position.lerp(base, settle);
  arm.quaternion.slerp(axis, settle);
}
