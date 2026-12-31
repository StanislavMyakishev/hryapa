import { feedingTiming } from "../../src/farm/intro/feeding";
import { finishDraw } from "../draw";
import { expect, test } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import { basename } from "node:path";
import { handlebars, sources } from "../../src/assets/textures/classic";
import { profiles } from "../../src/farm/world/classic-textures";
import { bake, box, cyl, group } from "../../src/render/shapes";
import { Reaction, reactionFrames } from "../../src/farm/reaction";
import { fairPhase, fairLights } from "../../src/farm/world/fair-light";
import {
  clashPoint,
  duelRound,
  flight,
  pairRounds,
  shotCut,
} from "../../src/farm/duel/duel-round";
import { Game } from "../../src/farm/sim";
import { liquid } from "../../src/farm/combat/liquid";
import { Finale, spinEnd } from "../../src/farm/combat/finale";
import { grassCover } from "../../src/farm/world/meadow";
import { barn, trough, world, width, depth } from "../../src/farm/yard";
import { trees, thickets } from "../../src/farm/world/classic-grove";
import { roadOffset, roadSide } from "../../src/farm/barn/departure";
import {
  Color,
  DirectionalLight,
  FogExp2,
  Frustum,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  Scene,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import {
  bakeSections,
  packSections,
  sectionVisibility,
  plantVisibility,
  terrainVisibility,
} from "../../src/farm/world/yard-visibility";
import { winterMaps } from "../../src/assets/textures/winter";
import { headDetail, portraitGeometry, skull } from "../../src/render/retro";
import { Graphics, rasterSize, worldSamples } from "../../src/render/graphics";
import { terrainWave } from "../../src/farm/combat/terrain-wave";
import { FrameRate } from "../../src/ui/fps";
import { snowfall } from "../../src/farm/winter/winter";

test("Only the rear sweep marks the ground while the flood closes in", () => {
  const scene = new Scene();
  const marks: number[] = [];
  const draw = liquid(scene, (x) => marks.push(x));
  const g = new Game();
  const b = g.bs[1];
  Object.assign(b, { act: "Finale", time: 1, x: 0, z: 5, face: Math.PI / 2 });
  g.spray.sweep(b, 0);
  // Inspect the ground after both jets have landed and the spray has settled.
  const noop = () => {};
  for (let i = 0; i < 72; i++) {
    g.t += 1 / 60;
    g.spray.advance(1 / 60, g.t, g.p, noop, noop);
  }
  expect(g.spray.contacts.filter((q) => q.kind === "ground")).toHaveLength(2);
  draw(g, false);
  expect(marks).toHaveLength(1);
  expect(marks[0]).toBeCloseTo(-22);
  expect((scene.getObjectByName("Vomit") as InstancedMesh).count).toBe(0);
  const trail = scene.getObjectByName("Rear runoff") as InstancedMesh;
  expect(trail.count).toBeGreaterThan(0);
  expect(trail.geometry).toBeInstanceOf(PlaneGeometry);
});

test("Drying flood follows the combat clock and never carries over to another game", () => {
  const scene = new Scene();
  const draw = liquid(scene, () => {});
  const flood = scene.getObjectByName("Toxic flood")!;
  const g = new Game();
  g.finale = new Finale(g, g.bs[1]);
  g.t = g.bs[1].time = spinEnd;
  draw(g, false);
  expect(flood.visible).toBe(true);

  // The flood dries during the barn run even though the score is frozen.
  g.bs[0].dead = g.bs[2].dead = 1;
  g.damage(g.bs[1], 160);
  expect(g.finale).toBeUndefined();
  for (let i = 0; i < 48; i++) g.step(1 / 60);
  for (let i = 0; i < 120; i++) draw(g, true);
  expect(flood.visible).toBe(true);
  for (let i = 0; i < 49; i++) g.step(1 / 60);
  draw(g, false);
  expect(flood.visible).toBe(false);
  draw(new Game("winter"), true);
  expect(flood.visible).toBe(false);
});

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

function drive(graphics: Graphics, frames: number, fps: number) {
  for (let i = 0; i < frames; i++) graphics.sample(1 / fps, false);
  return graphics.current.scale;
}

test("automatic graphics ignore a hitch and trim distance before resolution", () => {
  const gfx = new Graphics();
  const original = gfx.current;
  for (let i = 0; i < 5; i++) {
    gfx.sample(0.1, false);
    drive(gfx, 35, 60);
  }
  drive(gfx, 120, 120);
  expect(gfx.level).toBe(5);
  gfx.sample(0, true);
  drive(gfx, 24, 45);
  expect(gfx.current).toBe(original);
  drive(gfx, 24, 45);
  expect(gfx.current).toEqual({
    scale: 1,
    groundRange: 36,
    distantHeads: true,
    smooth: true,
  });
  drive(gfx, 168, 56);
  expect(gfx.level).toBe(4);
  drive(gfx, 120, 20);
  expect(gfx.level).toBe(1);
  expect(gfx.current).toEqual({
    scale: 0.7,
    groundRange: 18,
    distantHeads: true,
    smooth: false,
  });
  drive(gfx, 125, 60);
  expect(gfx.level).toBe(1);
  drive(gfx, 600, 60);
  expect(gfx.current).toBe(original);
});

test("a steady 30 Hz clock holds full quality in the menu and during play", () => {
  for (const menuFrames of [0, 60]) {
    const gfx = new Graphics();
    for (let i = 0; i < menuFrames; i++) gfx.sample(1 / 30, true);
    for (let i = 0; i < 300; i++) {
      const dt = i === 7 ? 0.1 : i % 2 ? 0.034 : 0.033;
      gfx.sample(dt, false);
      expect(gfx.level).toBe(5);
    }
  }
});

test("a 30 Hz clock still sheds load and restores quality when 30 FPS returns", () => {
  const gfx = new Graphics();
  drive(gfx, 60, 30);
  drive(gfx, 60, 28);
  expect(gfx.level).toBe(5);
  drive(gfx, 32, 25);
  expect(gfx.level).toBeLessThan(5);
  drive(gfx, 60, 15);
  expect(gfx.level).toBe(1);
  drive(gfx, 460, 30);
  expect(gfx.level).toBe(5);
  expect(gfx.current.scale).toBe(1);
});

test("a real 60 to 30 FPS drop is not mistaken for a browser limit", () => {
  for (const initial of [60, 120]) {
    const gfx = new Graphics();
    for (let i = 0; i < initial; i++) gfx.sample(1 / initial, true);
    drive(gfx, 120, 30);
    expect(gfx.level).toBe(1);
    drive(gfx, initial * 14, initial);
    expect(gfx.level).toBe(5);
  }
});

test("irregular 30 FPS and a lifted 30 Hz limit keep the 60 FPS target", () => {
  const gfx = new Graphics();
  for (let i = 0; i < 120; i++) gfx.sample(i % 2 ? 1 / 60 : 1 / 20, false);
  expect(gfx.level).toBe(1);
  gfx.sample(0, true);
  drive(gfx, 90, 30);
  expect(gfx.level).toBe(5);
  drive(gfx, 90, 60);
  gfx.observeClock(1 / 30, true);
  drive(gfx, 120, 30);
  expect(gfx.level).toBe(1);
});

test("the browser clock can be rechecked while rendering is paused", () => {
  const gfx = new Graphics();
  drive(gfx, 90, 60);
  for (let i = 0; i < 30; i++) gfx.observeClock(1 / 30, true);
  drive(gfx, 90, 30);
  expect(gfx.level).toBe(5);
  for (let i = 0; i < 60; i++) gfx.observeClock(1 / 60, true);
  drive(gfx, 90, 30);
  expect(gfx.level).toBe(1);
});

test("a failed upgrade backs off and the menu clears the history", () => {
  const gfx = new Graphics();
  drive(gfx, 11, 20);
  expect(gfx.level).toBe(4);
  drive(gfx, 155, 60);
  expect(gfx.level).toBe(5);
  drive(gfx, 11, 20);
  drive(gfx, 300, 60);
  expect(gfx.level).toBe(4);
  drive(gfx, 340, 60);
  expect(gfx.level).toBe(5);
  drive(gfx, 120, 20);
  expect(gfx.level).toBe(1);
  gfx.sample(0.1, true);
  expect(gfx.level).toBe(5);
});

test("world targets only override canvas coverage when needed", () => {
  for (const smooth of [true, false])
    expect(worldSamples(0, 0, smooth)).toBeUndefined();
  expect(worldSamples(4, 4, true)).toBeUndefined();
  expect(worldSamples(4, 4, false)).toBe(0);
  expect(worldSamples(4, 2, true)).toBe(4);
  expect(worldSamples(4, 2, false)).toBe(0);
  expect(worldSamples(4, 0, true)).toBe(4);
  expect(worldSamples(4, 0, false)).toBeUndefined();
});

test("Winter snow follows the shared scale at every display size and keeps the storm buildup", () => {
  const gfx = new Graphics();
  const field = new Group();
  const update = snowfall(field);
  const flakes = field.children[0] as Points;
  const count = (height: number, rage: number, reduced = false) => {
    update(1 / 60, height, gfx.current.scale, reduced, rage);
    return flakes.geometry.drawRange.count;
  };
  expect(count(1080, 0)).toBe(2600);
  expect(count(1080, 3)).toBe(4200);
  drive(gfx, 120, 20);
  expect(count(756, 0)).toBe(1820);
  expect(count(290, 0)).toBe(1820);
  expect(count(756, 3)).toBe(2940);
  expect(count(756, 3, true)).toBe(950);
  drive(gfx, 720, 60);
  expect(count(1080, 3)).toBe(4200);
});

test("all levels share the desktop and touch pixel budgets", () => {
  expect(rasterSize(1440, 900, 2, 1, false)).toEqual({
    width: 1728,
    height: 1080,
  });
  expect(rasterSize(2560, 1440, 2, 1, false)).toEqual({
    width: 1920,
    height: 1080,
  });
  expect(rasterSize(1280, 720, 1, 1, false)).toEqual({
    width: 1280,
    height: 720,
  });
  expect(rasterSize(1920, 1080, 1, 0.7, false)).toEqual({
    width: 1344,
    height: 756,
  });
  expect(rasterSize(844, 390, 3, 1, true)).toEqual({
    width: 1280,
    height: 591,
  });
});

test("software WebGL uses the same fallback budget on desktop and touch", () => {
  for (const mobile of [false, true]) {
    expect(rasterSize(1440, 900, 2, 1, mobile, true)).toEqual({
      width: 662,
      height: 414,
    });
    expect(rasterSize(1440, 900, 2, 0.7, mobile, true)).toEqual({
      width: 464,
      height: 290,
    });
  }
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
  const light = fairPhase(g);
  expect(light).toBe(1);
  const snapshot = [g.p.hp, g.t, g.p.yaw, g.p.z, g.bs[2].dead, g.bs[0].wait];
  g.input.z = 1;
  advance(reactionFrames - 1);
  expect(cut.active).toBe(true);
  expect(fairPhase(g)).toBe(light);
  expect([g.p.hp, g.t, g.p.yaw, g.p.z, g.bs[2].dead, g.bs[0].wait]).toEqual(
    snapshot,
  );
  advance(1);
  expect(cut.active).toBe(false);
  expect(fairPhase(g)).toBe(light);
  advance(1);
  expect(fairPhase(g)).toBe(light);
  expect(g.p.z).toBeLessThan(snapshot[3]);
  g.damage(g.bs[0], 160);
  advance(10);
  expect(cut.cast).toEqual([1]);
  const second = fairPhase(g);
  advance(reactionFrames);
  expect(fairPhase(g)).toBe(second);
  expect(fairPhase(g)).toBe(1);
  expect(reactionFrames).toBe(90);
});

test("Only the first round of a double turns toward a countershot", () => {
  const ours = {
    enemy: false,
    fromLean: 0,
    age: 0.5,
    x: 0.25,
    speed: 9,
    flight: 1.1,
  };
  const first = {
    enemy: true,
    fromLean: 0,
    age: 0.3,
    x: 1.05,
    speed: -7,
    flight: 1.35,
  };
  const second = { ...first, age: 0.1, x: 2.45 };
  const pairs = pairRounds([ours, first, second]);
  const shot = duelRound(new Group());
  const tip = (r: typeof ours) => {
    flight(r, pairs.get(r), shot, false);
    return shot.root.position.clone();
  };
  const initial = tip(second);
  expect(pairs.get(first)).toBe(ours);
  expect(pairs.has(second)).toBe(false);
  const contact = clashPoint(ours, 0.7);
  for (const r of [first, ours]) {
    r.x += r.speed * 0.05;
    r.age += 0.05;
  }
  for (const r of [first, ours])
    expect(tip(r).distanceTo(contact)).toBeLessThan(1e-6);
  pairs.clear();
  expect(tip(second)).toEqual(initial);
  ours.age = ours.flight;
  expect(tip(ours).distanceTo(shotCut)).toBeLessThan(1e-6);
  expect(pairRounds([{ ...ours, x: 2 }, second]).size).toBe(0);
});

test("The last hit requires a duel and starts the moonlit epilogue without a reaction shot", () => {
  const { g, cut, advance } = encounter();
  g.damage(g.bs[2], 160);
  g.damage(g.bs[0], 160);
  advance(10 + reactionFrames);
  advance(360);
  g.damage(g.bs[1], 160);
  expect(g.duel?.boss).toBe(g.bs[1]);
  finishDraw(g, () => advance(1));
  expect(fairPhase(g)).toBe(1);
  expect(cut.active).toBe(false);
  expect(g.phase).toBe("won");
  expect(cut.cue).toBe(false);
  expect(cut.cast).toEqual([]);
  const time = g.t,
    light = fairPhase(g);
  advance(7);
  expect(g.outro).toBeGreaterThan(0.11);
  expect(g.bs[1].dead).toBeGreaterThan(0.115);
  expect(fairPhase(g)).toBeGreaterThan(light);
  expect(fairPhase(g)).toBeLessThan(light + 0.01);
  advance(71);
  expect(fairPhase(g)).toBeCloseTo((2 + light) / 2);
  advance(350);
  expect(fairPhase(g)).toBe(2);
  expect(g.phase).toBe("reveal");
  expect(g.t).toBe(time);
  expect(cut.active).toBe(false);
});
test("The duel clears disco lighting and keeps the pig alive", () => {
  for (const left of [7.68, 4, 0.32]) {
    const g = new Game();
    g.damage(g.bs[0], 160);
    g.damage(g.bs[1], 160);
    g.slots.prize = "disco";
    g.slots.remaining = left;
    const start = fairPhase(g);
    expect(start).toBeCloseTo(left === 4 ? 2 : 1.5);
    g.damage(g.bs[2], 160);
    expect(g.duel?.boss).toBe(g.bs[2]);
    expect(g.bs[2].hp).toBe(1);
    expect(g.slots.prize).toBeUndefined();
    expect(fairPhase(g)).toBe(1);
  }
});
test("A single cut covers simultaneous losses and a new attempt starts fresh", () => {
  const { g, cut, advance } = encounter();
  g.damage(g.bs[1], 160);
  g.damage(g.bs[2], 160);
  expect(cut.cast).toEqual([0]);
  expect(cut.stage).toBe(2);
  advance(10 + reactionFrames);
  expect(cut.active).toBe(false);
  expect(fairPhase(g)).toBe(1);
  const again = encounter();
  expect(again.cut.active).toBe(false);
  expect(fairPhase(again.g)).toBe(1);
  const winter = new Game("winter");
  again.cut.queue(winter);
  expect(again.cut.cue).toBe(false);
  expect(again.cut.active).toBe(false);
});
test("Classic fog arrives with the wake animation and stays through combat", () => {
  const { g, advance } = encounter();
  g.beginFeeding("car");
  const feeding = g.feeding!;
  expect(fairPhase(g)).toBe(0);
  feeding.arrival = undefined;
  expect(fairPhase(g)).toBe(0);
  feeding.stage = "carry";
  feeding.age = 90;
  expect(fairPhase(g)).toBe(0);
  feeding.stage = "wake";
  feeding.target = 0;
  feeding.age = 0;
  let previous = fairPhase(g);
  expect(previous).toBe(0);
  for (let i = 1; i <= feedingTiming.wake * 60; i++) {
    advance(1);
    const current = fairPhase(g);
    expect(current).toBeGreaterThanOrEqual(previous);
    expect(current - previous).toBeLessThan(0.022);
    if (i === 45) expect(current).toBeCloseTo(0.5);
    previous = current;
  }
  expect(g.phase).toBe("fight");
  expect(previous).toBe(1);
  g.p.ifr = 30;
  g.damage(g.bs[2], 40);
  advance(360);
  expect(fairPhase(g)).toBe(1);
  const retry = new Game("classic");
  retry.startAmbush();
  expect(fairPhase(retry)).toBe(1);
  expect(fairPhase(new Game("winter"))).toBe(0);
});

test("Fog leaves close targets readable and softens distant trees", () => {
  const sun = new DirectionalLight(),
    fill = new HemisphereLight(),
    rim = new DirectionalLight();
  const fog = new FogExp2(),
    weights = new Vector3(),
    orbit = new Vector4();
  const light = fairLights(sun, fill, rim, fog, weights, orbit, new Vector2());
  light(0);
  expect(fog.density).toBeCloseTo(0.0105, 6);
  expect(weights.toArray()).toEqual([1, 0, 0]);
  const morning = rim.intensity;
  for (let i = 0; i <= 200; i++) {
    light(i / 100);
    expect(weights.x + weights.y + weights.z).toBeCloseTo(1);
    expect(Math.min(...weights.toArray())).toBeGreaterThanOrEqual(0);
  }
  light(1);
  expect(weights.toArray()).toEqual([0, 1, 0]);
  expect(rim.intensity).toBeLessThan(morning);
  const haze = (z: number) => 1 - Math.exp(-((fog.density * z) ** 2));
  expect(haze(14)).toBeLessThan(0.16);
  expect(haze(45)).toBeGreaterThan(0.6);
  light(2);
  expect(weights.toArray()).toEqual([0, 0, 1]);
  expect(orbit.z).toBeGreaterThan(0);
  expect(orbit.w).toBeGreaterThan(0.5);
});

test("Classic cutscenes can play the full day/night cycle and return to fog", () => {
  const weights = new Vector3(),
    twilight = new Vector2(),
    orbit = new Vector4();
  const fog = new FogExp2(),
    rim = new DirectionalLight();
  const light = fairLights(
    new DirectionalLight(),
    new HemisphereLight(),
    rim,
    fog,
    weights,
    orbit,
    twilight,
  );
  light(1);
  const battle = [
    fog.density,
    fog.color.getHex(),
    rim.intensity,
    ...rim.position.toArray(),
  ];
  light(0, -1);
  expect(orbit.x).toBeGreaterThan(0);
  expect(twilight.x).toBeGreaterThan(0);
  for (let frame = 1; frame <= 60; frame++) {
    const sunrise = orbit.y;
    light(0, frame / 60 - 1);
    expect(orbit.y).toBeGreaterThan(sunrise);
    expect(orbit.w).toBe(0);
    expect(weights.x + twilight.x).toBeCloseTo(1, 8);
  }
  expect(orbit.x).toBeLessThan(0);
  light(1, 0);
  expect(weights.toArray()).toEqual([1, 0, 0]);
  expect(orbit.y).toBeGreaterThan(0);
  expect(orbit.w).toBe(0);
  for (let frame = 1; frame <= 120; frame++) {
    const sun = orbit.y,
      moon = orbit.w;
    light(1, frame / 120);
    expect(orbit.y).toBeLessThan(sun);
    expect(orbit.w).toBeGreaterThanOrEqual(moon);
    expect(weights.y).toBe(0);
    expect(weights.x + weights.z + twilight.x + twilight.y).toBeCloseTo(1, 8);
    if (frame === 40) expect(twilight.x).toBeGreaterThan(0.8);
    if (frame === 80) expect(twilight.y).toBeGreaterThan(0.8);
  }
  expect(weights.toArray()).toEqual([0, 0, 1]);
  expect(orbit.y).toBeLessThan(0);
  expect(orbit.w).toBeGreaterThan(0.5);
  light(1, 0.5);
  light(1);
  expect(twilight.toArray()).toEqual([0, 0]);
  expect(weights.toArray()).toEqual([0, 1, 0]);
  expect([
    fog.density,
    fog.color.getHex(),
    rim.intensity,
    ...rim.position.toArray(),
  ]).toEqual(battle);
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

test("Both editions cull terrain without losing triangles at a partial tile or wave crest", () => {
  const geo = new PlaneGeometry(99, 49, 99, 49);
  const position = geo.attributes.position;
  function triangles(points = geo.index!.array) {
    const result = [];
    for (let i = 0; i < points.length; i += 3)
      result.push(points.slice(i, i + 3).join(","));
    return result.sort();
  }
  const original = triangles();
  const { geometry: floor, cull } = terrainVisibility(geo);
  expect(triangles(floor.index!.array)).toEqual(original);
  // Growth arrives after the Winter menu, on the first Classic selection.
  geo.setAttribute("growth", geo.attributes.uv.clone());
  expect(floor.attributes.growth).toBe(geo.attributes.growth);
  cull(section(48, 49, 0.99));
  expect(floor.drawRange.count).toBe(3 * 49 * 6);
  expect(floor.attributes.position).toBe(position);
  const version = floor.index!.version;
  cull(section(48, 49, 0.98));
  expect(floor.index!.version).toBe(version);
  cull(section(70, 80));
  expect(floor.drawRange.count).toBe(0);
  cull(section(-80, 80));
  expect(floor.drawRange.count).toBe(geo.index!.count);
  expect(triangles(floor.index!.array)).toEqual(original);
  expect(triangles()).toEqual(original);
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
  const all = section(-30, 30);
  const eye = new Vector3();
  cull(all, eye, 17);
  expect(plants.count).toBe(2);
  expect(plants.instanceColor!.getX(0)).toBe(0.25);
  cull(all, eye, 19);
  expect(plants.count).toBe(2);
  cull(all, eye, 20);
  expect(plants.count).toBe(6);
  cull(all, eye, 19);
  expect(plants.count).toBe(6);
  cull(all, eye, 17);
  cull(all, eye, Infinity);
  expect(plants.instanceMatrix.array).toEqual(transforms);
  expect(plants.instanceColor!.array).toEqual(colours);
});

test("Classic keeps a single source per map and a separate cockpit strip", () => {
  const sizes = {
    soil: [1254, 1254],
    grass: [1254, 1254],
    barn: [1254, 1254],
    corn: [1774, 887],
    foliage: [768, 651],
    vista: [2172, 724],
  };
  const names = [basename(handlebars().pathname)];
  const strip = readFileSync(handlebars());
  expect([strip.readUInt32BE(16), strip.readUInt32BE(20)]).toEqual([720, 432]);
  for (const key of Object.keys(sources) as (keyof typeof sources)[]) {
    const url = sources[key]();
    names.push(basename(url.pathname));
    const data = readFileSync(url);
    expect(data.toString("ascii", 8, 12)).toBe("WEBP");
    expect(data.readUInt32LE(4) + 8).toBe(data.length);
    const kind = data.toString("ascii", 12, 16);
    const size =
      kind === "VP8X"
        ? [1 + data.readUIntLE(24, 3), 1 + data.readUIntLE(27, 3)]
        : kind === "VP8L"
          ? [
              1 + (data.readUInt32LE(21) & 16383),
              1 + ((data.readUInt32LE(21) >>> 14) & 16383),
            ]
          : [data.readUInt16LE(26) & 16383, data.readUInt16LE(28) & 16383];
    expect(size).toEqual(sizes[key]);
    if (key === "foliage")
      expect(
        kind === "VP8X" ? data[20] & 16 : kind === "VP8L" && data[24] & 16,
      ).toBeTruthy();
  }
  expect(
    readdirSync(new URL(".", handlebars()))
      .filter((n) => /\.(webp|png)$/.test(n))
      .sort(),
  ).toEqual(names.sort());
  expect(new Set(Object.values(profiles).map((p) => p.source))).toEqual(
    new Set(Object.keys(sources)),
  );
  expect(profiles.sky.source).toBe(profiles.window.source);
  expect(profiles.sky).not.toHaveProperty("colorSpace");
  expect(profiles.window.colorSpace).toBe("srgb");
});

test("Classic static batches preserve the original vertices and restore every visible range", () => {
  function props() {
    const root = new Group();
    for (const x of [-14, 0, 14]) {
      const stack = group(root, x, 0, 0);
      stack.rotation.y = 0.27;
      box(stack, 0xc39c73, 0, 0.7, 0, 1.3, 1.1, 0.55).rotation.z = 0.22;
      cyl(stack, 0x714e25, 1, 1, 0, 0.13, 0.94);
    }
    return root;
  }
  const reference = bake(props()).geometry;
  const root = props();
  const cull = bakeSections(root);
  const baked = (root.children[0] as ReturnType<typeof bake>).geometry;
  for (const name of ["position", "uv", "normal", "color"])
    expect(baked.attributes[name].array).toEqual(
      reference.attributes[name].array,
    );
  const n = reference.index!.count / 3;
  cull(section(-2, 3));
  expect(baked.drawRange.count).toBe(n);
  expect(baked.index!.array.slice(0, n)).toEqual(
    reference.index!.array.slice(n, n * 2),
  );
  cull(section(30, 40));
  expect(baked.drawRange.count).toBe(0);
  cull(section(-20, 20));
  expect(baked.drawRange.count).toBe(n * 3);
  expect(baked.index!.array).toEqual(reference.index!.array);
});

test("Winter visibility cannot overwrite the Classic landscape indices", () => {
  const root = new Group();
  for (const x of [-18, 0, 18]) box(root, 0xffffff, x, 0, 0, 1, 1, 1);
  const { mesh, sections } = packSections(root);
  const classic = mesh.geometry.index!;
  const original = classic.array.slice();
  const cull = sectionVisibility(mesh.geometry, sections);
  for (const x of [18, 0, -18, 0, 18]) {
    cull(section(x - 1, x + 1));
    expect(mesh.geometry.drawRange.count).toBe(36);
    expect(classic.array).toEqual(original);
    const start = (1 + x / 18) * 36;
    expect(mesh.geometry.index!.array.slice(0, 36)).toEqual(
      original.slice(start, start + 36),
    );
  }
  cull(section(-30, 30));
  expect(mesh.geometry.index!.array).toEqual(original);
});

test("Santa shares face shapes but keeps his own damage and full detail", () => {
  const live = skull(0).geometry;
  const full = live.index;
  headDetail(live, 50 ** 2);
  const cheek = portraitGeometry(live);
  expect(cheek.index).toBe(full);
  expect(cheek.index).not.toBe(live.index);
  expect(cheek.attributes.position).toBe(live.attributes.position);
  expect(cheek.attributes.normal).toBe(live.attributes.normal);
  expect(cheek.morphAttributes).toBe(live.morphAttributes);
  const color = live.attributes.color.getX(20);
  cheek.attributes.color.setX(20, 0.5);
  expect(live.attributes.color.getX(20)).toBe(color);
});

test("Winter keeps both surfaces and the deferred sleigh strip together", () => {
  const names = Object.values(winterMaps).map((source) =>
    basename(source().pathname),
  );
  expect(names).toEqual(["mud.jpg", "planks.jpg", "sleigh.png"]);
  expect(
    readdirSync(new URL(".", winterMaps.sleigh()))
      .filter((name) => /\.(jpg|png)$/.test(name))
      .sort(),
  ).toEqual(names);
  const strip = readFileSync(winterMaps.sleigh());
  expect([strip.readUInt32BE(16), strip.readUInt32BE(20)]).toEqual([720, 432]);
});
