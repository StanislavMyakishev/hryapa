import * as T from "three";
import { bake, box, group, ring } from "../../../render/shapes";
import { type Chores } from "./chores";
import { type Repair } from "./repair";
import {
  bench,
  bead,
  torqueBand,
  stem,
  restingValve,
  center,
  deck,
  depthScale,
  armX,
  studX,
  studY,
  pivotY,
  springWell,
  lockWell,
  spare,
  scrap,
  seal,
  tray,
  workSeat,
  type Point,
} from "./bench";
import {
  casting,
  disc,
  fastener,
  iron,
  bright,
  ink,
  lid,
  keepers,
  rockerShaft,
  sides,
  steel,
  valve,
  valveSpring,
  sealRing,
} from "./engine-model";
import { compressionView } from "./compression-view";
import { contactMaterial } from "../barn-props";
import { benchTools } from "./bench-tools";
import { ratchetArc } from "./ratchet";

function worktop(parent: T.Group) {
  const g = group(parent);
  // Rubber, stitched cloth and a steel tray on the existing wood bench.
  box(g, 0x382419, -0.21, -0.008, 0, 0.73, 0.853, 0.007);
  box(g, 0x263936, -0.216, 0, 0.007, 0.716, 0.84, 0.011);
  for (let i = 0; i < 42; i++)
    box(g, 0x304341, -0.558 + i * 0.0167, 0, 0.014, 0.006, 0.808, 0.003);
  box(g, 0x111618, center.x + 0.009, -0.014, 0.018, 0.52, 0.418, 0.007);
  for (const s of sides) {
    box(g, iron, center.x + s * 0.208, 0, 0.029, 0.042, 0.34, 0.023);
    box(g, 0x84291c, tray.x + s * 0.238, tray.y, 0.012, 0.084, 0.488, 0.013);
  }
  box(g, 0x9b3024, tray.x, tray.y, 0.009, 0.523, 0.507, 0.012);
  for (let j = 0; j < 2; j++)
    box(
      g,
      0xd78e66,
      tray.x - 0.234 + j * 0.015,
      tray.y,
      0.021,
      0.006,
      0.489,
      0.002,
    );
  box(g, 0x4e2a1c, 0.357, -0.288, 0.002, 0.533, 0.198, 0.009);
  box(g, steel, 0.353, -0.282, 0.01, 0.527, 0.189, 0.013);
  for (const a of [springWell, lockWell, scrap]) {
    box(g, iron, a.x, a.y, 0.018, 0.151, 0.162, 0.008);
    box(g, 0x616668, a.x, a.y, 0.024, 0.135, 0.146, 0.006);
    ring(g, 0x4d5053, a.x, a.y, 0.027, 0.048, 0.002);
  }
  // Sockets and their size marks live beyond the working area.
  for (let j = 0; j < 7; j++) {
    const x = -0.477 + j * 0.084;
    box(g, iron, x, 0.354, 0.022, 0.085, 0.095, 0.018);
    const r = 0.019 + 0.0027 * j;
    disc(g, steel, x, 0.354, 0.057, r, 0.064);
    disc(g, ink, x, 0.354, 0.089, r * 0.76, 0.006, true);
    ring(g, bright, x, 0.354, 0.09, r - 0.003, 0.002);
  }
  for (let j = 0; j < 2; j++) {
    const wrench = group(g, -0.66 - j * 0.108, -0.081, 0.027);
    wrench.rotation.z = -0.105;
    box(wrench, iron, 0.007, -0.005, -0.013, 0.036, 0.448, 0.016);
    box(wrench, steel, 0, 0, 0, 0.036, 0.448, 0.017);
    box(wrench, iron, 0, 0, 0.009, 0.016, 0.265, 0.002);
    for (const s of sides) ring(wrench, steel, 0, s * 0.263, 0, 0.044, 0.014);
  }
  bake(g);
}

function valveSeat(parent: T.Group) {
  const marks = workSeat.map((p, i) => {
    const g = group(parent);
    g.position.set(
      p.x * depthScale(0.304) - center.x,
      -p.y * depthScale(0.304) + center.y,
      -0.134,
    );
    g.rotation.z = (-i * Math.PI) / 8;
    for (let j = 0; j < 5; j++)
      box(
        g,
        j % 2 ? 0x412213 : 0x261d17,
        0.009 * Math.sin(j + i),
        0.007 * (j - 2),
        -0.001 * j,
        0.012 + 0.006 * (j % 3),
        0.012,
        0.003,
      ).rotation.z = i * j;
    const mesh = bake(g);
    return { g, mesh };
  });
  const carbon = marks[0].mesh.material as T.MeshStandardMaterial;
  const compound = carbon.clone();
  compound.color.setRGB(6, 9, 13);
  const polish = group(parent, armX, 0, -0.142);
  ring(polish, bright, 0, 0, 0, 0.083, 0.0036);
  bake(polish);
  return (b: Repair) => {
    polish.visible = b.reached("lap");
    polish.scale.setScalar(b.stage === "lap" ? 0.71 + 0.29 * b.progress : 1);
    for (const [i, m] of marks.entries()) {
      const paste = b.reached("wipe");
      m.g.visible = !b.reached("oil") && b.dirt[i] > 0;
      if (!m.g.visible) continue;
      m.g.scale.setScalar(0.45 + 0.55 * b.dirt[i]);
      m.mesh.material = paste ? compound : carbon;
    }
  };
}

function surfaceDetail(valve: T.Group, seal: T.Group) {
  // Coat the stem itself, so the oil follows the valve back into the guide.
  const film = stem.map((p) => {
    const g = group(valve, 0, 0, restingValve.x - p.x);
    disc(g, 0xb96914, 0, 0, 0, 0.013, 0.0192);
    box(g, 0xffdb79, 0.011, 0.005, 0, 0.004, 0.004, 0.0192);
    bake(g);
    return g;
  });
  // One continuous rubber lip. Sink it into the groove under the finger.
  const path = new T.CatmullRomCurve3(
    bead.map((p) => new T.Vector3(p.x, p.y, 0)),
    true,
  );
  const lip = new T.TubeGeometry(path, bead.length, 0.009, 6, true);
  const positions = lip.getAttribute("position");
  const rest = positions.clone();
  const colors = new T.BufferAttribute(
    new Float32Array(positions.count * 3),
    3,
  );
  lip.setAttribute("color", colors);
  const rim = new T.Mesh(
    lip,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
  );
  seal.add(rim);
  const light = new T.Color(0xffcb70),
    dark = new T.Color(0x482217),
    tint = new T.Color();
  let last = -1;
  return (b: Repair) => {
    if (valve.visible) {
      for (let i = 0; i < film.length; i++) {
        const amount = b.oil.coverage[i];
        film[i].visible = amount > 0 && !b.reached("upright");
        film[i].scale.z = amount;
      }
    }
    if (!seal.visible) return;
    const value =
      b.stage === "gasket" ? 0 : b.stage === "seatSeal" ? b.progress : 1;
    if (last === value) return;
    last = value;
    for (let i = 0; i <= bead.length; i++) {
      const press = b.gasket.coverage[i % bead.length];
      tint.lerpColors(light, dark, press);
      for (let j = 0; j <= 6; j++) {
        const k = i * 7 + j;
        positions.setZ(k, 0.014 + rest.getZ(k) - press * 0.012);
        colors.setXYZ(k, tint.r, tint.g, tint.b);
      }
    }
    positions.needsUpdate = colors.needsUpdate = true;
  };
}

function mountedParts(root: T.Group) {
  const shade = contactMaterial();
  const surface = new T.PlaneGeometry();
  function shadow(w: number, h: number) {
    const patch = new T.Mesh(surface, shade);
    patch.scale.set(w, h, 1);
    root.add(patch);
    return patch;
  }
  const headShadow = shadow(0.885, 0.65);
  headShadow.position.set(center.x, -0.032, 0.021);
  const plateShadow = shadow(0.786, 0.611);
  const stemShadow = shadow(0.396, 0.163);
  const coilShadow = shadow(0.21, 0.18);
  const body = group(root, center.x, center.y, deck);
  casting(body);
  const marks = valveSeat(body);
  const cover = lid(root),
    bridge = rockerShaft(root),
    sealStrip = sealRing(root);
  const inlet = valveSpring(body);
  inlet.position.set(-armX, 0, 0.005);
  keepers(body).position.set(-armX, 0, 0.084);
  const old = valve(root, true),
    fresh = valve(root, false);
  const spring = valveSpring(root),
    locks = keepers(root);
  const studs = Array.from({ length: 6 }, () => fastener(root));
  const finish = surfaceDetail(fresh, sealStrip);
  const movable = [
    cover,
    bridge,
    spring,
    locks,
    sealStrip,
    old,
    fresh,
    ...studs,
  ];
  // Small snap motions use simulation time so a pause freezes falling hardware.
  const rests = movable.map(() => ({
    position: new T.Vector3(),
    rotation: new T.Quaternion(),
    initialized: false,
  }));
  let last: Repair | undefined;
  let previous = 0;
  function put(g: T.Group, at: Point, z: number, angle = 0) {
    g.position.set(at.x, at.y, z);
    g.rotation.set(angle, 0, 0);
  }
  function carry(g: T.Group, b: Repair, tilt = 0, z = 0.37) {
    const s = depthScale(z);
    g.position.set(b.cursor.x * s, b.cursor.y * s, z);
    g.rotation.set(tilt, 0.08, -0.05, "XYZ");
  }
  return (b: Repair, reduced: boolean) => {
    const f = b.flipped,
      arc = f === 1 ? 0 : Math.sin(f * Math.PI);
    const op = b.op;
    const engaged =
      op.kind === "wrench" && b.grabbed >= 0
        ? studs[b.grabbed + (op.bolts.length === 2 ? 4 : 0)]
        : undefined;
    body.rotation.x = -f * Math.PI;
    body.position.z = deck + 0.108 * arc;
    marks(b);
    const outside = b.reached("unbolt") && !b.reached("snug");
    const shaftOut = b.reached("compress") && !b.reached("secure");
    const loose =
      b.op.kind === "carry" && b.grabbed >= 0 ? b.op.part : undefined;
    const rockersVisible = outside || loose === "lid";
    bridge.visible = rockersVisible;
    const stowing = b.stage === "coverOff" || b.stage === "springOff";
    const turn = stowing ? b.travel : 1 - b.travel;
    if (loose === "lid")
      carry(cover, b, turn * Math.PI, 0.378 + 0.107 * Math.sin(turn * Math.PI));
    else if (outside) put(cover, tray, 0.096, Math.PI);
    else put(cover, center, 0.272);
    if (loose === "rockers") carry(bridge, b);
    else if (shaftOut) put(bridge, tray, 0.184);
    else put(bridge, { x: center.x, y: center.y + pivotY }, 0.236);
    sealStrip.visible = b.reached("gasket") && outside;
    if (loose === "seal") carry(sealStrip, b, turn * 0.91);
    else if (b.stage === "gasket") {
      put(sealStrip, { x: seal.x, y: seal.y + 0.03 }, 0.203, 0.959);
    } else put(sealStrip, center, 0.196);
    for (let i = 0; i < 6; i++) {
      const bolt = studs[i];
      const isShaft = i >= 4;
      const stowed = isShaft
        ? shaftOut || b.stage === "shaftOff"
        : outside || b.stage === "coverOff";
      const current = isShaft
        ? b.stage === "unbolt" || b.stage === "secure"
        : b.stage === "uncover" || b.stage === "snug" || b.stage === "torque";
      const index = isShaft ? i - 4 : i;
      const measuring = b.stage === "torque" && !isShaft && index === b.grabbed;
      const off = measuring
        ? Math.min(1, b.stroke / torqueBand.low)
        : current
          ? b.turns[index]
          : 0;
      const removing = b.stage === "uncover" || b.stage === "unbolt";
      const raise = removing
        ? off * 0.048
        : b.stage === "snug"
          ? 0.012 + (1 - off) * 0.027
          : (b.stage === "torque" ? 0.012 : 0.039) * (1 - off);
      const lifted = stowed || (current && removing && off >= 1);
      bolt.visible = !isShaft || rockersVisible;
      if (lifted)
        put(bolt, { x: -0.477 + i * 0.084, y: 0.268 }, 0.044, Math.PI / 2);
      else {
        const sx = isShaft
          ? armX * sides[index]
          : (i === 0 || i === 3 ? -1 : 1) * studX;
        const sy = isShaft ? pivotY : (i % 2 === 0 ? 1 : -1) * studY;
        put(
          bolt,
          { x: center.x + sx, y: center.y + sy },
          (isShaft ? 0.27 : 0.283) + (current ? raise : 0),
        );
        if (current && op.kind === "wrench")
          bolt.rotation.z =
            op.direction *
            off *
            (b.stage === "torque"
              ? torqueBand.low * 1.8
              : op.travel * ratchetArc);
      }
    }
    const packOut = b.reached("invert") && !b.reached("squeeze");
    const free = b.reached("ease") && !b.reached("relax");
    const top = { x: center.x + armX, y: center.y };
    if (loose === "spring") carry(spring, b, turn * 1.14);
    else if (packOut)
      put(spring, { x: springWell.x, y: springWell.y + 0.038 }, 0.079, 1.23);
    else put(spring, top, deck + 0.005);
    spring.scale.z = 1 - b.compression * 0.44;
    if (loose === "keepers") carry(locks, b);
    else if (free) put(locks, lockWell, 0.042);
    else put(locks, top, deck + 0.084);
    const extracted = b.reached("brush");
    const newIn =
      b.reached("lap") && (!b.reached("wipe") || b.reached("upright"));
    const fitted = extracted ? fresh : old;
    if (extracted) put(old, scrap, 0.084, 0.18);
    fresh.visible = extracted;
    if (!newIn) {
      put(fresh, restingValve, 0.104, Math.PI / 2);
      fresh.rotation.order = "ZXY";
      fresh.rotation.z = -Math.PI / 2;
    }
    if (!extracted || newIn) {
      const a = body.rotation.x;
      fitted.position.set(
        top.x,
        top.y + 0.138 * Math.sin(a),
        body.position.z - 0.138 * Math.cos(a),
      );
      fitted.rotation.set(
        Math.PI + a,
        0,
        b.stage === "lap" && b.grabbed >= 0 ? (b.cursor.x - b.next.x) * 17 : 0,
        "XYZ",
      );
    }
    if (loose === "burnt") carry(old, b, 0.24, 0.437);
    if (loose === "valve") {
      const lay = b.stage === "lift" ? b.travel : 1 - b.travel;
      carry(fresh, b, 0.09, 0.49);
      fresh.rotation.y = (-lay * Math.PI) / 2;
      fresh.position.x -= 0.075 * lay;
    }
    finish(b);
    if (!reduced && b.stage === "lap" && b.grabbed >= 0)
      fresh.position.z += 0.002 * Math.sin(b.elapsed * 28);
    const dt = b.elapsed - previous;
    plateShadow.position.set(cover.position.x, cover.position.y - 0.045, 0.023);
    plateShadow.visible = outside || loose === "lid";
    stemShadow.visible = extracted && !newIn;
    stemShadow.position.set(spare.x, spare.y - 0.011, 0.019);
    coilShadow.visible = packOut;
    coilShadow.position.set(springWell.x + 0.006, springWell.y - 0.019, 0.029);
    for (const [i, piece] of movable.entries()) {
      const rest = rests[i];
      if (
        !reduced &&
        piece !== engaged &&
        rest.initialized &&
        last === b &&
        dt >= 0 &&
        dt < 0.24 &&
        !arc
      ) {
        const lag = Math.exp(-dt * (loose ? 36 : 20));
        piece.position.lerp(rest.position, lag);
        piece.quaternion.slerp(rest.rotation, lag);
      }
      rest.initialized = piece.visible && !arc;
      rest.position.copy(piece.position);
      rest.rotation.copy(piece.quaternion);
    }
    previous = b.elapsed;
    last = b;
    return engaged;
  };
}

function headlight(parent: T.Group) {
  const light = new T.Mesh(
    new T.SphereGeometry(1, 12, 8),
    new T.MeshBasicMaterial({ color: 0xfff0ac }),
  );
  light.position.set(0, 1.653, 1.319);
  light.scale.set(0.197, 0.197, 0.058);
  parent.add(light);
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

  return (running: boolean) => {
    light.material.color.setHex(running ? 0xfffabe : 0x736557);
    pool.visible = beam.visible = running;
  };
}

function station(parent: T.Group) {
  const surface = group(parent, bench.x, bench.y, bench.z);
  surface.rotation.x = -Math.PI / 2;
  surface.name = "Cylinder head overhaul";
  worktop(surface);
  const parts = mountedParts(surface);
  const tools = benchTools(surface);
  return (jobs: Chores, reduced: boolean) => {
    surface.visible =
      (jobs.repair.elapsed > 0 || jobs.atBench) && jobs.repair.onBench;
    if (!surface.visible) return;
    const bolt = parts(jobs.repair, reduced || !jobs.atBench);
    tools(jobs.repair, jobs.atBench, reduced, bolt);
  };
}
export function repairView(parent: T.Group) {
  const lamp = headlight(parent);
  let tester: ReturnType<typeof compressionView> | undefined;
  let work: ReturnType<typeof station> | undefined;
  let last: Chores | undefined,
    wasActive = false;
  return (jobs: Chores, reduced: boolean) => {
    if (last === jobs && jobs.active !== "repair" && !wasActive) return;
    last = jobs;
    wasActive = jobs.active === "repair";
    lamp(jobs.repair.power > 0.95);
    if (wasActive) tester ??= compressionView(parent);
    tester?.(jobs.repair, wasActive && jobs.blend >= 0.5, reduced);
    if (jobs.atBench) work ??= station(parent);
    work?.(jobs, reduced);
  };
}
