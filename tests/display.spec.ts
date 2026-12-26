import { expect, test } from "@playwright/test";
import { PlaneGeometry } from "three";
import { headDetail, Resolution, skull } from "../src/retro";
import { terrainWave } from "../src/terrain-wave";

test("resolution ignores one hitch and recovers during the same fight", () => {
  const resolution = new Resolution();
  const frames = (count: number, fps: number) => {
    let scale = 1;
    for (let n = 0; n < count; n++) scale = resolution.sample(1 / fps, false);
    return scale;
  };
  frames(1, 10);
  expect(frames(30, 60)).toBe(1);
  expect(frames(60, 15)).toBe(0.7);
  expect(frames(60, 27)).toBe(0.7);
  expect(frames(20, 30)).toBe(0.7);
  expect(frames(220, 30)).toBe(1);
  expect(frames(35, 15)).toBeLessThan(1);
  expect(resolution.sample(1 / 60, true)).toBe(1);
});

test("distant heads reuse facial vertices and recover all detail before firing range", () => {
  const { geometry } = skull(0);
  const full = geometry.index!;
  const { color } = geometry.attributes;
  const morphs = geometry.morphAttributes.position;
  headDetail(geometry, 25 ** 2);
  const distant = geometry.index!;
  expect(distant.count).toBe(full.count / 4);
  expect(distant.array.every((i) => i < color.count)).toBe(true);
  headDetail(geometry, 18 ** 2);
  expect(geometry.index).toBe(distant);
  headDetail(geometry, 16 ** 2);
  expect(geometry.index).toBe(full);
  expect(geometry.attributes.color).toBe(color);
  expect(geometry.morphAttributes.position).toBe(morphs);
});

test("wave strips match full-grid heights and normals, including skipped renders and cleanup", () => {
  const ground = new PlaneGeometry(150, 150, 240, 240);
  const { position, normal } = ground.attributes;
  // Stretch the outer cells to exercise the nonuniform mobile grid.
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i);
    if (Math.abs(x) > 40) position.setX(i, x * 1.15);
    if (y < -40) position.setY(i, y + (y + 40) * 1.8);
  }
  const deform = terrainWave(ground);
  const flat = position.array.slice();
  const up = normal.array.slice();
  const gpu = [flat.slice(), up.slice()];
  function check(x: number, z: number, radii: number[], draw = true) {
    const heights = flat.slice(),
      normals = up.slice();
    for (let i = 0; i < position.count; i++) {
      const dx = flat[3 * i] - x,
        dz = -flat[3 * i + 1] - z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < 0.1) continue;
      for (const r of radii) {
        if (Math.abs(d - r) > 2.1) continue;
        const noise = Math.sin(i * 37.31) * Math.cos(i * 13.7);
        const s = (d - r + 0.22 * noise) / (d > r ? 1.12 : 1.75);
        if (Math.abs(s) >= 1) continue;
        heights[3 * i + 2] = (0.79 + 0.2 * noise) * (1 - s * s) ** 2;
        const slope = 3 * s * (1 - s * s),
          len = Math.sqrt(1 + slope * slope);
        normals[3 * i] = ((dx / d) * slope) / len;
        normals[3 * i + 1] = ((-dz / d) * slope) / len;
        normals[3 * i + 2] = 1 / len;
      }
    }
    deform(x, z, radii);
    for (const [j, attr] of [position, normal].entries()) {
      const expected = Buffer.from((j ? normals : heights).buffer);
      expect(Buffer.from(attr.array.buffer).equals(expected)).toBe(true);
      expect(attr.updateRanges).toHaveLength(1);
      if (!draw) continue;
      const { start, count } = attr.updateRanges[0];
      gpu[j].set(attr.array.subarray(start, start + count), start);
      expect(Buffer.from(gpu[j].buffer).equals(expected)).toBe(true);
      attr.clearUpdateRanges();
    }
  }
  check(0, 0, [0.125], false);
  expect(position.updateRanges[0].count).toBeLessThan(
    position.array.length / 10,
  );
  check(0, 0, [5]);
  check(-12.125, -27.7, [20, 3.5], false);
  check(36, 31, [35.5, 19]);
  check(0, 0, []);
  deform(0, 0, []);
  expect(position.updateRanges).toEqual([]);
  expect(normal.updateRanges).toEqual([]);
});
