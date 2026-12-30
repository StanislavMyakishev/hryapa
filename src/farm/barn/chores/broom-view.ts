import * as T from "three";
import { bake, box, cyl, group, orb } from "../../../render/shapes";
import { appleHand } from "../../../player/classic-hands";
import { broomSpot, type Chores } from "./chores";
import { aisle, stripZ } from "./sweeping";

const teal = 0x187577,
  brass = 0xf5b14c,
  dark = 0x31232a,
  wood = 0xb76027;
const straw = [0xffcd6b, 0xf5b444, 0xb76623, 0xe68c32, 0xc57739];
function broom(parent: T.Group) {
  const base = group(parent),
    head = group(base),
    brush = group(base);
  base.name = "Stable broom";
  box(head, wood, 0, 0.192, 0, 0.16, 0.076, 0.82);
  box(head, 0xe39442, 0, 0.23, 0, 0.143, 0.018, 0.801);
  for (const z of [-0.32, 0, 0.32]) {
    box(head, teal, 0, 0.216, z, 0.168, 0.072, 0.072);
    cyl(head, brass, 0, 0.26, z, 0.019, 0.024);
  }
  for (let i = 0; i < 37; i++) {
    for (let j = -1; j <= 1; j++) {
      const tuft = box(
        brush,
        straw[(i * 7 + j + 2) % 5],
        j * 0.049,
        -0.084,
        (i - 18) * 0.022,
        0.044,
        0.159 + 0.019 * Math.sin(i * 37 + j),
        0.023,
      );
      tuft.rotation.x = -(i - 18) * 0.006;
      tuft.rotation.z = j * 0.13 + 0.05 * Math.cos(23 * i);
    }
  }
  bake(head);
  bake(brush);
  brush.position.y = 0.16;
  const shaft = group(base, 0, 0.218, 0);
  cyl(shaft, 0x904120, 0, 1.21, 0, 0.033, 2.4);
  cyl(shaft, 0xd78b43, 0, 1.2, 0, 0.035, 2.31);
  for (let i = 0; i < 6; i++)
    box(
      shaft,
      i % 2 ? 0xb9692f : 0xe7984c,
      0,
      0.72 + i * 0.17,
      0.034,
      0.011,
      0.32,
      0.004,
    ).rotation.y = i;
  cyl(shaft, teal, 0, 0.11, 0, 0.053, 0.215);
  for (const y of [0.06, 0.19, 2.104, 2.411])
    cyl(shaft, brass, 0, y, 0, 0.049, 0.034);
  cyl(shaft, 0x18484a, 0, 2.26, 0, 0.045, 0.293);
  for (let i = 0; i < 8; i++)
    cyl(shaft, teal, 0, 2.135 + 0.035 * i, 0, 0.048, 0.021);
  bake(shaft);
  return { base, brush, shaft };
}

function pan(parent: T.Group) {
  const tray = group(parent);
  const steel = 0x4c7277,
    lip = 0xbcd0bc;
  box(tray, steel, -0.226, 0.034, 0, 0.45, 0.031, 2.015);
  box(tray, teal, -0.445, 0.156, 0, 0.044, 0.28, 2.02);
  box(tray, lip, -0.44, 0.298, 0, 0.049, 0.024, 2.05);
  box(tray, brass, -0.056, 0.056, 0, 0.11, 0.012, 2);
  for (let i = 0; i < 16; i++) {
    box(
      tray,
      dark,
      -0.055,
      0.064,
      i * 0.125 - 0.93,
      0.111,
      0.006,
      0.055,
    ).rotation.y = 0.36;
  }
  for (const s of [-1, 1]) {
    box(tray, steel, -0.222, 0.113, s * 0.991, 0.466, 0.18, 0.028);
    box(tray, lip, -0.217, 0.207, s * 0.991, 0.47, 0.018, 0.03);
    cyl(tray, brass, -0.44, 0.31, s * 0.85, 0.022, 0.012);
  }
  for (let i = -1; i <= 1; i++) {
    const ar = group(tray, -0.25, 0.057, i * 0.56);
    box(ar, lip, 0, 0, 0, 0.12, 0.01, 0.028);
    for (const s of [-1, 1])
      box(ar, lip, -0.028, 0, s * 0.032, 0.088, 0.01, 0.025).rotation.y =
        -s * 0.78;
  }
  bake(tray);
  return tray;
}

function debris(parent: T.Group) {
  const pieces = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 1 }),
    54 * aisle.count * 4,
  );
  const dummy = new T.Object3D(),
    color = new T.Color();
  pieces.instanceMatrix.setUsage(T.DynamicDrawUsage);
  pieces.frustumCulled = false;
  pieces.name = "Loose barn straw";
  parent.add(pieces);
  const dust = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({
      color: 0xffdd9b,
      transparent: true,
      opacity: 0.31,
      depthWrite: false,
    }),
    24,
  );
  dust.frustumCulled = false;
  parent.add(dust);
  return (s: Chores["sweep"], reduced: boolean) => {
    let n = 0;
    for (let row = s.row; row < s.rows.length; row++) {
      for (const p of s.rows[row]) {
        const t = p.hop;
        if (p.caught && s.moving > 0.45) continue;
        const z = p.z + (p.caught ? s.floorZ : stripZ(row));
        const x =
          aisle.x +
          (p.caught
            ? s.side * (aisle.pan + 0.2 + 0.09 * p.spin - 0.135 * t)
            : p.x);
        const h =
          (p.caught ? 0.087 + 0.031 * p.size : 0.027) +
          (reduced ? 0 : (p.caught ? 0.18 : 0.09) * Math.sin(Math.PI * t));
        for (let j = 0; j < 4; j++) {
          const a = p.yaw + j * 1.83;
          dummy.position.set(
            x + Math.cos(a) * 0.039,
            h + 0.006 * j,
            z + Math.sin(a) * 0.049,
          );
          dummy.rotation.set(
            0.055 * p.spin,
            a + p.spin * t,
            0.055 * Math.cos(a) + 0.52 * t,
          );
          if (p.kind > 7)
            dummy.scale.set(0.108 * p.size, 0.048 * p.size, 0.077 * p.size);
          else dummy.scale.set((0.115 + 0.03 * j) * p.size, 0.012, 0.023);
          if (p.caught && s.moving)
            dummy.scale.multiplyScalar(
              1 - T.MathUtils.smoothstep(s.moving, 0.12, 0.45),
            );
          dummy.updateMatrix();
          pieces.setMatrixAt(n, dummy.matrix);
          pieces.setColorAt(
            n++,
            color.setHex(
              p.kind > 7
                ? [0x64351d, 0x82421e, 0x974f21][j % 3]
                : straw[(p.kind + j) % 5],
            ),
          );
        }
      }
    }
    pieces.count = n;
    pieces.instanceMatrix.needsUpdate = true;
    if (pieces.instanceColor) pieces.instanceColor.needsUpdate = true;
    let m = 0;
    if (!reduced)
      for (const p of s.dust) {
        if (p.age > 0.5) continue;
        dummy.position.set(
          aisle.x + p.x - 0.26 * p.age,
          0.06 + p.age * 0.65,
          s.floorZ + p.z,
        );
        dummy.scale.setScalar(0.044 * Math.sin(Math.PI * 2 * p.age));
        dummy.updateMatrix();
        dust.setMatrixAt(m++, dummy.matrix);
      }
    dust.count = m;
    dust.instanceMatrix.needsUpdate = true;
  };
}

export function broomView(parent: T.Group) {
  const { base, brush, shaft } = broom(parent);
  const tray = pan(parent);
  const dirt = debris(parent);
  const hand = group(parent);
  hand.scale.set(-1.25, 1.25, 1.25);
  const wrist = appleHand(hand);
  const end = new T.Vector3(),
    axis = new T.Vector3(0, 1, 0),
    rest = new T.Vector3(0, 1, -0.23).normalize();
  let last: Chores | undefined;
  let wasActive = false;
  const shade = group(parent);
  orb(shade, 0x331808, 0, 0, 0, 0.156, 0.005, 0.449);
  bake(
    shade,
    new T.MeshBasicMaterial({
      color: 0x230f06,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  );
  return (jobs: Chores, reduced: boolean) => {
    if (last === jobs && jobs.active !== "sweep" && !wasActive) return;
    wasActive = jobs.active === "sweep";
    const s = jobs.sweep;
    const active = jobs.active === "sweep";
    const lift = active ? jobs.camera : 0;
    const { lerp } = T.MathUtils;
    const floorZ = s.floorZ;
    const idle = 1 - s.pressure;
    const hop = reduced ? 0 : 0.16 * Math.sin((Math.PI * s.moving) / 1.16);
    base.position.set(
      lerp(broomSpot.x, aisle.x + s.x, lift),
      Math.max(0, 0.098 * idle + hop) * lift,
      lerp(broomSpot.z, floorZ + s.z, lift),
    );
    base.rotation.y = 1.31 * (1 - lift) - s.lean * 0.06;
    brush.rotation.z = -s.lean * 0.53;
    brush.scale.y = 1 + Math.abs(s.lean) * 0.15;
    const turn = s.turning;
    tray.position.set(
      aisle.x + aisle.pan * s.side * (1 - 2 * turn),
      reduced ? 0 : 0.21 * Math.sin(Math.PI * turn),
      floorZ,
    );
    tray.rotation.y = Math.PI * (s.side < 0 ? turn : 1 - turn);
    shade.position.set(base.position.x, 0.016, base.position.z);
    shade.rotation.y = base.rotation.y;
    end.set(aisle.x + 0.38, 1.57, floorZ + aisle.back + 0.055);
    hand.visible = active && lift > 0.64;
    hand.position.copy(base.position);
    hand.position.y += 0.218;
    hand.position.lerp(end, 0.765);
    hand.rotation.set(-0.74, 0.84 + 0.11 * s.lean, 0.04, "YXZ");
    wrist.pose(100, 1 - lift);
    end.sub(base.position);
    end.y -= 0.218;
    end
      .normalize()
      .lerp(rest, 1 - lift)
      .normalize();
    shaft.quaternion.setFromUnitVectors(axis, end);
    if (last !== jobs || jobs.active === "sweep") dirt(s, reduced);
    last = jobs;
  };
}
