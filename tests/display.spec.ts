import { expect, test } from "@playwright/test";
import { Reaction, reactionFrames } from "../src/reaction";
import { fairPhase, fairSky } from "../src/fair-light";
import { Game } from "../src/sim";
import { grassCover } from "../src/meadow";
import { barn, trough, world, width, depth } from "../src/yard";
import { trees, thickets } from "../src/classic-grove";
import { roadOffset, roadSide } from "../src/departure";
import {
  Color,
  Frustum,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector4,
} from "three";
import { plantVisibility, terrainVisibility } from "../src/yard-visibility";
import { headDetail, rasterSize, Resolution, skull } from "../src/retro";
import { terrainWave } from "../src/terrain-wave";
import { FrameRate } from "../src/fps";

test("FPS uses real intervals, including long frames and fast displays", () => {
  const rate = new FrameRate();
  expect(rate.sample(0)).toBeUndefined();
  for (let i = 1; i < 30; i++)
    expect(rate.sample((i * 250) / 30)).toBeUndefined();
  expect(rate.sample(250)).toEqual({ fps: 120, min: 120, peak: 120 });
  expect(rate.sample(750)).toEqual({ fps: 2, min: 2, peak: 120 });
  for (let i = 1; i <= 295; i++) rate.sample(750 + (i * 1000) / 60);
  expect(rate.history[0].fps).toBe(2);
  for (let i = 296; i <= 300; i++) rate.sample(750 + (i * 1000) / 60);
  expect(rate.history).toHaveLength(20);
  expect(rate.history.every((point) => point.fps === 60)).toBe(true);
});

test("FPS ignores time before enabling and across pause or tab changes", () => {
  const rate = new FrameRate();
  rate.sample(10);
  rate.sample(510);
  rate.sample(520);
  rate.reset();
  expect(rate.history).toHaveLength(0);
  expect(rate.sample(60_000)).toBeUndefined();
  for (let i = 1; i < 10; i++) rate.sample(60_000 + i * 25);
  expect(rate.sample(60_250)).toEqual({ fps: 40, min: 40, peak: 40 });
});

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

test("Classic keeps native detail within the desktop and touch pixel budgets", () => {
  expect(rasterSize(1440, 900, 2, 1, false, false)).toEqual({
    width: 1728,
    height: 1080,
  });
  expect(rasterSize(2560, 1440, 2, 1, false, false)).toEqual({
    width: 1920,
    height: 1080,
  });
  expect(rasterSize(1280, 720, 1, 1, false, false)).toEqual({
    width: 1280,
    height: 720,
  });
  expect(rasterSize(1920, 1080, 1, 0.7, false, false)).toEqual({
    width: 1344,
    height: 756,
  });
  expect(rasterSize(844, 390, 3, 1, false, true)).toEqual({
    width: 1280,
    height: 591,
  });
  expect(rasterSize(1440, 900, 2, 1, true, false)).toEqual({
    width: 662,
    height: 414,
  });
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

function encounter() {
  const g = new Game("classic"),
    cut = new Reaction();
  g.event = (name) => {
    if (name === "gib") cut.queue(g);
  };
  const advance = (n: number) => {
    for (let i = 0; i < n; i++) cut.step(g);
  };
  return { g, cut, advance };
}

test("A reaction holds combat, aim and the sky until the survivors return", () => {
  const { g, cut, advance } = encounter();
  g.damage(g.bs[2], 160);
  expect(cut.cast).toEqual([0, 1]);
  expect(cut.active).toBe(false);
  advance(10);
  expect(cut.active).toBe(true);
  const light = cut.daylight;
  expect(light).toBeGreaterThan(0);
  expect(light).toBeLessThan(0.02);
  const snapshot = [g.p.hp, g.t, g.p.yaw, g.p.z, g.bs[2].dead, g.bs[0].wait];
  g.input.z = 1;
  advance(reactionFrames - 1);
  expect(cut.active).toBe(true);
  expect(cut.daylight).toBe(light);
  expect([g.p.hp, g.t, g.p.yaw, g.p.z, g.bs[2].dead, g.bs[0].wait]).toEqual(
    snapshot,
  );
  advance(1);
  expect(cut.active).toBe(false);
  expect(cut.daylight).toBe(light);
  advance(1);
  expect(cut.daylight).toBeGreaterThan(light);
  expect(g.p.z).toBeLessThan(snapshot[3]);
  g.damage(g.bs[0], 160);
  advance(10);
  expect(cut.cast).toEqual([1]);
  const second = cut.daylight;
  advance(reactionFrames);
  expect(cut.daylight).toBe(second);
  expect(fairPhase(g)).toBe(2);
  expect(reactionFrames).toBe(90);
});

test("The final hit bursts immediately and finishes the sunset without a cut", () => {
  const { g, cut, advance } = encounter();
  g.damage(g.bs[2], 160);
  g.damage(g.bs[0], 160);
  advance(10 + reactionFrames);
  advance(360);
  g.damage(g.bs[1], 160);
  expect(fairPhase(g)).toBe(3);
  expect(cut.active).toBe(false);
  expect(g.bs[1].act).toBe("Finish");
  g.bs[1].time = 0;
  g.damage(g.bs[1], 1, true);
  expect(cut.active).toBe(false);
  expect(cut.cue).toBe(false);
  expect(cut.cast).toEqual([]);
  const time = g.t,
    light = cut.daylight;
  advance(7);
  expect(g.outro).toBeGreaterThan(0.11);
  expect(g.bs[1].dead).toBeGreaterThan(0.115);
  expect(cut.daylight).toBeGreaterThan(light);
  expect(cut.daylight).toBeLessThan(light + 0.01);
  advance(71);
  expect(cut.daylight).toBeCloseTo((3 + light) / 2);
  advance(91);
  expect(cut.daylight).toBe(3);
  expect(g.phase).toBe("reveal");
  expect(g.t).toBe(time);
  expect(cut.active).toBe(false);
});
test("A single cut covers simultaneous losses and a new attempt starts fresh", () => {
  const { g, cut, advance } = encounter();
  g.damage(g.bs[1], 160);
  g.damage(g.bs[2], 160);
  expect(cut.cast).toEqual([0]);
  expect(cut.stage).toBe(2);
  advance(10 + reactionFrames);
  expect(cut.active).toBe(false);
  expect(fairPhase(g)).toBe(2);
  expect(cut.daylight).toBeLessThan(0.03);
  const again = encounter();
  expect(again.cut.active).toBe(false);
  expect(again.cut.daylight).toBe(0);
  const winter = new Game("winter");
  again.cut.queue(winter);
  expect(again.cut.cue).toBe(false);
  expect(again.cut.active).toBe(false);
});
test("Classic uses all 480 HP, including damage to surviving pigs", () => {
  const { g } = encounter(),
    split = encounter();
  g.damage(g.bs[0], 160);
  g.damage(g.bs[2], 80);
  for (const b of split.g.bs) split.g.damage(b, 80);
  expect(fairPhase(g)).toBe(1.5);
  expect(fairPhase(split.g)).toBe(fairPhase(g));
  g.damage(g.bs[1], 40);
  expect(fairPhase(g)).toBe(1.75);
  g.damage(g.bs[2], 400);
  expect(fairPhase(g)).toBe(2.25);
  const fresh = new Game("classic");
  fresh.beginFeeding();
  expect(fairPhase(fresh)).toBe(0);
  expect(fairPhase(new Game("winter"))).toBe(0);
});

test("Classic daylight follows charged hits gently and settles without drift", () => {
  const { g, cut, advance } = encounter();
  g.p.ifr = 30;
  advance(60);
  expect(cut.daylight).toBe(0);
  g.damage(g.bs[2], 40);
  advance(1);
  expect(cut.daylight).toBeLessThan(0.0001);
  let largest = 0,
    smallest = Infinity;
  for (let i = 0; i < 720; i++) {
    const before = cut.daylight;
    advance(1);
    largest = Math.max(largest, cut.daylight - before);
    smallest = Math.min(smallest, cut.daylight - before);
  }
  expect(smallest).toBeGreaterThanOrEqual(0);
  expect(largest).toBeLessThan(0.0014);
  expect(cut.daylight).toBeCloseTo(0.25, 3);
  expect(cut.daylight).toBeLessThanOrEqual(fairPhase(g));
});

test("Sunset and moonrise cross opposite tree lines during the fight", () => {
  const orbit = new Vector4();
  let sun = Infinity,
    moon = -Infinity;
  for (let step = 0; step <= 60; step++) {
    fairSky(step / 20, orbit);
    expect(orbit.x).toBeLessThan(0);
    expect(orbit.z).toBeGreaterThan(0);
    expect(orbit.y).toBeLessThan(sun);
    expect(orbit.w).toBeGreaterThanOrEqual(moon);
    sun = orbit.y;
    moon = orbit.w;
  }
  expect(sun).toBeLessThan(0);
  expect(moon).toBeGreaterThan(0.5);
  fairSky(1.4, orbit);
  expect(orbit.y).toBeGreaterThan(0.1);
  expect(orbit.w).toBeGreaterThan(0.13);
});

test("Classic grass grows behind the barn and leaves the exit clear", () => {
  expect(grassCover(barn.x, barn.z)).toBe(0);
  expect(grassCover(trough.x, trough.z)).toBeLessThan(0.1);
  let back = 0;
  for (let x = -24; x <= 24; x++) back += grassCover(x, -25);
  expect(back / 49).toBeGreaterThan(0.7);
  for (let d = barn.h + 0.1; d < 85; d += 1) {
    for (const side of [-2, 0, 2]) {
      const p = world(roadOffset(d) + side, d);
      expect(grassCover(p.x, p.z)).toBe(0);
    }
  }
});

test("Classic trees and shrubs stay outside the fence and clear of the ride", () => {
  for (const [x, z] of [...trees, ...thickets]) {
    expect(Math.max(Math.abs(x) - width, Math.abs(z) - depth)).toBeGreaterThan(
      2,
    );
    expect(roadSide({ x, z })).toBeGreaterThan(6);
  }
});

function section(left: number, right: number, bottom = -1) {
  return new Frustum().setFromProjectionMatrix(
    new Matrix4().makeOrthographic(left, right, 2, bottom, -80, 80),
  );
}

test("Classic culls terrain without losing triangles at a partial tile or wave crest", () => {
  const geo = new PlaneGeometry(99, 49, 99, 49);
  const position = geo.attributes.position;
  function triangles() {
    const points = geo.index!.array;
    const result = [];
    for (let i = 0; i < points.length; i += 3)
      result.push(points.slice(i, i + 3).join(","));
    return result.sort();
  }
  const original = triangles();
  const cull = terrainVisibility(geo);
  expect(triangles()).toEqual(original);
  cull(section(48, 49, 0.99));
  expect(geo.groups.reduce((n, g) => n + g.count, 0)).toBe(3 * 49 * 6);
  expect(geo.attributes.position).toBe(position);
  cull(section(70, 80));
  expect(geo.groups).toHaveLength(0);
  cull(section(-80, 80));
  expect(geo.groups).toEqual([
    { start: 0, count: geo.index!.count, materialIndex: 0 },
  ]);
});

test("Classic plants keep their pairs, colours and wind margin when turning back", () => {
  const plants = new InstancedMesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial(),
    6,
  );
  for (const [i, x] of [-20, -20, 0, 0, 20, 20].entries()) {
    plants.setMatrixAt(i, new Matrix4().makeTranslation(x, 0, 0));
    plants.setColorAt(i, new Color(i / 8, 0, 0));
  }
  const transforms = plants.instanceMatrix.array.slice();
  const colours = plants.instanceColor!.array.slice();
  const cull = plantVisibility(plants, 0.25);
  cull(section(20.7, 30));
  expect(plants.count).toBe(2);
  expect(plants.instanceColor!.getX(0)).toBe(0.5);
  expect(plants.instanceColor!.getX(1)).toBe(0.625);
  const uploaded = plants.instanceMatrix.version;
  cull(section(19, 30));
  expect(plants.instanceMatrix.version).toBe(uploaded);
  cull(section(25, 30));
  expect(plants.visible).toBe(false);
  cull(section(-30, 30));
  expect(plants.visible).toBe(true);
  expect(plants.count).toBe(6);
  expect(plants.instanceMatrix.array).toEqual(transforms);
  expect(plants.instanceColor!.array).toEqual(colours);
});
