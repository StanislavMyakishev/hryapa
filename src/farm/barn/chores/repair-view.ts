import * as T from "three";
import { appleHand } from "../../../player/classic-hands";
import { bake, box, cyl, group } from "../../../render/shapes";
import { type Chores } from "./chores";
import { panel, type Repair } from "./repair";
import { fuseTray } from "./fuse-view";

const wine = 0x791b11,
  red = 0xc6301c,
  steel = 0x91a3a6,
  ink = 0x17181c,
  gold = 0xffac37,
  cream = 0xffe6a5;
function disc(
  g: T.Group,
  color: number,
  x: number,
  y: number,
  z: number,
  r: number,
  d: number,
) {
  const part = cyl(g, color, x, y, z, r, d);
  part.rotation.x = Math.PI / 2;
  return part;
}
const lens = new T.SphereGeometry(1, 12, 8);
function lamp(
  g: T.Group,
  x: number,
  y: number,
  z: number,
  r: number,
  color: number,
) {
  const led = new T.Mesh(lens, new T.MeshBasicMaterial({ color }));
  led.position.set(x, y, z);
  led.scale.set(r, r, 0.008);
  g.add(led);
  return led;
}
function cover(root: T.Group) {
  const hinge = group(root, 0, -0.244, 0.076);
  const lid = group(hinge, 0, 0.244);
  box(lid, wine, 0, 0, 0, 0.748, 0.504, 0.032);
  box(lid, red, 0, 0, 0.014, 0.723, 0.476, 0.02);
  for (const sign of [-1, 1]) {
    box(lid, cream, 0, sign * 0.195, 0.026, 0.681, 0.008, 0.002);
    cyl(lid, steel, sign * 0.223, -0.245, 0, 0.021, 0.14).rotation.z =
      Math.PI / 2;
    for (let j = 0; j < 3; j++)
      box(
        lid,
        cream,
        sign * (0.183 - 0.017 * j),
        -0.01 - 0.027 * j,
        0.027,
        0.121 - 0.023 * j,
        0.012,
        0.002,
      );
  }
  // Enamel lightning badge with a recessed surround.
  disc(lid, wine, 0, 0, 0.028, 0.137, 0.009);
  disc(lid, gold, 0, 0, 0.035, 0.121, 0.006);
  disc(lid, ink, 0, 0, 0.041, 0.108, 0.008);
  for (const sign of [-1, 1])
    box(
      lid,
      gold,
      sign * 0.006,
      sign * 0.036,
      0.049,
      0.034,
      0.111,
      0.006,
    ).rotation.z = -0.65;
  box(lid, gold, 0, 0, 0.049, 0.112, 0.026, 0.006);
  for (const p of panel.screws) {
    disc(lid, ink, p.x, p.y, 0.03, 0.052, 0.008);
    disc(lid, steel, p.x, p.y, 0.035, 0.044, 0.004);
  }
  bake(lid);
  const screws = panel.screws.map(({ x, y }) => {
    const screw = group(lid, x, y, 0.042);
    disc(screw, gold, 0, 0, 0, 0.037, 0.024);
    disc(screw, 0xffdb70, 0, 0, 0.012, 0.03, 0.006);
    box(screw, ink, 0, 0, 0.016, 0.062, 0.01, 0.004);
    bake(screw);
    return screw;
  });
  const status = lamp(lid, 0, -0.16, 0.03, 0.013, 0x561012);
  return (bike: Repair) => {
    hinge.rotation.x = bike.lid * 1.83;
    status.material.color.setHex(bike.done ? 0x8dff65 : 0x591616);
    for (let i = 0; i < 2; i++) {
      const n = bike.done
        ? T.MathUtils.smoothstep(bike.power, 0.85, 1.19)
        : 1 - bike.bolts[i];
      const s = screws[i];
      s.rotation.z = 3.5 * Math.PI * (1 - n);
      s.position.z = 0.042 + 0.062 * (1 - n);
      s.scale.setScalar(T.MathUtils.smoothstep(n, 0, 0.14));
    }
  };
}

function ammeter(root: T.Group) {
  const dial = group(root);
  box(dial, ink, 0, 0.114, 0.014, 0.355, 0.207, 0.033);
  box(dial, 0xd4b985, 0, 0.118, 0.032, 0.319, 0.166, 0.01);
  const gauge = group(dial, 0, 0.047, 0.039);
  const angle = (v: number) => 1.98 * (0.5 - v);
  for (let i = 0; i < 45; i++) {
    const tick = group(gauge);
    const v = i / 44;
    tick.rotation.z = angle(v);
    const tint =
      v < panel.low ? 0x645035 : v < panel.high ? 0x00824b : 0xae291b;
    box(tick, tint, 0, 0.137, 0, 0.0066, 0.021, 0.002);
    if (i % 2 === 0)
      box(tick, ink, 0, 0.115, 0, 0.003, i % 10 === 0 ? 0.022 : 0.011, 0.002);
  }
  // Silk-screened battery and polarity marks on the face.
  for (const s of [-1, 1]) {
    box(dial, ink, 0.129 * s, 0.069, 0.04, 0.026, 0.005, 0.002);
    if (s > 0) box(dial, ink, 0.129 * s, 0.069, 0.04, 0.005, 0.026, 0.002);
  }
  disc(dial, ink, 0, 0.048, 0.052, 0.019, 0.009);
  disc(dial, steel, 0, 0.048, 0.057, 0.01, 0.004);
  const y = panel.dial.y;
  disc(dial, steel, 0, y, 0.02, 0.093, 0.019);
  disc(dial, ink, 0, y, 0.031, 0.088, 0.01);
  for (let i = 0; i <= 20; i++) {
    const mark = group(dial, 0, y, 0.039);
    mark.rotation.z = (0.5 - i / 20) * 4.41;
    box(mark, cream, 0, 0.079, 0, 0.004, 0.012, 0.002);
  }
  bake(dial);
  const needle = group(root, 0, 0.047, 0.047);
  box(needle, 0xb10f16, 0, 0.064, 0, 0.006, 0.136, 0.005);
  bake(needle);
  const knob = group(root, 0, y, 0.055);
  disc(knob, 0x353639, 0, 0, 0, 0.066, 0.06);
  for (let i = 0; i < 18; i++) {
    const t = (i * Math.PI) / 9;
    disc(knob, ink, 0.063 * Math.cos(t), 0.063 * Math.sin(t), 0, 0.007, 0.045);
  }
  disc(knob, steel, 0, 0, 0.031, 0.047, 0.006);
  disc(knob, ink, 0, 0, 0.035, 0.041, 0.006);
  box(knob, cream, 0, 0.04, 0.039, 0.009, 0.043, 0.004);
  bake(knob);
  const button = group(root, 0, y, 0.054);
  const bezel = group(button);
  disc(bezel, ink, 0, 0, 0, 0.069, 0.038);
  disc(bezel, gold, 0, 0, 0.02, 0.061, 0.012);
  bake(bezel);
  const key = lamp(button, 0, 0, 0.031, 0.053, red);
  const bolt = group(button);
  box(bolt, ink, -0.006, 0.013, 0.043, 0.012, 0.034, 0.003).rotation.z = -0.66;
  box(bolt, ink, 0, 0, 0.043, 0.041, 0.01, 0.003);
  box(bolt, ink, 0.006, -0.013, 0.043, 0.012, 0.034, 0.003).rotation.z = -0.66;
  bake(bolt);
  const lights = [-1, 0, 1].map((i) =>
    lamp(root, i * 0.03, -0.21, 0.028, 0.009, 0x3c3931),
  );
  return (b: Repair) => {
    button.visible = b.testing;
    knob.visible = !b.testing;
    key.material.color.setHex(
      b.inBand ? 0x65ff70 : b.rejected ? 0xff3a0c : 0xed862d,
    );
    button.position.z = 0.054 - 0.024 * b.kick;
    needle.rotation.z = angle(b.needle);
    knob.rotation.z = (0.5 - b.dial) * 4.41;
    for (const [i, l] of lights.entries())
      l.material.color.setHex(
        b.flicker || b.needle > panel.high
          ? 0xff3a0c
          : b.testing
            ? i < b.passed
              ? 0x65ff70
              : 0x3b3426
            : b.steady > (i + 0.05) / 3
              ? 0x65ff70
              : 0x3b3426,
      );
  };
}

const up = new T.Vector3(0, 1, 0);
function lead(root: T.Group, w: Repair["wires"][number], i: number) {
  const socket = group(root, w.endX, w.endY, 0.022);
  disc(socket, steel, 0, 0, 0, 0.066, 0.022);
  disc(socket, w.color, 0, 0, 0.014, 0.055, 0.022);
  disc(socket, ink, 0, 0, 0.027, 0.036, 0.01);
  box(socket, cream, 0, 0.096, 0.01, 0.036, 0.008, 0.005);
  if (i) box(socket, cream, 0, 0.096, 0.01, 0.008, 0.036, 0.005);
  bake(socket);
  const plug = group(root);
  disc(plug, gold, 0, 0, -0.026, 0.021, 0.054);
  disc(plug, ink, 0, 0, 0.004, 0.046, 0.03);
  disc(plug, w.color, 0, 0, 0.026, 0.049, 0.03);
  disc(plug, ink, 0, 0, 0.046, 0.036, 0.01);
  box(plug, cream, 0, 0, 0.053, 0.036, 0.008, 0.004);
  if (i) box(plug, cream, 0, 0, 0.053, 0.008, 0.036, 0.004);
  bake(plug);
  const cable = new T.InstancedMesh(
    new T.CylinderGeometry(0.012, 0.012, 1, 7),
    new T.MeshStandardMaterial({ color: w.color }),
    16,
  );
  cable.frustumCulled = false;
  root.add(cable);
  const begin = new T.Vector3((i ? 1 : -1) * 0.319, -0.19, 0.035),
    a = begin.clone(),
    b = begin.clone(),
    dir = begin.clone();
  const link = new T.Object3D();
  const sparks = Array.from({ length: 7 }, () =>
    lamp(root, 0, 0, 0, 0.006, 0xffcf59),
  );
  return (wire: typeof w, held: boolean, reduced: boolean) => {
    const z = wire.connected
      ? 0.047 + 0.045 * wire.snap ** 2
      : held
        ? 0.155
        : 0.073;
    plug.position.set(wire.x, wire.y, z);
    plug.rotation.z = wire.connected ? 0 : held ? 0.13 : 0.22 * (i ? 1 : -1);
    a.copy(begin);
    for (let j = 1; j <= 16; j++) {
      const f = j / 16;
      b.lerpVectors(begin, plug.position, f);
      b.y -= Math.sin(Math.PI * f) * 0.059;
      b.z += Math.sin(Math.PI * f) * (held ? 0.092 : 0.034);
      dir.subVectors(b, a);
      link.position.lerpVectors(a, b, 0.5);
      link.scale.y = dir.length() + 0.002;
      link.quaternion.setFromUnitVectors(up, dir.normalize());
      link.updateMatrix();
      cable.setMatrixAt(j - 1, link.matrix);
      a.copy(b);
    }
    cable.instanceMatrix.needsUpdate = true;
    for (const [k, s] of sparks.entries()) {
      s.visible = !reduced && wire.snap > 0;
      const r = 0.04 + 0.16 * (1 - wire.snap);
      s.position.set(
        wire.x + r * Math.cos(k * 3.7),
        wire.y + r * Math.sin(k * 3.7) - 0.07 * (1 - wire.snap) ** 2,
        0.132,
      );
      s.scale.setScalar(0.007 * wire.snap);
    }
  };
}

function tools(root: T.Group) {
  const driver = group(root);
  box(driver, steel, 0, 0, 0.05, 0.029, 0.007, 0.096);
  disc(driver, steel, 0, 0, 0.145, 0.009, 0.188);
  disc(driver, ink, 0, 0, 0.229, 0.032, 0.033);
  disc(driver, 0xe15d16, 0, 0, 0.328, 0.038, 0.182);
  for (let i = 0; i < 6; i++)
    disc(
      driver,
      ink,
      0.035 * Math.cos(i * 1.047),
      0.035 * Math.sin(i * 1.047),
      0.325,
      0.007,
      0.126,
    );
  bake(driver);
  const grip = group(root);
  const wrist = appleHand(grip);
  grip.scale.set(-1.06, 1.06, 1.06);
  const ring = new T.Mesh(
    new T.TorusGeometry(0.067, 0.0045, 5, 32),
    new T.MeshBasicMaterial({ color: 0xffe07e }),
  );
  root.add(ring);
  return (b: Repair, visible: boolean) => {
    const cover = b.stage === "cover";
    const dial = b.stage === "dial" || b.testing;
    const fuse = b.stage === "fuse";
    const held = b.grabbed >= 0,
      target = held ? b.grabbed : b.target;
    const near = target !== -1;
    driver.visible = visible && cover && !b.opened;
    grip.visible = visible && (!b.done || b.power < 0.7);
    const folding = (b.opened > 0 && b.opened < 0.75) || b.done;
    if (folding) {
      ring.visible = false;
      const a = b.lid * 1.83;
      grip.position.set(
        -0.02,
        -0.244 + 0.46 * Math.cos(a),
        0.178 + 0.46 * Math.sin(a),
      );
      grip.rotation.set(0.39 - 0.21 * a, 0.62, 0.43, "YXZ");
      wrist.pose(100, 0.47);
      return;
    }
    ring.visible = grip.visible && near;
    const anchor = fuse
      ? held
        ? { x: b.cursorX, y: b.cursorY }
        : b.removed
          ? panel.fuses[target]
          : panel.holder
      : dial
        ? panel.dial
        : cover
          ? panel.screws[target]
          : b.wires[target];
    const p = near ? anchor : { x: b.cursorX, y: b.cursorY };
    ring.position.set(p.x, p.y, dial ? 0.104 : cover ? 0.13 : 0.14);
    if (fuse && held && b.removed) {
      ring.position.set(panel.holder.x, panel.holder.y, 0.159);
      ring.material.color.setHex(
        b.socketDistance < 0.098 ? 0x94ff64 : 0xffe07e,
      );
    } else if (held && b.stage === "wires") {
      const wire = b.wires[target];
      ring.position.set(wire.endX, wire.endY, 0.062);
      ring.material.color.setHex(
        Math.hypot(wire.x - wire.endX, wire.y - wire.endY) < 0.11
          ? 0x94ff64
          : 0xffe07e,
      );
    } else ring.material.color.setHex(0xffe07e);
    ring.scale.setScalar(dial ? 1.42 : fuse ? 1.26 : 1);
    if (fuse && !held) ring.position.z = 0.155;
    const turn = near && cover ? b.bolts[target] : 0;
    const angle = turn * 3.5 * Math.PI;
    driver.position.set(p.x, p.y, near ? 0.134 + turn * 0.062 : 0.18);
    driver.rotation.set(held ? 0.27 : 0.4, held ? 0.43 : 0.49, angle, "YXZ");
    if (cover) {
      grip.position
        .set(0, 0, 0.326)
        .applyQuaternion(driver.quaternion)
        .add(driver.position);
    } else {
      grip.position.set(
        p.x + (held ? 0.04 : 0.098),
        p.y - (held ? 0.026 : 0.05),
        b.testing ? 0.232 - 0.055 * b.kick : fuse ? 0.25 : held ? 0.207 : 0.237,
      );
    }
    grip.rotation.set(
      0.36,
      0.84,
      0.2 + (cover ? 0.32 * Math.sin(angle) : dial ? 0.9 * (b.dial - 0.5) : 0),
      "YXZ",
    );
    wrist.pose(100, held ? 0 : cover ? 0.23 : 0.91);
  };
}

export function repairView(parent: T.Group, bike: Repair) {
  const root = group(parent, panel.x, panel.y, panel.z);
  root.rotation.y = Math.PI / 2;
  root.name = "Service panel";
  const frame = group(root);
  box(frame, ink, 0, 0, -0.088, 0.7, 0.49, 0.221);
  box(frame, 0x245357, 0, 0, 0.007, 0.715, 0.465, 0.019);
  for (const s of [-1, 1]) {
    box(frame, steel, s * 0.36, 0, 0.022, 0.016, 0.49, 0.07);
    box(frame, steel, 0, s * 0.245, 0.022, 0.734, 0.016, 0.07);
  }
  bake(frame);
  const hatch = group(root);
  const face = group(hatch),
    fuses = fuseTray(hatch);
  const lid = cover(root),
    gauge = ammeter(face),
    hands = tools(root);
  const cables = bike.wires.map((w, i) => lead(face, w, i));
  const light = lamp(parent, 0, 1.653, 1.319, 0.197, 0xfff0ac);
  light.scale.z = 0.058;
  const beamGeometry = new T.CylinderGeometry(0.136, 0.86, 3.8, 24, 1, true);
  const beam = new T.Mesh(
    beamGeometry,
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader:
        "varying float t; void main(){t=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying float t; void main(){gl_FragColor=vec4(1.,.72,.24,.14*t*t*t);}",
    }),
  );
  beam.rotation.x = -Math.PI / 2 - 0.27;
  beam.position.set(0, 1.147, 3.2);
  parent.add(beam);
  const pool = new T.Mesh(
    new T.CircleGeometry(1, 32),
    new T.MeshBasicMaterial({
      color: 0xffdc77,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(0.85, 1.75, 1);
  pool.position.set(0, 0.04, 3.55);
  parent.add(pool);
  let last: Chores | undefined,
    wasActive = false;
  return (jobs: Chores, reduced: boolean) => {
    if (last === jobs && jobs.active !== "repair" && !wasActive) return;
    last = jobs;
    wasActive = jobs.active === "repair";
    const b = jobs.repair;
    lid(b);
    hatch.visible = b.lid > 0.035;
    if (hatch.visible) {
      // The plugs sit in a spring tray that slides out as the door opens.
      hatch.position.z =
        -0.133 * (1 - T.MathUtils.smoothstep(b.lid, 0.07, 0.48));
      fuses(b);
      face.visible = b.inserted > 0.18;
      gauge(b);
      cables.forEach((f, i) =>
        f(b.wires[i], b.grabbed === i && b.stage === "wires", reduced),
      );
    }
    hands(b, jobs.active === "repair" && jobs.camera > 0.94);
    const on = b.power > 0.82;
    const spark =
      !reduced &&
      jobs.active === "repair" &&
      jobs.blend < 0.7 &&
      Math.sin(jobs.blend * 39) > 0;
    light.material.color.setHex(
      on ? 0xfffabe : b.live || spark ? 0xeb8521 : 0x736557,
    );
    pool.visible = beam.visible = on;
  };
}
