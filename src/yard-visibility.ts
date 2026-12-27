import * as T from "three";
import { uploadInstances } from "./shapes";

// Sections of the same regular grid share all vertex attributes, including
// the moving wave normals. Only the order of the static index buffer changes.
export function terrainVisibility(geometry: T.PlaneGeometry) {
  const { widthSegments: w, heightSegments: h } = geometry.parameters;
  const pos = geometry.attributes.position;
  const index = geometry.index!;
  const old = index.array.slice();
  const tiles: { bounds: T.Box3; start: number; count: number }[] = [];
  let start = 0;
  for (let row = 0; row < h; row += 24) {
    for (let col = 0; col < w; col += 24) {
      const right = Math.min(w, col + 24);
      const bottom = Math.min(h, row + 24);
      const first = row * (w + 1) + col;
      const last = bottom * (w + 1) + right;
      // The ground is rotated -90 degrees about X. Include wave noise (+0.2).
      const bounds = new T.Box3(
        new T.Vector3(pos.getX(first), -0.02, -pos.getY(first)),
        new T.Vector3(pos.getX(last), 1.01, -pos.getY(last)),
      );
      const count = (right - col) * 6;
      const tile = { bounds, start, count: count * (bottom - row) };
      tiles.push(tile);
      for (let r = row; r < bottom; r++) {
        const from = (r * w + col) * 6;
        index.array.set(old.subarray(from, from + count), start);
        start += count;
      }
    }
  }
  index.needsUpdate = true;
  const spans = tiles.map(() => ({ start: 0, count: 0, materialIndex: 0 }));
  return (view: T.Frustum) => {
    geometry.groups.length = 0;
    let n = 0;
    for (const tile of tiles) {
      if (!view.intersectsBox(tile.bounds)) continue;
      const last = spans[n - 1];
      if (last && last.start + last.count === tile.start) {
        last.count += tile.count;
      } else {
        const range = spans[n++];
        range.start = tile.start;
        range.count = tile.count;
        geometry.groups.push(range);
      }
    }
  };
}

// A single draw per plant type, even in a wide view. Cull whole cells and
// rewrite the instance prefix only when the set of visible cells changes.
// Keep source order so paired leaf planes retain their gl_InstanceID parity.
export function plantVisibility(mesh: T.InstancedMesh, wind: number) {
  const source = mesh.instanceMatrix.array.slice();
  const colors = mesh.instanceColor?.array.slice();
  const cells = new Map<number, { bounds: T.Box3; visible: boolean }>();
  const matrix = new T.Matrix4(),
    box = new T.Box3();
  mesh.geometry.computeBoundingBox();
  const owners = Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, matrix);
    const key =
      Math.floor(matrix.elements[12] / 8) * 1024 +
      Math.floor(matrix.elements[14] / 8);
    let cell = cells.get(key);
    if (!cell) {
      cell = { bounds: new T.Box3(), visible: true };
      cells.set(key, cell);
    }
    cell.bounds.union(
      box.copy(mesh.geometry.boundingBox!).applyMatrix4(matrix),
    );
    return cell;
  });
  for (const cell of cells.values()) cell.bounds.expandByScalar(wind);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.instanceColor?.setUsage(T.DynamicDrawUsage);
  return (view: T.Frustum) => {
    let changed = false;
    for (const cell of cells.values()) {
      const visible = view.intersectsBox(cell.bounds);
      if (visible !== cell.visible) {
        cell.visible = visible;
        changed = true;
      }
    }
    if (!changed) return;
    let n = 0;
    const dest = mesh.instanceMatrix.array;
    const tint = mesh.instanceColor?.array;
    for (let i = 0; i < owners.length; i++) {
      if (!owners[i].visible) continue;
      for (let j = 0; j < 16; j++) dest[n * 16 + j] = source[i * 16 + j];
      if (colors && tint)
        for (let j = 0; j < 3; j++) tint[n * 3 + j] = colors[i * 3 + j];
      n++;
    }
    mesh.count = n;
    mesh.visible = n > 0;
    uploadInstances(mesh);
  };
}
