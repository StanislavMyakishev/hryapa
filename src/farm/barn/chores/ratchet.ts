import * as T from "three";
import { bake, box, group, ring, shape } from "../../../render/shapes";
import {
  bright,
  disc,
  extrusion,
  ink,
  iron,
  red,
  sides,
  steel,
} from "./engine-model";
import type { Repair } from "./repair";
import { torqueBand } from "./bench";

// Radians per unit of hand travel. The socket follows the bolt on the
// power stroke and stays still while the handle swings back.
export const ratchetArc = 4.3;
export const gripX = 0.298;
const axisZ = 0.081;

function forging(root: T.Group) {
  const pear = new T.Shape();
  pear.moveTo(0, 0.043);
  pear.absarc(0, 0, 0.043, Math.PI / 2, 1.5 * Math.PI, false);
  pear.bezierCurveTo(0.045, -0.043, 0.072, -0.016, 0.106, -0.016);
  pear.lineTo(0.225, -0.014);
  pear.lineTo(0.225, 0.014);
  pear.lineTo(0.106, 0.016);
  pear.bezierCurveTo(0.072, 0.016, 0.045, 0.043, 0, 0.043);
  extrusion(root, pear, iron, -0.017, 0.029);
  extrusion(root, pear, bright, 0.012, 0.004);
  const face = group(root);
  extrusion(face, pear, steel, 0.016, 0.002);
  face.scale.set(0.97, 0.89, 1);
  box(root, 0x69717d, 0.145, -0.008, 0.019, 0.109, 0.006, 0.002);
  box(root, 0xf7ffff, 0.148, 0.009, 0.019, 0.118, 0.004, 0.002);
  // Turned chrome handle, with a narrow neck and a flared end.
  const profile = [
    [0.19, 0.013],
    [0.2, 0.016],
    [0.203, 0.02],
    [0.209, 0.02],
    [0.216, 0.018],
    [0.235, 0.021],
    [0.297, 0.024],
    [0.379, 0.024],
    [0.393, 0.026],
    [0.401, 0.025],
    [0.407, 0.019],
    [0.409, 0],
  ].map(([x, r]) => new T.Vector2(r, x));
  const handle = new T.LatheGeometry(profile, 16);
  shape(root, handle, 0xb7c2ce, 0, 0, 0, 1, 1, 1).rotation.z = -Math.PI / 2;
  for (const x of [0.224, 0.231, 0.378, 0.385]) {
    ring(root, iron, x, 0, 0, x < gripX ? 0.02 : 0.024, 0.0016).rotation.y =
      Math.PI / 2;
  }
  // Recessed plate, release button and a reversible pawl.
  disc(root, ink, 0, 0, 0.019, 0.035, 0.005);
  disc(root, iron, 0, 0, 0.022, 0.031, 0.003);
  for (const sign of sides) {
    disc(root, steel, -0.009, 0.022 * sign, 0.024, 0.004, 0.003);
    disc(root, ink, -0.009, 0.022 * sign, 0.026, 0.002, 0.002, true);
  }
  disc(root, ink, 0, 0, 0.025, 0.016, 0.004);
  disc(root, bright, 0, 0, 0.028, 0.012, 0.006);
  disc(root, steel, 0, 0, 0.032, 0.009, 0.002);
  disc(root, iron, 0.045, 0, 0.02, 0.015, 0.005);
  bake(root);
}

const dialAngle = (pull: number) => 2.45 - (4.9 * pull) / torqueBand.max;

function torqueDial(handle: T.Group) {
  const dial = group(handle, 0.13, 0, 0.028);
  dial.name = "Torque dial";
  box(dial, iron, 0, 0, -0.014, 0.175, 0.047, 0.045);
  disc(dial, ink, 0, 0, 0, 0.077, 0.043);
  disc(dial, bright, 0, 0, 0.02, 0.074, 0.008);
  disc(dial, ink, 0, 0, 0.024, 0.068, 0.004);
  for (let i = 0; i <= 40; i++) {
    const load = (torqueBand.max * i) / 40;
    const a = dialAngle(load);
    const marked = load >= torqueBand.low && load <= torqueBand.high;
    const length = marked ? 0.021 : i % 5 ? 0.008 : 0.016;
    const r = 0.063 - length / 2;
    box(
      dial,
      marked ? 0xff7908 : bright,
      -Math.sin(a) * r,
      Math.cos(a) * r,
      0.027,
      marked ? 0.008 : 0.003,
      length,
      0.002,
    ).rotation.z = a;
  }
  disc(dial, steel, 0, 0, 0.034, 0.011, 0.01);
  bake(dial);
  const needle = group(dial, 0, 0, 0.031);
  box(needle, 0xffffff, 0, 0.02, 0, 0.005, 0.065, 0.003);
  box(needle, red, 0, 0.048, 0.001, 0.007, 0.015, 0.003);
  bake(needle);
  return (b: Repair) => {
    dial.visible = b.stage === "torque";
    needle.rotation.z = dialAngle(b.stroke);
  };
}

export function ratchet(parent: T.Group) {
  const socket = group(parent);
  socket.name = "Ratchet socket";
  disc(socket, steel, 0, 0, 0.029, 0.032, 0.058);
  disc(socket, iron, 0, 0, 0.012, 0.033, 0.006);
  disc(socket, bright, 0, 0, 0.051, 0.029, 0.014);
  box(socket, iron, 0, 0, 0.061, 0.026, 0.018, 0.015);
  bake(socket);
  const handle = group(parent);
  handle.name = "Ratchet handle";
  forging(handle);
  const dial = torqueDial(handle);
  const reverse = group(handle, 0.045, 0, 0.023);
  disc(reverse, ink, 0, 0, 0, 0.012, 0.007);
  box(reverse, ink, 0.011, 0, 0, 0.025, 0.015, 0.008);
  for (let i = 0; i < 3; i++)
    box(reverse, iron, 0.011 + i * 0.005, 0, 0.005, 0.002, 0.012, 0.003);
  bake(reverse);
  return (b: Repair, bolt?: T.Group) => {
    socket.visible = handle.visible = !!bolt;
    if (!bolt || b.op.kind !== "wrench") return;
    const direction = b.op.direction;
    socket.position.copy(bolt.position);
    socket.rotation.z = bolt.rotation.z;
    handle.position.copy(bolt.position);
    handle.position.z += axisZ;
    dial(b);
    handle.rotation.z =
      direction *
      (b.stroke - 0.105) *
      (b.stage === "torque" ? 1.8 : ratchetArc);
    reverse.rotation.z = direction * 0.78;
    return handle;
  };
}
