import { wrapAngle } from "../../shared/math";
import * as T from "three";
import type { pig } from "../art";
import { pickup, runTime, type Duel } from "./duel";
import { rollPose } from "../combat/roll";
import { bake, box, group } from "../../render/shapes";

import {
  barn,
  depth,
  distance,
  wall,
  waypoint,
  width,
  world,
  type Pt,
} from "../yard";

const { lerp, smoothstep } = T.MathUtils;
const V = T.Vector3;
const finish = world(5, 13.07);
const heading = barn.yaw + Math.PI;
const reach = 0.95;
const stop = 3.78;

function point(p: Pt) {
  return new V(p.x, 0, p.z);
}

// Use the same clear corners as the chase AI even when the fight ends
// behind the barn. The last few metres line the gun arm up with the rail.
function escapePath(start: Pt) {
  const approach = world(5, 18.6);
  const route = [point(start)];
  let from = start;
  for (let i = 0; i < 3; i++) {
    const next = waypoint(from, approach);
    if (next === approach || distance(from, next) < 0.1) break;
    route.push(point(next));
    from = next;
  }
  if (distance(from, approach) > 0.4) route.push(point(approach));
  route.push(point(finish));
  return new T.CatmullRomCurve3(route);
}

// Pick one tracking side for the whole shot. Shorten the boom and lift
// the camera on narrow routes between the barn and the outer fence.
function trackingOffset(path: T.CatmullRomCurve3) {
  const end = path.getPointAt(0.7);
  const direction = end.sub(path.getPointAt(0)).normalize();
  const side = new V(-direction.z, 0, direction.x);
  const samples = Array.from({ length: 17 }, (_, i) =>
    path.getPointAt(i * 0.045),
  );
  const offset = new V();
  let best = -Infinity;
  for (let i = 0; i < 16; i++) {
    const ray = side
      .clone()
      .applyAxisAngle(new V(0, 1, 0), (i * Math.PI) / 8 - 0.23);
    let room = 13.7;
    for (const p of samples) {
      room = Math.min(
        wall(p, ray.x, ray.z, room, 1.2),
        (width - 1.4 - Math.sign(ray.x) * p.x) / Math.abs(ray.x),
        (depth - 1.4 - Math.sign(ray.z) * p.z) / Math.abs(ray.z),
      );
    }
    const score = room - 4 * Math.abs(ray.dot(direction) + 0.23);
    if (score > best) {
      best = score;
      offset.copy(ray).multiplyScalar(Math.max(0, room));
      offset.y = Math.sqrt(13.7 ** 2 - offset.lengthSq() + 0.01);
    }
  }
  return offset;
}

// Position of the right forehoof relative to the hind feet.
function grip(pitch: number, arm: number) {
  const length = 3.54 * Math.cos(0.23);
  return new V(
    1.27 + 3.54 * Math.sin(0.23),
    3.54 + 4.58 * Math.sin(pitch) - length * Math.cos(arm),
    -2.91 + 4.58 * Math.cos(pitch) + length * Math.sin(arm) - 0.17,
  )
    .applyAxisAngle(new V(0, 1, 0), heading)
    .add(point(finish));
}

export function barnRun(stage: T.Group) {
  const set = group(stage, 0, 0, -stage.position.z);
  const hook = grip(0, reach);
  const rail = group(set, hook.x, 0, hook.z);
  rail.rotation.y = barn.yaw;
  const wood = 0x844022,
    iron = 0x33211a,
    brass = 0xedb34c;
  for (const side of [-1, 1]) {
    const z = side * 1.46 - 0.41;
    box(rail, wood, 0, 0.78, z, 0.38, 1.56, 0.37);
    box(rail, iron, 0, 0.24, z, 0.402, 0.4, 0.395);
    box(rail, iron, 0, 1.15, z, 0.402, 0.14, 0.395);
    box(rail, brass, -0.212, 1.15, z, 0.036, 0.08, 0.08);
  }
  box(rail, wood, 0, hook.y - 0.36, -0.41, 0.5, 0.35, 3.52);
  box(rail, 0xbd763e, 0, hook.y - 0.15, -0.41, 0.54, 0.08, 3.57);
  for (const z of [-1.04, -0.48]) {
    box(rail, iron, 0, hook.y + 0.042, z, 0.13, 0.32, 0.12);
    box(rail, brass, 0, hook.y + 0.22, z, 0.32, 0.07, 0.13);
  }
  bake(rail);
  const runner = group(set);
  runner.name = "Duel runner";
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 30),
    new T.MeshBasicMaterial({
      color: 0x26120a,
      transparent: true,
      opacity: 0.39,
      depthWrite: false,
    }),
  );
  shadow.position.y = 0.022;
  shadow.rotation.x = -Math.PI / 2;
  runner.add(shadow);
  const dust = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({
      color: 0xf9bd79,
      transparent: true,
      depthWrite: false,
      opacity: 0.42,
    }),
    36,
  );
  dust.frustumCulled = false;
  set.add(dust);
  const grain = new T.Object3D();
  let active: Duel | undefined;
  let path: T.CatmullRomCurve3;
  let track: T.Vector3;
  function travel(s: number) {
    return (
      smoothstep(s, 0.55, stop) * 0.36 +
      T.MathUtils.clamp((s - 0.55) / (stop - 0.55), 0, 1) * 0.64
    );
  }
  function draw(
    d: Duel,
    actor: ReturnType<typeof pig>,
    cam: T.PerspectiveCamera,
    reduced: boolean,
  ) {
    if (active !== d) {
      path = escapePath(d.boss);
      track = trackingOffset(path);
      active = d;
    }
    const s = runTime + d.time;
    const u = travel(s);
    const pos = path.getPointAt(u);
    const dir = path.getTangentAt(u);
    const turn = smoothstep(s, 0.4, 0.93);
    const start = d.boss.face;
    const yaw = start + wrapAngle(Math.atan2(dir.x, dir.z) - start) * turn;
    const running =
      smoothstep(s, 0.49, 0.79) * (1 - smoothstep(s, stop - 0.29, stop));
    const stretch = smoothstep(s, stop, pickup);
    const pull = smoothstep(s, pickup, pickup + 0.78);
    const pitch = 1.16 * pull;
    const arm = lerp(reach * stretch, 0.05, pull);
    const { root, pivot, head, rig, mesh, rear, wound } = actor;
    root.visible = true;
    root.scale.setScalar(1);
    root.position.copy(pos);
    root.rotation.y =
      yaw + wrapAngle(heading - yaw) * smoothstep(s, stop - 0.32, stop);
    runner.position.copy(pos);
    runner.rotation.y = root.rotation.y;
    shadow.scale.set(2.28, 4.04 - 1.5 * pull, 1);
    shadow.position.z = -1.88 * pull;
    const beat = Math.sin(((s - 0.69) * Math.PI) / 0.181);
    const hop = running * 0.31 * beat ** 2;
    pivot.position.set(
      0,
      3.54 - 0.17 * Math.cos(pitch) + 2.91 * Math.sin(pitch) + hop,
      -2.91 + 0.17 * Math.sin(pitch) + 2.91 * Math.cos(pitch),
    );
    pivot.rotation.set(-pitch, 0, 0.09 * running * beat);
    const stride =
      (d.boss.stride % 2.42) * (1 - turn) +
      (2.42 * Math.max(0, Math.min(s, stop) - 0.55)) / 0.362;
    rig.animate(
      lerp(stride, Math.round(stride / 2.42) * 2.42, stretch),
      hop,
      0,
      false,
      s,
      { ...rollPose(d.boss), pitch },
      0,
      0,
      arm,
    );
    head.position.set(0, 0, 2.25);
    head.rotation.set(
      pitch -
        0.23 * (1 - turn) +
        0.08 * running * beat +
        0.32 * stretch -
        0.19 * pull,
      0.37 * Math.sin(12 * s) * (1 - turn) + 0.24 * stretch,
      -0.097 * beat * (1 - stretch),
    );
    rear.visible = wound.visible = false;
    const face = mesh.morphTargetInfluences!;
    face[0] = 0.72 * smoothstep(s, pickup, pickup + 0.3) * (1 - pull);
    face[1] = (1 - stretch) * (0.89 + 0.11 * beat);
    face[2] = 0.34 * pull;
    mesh.material.emissive.setHex(0x2d0502);
    dust.visible = !reduced && s > 0.65 && s < stop + 0.62;
    if (dust.visible) {
      for (let i = 0; i < dust.count; i++) {
        const age = (s / 0.62 + i * 0.133) % 1;
        const then = s - age * 0.62;
        const a = travel(then);
        const tangent = path.getTangentAt(a);
        const side = (i % 2 ? 1 : -1) * (1.25 + 1.42 * age);
        grain.position.copy(path.getPointAt(a)).addScaledVector(tangent, -2.77);
        grain.position.add(
          new V(
            tangent.z * side,
            0.12 + age * (0.87 + 0.59 * Math.sin(i * 42)),
            -tangent.x * side,
          ),
        );
        grain.scale.setScalar(
          then > 0.65 && then < stop ? 0.44 * Math.sin(Math.PI * age) : 0,
        );
        grain.updateMatrix();
        dust.setMatrixAt(i, grain.matrix);
      }
      dust.instanceMatrix.needsUpdate = true;
    }
    const hand = s < pickup ? hook : grip(pitch, arm);
    if (s >= stop - 0.14) {
      const target = reduced
        ? hook.clone().add(new V(0, 1.92, 1.84))
        : hand.clone().add(new V(0, 0.44, -0.39));
      const offset = new V(
        reduced ? -12 : -4.1 - 2.3 * pull,
        0.72 + (reduced ? 0 : 0.55 * pull),
        0.42 + (reduced ? 0 : 0.33 * pull),
      );
      cam.position
        .copy(target)
        .add(offset.applyAxisAngle(new V(0, 1, 0), barn.yaw));
      cam.lookAt(target);
      cam.fov = 43;
    } else if (reduced) {
      cam.position
        .copy(point(finish).lerp(point(d.boss), 0.5))
        .add(new V(0, 39, 9));
      cam.lookAt(cam.position.x, 0, cam.position.z - 9);
      cam.fov = 78;
    } else if (s < 0.71) {
      cam.position.copy(root.localToWorld(new V(-1.11, 4.52, 10.05 - s * 1.8)));
      cam.lookAt(head.getWorldPosition(new V()));
      cam.fov = 46;
    } else if (s < 2.54 || distance(pos, finish) > 10.4) {
      cam.position.copy(pos).add(track);
      cam.position.y += 2.62 + 1.36 * (s - 0.71);
      cam.lookAt(pos.clone().addScaledVector(dir, 1.7).setY(2.71));
      cam.fov = 52;
    } else {
      const eye = world(-5.46, 26.74);
      const lift = Math.max(0, 14 - distance(pos, eye));
      cam.position.set(eye.x, 4.68 + lift * 1.32, eye.z + lift * 0.53);
      cam.lookAt(pos.clone().lerp(point(hook), 0.24).setY(3.47));
      cam.fov = 49;
    }
    return { hand, lower: 0.89 * pull };
  }
  return { set, draw };
}
