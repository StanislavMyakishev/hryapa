import * as T from "three";
import { pig } from "../farm/art";
import { headDetail } from "../render/retro";
import { group, box, bake, tip } from "../render/shapes";
import { section, type Ride } from "./course";
import { makeAmbusher } from "./highway";
import { type Rival, type Pursuer } from "./brawl";

const smooth = T.MathUtils.smoothstep;
const bikeScale = 0.626;

function marker(parent: T.Group) {
  const arrow = new T.Shape();
  arrow.moveTo(0, -0.18);
  arrow.lineTo(-0.31, 0.1);
  arrow.lineTo(-0.31, 0.25);
  arrow.lineTo(0, 0.045);
  arrow.lineTo(0.31, 0.25);
  arrow.lineTo(0.31, 0.1);
  arrow.closePath();
  const geo = new T.ShapeGeometry(arrow);
  const base = group(parent);
  const border = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ color: 0x170e1a, side: T.DoubleSide }),
  );
  border.scale.set(1.17, 1.3, 1);
  border.position.y = -0.018;
  const icon = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ color: 0xff9a27, side: T.DoubleSide }),
  );
  icon.position.z = 0.018;
  base.add(border, icon);
  return { base, icon };
}

// A single, shared burst is sufficient since a swing can hit only one rider.
export function sparks(scene: T.Scene, club: T.Object3D) {
  const contact = new T.Vector3();
  let lastAge = Infinity;
  const anchor = group(scene);
  anchor.visible = false;
  const pieces = new T.InstancedMesh(
    new T.ConeGeometry(0.047, 0.55, 4),
    new T.MeshBasicMaterial(),
    24,
  );
  pieces.frustumCulled = false;
  pieces.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const core = new T.Mesh(
    new T.IcosahedronGeometry(0.31, 0),
    new T.MeshBasicMaterial({ color: 0xfff9c8 }),
  );
  const dummy = new T.Object3D();
  for (let i = 0; i < 24; i++)
    pieces.setColorAt(i, new T.Color([0xffb523, 0xffffb4, 0xff5824][i % 3]));
  anchor.add(core, pieces);
  return (age: number, object: T.Object3D, motion: number) => {
    anchor.visible = age < 0.4;
    if (!anchor.visible) return;
    const t = age / 0.4;
    if (age < lastAge || age < 0.073) {
      club.localToWorld(contact.set(0, 1.39, 0));
      object.worldToLocal(contact);
    }
    lastAge = age;
    object.localToWorld(anchor.position.copy(contact));
    anchor.quaternion.copy(object.quaternion);
    core.scale.setScalar(Math.max(0, 1 - t * 3.4));
    for (let i = 0; i < 24; i++) {
      const a = i * 2.3999,
        r =
          (0.12 + Math.sin(t * 1.7) * (0.3 + (i % 6) * 0.17)) *
          (0.5 + 0.5 * motion);
      dummy.position.set(
        Math.sin(a) * r + 0.34 * t,
        Math.cos(a) * r + 0.28 * t - 0.83 * t * t,
        0.1 + Math.sin(i * 42) * r * 0.69,
      );
      dummy.rotation.set(Math.sin(i) * 0.6, 0, -a);
      dummy.scale.setScalar((1 - t) * (0.7 + (i % 4) * 0.26));
      dummy.updateMatrix();
      pieces.setMatrixAt(i, dummy.matrix);
    }
    pieces.instanceMatrix.needsUpdate = true;
  };
}

type TrackPose = {
  x: number;
  y: number;
  z: number;
  angle: number;
  slope: number;
  bank: number;
};
type RacePose = TrackPose & {
  lean: number;
  height: number;
  fall?: { ground: TrackPose; pose: import("./race").RecoveryPose };
};
export async function mountRival(
  scene: T.Scene,
  bike: T.Group,
  id: number,
  same = false,
  team?: string,
) {
  const root = group(scene),
    tilt = group(root),
    machine = group(tilt);
  const motor = bike.clone();
  motor.scale.setScalar(bikeScale);
  motor.rotation.y = -Math.PI * 0.5;
  machine.add(motor);
  const front = motor.getObjectByName("FrontWheel")!,
    rear = motor.getObjectByName("RearWheel")!;
  const seat = group(tilt),
    rider = group(seat);
  const {
    root: body,
    pivot,
    head,
    rig,
    wound,
    mesh,
    rear: tail,
  } = pig(rider, id);
  await rig.ready;
  // Keep the original three skinned models. Rotate the forelegs toward
  // the bars, bend the back legs along the seat and counter-rotate the face.
  body.scale.setScalar(0.264);
  body.position.y = -3.37 * 0.264;
  pivot.rotation.x = -0.37;
  head.position.set(0, 0.14, 1.83);
  head.scale.set(0.76, 0.8, 0.665);
  wound.visible = tail.visible = false;
  const knees: T.Object3D[] = [];
  for (let j = 0; j < 4; j++) {
    const frontFoot = j % 2 === 1;
    const hip = body.getObjectByName("upper" + j)!,
      knee = body.getObjectByName("lower" + j)!;
    hip.rotation.x = frontFoot ? 0.68 : -0.5;
    hip.rotation.z = (j >= 2 ? 1 : -1) * (frontFoot ? 0.014 : 0.15);
    knee.rotation.x = frontFoot ? -1.65 : 0.49;
    knees.push(knee);
  }
  const shade = new T.Mesh(
    new T.CircleGeometry(1, 16),
    new T.MeshBasicMaterial({
      color: 0x110e1c,
      transparent: true,
      opacity: 0.83,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.scale.set(0.54, 1.32, 1);
  root.add(shade);
  // A warm lens remains readable over the crest.
  const lamp = new T.Sprite(
    new T.SpriteMaterial({
      color: 0xffe6a3,
      transparent: true,
      opacity: 0.54,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const lens = document.createElement("canvas");
  lens.width = lens.height = 64;
  const ink = lens.getContext("2d")!,
    g = ink.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.21, "#ffffffe6");
  g.addColorStop(0.44, "#ffffff48");
  g.addColorStop(1, "#ffffff00");
  ink.fillStyle = g;
  ink.fillRect(0, 0, 64, 64);
  lamp.material.map = new T.CanvasTexture(lens);
  lamp.position.set(0, 1.04, 0.91);
  machine.add(lamp);
  const { base: tag, icon } = marker(root);
  // Bull bars and a pair of flared horns identify riders that will not yield.
  const bull = group(machine),
    reticle = group(root);
  if (!same) {
    box(bull, 0x291e28, 0, 0.81, 0.982, 0.92, 0.16, 0.12);
    box(bull, 0xcf3017, 0, 0.835, 1.05, 0.83, 0.082, 0.04);
    for (const dir of [-1, 1]) {
      box(
        bull,
        0xb99c72,
        dir * 0.433,
        0.85,
        1.01,
        0.26,
        0.154,
        0.18,
      ).rotation.z = dir * 0.41;
      tip(bull, 0xffefca, dir * 0.6, 1.022, 1.01, 0.112, 0.459).rotation.z =
        -dir * 0.49;
      for (const up of [-1, 1]) {
        const x = dir * 0.33,
          y = up * 0.33;
        box(reticle, 0xff4022, x, y, 0.04, 0.22, 0.07, 0.07);
        box(
          reticle,
          0xff4022,
          x + dir * 0.077,
          y - up * 0.08,
          0.04,
          0.071,
          0.232,
          0.07,
        );
      }
    }
    box(reticle, 0x250f1d, 0, 0, 0, 0.38, 0.38, 0.079).rotation.z = Math.PI / 4;
    box(reticle, 0xff3212, 0, 0, 0.043, 0.33, 0.33, 0.05).rotation.z =
      Math.PI / 4;
    box(reticle, 0xffedb5, 0, 0.05, 0.083, 0.061, 0.16, 0.03);
    box(reticle, 0xffedb5, 0, -0.091, 0.083, 0.057, 0.058, 0.03);
    bake(bull);
    bake(reticle, new T.MeshBasicMaterial({ vertexColors: true }));
  }
  if (team) {
    const paint = group(machine),
      color = parseInt(team.slice(1), 16);
    box(paint, color, 0, 0.79, -0.935, 0.73, 0.19, 0.53);
    for (const dir of [-1, 1]) {
      box(paint, color, 0.36 * dir, 0.73, -0.663, 0.14, 0.42, 0.71);
      box(paint, 0x211829, 0.37 * dir, 0.757, -0.68, 0.145, 0.111, 0.72);
    }
    bake(paint);
    const plate = document.createElement("canvas");
    plate.width = 128;
    plate.height = 72;
    const ctx = plate.getContext("2d")!;
    ctx.fillStyle = "#1e1721";
    ctx.fillRect(0, 0, 128, 72);
    ctx.fillStyle = team;
    ctx.fillRect(6, 6, 116, 60);
    ctx.fillStyle = "#180f15";
    ctx.textAlign = "center";
    ctx.font = "78px 'Jersey 10',monospace";
    ctx.fillText(["07", "23", "99"][id], 64, 59, 103);
    const map = new T.CanvasTexture(plate);
    map.colorSpace = T.SRGBColorSpace;
    const number = new T.Mesh(
      new T.PlaneGeometry(0.62, 0.35),
      new T.MeshBasicMaterial({ map }),
    );
    number.position.set(0, 0.976, -1.27);
    number.rotation.y = Math.PI;
    machine.add(number);
  }
  const ambusher = same
    ? makeAmbusher(root, tilt, machine, body, head, !!team)
    : undefined;
  lamp.visible = !same;
  function pose(r: Ride, p: Rival, motion: number, track?: RacePose) {
    const age = same ? (r.crash?.age ?? 0) : 0;
    const gap = p.gap + (same ? age * 9 : -(r.crash?.carTravel ?? 0));
    root.visible = gap < 150 && gap > -9;
    if (!root.visible) return root;
    // The road mesh is swept along world Z, so subtract the longitudinal
    // component of a lateral lane change on a bend. Keep s unwrapped.
    const lane = same ? p.lane : r.hazards.laneAt(gap, p.lane);
    const here = section(r.s);
    const ds =
      (gap - (lane - r.side) * here.dx) / Math.hypot(here.width, here.dy);
    const s = r.s + ds,
      q = section(s);
    root.position.set(q.x + lane * q.width, q.y + lane * q.bank + 0.012, -s);
    root.rotation.set(
      Math.atan(q.dy / q.width),
      -Math.atan(q.dx),
      Math.atan(q.bank),
      "YXZ",
    );
    // Stop the tumble on landing even if the player brakes to a standstill.
    const flying = Math.min(0.86, Math.max(0, p.age - 0.08)),
      kick = smooth(flying, 0, 0.45);
    const lean = T.MathUtils.clamp(q.curve * 12, -0.29, 0.29);
    const steer = p.avoid * 0.22 * (1 - smooth(gap, 2, 10));
    tilt.rotation.z = (same ? 1 : -1) * (lean + steer) * (0.45 + 0.55 * motion);
    front.rotation.z = -p.distance / (0.62 * bikeScale);
    rear.rotation.z = -p.distance / (0.655 * bikeScale);
    lamp.scale.setScalar(0.83 + smooth(gap, 10, 75) * 2);
    const slip = smooth(flying, 0, 0.43);
    machine.rotation.set(0, 0.83 * slip, (same ? 1 : -1) * 1.34 * slip);
    machine.position.set((same ? -0.69 : 0.82) * slip, 0.157 * slip, 0);
    shade.position.set(0.12 + 1.21 * slip, 0.029, -0.05);
    shade.scale.x = 0.54 + 0.33 * slip;
    seat.position.set(
      0,
      1.56 + 0.025 * motion * Math.sin(10 * r.time + id),
      -0.23,
    );
    rider.position.set(
      (same ? -1 : 1) * Math.min(2.84 * flying, Math.max(0.85, 6.17 - p.lane)),
      Math.max(-0.91, flying * (5.63 - 8.73 * flying)),
      -1.67 * flying,
    );
    rider.rotation.set(-1.6 * kick, kick * 0.83, -4.4 * flying);
    for (let j = 0; j < 4; j++)
      knees[j].rotation.x =
        (j % 2 ? -1.65 : 0.49) + kick * Math.sin(j + flying * 18) * 0.82;
    head.rotation.set(
      0.405 + 0.05 * Math.sin(r.time * 4 + id) - 0.32 * kick,
      T.MathUtils.clamp((r.side - p.lane) / Math.max(1, gap), -0.46, 0.46),
      0.08 * Math.sin(r.time * 4) + 0.47 * kick,
    );
    if (track) {
      root.position.set(track.x, track.y + 0.012, track.z);
      root.rotation.set(track.slope, -track.angle, track.bank, "YXZ");
      tilt.rotation.z = track.lean * (0.45 + 0.55 * motion);
      tilt.position.y = track.height;
      if (track.fall) {
        const { ground: g, pose: f } = track.fall;
        machine.rotation.z = f.tip * 1.48 * f.dir;
        machine.position.y = f.tip * 0.34;
        seat.position.set(
          g.x,
          g.y +
            0.72 +
            0.84 * (1 - f.fly + f.mount) +
            f.lift -
            0.37 * f.fly * (1 - f.rise),
          g.z,
        );
        // The seat lives under the half-turn that faces the bike forward.
        tilt.worldToLocal(seat.position);
        seat.position.z -= 0.23 * (1 - f.fly + f.mount);
        seat.rotation.set(
          -f.fly * 6.283,
          Math.sin(f.run * Math.PI) * 1.9,
          -f.dir * f.fly * (1 - f.rise) * 1.37,
        );
        for (let i = 0; i < 4; i++)
          knees[i].rotation.x += (i < 2 ? 1 : -1) * 0.52 * f.stride;
      } else seat.rotation.set(0, 0, 0);
    }
    if (ambusher)
      ambusher(r, p as Pursuer, age, track?.fall ? 1 : slip, motion);
    const morph = mesh.morphTargetInfluences!;
    morph[0] = p.age >= 0 ? 1 - smooth(p.age, 0.09, 0.43) : 0;
    morph[1] = p.age < 0 ? 0.85 - 0.48 * (1 - smooth(gap, 1, 12)) : 0;
    headDetail(mesh.geometry, gap * gap);
    bull.visible = !same && p.ram;
    const locked = !same && p.ram && p.age < 0 && gap > 2.65;
    reticle.visible = locked && !r.brawl.available(r.side);
    if (reticle.visible) {
      reticle.position.set(0, 2.81 + gap * 0.006, 0.2);
      reticle.scale.setScalar(
        0.87 + gap * 0.053 + 0.07 * motion * Math.sin(16 * r.time),
      );
    }
    tag.visible =
      !same && p.age < 0 && gap > 2.65 && gap < 56 && !reticle.visible;
    if (tag.visible) {
      const on =
        r.stunts.height < 0.79 &&
        r.brawl.target === p &&
        r.brawl.available(r.side);
      const scale = 0.77 + Math.max(0, gap) * 0.045;
      tag.position.set(
        0,
        2.77 + 0.12 * scale + 0.04 * Math.sin(r.time * 11),
        0.26,
      );
      tag.scale.setScalar(scale);
      icon.material.color.setHex(on ? 0xffde41 : 0xff582a);
    }
    return root;
  }
  return { root, pose };
}
export async function makeTraffic(scene: T.Scene) {
  const bike = scene.getObjectByName("Motorcycle") as T.Group;
  const riders = await Promise.all(
    [0, 1, 2].map((i) => mountRival(scene, bike, i)),
  );
  const chasers = await Promise.all(
    [0, 1, 2].map((i) => mountRival(scene, bike, i, true)),
  );
  const burst = sparks(scene, scene.getObjectByName("Club")!);
  return (r: Ride, motion: number) => {
    for (const slot of riders) slot.root.visible = false;
    for (const slot of chasers) slot.root.visible = false;
    const pursuit = r.brawl.pursuer;
    if (pursuit.active) {
      const obj = chasers[pursuit.face].pose(r, pursuit, motion);
      if (r.brawl.struck === pursuit) burst(r.brawl.impact, obj, motion);
    }
    for (const p of r.brawl.rivals) {
      if (p.gap >= 150 || p.gap <= -9) continue;
      const obj = riders[p.face].pose(r, p, motion);
      if (p === r.brawl.struck) burst(r.brawl.impact, obj, motion);
    }
  };
}
