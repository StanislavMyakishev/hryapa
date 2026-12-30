import * as T from "three";
import { appleHand } from "../../../player/classic-hands";
import { bake, box, cyl, group, ring } from "../../../render/shapes";
import { type Repair } from "./repair";
import {
  type Point,
  armX,
  center,
  clampHandle,
  depthScale,
  handle,
  port,
} from "./bench";
import {
  brass,
  bright,
  disc,
  ink,
  iron,
  red,
  sides,
  steel,
} from "./engine-model";

function compressor(root: T.Group) {
  const stand = group(root);
  const x = center.x + armX;
  box(stand, iron, 0.101, 0, 0.118, 0.043, 0.063, 0.253);
  box(stand, red, 0.104, 0, 0.118, 0.039, 0.055, 0.241);
  box(stand, iron, x + 0.125, 0, 0.012, 0.242, 0.033, 0.019);
  box(stand, red, x + 0.154, 0, 0.248, 0.135, 0.068, 0.032);
  disc(stand, iron, 0.079, 0, 0.271, 0.04, 0.022);
  disc(stand, bright, 0.079, 0, 0.283, 0.02, 0.01, true);
  bake(stand);
  const fork = group(stand);
  for (const s of sides) {
    box(fork, steel, x + 0.066, s * 0.037, 0.272, 0.154, 0.016, 0.018);
    box(fork, iron, x + 0.004, s * 0.037, 0.261, 0.023, 0.016, 0.026);
  }
  box(fork, iron, 0.029, 0, 0.271, 0.028, 0.091, 0.023);
  bake(fork);
  const lever = group(stand, clampHandle.x, 0, 0.295);
  box(lever, steel, 0, -0.063, 0, 0.023, 0.135, 0.016);
  box(lever, red, 0, -0.144, 0, 0.041, 0.126, 0.029);
  for (let i = 0; i < 5; i++)
    box(lever, iron, 0, -0.108 - i * 0.018, 0.016, 0.036, 0.004, 0.002);
  bake(lever);
  return (b: Repair) => {
    stand.visible = b.clamped;
    fork.position.z = -0.035 * b.compression;
    lever.rotation.x = 0.39 - 0.68 * b.compression;
    lever.rotation.z =
      b.op.kind === "compressor" && b.grabbed >= 0 ? b.stroke * 2.35 : 0;
  };
}

function socket(root: T.Group) {
  const g = group(root);
  disc(g, iron, 0, 0, 0.028, 0.032, 0.059);
  disc(g, steel, 0, 0, 0.031, 0.033, 0.041);
  disc(g, bright, 0, 0, 0.071, 0.046, 0.024);
  disc(g, iron, 0, 0, 0.085, 0.034, 0.007);
  disc(g, steel, 0, 0, 0.092, 0.017, 0.01, true);
  box(g, brass, 0.015, 0, 0.095, 0.021, 0.012, 0.007);
  box(g, steel, 0.137, 0, 0.072, 0.218, 0.039, 0.016);
  box(g, bright, 0.124, 0.012, 0.082, 0.18, 0.006, 0.004);
  cyl(g, ink, 0.264, 0, 0.072, 0.027, 0.159).rotation.z = Math.PI / 2;
  for (let i = 0; i < 8; i++)
    cyl(
      g,
      i === 0 || i === 7 ? brass : red,
      0.199 + i * 0.019,
      0,
      0.072,
      0.028,
      0.014,
    ).rotation.z = Math.PI / 2;
  bake(g);
  return g;
}

function lapTool(root: T.Group) {
  const stick = group(root);
  disc(stick, ink, 0, 0, 0.009, 0.052, 0.013);
  disc(stick, iron, 0, 0, 0.018, 0.037, 0.012);
  disc(stick, ink, 0, 0, 0.028, 0.025, 0.015);
  disc(stick, 0xca8341, 0, 0, 0.165, 0.017, 0.263);
  for (const y of [-0.008, 0.008])
    box(stick, 0x854227, 0.014, y, 0.162, 0.002, 0.003, 0.245);
  disc(stick, brass, 0, 0, 0.265, 0.019, 0.026);
  bake(stick);
  return stick;
}

function brush(root: T.Group) {
  const g = group(root);
  box(g, 0xb0773f, 0.019, 0, 0.044, 0.138, 0.055, 0.027);
  for (let i = -5; i <= 5; i++)
    for (const j of sides)
      box(
        g,
        j > 0 ? brass : 0x9b6227,
        i * 0.01,
        j * 0.012,
        0.016,
        0.007,
        0.019,
        0.036,
      );
  box(g, 0xce8947, 0.133, 0, 0.058, 0.173, 0.041, 0.023).rotation.y = -0.19;
  box(g, ink, 0.2, 0, 0.073, 0.122, 0.052, 0.037);
  bake(g);
  return g;
}
function oilCan(root: T.Group) {
  const g = group(root);
  cyl(g, brass, 0.075, 0, 0.014, 0.007, 0.147).rotation.z = Math.PI / 2;
  disc(g, red, 0.188, 0, 0.023, 0.069, 0.062);
  disc(g, 0xe24b2c, 0.188, 0, 0.055, 0.057, 0.011);
  disc(g, brass, 0.188, 0, 0.062, 0.024, 0.01, true);
  bake(g);
  return g;
}

function guide(parent: T.Group) {
  const g = group(parent);
  const material = new T.MeshBasicMaterial();
  const quarter = new T.TorusGeometry(1, 0.045, 6, 12, 1.19);
  for (const i of [0, 1, 2, 3]) {
    const arc = new T.Mesh(quarter, material);
    arc.rotation.z = (i * Math.PI) / 2 + 0.19;
    g.add(arc);
  }
  return (p: Point, r: number, c: number, show: boolean) => {
    g.visible = show;
    if (!show) return;
    const k = depthScale(0.54);
    g.position.set(p.x * k, p.y * k, 0.54);
    g.scale.setScalar(r * k);
    material.color.setHex(c);
  };
}

export function benchTools(root: T.Group) {
  const wrench = socket(root),
    press = compressor(root),
    stick = lapTool(root),
    bristles = brush(root),
    can = oilCan(root);
  const rag = group(root);
  for (let j = 0; j < 4; j++)
    box(
      rag,
      j % 2 ? 0xa94023 : 0xc95734,
      j * 0.013,
      j * 0.007,
      j * 0.007,
      0.113,
      0.111,
      0.017,
    ).rotation.z = j * 0.2;
  bake(rag);
  const magnet = group(root);
  disc(magnet, steel, 0, 0, 0.017, 0.019, 0.025);
  disc(magnet, ink, 0, 0, 0.106, 0.014, 0.159);
  disc(magnet, red, 0, 0, 0.182, 0.021, 0.118);
  bake(magnet);
  const focus = guide(root),
    drop = guide(root);
  const arrow = group(root);
  for (const sign of sides) {
    box(arrow, ink, sign * 0.012, -0.005, 0, 0.042, 0.019, 0.001).rotation.z =
      -sign * 0.74;
    box(
      arrow,
      0xffcf61,
      sign * 0.012,
      0,
      0.002,
      0.034,
      0.011,
      0.002,
    ).rotation.z = -sign * 0.74;
  }
  bake(arrow, new T.MeshBasicMaterial({ vertexColors: true }));
  const hand = group(root),
    wrist = appleHand(hand);
  const support = group(root),
    palm = appleHand(support);
  support.scale.setScalar(1.04);
  const roll = new T.Vector3(0, 0, 1),
    rollQ = new T.Quaternion();
  hand.scale.set(-1.04, 1.04, 1.04);
  const dot = group(root);
  ring(dot, ink, 0, 0, 0, 0.007, 0.003);
  disc(dot, 0xffdc9b, 0, 0, 0.002, 0.006, 0.002);
  bake(dot, new T.MeshBasicMaterial({ vertexColors: true }));
  return (b: Repair, active: boolean, reduced: boolean) => {
    press(b);
    const op = b.op,
      tool = op.kind,
      held = b.grabbed >= 0;
    const i = held ? b.grabbed : b.target;
    const near = i >= 0;
    const source = op.kind === "wrench" && near ? op.bolts[i] : b.next;
    const pulse = reduced ? 0 : Math.sin(b.elapsed * 5);
    const radius =
      op.kind === "wrench"
        ? 0.049
        : op.kind === "carry"
          ? Math.min(op.reach, 0.114)
          : 0.066;
    const clean = tool === "brush" || tool === "wipe";
    focus(
      source,
      (clean ? 0.035 : radius) + 0.003 * pulse,
      near && !clean ? 0xfff1c2 : 0xffc653,
      active &&
        !b.done &&
        (!held || clean) &&
        (b.stage !== "inspect" || near || b.rejected),
    );
    drop(
      op.kind === "carry" ? op.to : port,
      (b.aligned ? 0.084 : 0.092) + 0.003 * pulse,
      b.aligned ? 0xb7e575 : 0xffdc70,
      active && op.kind === "carry" && (held || b.rejected),
    );
    arrow.visible = active && (tool === "wrench" || tool === "compressor");
    if (arrow.visible && "direction" in op) {
      const reset = b.stroke > 0.15;
      const direction = op.direction * (reset ? -1 : 1);
      const k = depthScale(0.516);
      arrow.rotation.z = direction > 0 ? 0 : Math.PI;
      arrow.position.set(
        source.x * k,
        (source.y + direction * (0.092 + 0.009 * pulse)) * k,
        0.516,
      );
    }
    dot.visible = active && !held && !b.done && !near;
    dot.position.set(
      b.cursor.x * depthScale(0.44),
      b.cursor.y * depthScale(0.44),
      0.44,
    );
    hand.visible = active && !b.done;
    wrench.visible = hand.visible && tool === "wrench" && near;
    bristles.visible = hand.visible && tool === "brush";
    rag.visible = hand.visible && tool === "wipe";
    can.visible = hand.visible && tool === "oil" && near;
    stick.visible = hand.visible && tool === "lap";
    magnet.visible =
      hand.visible && op.kind === "carry" && op.part === "keepers" && near;
    support.visible =
      hand.visible &&
      held &&
      (tool === "flip" || (op.kind === "carry" && op.part === "lid"));
    if (!hand.visible) return;
    let angle = 0.24;
    const p = (held && tool !== "oil") || !near || clean ? b.cursor : source;
    const hover = depthScale(0.38);
    hand.position.set(
      p.x * hover + 0.052,
      p.y * hover - (held ? 0.077 : 0.113),
      0.411,
    );
    if (support.visible) {
      // Guide the weight by the two edges. Keep the centre clear during a flip.
      const mid = tool === "flip" ? center.x : p.x * hover;
      const vertical = tool === "flip" ? -0.108 : p.y * hover - 0.042;
      const height =
        tool === "flip" ? 0.316 + 0.11 * Math.sin(Math.PI * b.progress) : 0.46;
      const opening = tool === "flip" ? 0.274 : 0.226;
      support.position.set(mid - opening, vertical, height);
      hand.position.set(mid + opening, vertical, height);
      support.rotation.set(0.39, -0.91, -0.18, "YXZ");
      palm.pose(100, 0.18);
    } else if (wrench.visible && op.kind === "wrench") {
      const z = op.bolts.length === 2 ? 0.272 : 0.299;
      const lift = op.direction > 0 ? b.turns[i] : 1 - b.turns[i];
      wrench.position.set(
        source.x * depthScale(z),
        source.y * depthScale(z),
        z + 0.003 + 0.036 * lift,
      );
      angle = op.direction * (b.stroke * 4.8 - 0.47);
      wrench.rotation.z = angle;
      hand.position
        .set(0.259, -0.019, 0.073)
        .applyQuaternion(wrench.quaternion)
        .add(wrench.position);
    } else if (clean || can.visible) {
      const prop = can.visible ? can : tool === "brush" ? bristles : rag;
      const z = can.visible ? 0.113 : 0.332 + (held ? 0 : 0.06);
      prop.position.set(p.x * depthScale(z), p.y * depthScale(z), z);
      if (can.visible) prop.position.x += 0.041;
      prop.rotation.set(0, -0.25, -0.64);
      hand.position
        .set(can.visible || bristles.visible ? 0.188 : 0.073, -0.043, 0.072)
        .applyQuaternion(prop.quaternion)
        .add(prop.position);
    } else if (stick.visible) {
      const roll = held
        ? T.MathUtils.clamp((b.cursor.x - port.x) * 11, -1.7, 1.7)
        : 0;
      stick.position.set(center.x + armX, center.y, 0.319);
      stick.rotation.set(0.54, 0.32, roll, "YXZ");
      if (near) {
        hand.position
          .set(0, 0, 0.182)
          .applyQuaternion(stick.quaternion)
          .add(stick.position);
        angle += 0.31 * roll;
      }
    } else if (magnet.visible) {
      magnet.position.set(p.x * hover, p.y * hover, held ? 0.39 : 0.275);
      magnet.rotation.set(0.6, 0.54, 0);
      hand.position
        .set(0, 0, 0.179)
        .applyQuaternion(magnet.quaternion)
        .add(magnet.position);
    } else if (op.kind === "carry" && held && op.part === "valve") {
      hand.position.z = 0.477;
      hand.position.y += 0.039;
    } else if (tool === "compressor" && near) {
      hand.position.set(
        handle.x * hover + 0.034 + b.stroke * 0.31,
        -0.129 - 0.026 * b.compression,
        0.36,
      );
    }
    hand.rotation.set(0.38, 0.78, angle, "YXZ");
    hand.quaternion.premultiply(
      rollQ.setFromAxisAngle(
        roll,
        -T.MathUtils.smoothstep(hand.position.y, -0.23, 0.18) * 0.63,
      ),
    );
    wrist.pose(100, held ? 0.083 : wrench.visible || clean ? 0.18 : 0.91);
  };
}
