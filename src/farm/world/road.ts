import * as T from "three";
import { box, cyl, group, tip } from "../../render/shapes";
import { farmExit, gateDistance, roadOffset } from "../barn/departure";
import { barn, width, world } from "../yard";

// Fence meshes are built before merging. Leave a real opening all the way
// through the rails and snow so the camera can drive past the old boundary.
export function exitFence(fence: T.Group, snow: T.Group) {
  const { x, z, halfWidth } = farmExit;
  for (const sign of [-1, 1]) {
    const start = x + sign * halfWidth,
      length = width - sign * start;
    const center = start + (sign * length) / 2;
    for (let d = 2; d <= length; d += 2)
      box(fence, 0x553229, start + sign * d, 0.87, z, 0.23, 1.74, 0.23);
    for (const y of [0.5, 1.24])
      box(fence, 0x87513a, center, y, z, length, 0.22, 0.11);
    box(snow, 0xe0edf6, center, 1.385, z, length, 0.081, 0.17);
  }
}

// Carry the drive through a break in the tree line. Reflector posts and
// alternating banks of evergreens provide parallax on the last bend.
export function roadside(parent: T.Group, snow: T.Group) {
  let seed = 1207;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const d = gateDistance + 6 + i * 4.5;
      const p = world(roadOffset(d) + side * 3.65, d);
      box(parent, 0xe0d5af, p.x, 0.48, p.z, 0.14, 0.96, 0.14);
      box(parent, 0xb6381c, p.x, 0.78, p.z, 0.16, 0.18, 0.16);
      box(snow, 0xd4e7ed, p.x, 0.99, p.z, 0.19, 0.07, 0.19);
    }
    for (let i = 0; i < 70; i++) {
      const d = gateDistance + 6 + i * 0.94;
      const { x, z } = world(roadOffset(d) + side * (6.9 + rand() * 12), d);
      const h = 0.58 + rand() * 0.76;
      // Keep firs with their snow caps. Classic plants its own roadside.
      const tree = group(snow, x, 0, z);
      tree.rotation.y = barn.yaw + rand();
      cyl(tree, 0x503225, 0, h * 2, 0, 0.31 * h, h * 4);
      for (let layer = 0; layer < 3; layer++)
        tip(
          tree,
          layer === 0 ? 0x1d302d : 0x2d493c,
          0,
          h * (3.46 + layer * 2.15),
          0,
          h * (2.5 - layer * 0.43),
          h * 5.7,
        );
      tip(snow, 0xc0cfd4, x, h * 9.15, z, 0.91 * h, h * 3.17);
    }
  }
}
