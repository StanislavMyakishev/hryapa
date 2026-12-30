import * as T from "three";
import {
  bake,
  baseMaterial,
  box,
  cyl,
  group,
  shape,
} from "../../render/shapes";
import {
  holeLimit,
  lane,
  profile,
  radius,
  targets,
  type Gallery,
} from "./gallery";

const oak = 0xa96434,
  pine = 0xd09054,
  iron = 0x403434;

function workbench(frame: T.Group) {
  const top = group(frame, lane.x, 0, lane.table);
  for (let i = 0; i < 4; i++)
    box(
      top,
      i % 2 ? 0xb87641 : 0xba8047,
      0,
      1.02,
      ((i - 1.5) * lane.depth) / 4,
      lane.width,
      0.09,
      lane.depth / 4 - 0.01,
    );
  for (const s of [-1, 1]) {
    const x = s * 0.94;
    box(top, oak, x, 0.9, 0, 0.13, 0.16, 0.8);
    box(top, oak, x, 0.32, 0, 0.15, 0.12, 0.76);
    for (const k of [-1, 1]) {
      box(top, oak, x, 0.47, k * 0.32, 0.12, 1, 0.12).rotation.x = -k * 0.17;
      for (let j = 0; j < 4; j++)
        cyl(top, iron, x, 1.065, (j - 1.5) * 0.21, 0.012, 0.004);
    }
  }
  box(top, oak, 0, 0.42, 0, 2.1, 0.12, 0.11);
  const rounds = group(top, -0.72, 1.067, -0.07);
  rounds.rotation.y = -0.16;
  box(rounds, 0x44332a, 0, 0.055, 0, 0.32, 0.11, 0.17);
  for (let i = 0; i < 6; i++)
    for (const row of [-1, 1]) {
      const x = (i - 2.5) * 0.047;
      cyl(rounds, 0xce9044, x, 0.11, row * 0.034, 0.02, 0.067);
      cyl(rounds, 0xf5c879, x, 0.147, row * 0.034, 0.022, 0.008);
    }
}

function mannequin(board: T.Group) {
  const points = [
    ...profile,
    ...profile
      .slice()
      .reverse()
      .map(([x, y]) => [-x, y]),
  ];
  const outline = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
  const ply = new T.ExtrudeGeometry(outline, {
    depth: 0.082,
    bevelEnabled: false,
  });
  ply.setIndex(
    Array.from({ length: ply.attributes.position.count }, (_, i) => i),
  );
  shape(board, ply, 0xb17a48, 0, 0, -0.084, 1, 1, 1);
  shape(board, ply, 0x543b2e, 0, 0, -0.08, 0.94, 0.96, 1);
  for (const y of [-0.71, 0.32])
    cyl(board, iron, 0, y, 0.005, 0.029, 0.015).rotation.x = Math.PI / 2;
}

function bullseye(board: T.Group) {
  const rings = new T.Group();
  for (let i = 0; i < 9; i++) {
    const r = radius * (1 - 0.11 * i);
    const color =
      i === 7 ? 0xbb2119 : i === 8 ? 0xf13921 : i % 2 ? 0x241e1b : 0xfff1ce;
    shape(
      rings,
      new T.CircleGeometry(r, 40),
      color,
      0,
      0,
      (i - 8) * 0.002,
      1,
      1,
      1,
    );
  }
  board.add(bake(rings, new T.MeshBasicMaterial({ vertexColors: true })));
}

export function galleryView(scene: T.Scene, gun: T.Group) {
  const root = group(scene);
  root.name = "Shooting range";
  const frame = group(root);
  workbench(frame);
  const material = baseMaterial.clone();
  material.emissive.setHex(0x261807);
  const stands = targets.map((q) => {
    const support = group(frame, q.x, 0, q.z - 0.19);
    box(support, oak, 0, q.y / 2, 0, 0.16, q.y + 0.6, 0.16);
    for (const s of [-1, 1]) {
      box(support, pine, 0, 0.38, 0.22 * s, 0.105, 0.85, 0.1).rotation.x =
        -s * 0.57;
      box(support, oak, 0, 0.08, 0.4 * s, 0.85, 0.13, 0.13);
    }
    const board = group(root, q.x, q.y, q.z);
    const wood = group(board);
    if (q.dummy) mannequin(wood);
    else {
      cyl(wood, oak, 0, 0, -0.072, radius + 0.035, 0.09).rotation.x =
        Math.PI / 2;
      bullseye(board);
    }
    bake(wood, material);
    return board;
  });
  bake(frame);
  const pistol = gun.clone();
  pistol.rotation.set(0.06, 1.26, Math.PI / 2, "YXZ");
  pistol.position.set(lane.x + 0.21, 1.13, lane.table + 0.12);
  pistol.scale.setScalar(1.16);
  root.add(pistol);

  const bullet = new T.Group();
  cyl(bullet, 0xcd945d, 0, 0, 0, 0.043, 0.007).rotation.x = Math.PI / 2;
  cyl(bullet, 0x170e0a, 0, 0, 0.006, 0.03, 0.008).rotation.x = Math.PI / 2;
  const mark = bake(bullet, new T.MeshBasicMaterial({ vertexColors: true }));
  const holes = stands.map((stand) => {
    const mesh = new T.InstancedMesh(mark.geometry, mark.material, holeLimit);
    mesh.count = 0;
    stand.add(mesh);
    return mesh;
  });
  const matrix = new T.Matrix4();
  const chips = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({ color: 0xe9b272 }),
    9,
  );
  const chip = new T.Object3D();
  root.add(chips);
  let latest: Gallery["holes"][number] | undefined;
  function draw(gallery: Gallery, time: number, reduced: boolean) {
    pistol.visible =
      !gallery.session ||
      gallery.session.drawTime < 0 ||
      gallery.session.fade > 0.85;
    const hit = gallery.holes.at(-1);
    if (hit !== latest) {
      latest = hit;
      for (const mesh of holes) mesh.count = 0;
      for (const { board, x, y } of gallery.holes) {
        const mesh = holes[board];
        mesh.setMatrixAt(mesh.count++, matrix.makeTranslation(x, y, 0.009));
      }
      for (const mesh of holes) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
      }
    }
    const t = hit ? time - hit.at : Infinity;
    for (const [i, stand] of stands.entries()) {
      stand.rotation.x =
        !reduced && i === hit?.board && t < 0.6
          ? -0.084 * Math.sin(t * 31) * Math.exp(-t * 7)
          : 0;
    }
    chips.visible = !reduced && !!hit && t < 0.34;
    if (!hit || !chips.visible) return;
    const q = targets[hit.board];
    chips.position.set(q.x + hit.x, q.y + hit.y, q.z + 0.025);
    for (let i = 0; i < chips.count; i++) {
      const a = i * 2.4,
        d = (1 + (i % 3)) * t;
      chip.position.set(
        Math.sin(a) * d,
        Math.cos(a) * d + t * (1 - 6 * t),
        0.66 * d,
      );
      chip.rotation.set(a, t * 23, a + t * 16);
      chip.scale.set(0.015, 0.09, 0.026).multiplyScalar(1 - t / 0.34);
      chip.updateMatrix();
      chips.setMatrixAt(i, chip.matrix);
    }
    chips.instanceMatrix.needsUpdate = true;
    chips.computeBoundingSphere();
  }
  return { root, draw };
}
