import * as T from "three";
import { farmHandPart } from "../../../player/farm-hands";
import { group } from "../../../render/shapes";
import { depthScale } from "./bench";
import { gripX, ratchet } from "./ratchet";
import type { Repair } from "./repair";

export function partHand(parent: T.Group) {
  const grip = group(parent);
  const sleeve = farmHandPart("BenchFlannel");
  sleeve.position.set(0.057, 0, 0.107);
  sleeve.rotation.x = -1.38;
  grip.add(sleeve, farmHandPart("BenchHold"));
  return grip;
}

export function benchHand(parent: T.Group) {
  const wrench = ratchet(parent);
  const hand = group(parent);
  hand.name = "Workbench hand";
  const open = farmHandPart("BenchOpen");
  const drive = farmHandPart("BenchDrive");
  const sleeve = farmHandPart("BenchFlannel");
  open.position.set(0.071, -0.252, 0.01);
  hand.add(open, drive, sleeve);
  return (b: Repair, visible: boolean, bolt?: T.Group) => {
    hand.visible = visible;
    const handle = wrench(b, visible ? bolt : undefined);
    if (!visible) return;
    open.visible = !handle;
    drive.visible = !!handle;
    if (handle) {
      hand.position
        .set(gripX, 0, 0)
        .applyQuaternion(handle.quaternion)
        .add(handle.position);
      hand.rotation.set(-0.15, 0, handle.rotation.z, "ZXY");
      sleeve.position.set(0, -0.109, 0.041);
      sleeve.rotation.set(-0.02, 0, 0.17 - handle.rotation.z * 0.52, "ZXY");
      return;
    }
    // Project the pad of the right index finger onto the pointer.
    const contact =
      b.stage === "seatSeal" && b.grabbed >= 0 ? b.contact : undefined;
    const { x, y } = contact ?? b.cursor;
    // Keep the index pad on the lip and lift the other fingers over the rocker bolts.
    const z = contact ? 0.251 : 0.417;
    hand.position.set(x * depthScale(z), y * depthScale(z), z);
    hand.rotation.set(
      contact ? -0.46 : -0.16,
      contact ? -0.52 : 0,
      0.32 - 0.58 * x - 0.21 * y,
      "ZXY",
    );
    sleeve.position.copy(open.position);
    sleeve.position.y += 0.012;
    sleeve.rotation.set(-0.06, 0, 0.035, "ZXY");
  };
}
