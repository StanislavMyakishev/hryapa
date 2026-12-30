import type { BufferAttribute, PlaneGeometry } from "three";

// Keep a single contiguous upload per attribute. A skipped draw can leave
// an earlier range pending until Three consumes it on the next visible frame.
function upload(attribute: BufferAttribute, start: number, end: number) {
  for (const range of attribute.updateRanges) {
    start = Math.min(start, range.start);
    end = Math.max(end, range.start + range.count);
  }
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(start, end - start);
  attribute.needsUpdate = true;
}

export function terrainWave(terrain: PlaneGeometry) {
  const pos = terrain.attributes.position as BufferAttribute;
  const norm = terrain.attributes.normal as BufferAttribute;
  const columns = terrain.parameters.widthSegments + 1;
  const disturbed: number[] = [];
  // The displacement depends only on the vertex index. Cache it at the
  // same precision as Math.sin/cos so repeated waves keep their exact shape.
  const noise = new Float64Array(pos.count);
  for (let i = 0; i < pos.count; i++)
    noise[i] = Math.sin(i * 37.31) * Math.cos(i * 13.7);

  // All rows share sorted X coordinates. Mobile terrain has wider cells
  // beyond the yard, so use the real positions instead of a fixed spacing.
  function column(x: number) {
    let lo = 0,
      hi = columns;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (pos.getX(mid) < x) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  return (x: number, z: number, radii: readonly number[]) => {
    if (!radii.length && !disturbed.length) return;
    let first = pos.count,
      last = -1;
    for (const i of disturbed) {
      pos.setZ(i, 0);
      norm.setXYZ(i, 0, 0, 1);
      first = Math.min(first, i);
      last = Math.max(last, i);
    }
    disturbed.length = 0;
    for (const r of radii) {
      // The widest slope plus the noise displacement fits within 2.1 m.
      const outer = (r + 2.1) ** 2,
        inner = Math.max(0, r - 2.1) ** 2;
      for (let row = 0; row < pos.count; row += columns) {
        const dz = -pos.getY(row) - z,
          dz2 = dz * dz;
        if (dz2 > outer) continue;
        const far = Math.sqrt(outer - dz2);
        const near = Math.sqrt(Math.max(0, inner - dz2));
        for (let side = 0; side < 2; side++) {
          const left = row + column(x + (side ? near : -far));
          const right = row + column(x + (side ? far : -near));
          for (let i = left; i < right; i++) {
            const dx = pos.getX(i) - x,
              d = Math.sqrt(dx * dx + dz2);
            if (d < 0.1) continue;
            const s = (d - r + 0.22 * noise[i]) / (d > r ? 1.12 : 1.75);
            if (Math.abs(s) >= 1) continue;
            pos.setZ(i, (0.79 + 0.2 * noise[i]) * (1 - s * s) ** 2);
            disturbed.push(i);
            first = Math.min(first, i);
            last = Math.max(last, i);
            const slope = 3 * s * (1 - s * s),
              len = Math.sqrt(1 + slope * slope);
            norm.setXYZ(
              i,
              ((dx / d) * slope) / len,
              ((-dz / d) * slope) / len,
              1 / len,
            );
          }
        }
      }
    }
    if (last < first) return;
    upload(pos, first * 3, (last + 1) * 3);
    upload(norm, first * 3, (last + 1) * 3);
  };
}
