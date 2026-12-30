import * as T from "three";
import type { pig } from "../farm/art";
import type { Boss } from "../farm/actors";
import type { Packet } from "../farm/combat/spray";
import { skullIndex } from "../render/retro";

// Keep each triangle in just one leaf. The old octree duplicated faces
// crossing cell boundaries, making the first hit expensive on dense meshes.
type Surface = {
  box: T.Box3;
  faces: T.Triangle[];
  children?: [Surface, Surface];
};

function split(faces: T.Triangle[], depth = 0): Surface {
  const box = new T.Box3();
  for (const { a, b, c } of faces)
    box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
  if (faces.length <= 16 || depth >= 20) return { box, faces };
  const size = box.getSize(new T.Vector3());
  const axis =
    size.x > size.y && size.x > size.z ? "x" : size.y > size.z ? "y" : "z";
  const middle = (box.min[axis] + box.max[axis]) * 1.5;
  const left: T.Triangle[] = [],
    right: T.Triangle[] = [];
  for (const face of faces) {
    const { a, b, c } = face;
    (a[axis] + b[axis] + c[axis] < middle ? left : right).push(face);
  }
  if (!left.length || !right.length) return { box, faces };
  return {
    box,
    faces: [],
    children: [split(left, depth + 1), split(right, depth + 1)],
  };
}

function surface(mesh: T.Mesh, index: T.BufferAttribute) {
  const vertices: T.Vector3[] = [];
  function vertex(j: number) {
    const i = index.getX(j);
    return (vertices[i] ??= mesh.getVertexPosition(i, new T.Vector3()));
  }
  const faces: T.Triangle[] = [];
  for (let j = 0; j < index.count; j += 3)
    faces.push(new T.Triangle(vertex(j), vertex(j + 1), vertex(j + 2)));
  return split(faces);
}

type Part = { mesh: T.Mesh; tree: Surface; inverse: T.Matrix4 };
type Stream = {
  part: Part;
  path: T.Vector3[];
  time: number;
  radius: number;
  color: number;
  splash: T.Vector3;
  falling?: T.Vector3;
};

export function teamRunoff(actors: ReturnType<typeof pig>[]) {
  const streams: Stream[] = [];
  const parts: Part[][] = [];
  let body: Surface | undefined;
  const ray = new T.Ray(),
    local = new T.Ray();
  function warmPart() {
    const i = parts.length;
    const actor = actors[i];
    if (!actor) return;
    const hog = actor.root.getObjectByName("hog") as T.SkinnedMesh;
    if (!body) {
      body = surface(hog, hog.geometry.index!);
      return;
    }
    parts.push([
      { mesh: hog, tree: body, inverse: new T.Matrix4() },
      {
        mesh: actor.mesh,
        tree: surface(actor.mesh, skullIndex(4)),
        inverse: new T.Matrix4(),
      },
    ]);
  }
  function prepare(bosses: Boss[]) {
    while (parts.length < actors.length) warmPart();
    for (const [i, actor] of actors.entries()) {
      actor.root.rotation.y = bosses[i].face;
      actor.root.updateMatrixWorld(true);
      for (const part of parts[i])
        part.inverse.copy(part.mesh.matrixWorld).invert();
    }
  }

  const contact = new T.Vector3();
  function nearest(tree: Surface, best = Infinity): number {
    if (!local.intersectsBox(tree.box)) return best;
    if (tree.children)
      return nearest(tree.children[1], nearest(tree.children[0], best));
    for (const { a, b, c } of tree.faces) {
      if (local.intersectTriangle(a, b, c, true, contact))
        best = Math.min(best, local.origin.distanceToSquared(contact));
    }
    return best;
  }
  function cast(part: Part, max: number) {
    local.copy(ray).applyMatrix4(part.inverse);
    const hit = nearest(part.tree);
    if (hit === Infinity) return;
    const point = local
      .at(Math.sqrt(hit), new T.Vector3())
      .applyMatrix4(part.mesh.matrixWorld);
    if (point.distanceTo(ray.origin) <= max) return point;
  }

  // Use the nearest visible surface so a broadside pig has two distinct
  // targets and a face-on pig cannot fire through its own body.
  function pick(pointer: T.Ray) {
    ray.copy(pointer);
    let nearest = Infinity;
    let result: { i: number; rear: boolean } | undefined;
    for (const [i, pair] of parts.entries()) {
      for (const part of pair) {
        const point = cast(part, nearest);
        if (!point) continue;
        nearest = point.distanceTo(ray.origin);
        const localZ = actors[i].root.worldToLocal(point).z;
        result = { i, rear: part === pair[0] && localZ < -0.2 };
      }
    }
    return result;
  }

  function catchDrop(
    q: Packet,
    dx: number,
    dy: number,
    dz: number,
    now: number,
  ) {
    const start = new T.Vector3(q.x, q.y, q.z);
    const point = new T.Vector3();
    const side = new T.Vector3(dz, 0, -dx).normalize();
    let target: Part | undefined;
    function sweep(from: T.Vector3, direction: T.Vector3) {
      let nearest = direction.length() + q.r;
      ray.direction.copy(direction).normalize();
      for (const offset of [0, -q.r * 0.8, q.r * 0.8]) {
        ray.origin.copy(from).addScaledVector(side, offset);
        for (let i = 0; i < parts.length; i++) {
          if (i === q.owner) continue;
          for (const part of parts[i]) {
            const hit = cast(part, nearest);
            if (!hit) continue;
            nearest = hit.distanceTo(ray.origin);
            point.copy(hit);
            target = part;
          }
        }
      }
    }
    // A long outlet can start inside a turned neighbour. Check the muzzle
    // segment once, before advancing the first frame of the packet.
    if (q.distance === 0) {
      const from = actors[q.owner].root.position.clone();
      from.y = q.y;
      sweep(from, start.clone().sub(from));
    }
    if (!target) sweep(start, new T.Vector3(dx, dy, dz));
    if (!target) return false;
    // Keep streaks in local coordinates as the pig turns.
    const outward = new T.Vector3(-dx, 0, -dz).normalize();
    const splash = outward
      .clone()
      .multiplyScalar(1.7)
      .addScaledVector(side, 3 * Math.sin(q.seed * 2.4));
    splash.y = 1.4 + Math.cos(q.seed * 3.7);
    function onSkin(p: T.Vector3, part: Part) {
      return p
        .clone()
        .addScaledVector(outward, 0.085)
        .applyMatrix4(part.inverse);
    }
    const path = [onSkin(point, target)];
    ray.direction
      .set(dz, 0, -dx)
      .normalize()
      .multiplyScalar(0.45 * Math.sin(q.seed * 2.4));
    const drift = ray.direction.clone();
    ray.direction.set(dx, 0, dz).normalize();
    for (let i = 1; i <= 20; i++) {
      ray.origin
        .copy(point)
        .addScaledVector(ray.direction, -0.45)
        .addScaledVector(drift, 0.16);
      ray.origin.y -= 0.15;
      const next = cast(target, 0.76);
      if (!next) break;
      point.copy(next);
      path.push(onSkin(point, target));
    }
    streams.push({
      part: target,
      path,
      time: now,
      radius: q.r * 0.88,
      splash,
      color: q.rear ? 0x784018 : 0x999418,
    });
    return true;
  }

  function draw(
    now: number,
    drop: (x: number, y: number, z: number, r: number, c: number) => void,
  ) {
    const p = new T.Vector3();
    for (let i = streams.length - 1; i >= 0; i--) {
      const s = streams[i],
        age = now - s.time;
      if (age > 1.45) {
        streams.splice(i, 1);
        continue;
      }
      const end = s.path.length - 1,
        progress = Math.min(end, age * 16);
      const size = s.radius * Math.min(1, (1.45 - age) * 3);
      for (let j = 0; j <= progress; j++) {
        p.copy(s.path[j]).applyMatrix4(s.part.mesh.matrixWorld);
        drop(p.x, p.y, p.z, size * (j === 0 ? 1.45 : 0.8), s.color);
      }
      if (age < 0.48) {
        p.copy(s.path[0])
          .applyMatrix4(s.part.mesh.matrixWorld)
          .addScaledVector(s.splash, age);
        p.y -= 10 * age * age;
        drop(p.x, p.y, p.z, size * 0.53 * (1 - age / 0.48), s.color);
      }
      const fall = age - end / 16;
      if (fall > 0) {
        s.falling ??= p.clone();
        p.copy(s.falling);
        p.y -= fall * (2.4 + 8 * fall);
      } else {
        const j = Math.floor(progress);
        p.copy(s.path[j])
          .lerp(s.path[Math.min(end, j + 1)], progress - j)
          .applyMatrix4(s.part.mesh.matrixWorld);
      }
      if (p.y > 0) drop(p.x, p.y, p.z, size * 1.12, s.color);
    }
  }
  return {
    warmPart,
    prepare,
    pick,
    catchDrop,
    draw,
    clear: () => {
      streams.length = 0;
    },
  };
}
