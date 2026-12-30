import * as T from "three";
import { appleHand } from "../../../player/classic-hands";
import { bake, box, cyl, group } from "../../../render/shapes";
import { type Chores } from "./chores";
import { panel, type Repair } from "./repair";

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

function makeHose(root: T.Group, w: Repair["hoses"][number], i: number) {
  const side = i ? 1 : -1;
  const socket = group(root, w.endX, w.endY, 0.023);
  const fitting = group(socket);
  disc(fitting, steel, 0, 0, 0, 0.072, 0.024);
  disc(fitting, gold, 0, 0, 0.014, 0.063, 0.024);
  disc(fitting, ink, 0, 0, 0.03, 0.056, 0.012);
  bake(fitting);
  const cap = group(root);
  const brass = group(cap);
  disc(brass, gold, 0, 0, -0.027, 0.034, 0.052);
  disc(brass, steel, 0, 0, -0.008, 0.058, 0.019);
  disc(brass, ink, 0, 0, 0.003, 0.054, 0.013);
  for (let n = 0; n < 12; n++) {
    const angle = (n * Math.PI) / 6;
    box(
      brass,
      gold,
      Math.sin(angle) * 0.051,
      Math.cos(angle) * 0.051,
      -0.002,
      0.009,
      0.011,
      0.016,
    ).rotation.z = -angle;
  }
  cyl(brass, ink, 0, -0.052, -0.015, 0.033, 0.056);
  cyl(brass, steel, 0, -0.075, -0.015, 0.036, 0.02);
  bake(brass);
  // Matching profiles stay legible even when the hose colors look similar.
  const key = (parent: T.Group, z: number) => {
    const g = group(parent, 0, 0, z);
    if (i) {
      box(g, w.color, 0, 0, 0, 0.081, 0.081, 0.008);
      box(g, ink, 0, 0, 0.005, 0.048, 0.048, 0.006);
    } else {
      disc(g, w.color, 0, 0, 0, 0.045, 0.008);
      disc(g, ink, 0, 0, 0.005, 0.027, 0.006);
    }
    bake(g, new T.MeshBasicMaterial({ vertexColors: true }));
  };
  key(socket, 0.039);
  key(cap, 0.022);
  const status = lamp(socket, 0, 0.096, 0.02, 0.012, ink);
  const arrows = group(root, side * 0.244, -0.012, 0.072);
  for (const s of [-1, 1]) {
    box(arrows, w.color, s * 0.012, 0, 0, 0.034, 0.009, 0.005).rotation.z =
      -s * 0.67;
  }
  bake(arrows, new T.MeshBasicMaterial({ vertexColors: true }));

  // Reuse a single continuous sleeve. Transport its cross section along
  // the bend so there are no gaps or dark seams between rigid segments.
  const length = 24,
    sides = 10;
  const skin = new T.CylinderGeometry(1, 1, 1, sides, length, true);
  const { position, normal } = skin.attributes;
  const tube = new T.Mesh(
    skin,
    new T.MeshStandardMaterial({
      color: w.color,
      roughness: 0.72,
      emissive: w.color,
      emissiveIntensity: 0.16,
    }),
  );
  tube.frustumCulled = false;
  root.add(tube);
  const curve = new T.CubicBezierCurve3();
  const p = new T.Vector3(),
    tangent = new T.Vector3(),
    a = new T.Vector3(),
    b = new T.Vector3();
  const circle = Array.from({ length: sides + 1 }, (_, n) => {
    const angle = (n * 2 * Math.PI) / sides;
    return { cos: Math.cos(angle), sin: Math.sin(angle) };
  });
  const lastTip = new T.Vector3();
  const foot = group(root, side * 0.295, -0.195, 0.03);
  disc(foot, steel, 0, 0, 0, 0.041, 0.027);
  disc(foot, ink, 0, 0, 0.018, 0.033, 0.021);
  bake(foot);
  return (hose: typeof w, held: boolean, time: number, reduced: boolean) => {
    const snap = reduced ? 0 : hose.snap;
    const z = hose.connected ? 0.079 + 0.058 * snap ** 2 : held ? 0.14 : 0.099;
    // Keep the lifted coupling under the pointer as it comes toward the eye.
    const scale = held ? (panel.eye - z) / (panel.eye - 0.052) : 1;
    cap.position.set(hose.x * scale, hose.y * scale, z);
    cap.rotation.z = hose.connected || held ? 0 : -side * 0.22;
    status.material.color.setHex(hose.connected ? 0x8bef4e : 0x493a30);
    arrows.visible = !hose.connected && !held;
    arrows.position.y = -0.012 + (reduced ? 0 : Math.sin(time * 5) * 0.013);
    curve.v0.copy(foot.position);
    curve.v1.set(side * 0.338, -0.21, 0.19);
    curve.v3
      .set(0, -0.069, -0.015)
      .applyQuaternion(cap.quaternion)
      .add(cap.position);
    if (curve.v3.equals(lastTip)) return;
    lastTip.copy(curve.v3);
    curve.v2.copy(curve.v3);
    curve.v2.y = Math.max(-0.31, curve.v2.y - 0.115);
    curve.v2.z += 0.032;
    a.set(1, 0, 0);
    for (let n = 0; n <= length; n++) {
      curve.getPoint(n / length, p);
      curve.getTangent(n / length, tangent);
      b.crossVectors(a, tangent).normalize();
      a.crossVectors(tangent, b).normalize();
      for (let j = 0; j <= sides; j++) {
        const { cos, sin } = circle[j];
        const k = n * (sides + 1) + j;
        const x = cos * a.x + sin * b.x,
          y = cos * a.y + sin * b.y,
          z = cos * a.z + sin * b.z;
        normal.setXYZ(k, x, y, z);
        position.setXYZ(k, p.x + 0.023 * x, p.y + 0.023 * y, p.z + 0.023 * z);
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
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
    const hoses = b.stage === "hoses";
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
    const anchor = dial
      ? panel.dial
      : cover
        ? panel.screws[target]
        : b.hoses[target];
    const p = near ? anchor : { x: b.cursorX, y: b.cursorY };
    ring.position.set(p.x, p.y, dial ? 0.104 : cover ? 0.13 : 0.12);
    if (held && hoses) {
      const hose = b.hoses[target];
      ring.position.set(hose.endX, hose.endY, 0.078);
    }
    ring.material.color.setHex(
      held && hoses && b.aligned ? 0x94ff64 : 0xffe07e,
    );
    ring.scale.setScalar(dial ? 1.42 : held && hoses ? 1.16 : 1);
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
        p.x + (held ? 0.04 : 0.098) - (hoses ? p.x * 0.17 : 0),
        p.y - (hoses ? (held ? 0.12 : 0.156) : held ? 0.026 : 0.05),
        b.testing ? 0.232 - 0.055 * b.kick : held ? 0.207 : 0.237,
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
  const shade = new T.Mesh(
    new T.PlaneGeometry(0.345, 0.417),
    new T.MeshBasicMaterial({
      color: 0x07121a,
      transparent: true,
      opacity: 0.71,
      depthWrite: false,
    }),
  );
  shade.position.z = 0.103;
  hatch.add(shade);
  const lid = cover(root),
    gauge = ammeter(hatch),
    hands = tools(root);
  const hoses = bike.hoses.map((w, i) => makeHose(hatch, w, i));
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
      hatch.position.z =
        -0.133 * (1 - T.MathUtils.smoothstep(b.lid, 0.07, 0.48));
      shade.visible = !b.live;
      gauge(b);
      hoses.forEach((f, i) =>
        f(
          b.hoses[i],
          b.grabbed === i && b.stage === "hoses",
          b.elapsed,
          reduced,
        ),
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
