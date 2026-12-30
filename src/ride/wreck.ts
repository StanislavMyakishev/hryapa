import * as T from "three";
import { group } from "../render/shapes";
import { roadPoint } from "./cars";
import type { Ride } from "./course";
import { flight } from "./collision";

const smooth = T.MathUtils.smoothstep;
const vec = () => new T.Vector3();

// Place each piece of the wreck on its own tangent to the road. The road
// can change elevation significantly between impact and the final slide.
function place(frame: T.Object3D, r: Ride, forward: number, side: number) {
  const q = roadPoint(r, forward, side, frame.position);
  frame.rotation.set(
    -Math.atan(q.bank),
    Math.PI * 0.5 - Math.atan(q.dx),
    Math.atan(q.dy / q.width),
    "YZX",
  );
}

function leg(body: T.Object3D, side: number) {
  const tag = side < 0 ? "L" : "R";
  const thigh = body.getObjectByName("Thigh" + tag)!;
  const boot = body.getObjectByName("Boot" + tag)!;
  // Reparent around the existing hip and knee pivots without changing the riding pose.
  boot.position.sub(thigh.position);
  thigh.add(boot);
  return (lift: number, kick: number, settle: number) => {
    thigh.rotation.set(
      -side * (0.29 * lift + 0.23 * kick),
      0.05 * side * lift,
      (-1.16 + 0.11 * side) * lift +
        (0.475 + 0.12 * side) * kick -
        (0.164 + 0.039 * side) * settle,
    );
    boot.rotation.z = 1.45 * lift - 0.76 * kick - (0.22 + 0.14 * side) * settle;
  };
}

function debris(scene: T.Scene) {
  const origin = group(scene);
  const shards = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial(),
    50,
  );
  const chip = new T.Object3D();
  for (let i = 0; i < 50; i++)
    shards.setColorAt(
      i,
      new T.Color([0xffdb72, 0x211c28, 0xff8126, 0xfffaca, 0xadadae][i % 5]),
    );
  shards.frustumCulled = false;
  origin.add(shards);
  return (r: Ride) => {
    const c = r.crash;
    origin.visible = !!c && c.age < 1.6;
    if (!c || !origin.visible) return;
    place(origin, r, 0, r.side);
    if (c.club) origin.position.y += 0.82;
    for (let i = 0; i < 50; i++) {
      const a = i * 2.39996,
        t = Math.max(0, c.age - 0.018 * (i % 9)),
        u = t * (2 - Math.min(t, 1));
      const h = 0.63 + t * (1.9 + 2.35 * Math.cos(i * 13.4) - 5.65 * t);
      const spark = i % 5 !== 1 && i % 5 !== 4;
      const len = spark ? 0.173 : 0.057;
      chip.position.set(
        0.9 + u * (Math.cos(a) * 2.1 - 0.78),
        Math.max(0.038, h),
        u * Math.sin(a) * 2.66,
      );
      chip.rotation.set(i + t * 2, -a, t * (spark ? -2 : 8));
      chip.scale
        .set(len, spark ? 0.016 : 0.033, spark ? 0.015 : 0.05)
        .multiplyScalar(
          (1 - smooth(t, 0.31, spark ? 0.82 : 1.55)) * (t === 0 ? 0 : 1),
        );
      chip.updateMatrix();
      shards.setMatrixAt(i, chip.matrix);
    }
    shards.instanceMatrix.needsUpdate = true;
  };
}

type Arm = (
  free: number,
  draw: number,
  flick: number,
  wind: number,
  custom?: T.Vector3,
) => T.Vector3;

export type Remount = import("./race").RecoveryPose & {
  surface: {
    x: number;
    y: number;
    z: number;
    bank: number;
    slope: number;
    angle: number;
  };
};
export function makeWreck(
  scene: T.Scene,
  base: T.Group,
  lean: T.Group,
  rig: T.Group,
  body: T.Group,
  left: Arm,
  right: Arm,
) {
  const ground = group(scene),
    spin = group(ground);
  const club = rig.getObjectByName("Club")!,
    loose = group(scene);
  const hand = vec(),
    debrisAt = debris(scene);
  const legs = [leg(body, -1), leg(body, 1)];
  const crest = body.getObjectByName("Crest")!;
  const riderMeshes: T.Mesh[] = [];
  body.traverse((m) => {
    if (m instanceof T.Mesh) riderMeshes.push(m);
  });
  const inverse = new T.Matrix4(),
    local = new T.Matrix4();
  function clearance() {
    ground.updateMatrixWorld(true);
    inverse.copy(ground.matrixWorld).invert();
    let low = 0;
    for (const m of riderMeshes) {
      const attr = m.geometry.getAttribute("position");
      const e = local.multiplyMatrices(inverse, m.matrixWorld).elements;
      for (let i = 0; i < attr.count; i++)
        low = Math.min(
          low,
          attr.getX(i) * e[1] +
            attr.getY(i) * e[5] +
            attr.getZ(i) * e[9] +
            e[13],
        );
    }
    return 0.014 - low;
  }
  // The rider and machine use separate ground frames. On a bank the
  // shoulder can sit a metre higher than the bike after the slide.
  function remount(f: Remount) {
    const { surface: q, fly, rise, mount, stride, dir } = f;
    if (body.parent !== spin) {
      spin.add(body);
      body.scale.copy(rig.scale);
      body.position.set(0.61 * rig.scale.x, -2 * rig.scale.y, 0);
    }
    club.visible = false;
    lean.rotation.x = dir * 1.49 * f.tip;
    lean.position.y = 0.36 * f.tip;
    ground.position.set(q.x, q.y + 0.013, q.z);
    ground.rotation.set(-q.bank, Math.PI * 0.5 - q.angle, q.slope, "YZX");
    const upright = fly * (1 - mount),
      down = fly * (1 - rise);
    spin.rotation.set(
      dir * (Math.sin(Math.PI * fly) * 0.82 + down * 0.73),
      dir * 1.97 * smooth(f.run, 0, 0.31) * (1 - smooth(f.run, 0.64, 1)),
      -Math.PI * 2 * fly + 1.52 * down - 0.24 * stride,
      "YZX",
    );
    const lift = smooth(fly, 0, 0.35) * (1 - mount);
    for (const [i, pose] of legs.entries())
      pose(
        lift,
        Math.sin(fly * Math.PI) * 0.77 + (i ? 1 : -1) * stride * 0.83,
        down,
      );
    for (const side of [-1, 1]) {
      const arm = side < 0 ? left : right;
      arm(
        1,
        0,
        0,
        0,
        hand.set(
          0.44 + side * 0.49 * stride,
          2.1 - 0.48 * rise + Math.sin(fly * Math.PI) * 1.08,
          side * (0.66 + 0.85 * down),
        ),
      );
    }
    spin.position.set(0, 0, 0);
    const contact = clearance();
    spin.position.y = f.lift + contact * upright + 0.18 * (1 - upright);
    // Blend between the hip-centred tumble pivot and the riding origin.
    spin.position.x = -0.61 * rig.scale.x * (1 - upright);
    spin.position.y += (2 * rig.scale.y - 0.18) * (1 - upright);
    return ground;
  }
  function update(r: Ride, fall?: Remount) {
    const c = r.crash;
    debrisAt(r);
    if (fall) return remount(fall);
    club.visible = true;
    if (!c) {
      if (body.parent !== rig) {
        rig.add(body, club);
        body.position.set(0, 0, 0);
        body.scale.setScalar(1);
        club.scale.setScalar(1);
        for (const leg of legs) leg(0, 0, 0);
      }
      return;
    }
    const t = c.travel,
      b = c.slide,
      sign = c.sign;
    const lift = smooth(t, 0, 0.33),
      stretch = smooth(t, 0.46, 1),
      settle = smooth(b, 0, 0.53);
    const skid = smooth(c.age, 0.085, 1.67);
    // The front wheel folds under the bike. The bike tips and slides at
    // a different rate from the rider, who carries on over the bonnet.
    const bank = smooth(t, 0, 0.45);
    place(
      base,
      r,
      skid * (c.slideOut ? 7.6 : 5.16) -
        (c.club || c.slideOut ? 0 : 1.6) *
          Math.sin(Math.PI * smooth(t, 0, 0.55)),
      r.side + sign * (c.club || c.slideOut ? 0.35 : 2.35) * smooth(t, 0, 0.28),
    );
    base.rotateY(-sign * ((c.slideOut ? 3.9 : 0.62) * skid + 2.13 * bank));
    lean.rotation.x = lean.rotation.x * (1 - bank) + sign * bank * 1.53;
    rig.position.y = 0;
    lean.position.y =
      c.height * (1 - bank) + 0.35 * bank + 0.32 * Math.sin(Math.PI * bank);
    rig.rotation.z = -0.49 * Math.sin(Math.PI * bank);
    if (t === 0) return;
    if (body.parent !== spin) {
      spin.add(body);
      loose.add(club);
      body.scale.copy(rig.scale);
      body.position.set(0.61 * rig.scale.x, -2 * rig.scale.y, 0);
      club.scale.setScalar(rig.scale.x);
    }
    place(ground, r, c.forward - 0.33, r.side + c.lateral);
    spin.rotation.set(
      (1 - lift) * r.lean +
        (c.club ? 1.47 : c.slideOut ? 1.26 : 0.52) *
          sign *
          Math.sin(Math.PI * t) +
        0.18 * sign * Math.sin(2 * Math.PI * settle),
      -sign * ((c.slideOut ? 2.16 : 0.11) * t + 0.135 * b * (2 - b)),
      (c.slideOut ? 2 : -4.285) * t - 0.17 * settle,
      "YZX",
    );
    spin.position.set(0, 0, 0);
    const kick = lift * (1 - stretch);
    for (const leg of legs) leg(lift, kick, settle);
    crest.rotation.set(
      0.16 * sign * stretch,
      sign * 0.55 * stretch,
      -0.49 * kick + 0.12 * Math.sin(Math.PI * settle) - 0.54 * stretch,
    );
    for (const side of [-1, 1]) {
      const arm = side < 0 ? left : right;
      const wave = Math.sin(t * 5 + side * 0.79);
      arm(
        1,
        0,
        0,
        0,
        hand.set(
          0.42 * (1 - lift) -
            0.42 * lift +
            0.61 * kick * wave -
            (0.401 - 0.246 * side) * stretch,
          2.19 + 0.93 * kick + 0.24 * wave * lift + side * 0.61 * stretch,
          side * (0.71 + 0.93 * lift - 0.36 * kick),
        ),
      );
    }
    const settleAt = c.slideOut ? 0.16 : 0.83;
    spin.position.y =
      c.rise +
      (t > settleAt
        ? T.MathUtils.lerp(
            0.224,
            clearance(),
            smooth(t, settleAt, c.slideOut ? 0.47 : 1),
          )
        : 0.224 * smooth(t, 0, settleAt));
    place(loose, r, 2.1 * t + 2.3 * b, r.side + sign * (0.78 * t + 0.22 * b));
    club.position.set(
      0,
      0.061 + 1.23 * (1 - t) + 7.3 * t * (1 - t),
      0.7 * (1 - lift),
    );
    club.rotation.set(
      0.68 * (1 - t),
      6.49 * t + 1.24 * b,
      Math.PI * 0.5 * smooth(t, 0, 1) + 5.2 * Math.sin(Math.PI * t),
    );
    return ground;
  }
  return { update, riderMeshes };
}

// Pull alongside the rider without placing the camera behind the oncoming
// vehicle. The reduced motion path keeps a fixed chase angle and no shake.
export function followCrash(
  r: Ride,
  cam: T.PerspectiveCamera,
  aim: T.Vector3,
  eye: T.Vector3,
  motion: number,
) {
  const c = r.crash!;
  const t = c.travel,
    b = c.slide;
  const pan = smooth(c.age, 0.04, 0.62);
  const turn = smooth(c.age, 0.05, 1.97) * motion;
  const angle = turn * 1.75;
  const radius = 5.13 - 1.42 * turn;
  const side = r.side + c.lateral;
  const shake =
    0.084 *
    motion *
    (1 -
      smooth(c.age, 0.08, 0.36) +
      0.5 * (1 - smooth(Math.abs(c.age - flight), 0.015, 0.17)));
  const lateral = T.MathUtils.clamp(
    side + c.sign * (radius * Math.sin(angle) + 1.15 * Math.sin(Math.PI * t)),
    -5.22,
    5.22,
  );
  roadPoint(r, c.forward - Math.cos(angle) * radius, lateral, eye);
  eye.y +=
    2.42 +
    0.42 * Math.sin(Math.PI * t) -
    0.87 * turn +
    0.63 * b +
    shake * Math.sin(c.age * 112);
  roadPoint(r, c.forward - 0.11, side, aim);
  aim.y += 0.39 + c.rise * 0.84 + 0.25 * b;
  cam.position.lerp(eye, pan);
  cam.lookAt(aim);
  cam.rotateY(0.226 * smooth(b, 0.16, 1) * smooth(cam.aspect, 1, 1.52));
  cam.rotateZ(
    shake * 0.69 * Math.cos(c.age * 84) +
      motion * c.sign * 0.072 * Math.sin(Math.PI * t),
  );
}
