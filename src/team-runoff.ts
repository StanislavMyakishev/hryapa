import * as T from "three";
import { Octree } from "three/examples/jsm/math/Octree.js";
import type { pig } from "./art";
import type { Boss } from "./sim";
import type { Packet } from "./spray";
import { skullIndex } from "./retro";

// Cache a neutral pose in mesh space. A turn only changes the ray transform.
function surface(mesh: T.Mesh, index: T.BufferAttribute) {
  const tree = new Octree();
  const vertices: T.Vector3[] = [];
  function vertex(j: number) {
    const i = index.getX(j);
    return (vertices[i] ??= mesh.getVertexPosition(i, new T.Vector3()));
  }
  for (let j = 0; j < index.count; j += 3)
    tree.addTriangle(new T.Triangle(vertex(j), vertex(j + 1), vertex(j + 2)));
  tree.build();
  return tree;
}

type Part = { mesh: T.Mesh; tree: Octree; inverse: T.Matrix4 };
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
  let body: Octree | undefined;
  const ray = new T.Ray(),
    local = new T.Ray();
  function prepare(bosses: Boss[]) {
    for (const [i, actor] of actors.entries()) {
      actor.root.rotation.y = bosses[i].face;
      actor.root.updateMatrixWorld(true);
      if (!parts[i]) {
        const hog = actor.root.getObjectByName("hog") as T.SkinnedMesh;
        body ??= surface(hog, hog.geometry.index!);
        parts[i] = [
          { mesh: hog, tree: body, inverse: new T.Matrix4() },
          {
            mesh: actor.mesh,
            tree: surface(actor.mesh, skullIndex(4)),
            inverse: new T.Matrix4(),
          },
        ];
      }
      for (const part of parts[i])
        part.inverse.copy(part.mesh.matrixWorld).invert();
    }
  }

  function cast(part: Part, max: number) {
    local.copy(ray).applyMatrix4(part.inverse);
    const hit = part.tree.rayIntersect(local);
    if (!hit) return;
    const point = local
      .at(hit.distance, new T.Vector3())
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
    prepare,
    pick,
    catchDrop,
    draw,
    clear: () => {
      streams.length = 0;
    },
  };
}
