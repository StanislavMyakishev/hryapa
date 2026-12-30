import * as T from "three";
import { classicShirt } from "./classic-hands";
import { bake } from "./shapes";
import { trousers } from "./trousers";
import type { Game } from "./sim";

const V = T.Vector3;
const { smoothstep, clamp } = T.MathUtils;
const axis = new V(),
  bend = new V(),
  dir = new V();

// Two fixed-length links. The pole chooses which way the elbow/knee folds.
// At full extension allow the clavicle to protract rather than stretching skin.
function joint(
  root: T.Vector3,
  tip: T.Vector3,
  upper: number,
  lower: number,
  pole: T.Vector3,
  out: T.Vector3,
) {
  axis.subVectors(tip, root);
  const reach = axis.length();
  axis.normalize();
  const d = clamp(
    reach,
    Math.abs(upper - lower) + 0.005,
    upper + lower - 0.004,
  );
  root.addScaledVector(axis, reach - d);
  const along = (upper * upper - lower * lower + d * d) / (2 * d);
  bend.copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize();
  out
    .copy(root)
    .addScaledVector(axis, along)
    .addScaledVector(
      bend,
      Math.sqrt(Math.max(0, upper * upper - along * along)),
    );
}

// Bind copies only. Other scenes still use the unchanged Blender meshes.
function skin(
  source: T.Mesh,
  count: number,
  weights: (v: T.Vector3) => [number, number, number],
) {
  const geo = source.geometry.clone();
  const pos = geo.attributes.position;
  const ids = new Uint16Array(pos.count * 4),
    mix = new Float32Array(ids.length);
  const point = new V();
  for (let i = 0; i < pos.count; i++) {
    const [a, b, t] = weights(point.fromBufferAttribute(pos, i));
    ids[i * 4] = a;
    ids[i * 4 + 1] = b;
    mix[i * 4] = 1 - t;
    mix[i * 4 + 1] = t;
  }
  geo.setAttribute("skinIndex", new T.BufferAttribute(ids, 4));
  geo.setAttribute("skinWeight", new T.BufferAttribute(mix, 4));
  const mesh = new T.SkinnedMesh(geo, source.material);
  const bones = Array.from({ length: count }, () => new T.Bone());
  mesh.add(...bones);
  mesh.bind(new T.Skeleton(bones));
  mesh.frustumCulled = false;
  return { mesh, bones };
}

function pivot(part: T.Object3D, from: T.Vector3, to: T.Vector3) {
  part.position
    .copy(from)
    .multiply(part.scale)
    .applyQuaternion(part.quaternion)
    .negate()
    .add(to);
}

const cuff = new V(0.137, -0.195, 0.161);
const seam = new V(0.425, -0.455, 0.445);
const foreAxis = seam.clone().sub(cuff).normalize();
const upperLength = 0.395;

function sleeve(parent: T.Object3D, source: T.Mesh, side: number) {
  const { mesh, bones } = skin(source, 2, (v) => [
    0,
    1,
    smoothstep(v.sub(cuff).dot(foreAxis), 0.02, 0.16),
  ]);
  const id = side > 0 ? "R" : "L";
  mesh.name = "Forearm" + id;
  // Keep the new skeleton outside the shared WristR tree used by other props.
  source.parent!.parent!.add(mesh);
  const upper = new T.Mesh(source.geometry, source.material);
  upper.name = "UpperArm" + id;
  upper.scale.setScalar(upperLength / cuff.distanceTo(seam));
  parent.add(upper);
  const elbow = new V(),
    shoulder = new V(),
    wrist = new V(),
    pole = new V();
  const inverse = new T.Matrix4(),
    grip = new T.Matrix4();
  const lowerLength = cuff.distanceTo(seam) * (side < 0 ? 1.027 : 1);
  function show(visible: boolean) {
    mesh.visible = upper.visible = visible;
    source.visible = !visible;
  }
  function solve(g: Game, arm: T.Group, chest: T.Matrix4, left?: T.Group) {
    if (left && !left.visible) {
      show(false);
      return;
    }
    show(true);
    grip.copy(arm.matrix);
    if (left) {
      left.updateMatrix();
      grip.multiply(left.matrix);
    }
    const h = g.hand,
      m = h.mount,
      phys = m.body;
    wrist.copy(cuff).applyMatrix4(grip);
    shoulder.set(side * 0.247, 0.505, 0.019).applyMatrix4(chest);
    // Each shoulder follows the reach on its own side of the chest.
    shoulder.z += 0.043 * side * h.lead - 0.055 * h.focus + 0.044 * phys.tuck;
    const spread = 0.86 - 0.32 * h.focus + 0.18 * phys.tuck;
    pole.set(side * spread - 0.22 * phys.right, -1, 0.11 + 0.2 * phys.tuck);
    joint(shoulder, wrist, upperLength, lowerLength, pole, elbow);
    upper.quaternion.setFromUnitVectors(
      foreAxis,
      dir.subVectors(elbow, shoulder).normalize(),
    );
    pivot(upper, cuff, shoulder);
    // The wrist stays pinned to the grip; rotate only the cloth past the cuff.
    inverse.copy(grip).invert();
    dir.copy(elbow).applyMatrix4(inverse).sub(cuff).normalize();
    bones[1].quaternion.setFromUnitVectors(foreAxis, dir);
    pivot(bones[1], cuff, cuff);
  }
  return { solve, show };
}

function leg(bones: T.Bone[], s: number) {
  const id = s < 0 ? 1 : 4;
  const thigh = bones[id],
    shin = bones[id + 1],
    boot = bones[id + 2];
  const hip0 = new V(s * 0.151, 0.925, 0.022);
  const knee0 = new V(s * 0.165, 0.545, -0.004);
  const ankle0 = new V(s * 0.188, 0.207, 0);
  const upperAxis = knee0.clone().sub(hip0).normalize(),
    lowerAxis = ankle0.clone().sub(knee0).normalize();
  const hip = new V(),
    knee = new V(),
    ankle = new V(),
    pole = new V();
  const thighLength = knee0.distanceTo(hip0),
    calfLength = ankle0.distanceTo(knee0);
  return (g: Game) => {
    const m = g.hand.mount,
      b = m.body;
    const phase = m.phase + (s < 0 ? Math.PI : 0);
    const stride = Math.cos(phase);
    const lift = Math.max(0, Math.sin(phase));
    const pace = g.hand.reduced ? 0 : m.pace;
    const air = g.hand.reduced ? 0 : b.airborne;
    const travel = 0.29 * stride * pace;
    hip.copy(hip0).add(bones[0].position);
    ankle.set(
      s * 0.18 + 0.65 * b.right * travel,
      0.207 + 0.16 * lift * pace + 0.15 * air,
      0.075 * s - b.forward * travel + 0.08 * air * s,
    );
    // Flex the knee as the foot leaves the floor. Keep the sole flat in stance.
    const drop = Math.sqrt(
      Math.max(
        0,
        (thighLength + calfLength - 0.004) ** 2 -
          (hip.x - ankle.x) ** 2 -
          (hip.z - ankle.z) ** 2,
      ),
    );
    ankle.y = Math.max(ankle.y, hip.y - drop);
    joint(hip, ankle, thighLength, calfLength, pole.set(0.26 * s, 0, -1), knee);
    thigh.quaternion.setFromUnitVectors(
      upperAxis,
      dir.subVectors(knee, hip).normalize(),
    );
    shin.quaternion.setFromUnitVectors(
      lowerAxis,
      dir.subVectors(ankle, knee).normalize(),
    );
    boot.rotation.set(
      -0.34 * lift * pace * stride - 0.26 * air,
      -0.1 * b.right * pace,
      0,
    );
    pivot(thigh, hip0, hip);
    pivot(shin, knee0, knee);
    pivot(boot, ankle0, ankle);
  };
}

function legs(parent: T.Group) {
  const temp = new T.Group();
  trousers(temp);
  const cloth = bake(temp);
  // Authored for the photograph scene in print units, with +Z toward the toes.
  cloth.geometry.translate(-46, 269, 25).scale(-0.0047, 0.00575, -0.005);
  const { mesh, bones } = skin(cloth, 7, (v) => {
    const i = v.x < 0 ? 1 : 4;
    if (v.y > 0.75) return [0, i, 1 - smoothstep(v.y, 0.79, 0.949)];
    if (v.y > 0.32) return [i, i + 1, 1 - smoothstep(v.y, 0.49, 0.61)];
    return [i + 1, i + 2, 1 - smoothstep(v.y, 0.21, 0.266)];
  });
  mesh.name = "ClassicLegs";
  parent.add(mesh);
  cloth.geometry.dispose();
  const left = leg(bones, -1),
    right = leg(bones, 1);
  return (g: Game, hips: T.Vector3) => {
    bones[0].position.copy(hips);
    left(g);
    right(g);
  };
}

export function firstPersonBody(
  cam: T.PerspectiveCamera,
  arm: T.Group,
  palm: T.Group,
) {
  const source = arm.getObjectByName("WristR")?.getObjectByName("FlannelR");
  const support = palm.getObjectByName("FlannelR");
  if (
    !(source instanceof T.Mesh) ||
    !(support instanceof T.Mesh) ||
    !classicShirt.children[0]
  )
    return;
  const root = new T.Group();
  root.name = "ClassicBody";
  cam.add(root);
  const chest = new T.Group();
  const shirt = classicShirt.children[0].clone();
  // The hem tucks into the waistband. The collar recedes behind the clip.
  shirt.rotation.set(0.195, Math.PI, 0);
  shirt.position.set(0, 0.388, -0.076);
  shirt.scale.set(0.91, 1.12, 1);
  chest.add(shirt);
  root.add(chest);
  const right = sleeve(cam, source, 1),
    left = sleeve(cam, support, -1);
  const step = legs(root);
  const orientation = new T.Quaternion(),
    hips = new V(),
    torso = new T.Matrix4();
  const up = new V(0, 1, 0);
  return {
    hide() {
      root.visible = false;
      right.show(false);
      left.show(false);
    },
    pose(g: Game) {
      const h = g.hand,
        m = h.mount,
        b = m.body;
      const pitch = g.p.pitch - h.lift;
      const down = smoothstep(-pitch, 0.14, 1.32);
      const move = Number(!h.reduced);
      root.visible = true;
      orientation.setFromAxisAngle(up, -g.p.yaw + h.lead);
      root.quaternion.copy(cam.quaternion).invert().multiply(orientation);
      root.position
        .set(-m.horizontal, -1.85 - m.dy, 0.12 + 0.17 * down)
        .applyQuaternion(root.quaternion);
      hips.set(
        move * (0.022 * b.right + 0.027 * m.pace * Math.sin(m.phase)),
        move * (-b.crouch - 0.045 * m.pace - 0.042 * b.airborne),
        0,
      );
      step(g, hips);
      chest.position.copy(hips).add(dir.set(0.24 * m.horizontal, 1.01, 0));
      chest.rotation.set(
        -0.24 * down + 0.11 * Math.max(0, pitch) + b.depth.shoulder,
        -0.46 * h.lead + 0.13 * h.shoulder.bank,
        -1.25 * m.horizontal - 0.58 * b.side.shoulder,
        "YXZ",
      );
      chest.position.y += b.rise.shoulder;
      chest.position.x += b.side.shoulder;
      chest.position.z += b.depth.shoulder;
      root.updateMatrix();
      chest.updateMatrix();
      arm.updateMatrix();
      torso.multiplyMatrices(root.matrix, chest.matrix);
      right.solve(g, arm, torso);
      left.solve(g, arm, torso, palm);
    },
  };
}
