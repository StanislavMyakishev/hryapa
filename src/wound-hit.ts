import type { Intersection, Mesh, Raycaster } from "three";

// Only one mesh is queried at a time. Preserve the full precision of
// Three's posed vertices, including points on a shared triangle edge.
let positions = new Float64Array(0);
let sampled = new Uint8Array(0);

export function woundHit(ray: Raycaster, targets: Mesh[]) {
  const hits: Intersection<Mesh>[] = [];
  let closest: Intersection<Mesh> | undefined;
  for (const mesh of targets) {
    const count = mesh.geometry.attributes.position.count;
    if (count > sampled.length) {
      sampled = new Uint8Array(count);
      positions = new Float64Array(count * 3);
    } else sampled.fill(0, 0, count);

    // Adjacent triangles share vertices. Limit reuse to this synchronous
    // raycast so that attached wounds always sample the live pose.
    const pose = mesh.getVertexPosition;
    mesh.getVertexPosition = (index, point) => {
      if (sampled[index]) return point.fromArray(positions, index * 3);
      pose.call(mesh, index, point).toArray(positions, index * 3);
      sampled[index] = 1;
      return point;
    };
    try {
      hits.length = 0;
      const hit = ray.intersectObject(mesh, false, hits)[0];
      if (hit && (!closest || hit.distance < closest.distance)) closest = hit;
    } finally {
      mesh.getVertexPosition = pose;
    }
  }
  return closest;
}
