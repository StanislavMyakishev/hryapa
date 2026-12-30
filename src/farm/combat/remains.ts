import * as T from "three";
import { barn, local, world } from "../yard";

const V = T.Vector3;
const capacity = 144;
const c = Math.cos(barn.yaw),
  s = Math.sin(barn.yaw);
type Piece = {
  p: T.Vector3;
  v: T.Vector3;
  spin: T.Vector3;
  rotation: T.Quaternion;
  size: T.Vector3;
  r: number;
  settled: boolean;

  landed: boolean;
};
type Stain = (x: number, z: number, color: string, size: number) => void;

// Resolve a sphere against the barn in its own coordinates, including its pitched roof.
export function deflect(p: T.Vector3, v: T.Vector3, r: number) {
  const l = local(p),
    dx = barn.w + r - Math.abs(l.x),
    dz = barn.h + r - Math.abs(l.z);
  if (dx <= 0 || dz <= 0) return;
  const slope = (barn.ridge - barn.eave) / barn.w;
  const dy = barn.ridge - slope * Math.abs(l.x) + r - p.y;
  if (dy <= 0) return;
  const n = new V();
  if (dy < Math.min(dx, dz)) {
    p.y += dy;
    n.set(
      slope * Math.sign(l.x) * c,
      1,
      -slope * Math.sign(l.x) * s,
    ).normalize();
  } else {
    const side = dx < dz;
    const sign = (side ? l.x : l.z) < 0 ? -1 : 1;
    if (side) {
      l.x = sign * (barn.w + r);
      n.set(c * sign, 0, -s * sign);
    } else {
      l.z = sign * (barn.h + r);
      n.set(s * sign, 0, c * sign);
    }
    const q = world(l.x, l.z);
    p.x = q.x;
    p.z = q.z;
  }
  const speed = v.dot(n);
  if (speed < 0) v.addScaledVector(n, -1.34 * speed);
}

function meatGeometry() {
  // Shared ragged geometry with marbled cut surfaces and a strip of rind.
  const geo = new T.IcosahedronGeometry(1, 1),
    pos = geo.attributes.position;
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const scale = 0.94 + 0.17 * Math.sin(x * 9 + z * 11 + y * 15);
    pos.setXYZ(i, x * scale, y * scale, z * scale);
    const shade = new T.Color(
      y > 0.68
        ? 0xd68572
        : y > 0.46
          ? 0xffba97
          : i % 7 === 1
            ? 0x690305
            : 0xb3161a,
    );
    shade.multiplyScalar(0.62 + 0.36 * Math.sin(i * 42));
    colors.push(shade.r, shade.g, shade.b);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

const meatShape = meatGeometry();
const meatFinish = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.32,
  flatShading: true,
});
const dropShape = new T.IcosahedronGeometry(1, 0);
const dropFinish = new T.MeshStandardMaterial({
  roughness: 0.31,
  flatShading: true,
});
export const blood = [0x85000a, 0xd21008, 0x520005];
export const piecesPerPig = 36;
export const meatSize = (r: number, stretch: number) =>
  new V(r * (1 + stretch * 0.86), r * 0.78, r);

// The slow-motion shot and yard use distinct instance transforms but
// share the exact same cuts, colours and lighting.
export function meatPieces(count: number) {
  return new T.InstancedMesh(meatShape, meatFinish, count);
}
export function droplets(count: number) {
  return new T.InstancedMesh(dropShape, dropFinish, count);
}

export function remains(scene: T.Scene, stain: Stain) {
  const pieces = meatPieces(capacity);
  const shadows = new T.InstancedMesh(
    new T.CircleGeometry(1, 10).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.39,
      depthWrite: false,
      color: 0x230b04,
    }),
    capacity,
  );
  pieces.name = "Yard meat";
  pieces.frustumCulled = shadows.frustumCulled = false;
  pieces.count = shadows.count = 0;
  scene.add(pieces, shadows);
  const list: Piece[] = [],
    pose = new T.Object3D(),
    delta = new T.Quaternion();
  let moving = false;
  function explode(
    x: number,
    y: number,
    z: number,
    yaw: number,
    close = false,
  ) {
    moving = true;
    const rand = Math.random;
    for (let j = 0; j < piecesPerPig; j++) {
      const a = j * 2.39996 + rand() * 0.32;
      const r = 0.18 + 0.49 * rand() ** 2;
      const speed = (5 + rand() * 12) * (1.13 - r * 0.54);
      const origin = new V(
        Math.sin(a) * 1.46,
        rand() * 2.9 - 1.42,
        Math.cos(a) * 2.85,
      ).applyAxisAngle(new V(0, 1, 0), yaw);
      const v = origin.clone().normalize().multiplyScalar(speed);
      v.y += 3 + rand() * 8;
      if (close) {
        origin.multiplyScalar(0.52);
        v.multiplyScalar(0.34);
      }
      list.push({
        p: origin.add(new V(x, y, z)),
        v,
        r,
        size: meatSize(r, rand()),
        rotation: new T.Quaternion().random(),
        spin: new V(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),

        settled: false,
        landed: false,
      });
    }
  }
  function draw(dt: number, visible = true) {
    pieces.visible = shadows.visible = visible;
    // Keep settled instances on the GPU throughout the barn and exit scenes.
    if (!moving) return;
    moving = false;
    pieces.count = shadows.count = 0;
    for (const q of list) {
      const { p, v, r } = q;
      for (let left = dt; left > 0 && !q.settled; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);

        v.y -= 22 * h;
        v.multiplyScalar(1 - 0.12 * h);
        p.addScaledVector(v, h);
        q.rotation.multiply(
          delta.setFromAxisAngle(
            q.spin,
            h * Math.min(19, v.length() / (r + 0.16)),
          ),
        );
        deflect(p, v, r);
        if (p.y < r) {
          p.y = r;
          if (!q.landed) {
            stain(p.x, p.z, "#520004e3", r * 24);
            q.landed = true;
          }
          v.y = Math.abs(v.y) * 0.28;
          const friction = Math.exp(-9 * h);
          v.x *= friction;
          v.z *= friction;
          if (v.lengthSq() < 0.12) q.settled = true;
        }
      }
      if (!q.settled) moving = true;
      pose.position.copy(p);
      pose.scale.copy(q.size);
      pose.quaternion.copy(q.rotation);
      pose.updateMatrix();
      pieces.setMatrixAt(pieces.count++, pose.matrix);
      pose.position.set(p.x, 0.014, p.z);
      pose.rotation.set(0, 0, 0);
      pose.scale.setScalar((1.48 * r) / (1 + p.y * 0.23));
      pose.updateMatrix();
      shadows.setMatrixAt(shadows.count++, pose.matrix);
    }
    pieces.instanceMatrix.needsUpdate =
      shadows.instanceMatrix.needsUpdate = true;
  }
  return {
    explode,
    draw,
    reset() {
      list.length = 0;
      moving = false;
      pieces.count = shadows.count = 0;
    },
  };
}
