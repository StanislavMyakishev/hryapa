import { expect, test } from "@playwright/test";
import { headDetail, Resolution, skull } from "../src/retro";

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
