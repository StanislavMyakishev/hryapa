import * as T from "three";
import { baseMaterial, uploadInstances } from "../../render/shapes";

// Classic and Winter share all vertex attributes, including wave normals.
// Keep the full index intact for simulation and use one draw grid in both editions.
export function terrainVisibility(geometry: T.PlaneGeometry) {
  const { widthSegments: w, heightSegments: h } = geometry.parameters;
  const pos = geometry.attributes.position;
  const old = geometry.index!.array;
  const index = old.slice();
  const tiles: Section[] = [];
  const size = 6;
  let start = 0;
  for (let row = 0; row < h; row += size) {
    for (let col = 0; col < w; col += size) {
      const right = Math.min(w, col + size);
      const bottom = Math.min(h, row + size);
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
        index.set(old.subarray(from, from + count), start);
        start += count;
      }
    }
  }
  const floor = new T.BufferGeometry();
  // Classic adds its growth mask lazily when the edition is first selected.
  floor.attributes = geometry.attributes;
  floor.setIndex(new T.BufferAttribute(index, 1));
  return { geometry: floor, cull: sectionVisibility(floor, tiles) };
}

type Section = { bounds: T.Box3; start: number; count: number };

// Merge the indexed primitives directly into their final buffers. These
// groups live at the origin and use the same static transforms as bake().
// Each top-level child keeps a contiguous range in the original draw order.
export function packSections(root: T.Group, material = baseMaterial) {
  const geo = new T.BufferGeometry();
  let vertices = 0,
    indices = 0;
  root.updateMatrixWorld(true);
  root.traverse((part) => {
    if (!(part instanceof T.Mesh)) return;
    vertices += part.geometry.attributes.position.count;
    indices += part.geometry.index.count;
  });
  const position = new T.BufferAttribute(new Float32Array(vertices * 3), 3);
  const normal = new T.BufferAttribute(new Float32Array(vertices * 3), 3);
  const uv = new T.BufferAttribute(new Float32Array(vertices * 2), 2);
  const color = new T.BufferAttribute(new Float32Array(vertices * 3), 3);
  const index =
    vertices >= 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
  const point = new T.Vector3(),
    tint = new T.Color(),
    normals = new T.Matrix3();
  let vertex = 0,
    cursor = 0;
  const sections = root.children.map((child) => {
    const start = cursor,
      bounds = new T.Box3();
    child.traverse((part) => {
      if (!(part instanceof T.Mesh)) return;
      const source: T.BufferGeometry = part.geometry;
      const attrs = source.attributes,
        order = source.index!;
      tint.setHex(part.userData.c);
      normals.getNormalMatrix(part.matrixWorld);
      for (let i = 0; i < order.count; i++)
        index[cursor++] = vertex + order.getX(i);
      uv.array.set(attrs.uv.array, vertex * 2);
      for (let i = 0; i < attrs.position.count; i++, vertex++) {
        point
          .fromBufferAttribute(attrs.position, i)
          .applyMatrix4(part.matrixWorld);
        bounds.expandByPoint(point);
        position.setXYZ(vertex, point.x, point.y, point.z);
        point.fromBufferAttribute(attrs.normal, i).applyNormalMatrix(normals);
        normal.setXYZ(vertex, point.x, point.y, point.z);
        color.setXYZ(vertex, tint.r, tint.g, tint.b);
      }
    });
    return {
      start,
      count: cursor - start,
      bounds: bounds.expandByScalar(0.01),
    };
  });
  geo.setAttribute("position", position);
  geo.setAttribute("normal", normal);
  geo.setAttribute("uv", uv);
  geo.setAttribute("color", color);
  geo.setIndex(new T.BufferAttribute(index, 1));
  root.clear();
  const mesh = new T.Mesh<T.BufferGeometry, T.Material | T.Material[]>(
    geo,
    material,
  );
  root.add(mesh);
  return { mesh, sections };
}

export function bakeSections(root: T.Group, material = baseMaterial) {
  const { mesh, sections } = packSections(root, material);
  return sectionVisibility(mesh.geometry, sections);
}

// Keep each batch to a single draw. Preserve source order and upload only
// the visible prefix, and only when a section enters or leaves the view.
export function sectionVisibility(
  geometry: T.BufferGeometry,
  sections: Section[],
) {
  const source = geometry.index!.array;
  const index = geometry.index!.clone();
  geometry.setIndex(index);
  index.setUsage(T.DynamicDrawUsage);
  const visible = new Uint8Array(sections.length).fill(1);
  geometry.setDrawRange(0, source.length);
  return (view: T.Frustum) => {
    let changed = false;
    for (let i = 0; i < sections.length; i++) {
      const inside = Number(view.intersectsBox(sections[i].bounds));
      if (inside !== visible[i]) {
        visible[i] = inside;
        changed = true;
      }
    }
    if (!changed) return;
    let count = 0;
    for (let i = 0; i < sections.length; i++) {
      if (!visible[i]) continue;
      const start = sections[i].start;
      let end = start + sections[i].count;
      while (visible[i + 1]) end += sections[++i].count;
      index.array.set(source.subarray(start, end), count);
      count += end - start;
    }
    geometry.setDrawRange(0, count);
    index.clearUpdateRanges();
    if (count) {
      index.addUpdateRange(0, count);
      index.needsUpdate = true;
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
      Math.floor(matrix.elements[12] / 3) * 1024 +
      Math.floor(matrix.elements[14] / 3);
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
  return (view: T.Frustum, eye?: T.Vector3, range = Infinity) => {
    let changed = false;
    for (const cell of cells.values()) {
      // Keep a one-metre margin when leaving a cell to avoid flicker.
      const visible =
        view.intersectsBox(cell.bounds) &&
        (!eye ||
          range === Infinity ||
          cell.bounds.distanceToPoint(eye) <= range + (cell.visible ? 1 : 0));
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
