import { mountedKick } from "./handling";
import { loadClassicHands } from "./classic-hands";
import { warmClassicTextures } from "./classic-textures";
import { teamRunoff } from "./team-runoff";
import type { Edition } from "./edition";
import { makeHogCabinet } from "./cabinet";
import { spin, spinPose } from "./spin";
import { corrida, pawStroke } from "./corrida";
import { appleKick } from "./finale";
import { finaleView } from "./finale-view";
import { bulletproofVest } from "./vest";
import { footStreams, suctionView, yardStreams } from "./suction";
import { contacts, rollPose, blast } from "./roll";
import { blastView } from "./blast-view";
import { splodge } from "./pixels";
import { liquid } from "./liquid";
import { woundHit } from "./wound-hit";
import { terrainWave } from "./terrain-wave";
import { uploadInstances } from "./shapes";
import { spraying, sprayTime, sweeping } from "./spray";
import { loadWinterOutfits, winterOutfit } from "./winter-outfit";
import { holiday } from "./holiday";
import { snowfall } from "./winter";
import { blood, droplets, remains } from "./remains";
import { barn, flight, width, depth } from "./yard";
import { throatView } from "./throat-view";
import { headDetail, surface } from "./retro";
import { Graphics, raster, worldSamples } from "./graphics";
import * as T from "three";
import { counterPortraits, reactionShot } from "./reaction-shot";
import type { Reaction } from "./reaction";
import { defeatView } from "./defeat-view";
import { showdownView } from "./duel-view";
import { duelOutro, splitTime } from "./duel";
import { fairPhase } from "./fair-light";
import { worldTarget } from "./world-target";
import { farm, pig } from "./art";
import { barnInterior, revealBarn, rideCamera } from "./barn";
import { keepScene, lookDown } from "./keepsake";
import { photoTexture, preparePhoto } from "./photo";
import { Vector3 as V } from "three";
import { handheldPose } from "./handheld-view";
import { chestOptics } from "./optics";
import { projectMark } from "./mounted-view";
import { muzzleFX, muzzlePoint } from "./muzzle";
import { revolver } from "./weapon";
import { smokingHand } from "./smoking";
import { carryApples } from "./apples";
import { restingBody, restingFace, sleepMarks } from "./sleep";
import { pigsty } from "./pigsty";
import { arrivalView } from "./arrival-view";
import {
  landingKick,
  waveSpeed,
  waveLags,
  pullReach,
  Game,
  type Boss,
  beam,
  zone,
  clamp,
} from "./sim";
export const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(62, 1, 0.028, 145);
const mobile = matchMedia("(pointer: coarse)").matches;
const canvas = document.createElement("canvas");
// Request native coverage once. The browser can keep both world passes in
// one multisampled back buffer and resolve it only when presenting the frame.
const accelerated = canvas.getContext("webgl2", {
  alpha: false,
  antialias: !mobile,
  powerPreference: "high-performance",
  failIfMajorPerformanceCaveat: true,
});
// A software renderer can spend seconds resolving a single multisampled
// frame. Fall back on the same canvas with the original pixel budget.
const context =
  accelerated ?? canvas.getContext("webgl2", { antialias: false });
if (!context) {
  document.body.innerHTML =
    '<p style="padding:10vw">This game needs WebGL 2. Enable hardware acceleration or try an updated browser.</p>';
  throw new Error("WebGL 2 unavailable");
}
export const render = new T.WebGLRenderer({ canvas, context });
if (!accelerated) render.setClearAlpha(1);
document.body.prepend(canvas);
const compact = mobile || !accelerated;
const maxSamples = compact ? 0 : Math.min(4, render.capabilities.maxSamples);
// Read the driver's actual canvas coverage just once, before binding any targets.
const nativeSamples =
  maxSamples > 1 ? context.getParameter(context.SAMPLES) : 0;
export const graphics = new Graphics();
const menuMaps = warmClassicTextures();
const {
  rotor,
  cover,
  terrain,
  snowCover,
  updateVisibility,
  setWinter,
  setFairPhase,
  setGate,
  setExit,
  boards,
} = farm(scene, compact);
let workshop: ReturnType<typeof barnInterior> | undefined;
// Include the windows, glow and floor of the rotated building.
const workshopBounds = new T.Box3(
  new T.Vector3(-8, -1, -7),
  new T.Vector3(8, 9, 7),
).applyMatrix4(
  new T.Matrix4().makeRotationY(barn.yaw).setPosition(barn.x, 0, barn.z),
);
const snapshot = photoTexture(
  document.querySelector<HTMLImageElement>("#snapshot")!,
);
let memory: ReturnType<typeof keepScene> | undefined;
// Draw camera props after the farm so a fence or gate cannot cut either hand in half.
const foreground = new T.Scene();
foreground.add(cam);
const handLights = scene.children
  .filter((o): o is T.Light => o instanceof T.Light)
  .map((source) => {
    const copy = source.clone();
    foreground.add(copy);
    return { source, copy, original: copy.clone() };
  });
function matchLight() {
  for (const pair of handLights) {
    const { copy } = pair;
    const source = snowy ? pair.original : pair.source;
    copy.intensity = source.intensity;
    copy.color.copy(source.color);
    copy.position.copy(source.position);
    if (
      copy instanceof T.HemisphereLight &&
      source instanceof T.HemisphereLight
    )
      copy.groundColor.copy(source.groundColor);
  }
}
const weapon = revolver(cam);
const report = muzzleFX(scene, weapon.arm);
let optics: ReturnType<typeof chestOptics> | undefined;
let smoke: ReturnType<typeof smokingHand> | undefined;
let basket: ReturnType<typeof carryApples> | undefined;
let updatePigsty: ReturnType<typeof pigsty> | undefined;
let arrival: ReturnType<typeof arrivalView> | undefined;
const snow = snowfall(snowCover);
const cabinet = makeHogCabinet(scene);
let menuFrames = 0;
let photoUploaded = false;
const flare = new T.PointLight(0xffac59, 0, 4);
weapon.arm.add(flare);
flare.position.set(0, 0.01, -0.43);

const deformGround = terrainWave(terrain);
const noWaves: readonly number[] = [];
const stones = new T.InstancedMesh(
  new T.DodecahedronGeometry(1, 0),
  new T.MeshStandardMaterial({ color: 0x684930, flatShading: true }),
  480,
);
stones.frustumCulled = false;
scene.add(stones);
const pose = new T.Object3D();
function earth(g: Game, menu: boolean) {
  stones.count = 0;
  const boss = g.bs[0];
  if (!menu && !boss.dead && boss.act === "Shockwave" && boss.time >= 0) {
    const { x, z } = boss;
    const radii = waveLags(boss.level)
      .map((lag) => (boss.time - lag) * waveSpeed)
      .filter((r) => r > 0);
    deformGround(x, z, radii);
    for (const r of radii) {
      const n = Math.min(240, Math.ceil(r * 9));
      for (let i = 0; i < n; i++) {
        const a = i * 2.39996,
          u = (boss.time * 2.75 + i * 0.618) % 1,
          rr = r - 0.9 * u + 0.34 * Math.sin(i * 24);
        const size =
          (0.07 + 0.14 * Math.abs(Math.sin(i * 15))) * Math.sin(Math.PI * u);
        pose.position.set(
          x + Math.sin(a) * rr,
          0.45 + 4 * u * (1 - u) * (0.57 + 0.57 * Math.sin(i * 18)),
          z + Math.cos(a) * rr,
        );
        pose.rotation.set(i, u * 7, a);
        pose.scale.set(size * 1.35, size, size * 0.8);
        pose.updateMatrix();
        stones.setMatrixAt(stones.count++, pose.matrix);
      }
    }
    uploadInstances(stones);
  } else deformGround(boss.x, boss.z, noWaves);
}
const sphere = new T.SphereGeometry(1, 7, 5),
  ridge = new T.CylinderGeometry(1, 0.93, 1, 56, 1, true),
  pipe = new T.CylinderGeometry(1, 1, 1, 9),
  ring = new T.RingGeometry(0.93, 1, 56),
  circle = new T.CircleGeometry(1, 36);
const pool: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[] = [];
let count = 0;
function obj(
  geo: T.BufferGeometry,
  c: number,
  x: number,
  y: number,
  z: number,
  r: number,
  alpha = 1,
) {
  const n = count++;
  if (!pool[n]) {
    const m = new T.Mesh(
      sphere,
      new T.MeshBasicMaterial({
        transparent: true,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    scene.add(m);
    pool[n] = m;
  }
  const m = pool[n];
  m.visible = true;
  m.geometry = geo;
  // Each planar marker has only one visible side from any viewpoint.
  m.material.forceSinglePass = geo === ring || geo === circle;
  m.material.color.setHex(c);
  m.material.opacity = alpha;
  m.scale.setScalar(r);
  m.position.set(x, y, z);
  m.rotation.set(0, 0, 0);
  if (geo === ring || geo === circle) m.rotation.x = -Math.PI / 2;
  return m;
}
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const drawFinale = finaleView(scene, cam);
const drawBlast = blastView(scene);
const drawAir = suctionView(scene, cam);
const up = new V(0, 1, 0);
const lineDirection = new V();
const streakStart = new V(),
  streakEnd = new V();
function line(a: T.Vector3, b: T.Vector3, c: number, r: number, opacity = 1) {
  const m = obj(
    pipe,
    c,
    (a.x + b.x) / 2,
    (a.y + b.y) / 2,
    (a.z + b.z) / 2,
    r,
    opacity,
  );
  m.scale.y = a.distanceTo(b);
  m.quaternion.setFromUnitVectors(
    up,
    lineDirection.subVectors(b, a).normalize(),
  );
}
const lane = new T.PlaneGeometry(1, 1);
const star = new T.Shape();
for (let i = 0; i < 10; i++) {
  const a = (i * Math.PI) / 5,
    r = i % 2 ? 0.48 : 1;
  const x = r * Math.sin(a),
    y = r * Math.cos(a);
  if (i) star.lineTo(x, y);
  else star.moveTo(x, y);
}
const dizzyStar = new T.ShapeGeometry(star);

function chargeEffects(b: Boss) {
  const { x, z, face, time: t } = b;
  const running = b.act === "Charge" && t >= 0;
  const locked = b.act === "Charge" && t >= -corrida.lock && !running;
  const dazed = b.act === "Dazed";
  if (dazed) {
    const fade = clamp((corrida.stun - t) * 3, 0, 1);
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * Math.PI) / 5 + (reduced.matches ? 0 : t * 2.9);
      const spark = obj(
        dizzyStar,
        i % 2 ? 0xffad29 : 0xffe26e,
        x + 1.9 * Math.sin(a),
        6.95 + 0.29 * Math.sin(a * 2),
        z + 1.9 * Math.cos(a),
        0.38 * fade,
      );
      spark.quaternion.copy(cam.quaternion);
      spark.rotateZ(a * 0.7);
    }
  }
  const sx = Math.sin(face),
    sz = Math.cos(face);
  const mark = (v: V, along: number, side: number) =>
    v.set(x + sx * along + sz * side, 0.081, z + sz * along - sx * side);
  if (locked) {
    const length = Math.hypot(b.landing.x - x, b.landing.z - z);
    const mid = mark(streakStart, length / 2, 0);
    const floor = obj(lane, 0xf77a1a, mid.x, 0.042, mid.z, 1, 0.14);
    floor.scale.set(2 * corrida.radius, length, 1);
    floor.rotation.set(-Math.PI / 2, 0, face);
    const progress = 1 + t / corrida.lock;
    for (const side of [-1, 1]) {
      const edge = side * corrida.radius;
      line(
        mark(streakStart, 0, edge),
        mark(streakEnd, length, edge),
        0xffbd42,
        0.055,
        0.86,
      );
      for (let d = 3; d < length - 1; d += 3.2) {
        const bright = reduced.matches
          ? 0.7
          : 0.65 + 0.3 * Math.cos(d * 0.47 - progress * 6.28);
        line(
          mark(streakStart, d - 0.8, side * 1.25),
          mark(streakEnd, d, 0),
          0xffe486,
          0.085,
          bright,
        );
      }
    }
  }
  const landing = b.act === "Brake" || dazed;
  if (landing && t > 0.42) return;
  // Hooves scrape the dirt before the charge. The wake follows the
  // actual run, and the skid throws a short fan of soil to either side.
  const count = reduced.matches ? 5 : running || landing ? 22 : 10;
  for (let i = 0; i < count; i++) {
    const seed = i * 0.618;
    const u = landing ? t / 0.42 : (seed + (t + 3) * 2.5) % 1;
    const side = (i % 2 ? 1 : -1) * (1.32 + (landing ? u * 3 : u * 1.3));
    const d = running
      ? -2.8 - Math.min(t * corrida.speed, u * 8)
      : landing
        ? Math.cos(i * 2.4) * 3.1
        : 2.1 - u * 1.5;
    const dust = obj(
      sphere,
      i % 3 ? 0xc38f58 : 0x71412c,
      x + sx * d + sz * side,
      0.1 + u * (1 - u) * (running || landing ? 6 : 2),
      z + sz * d - sx * side,
      (running || landing ? 0.48 : 0.23) * (1 + 0.4 * Math.cos(i)),
      (1 - u) * 0.78,
    );
    dust.scale.y *= 0.72;
  }
}

// The outer edge stays on the damage boundary throughout the warning.
function spinDust(x: number, z: number, h: number, face: number) {
  const age = h - spin.active;
  if (age < 0) {
    const wind = h < 0;
    const r = spin.radius;
    obj(ring, wind ? 0xffc13e : 0xff672a, x, 0.076, z, r, wind ? 0.9 : 0.53);
    obj(circle, 0xda4412, x, 0.044, z, r, wind ? 0.11 : 0.055);
    // Tangential marks distinguish this warning from a jump landing.
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4 + (reduced.matches ? 0 : h * 2);
      const px = x + (r - 0.8) * Math.sin(a);
      const pz = z + (r - 0.8) * Math.cos(a);
      const trail = obj(sphere, 0xffe88a, px, 0.097, pz, 1, 0.82);
      trail.scale.set(0.7, 0.04, 0.1);
      trail.rotation.y = a;
    }
  }
  if (h < 0) return;
  if (age < 0.38) {
    // Two bands of soil follow the hooves, then fall outwards on landing.
    for (let j = 0; j < (reduced.matches ? 8 : 24); j++) {
      const u =
        ((j * 0.618 + Math.min(h, spin.active) * 2.7) % 1) +
        Math.max(0, age) / 0.38;
      if (u >= 1) continue;
      const a = face + j * 2.4 - u * 0.8;
      const r = 3.2 + 3.55 * u;
      const size = 0.13 + u * 0.38;
      const dust = obj(
        sphere,
        j % 3 ? 0xcaa877 : 0x7d4929,
        x + r * Math.sin(a),
        0.1 + (0.7 + 0.5 * Math.sin(j)) * Math.sin(Math.PI * u),
        z + r * Math.cos(a),
        size,
        (1 - u) * 0.8,
      );
      dust.rotation.y = a;
      dust.scale.x *= 1.65;
    }
  }
  if (age < 0 && !reduced.matches) {
    const opacity = 0.62 * spinPose(h).spread;
    for (let j = 0; j < 8; j++) {
      const a = face + (j * Math.PI) / 4;
      const r = 4.65 + 0.47 * (j % 2);
      const y = 1.75 + 0.45 * Math.sin(j * 7 + h * 6);
      line(
        streakStart.set(x + r * Math.sin(a), y, z + r * Math.cos(a)),
        streakEnd.set(
          x + r * Math.sin(a - 0.44),
          y - 0.17,
          z + r * Math.cos(a - 0.44),
        ),
        0xffe3ab,
        0.041,
        opacity,
      );
    }
  }
}

const actors = [0, 1, 2].map((i) => pig(scene, i));
const throats = actors.map(throatView);
let lastLook: ReturnType<typeof defeatView> | undefined;
let showdown: ReturnType<typeof showdownView> | undefined;
const vest = bulletproofVest();
export const runoff = teamRunoff(actors);
export function classicCustomers() {
  return counterPortraits(actors);
}
const updateSleepMarks = sleepMarks(actors);
const { draw: dress, sideHeads, root: winterProps } = holiday(scene, actors);
export const ready = Promise.all([
  loadClassicHands(),
  menuMaps,
  ...actors.map((actor) => actor.rig.ready),
]);
let outfits: ReturnType<typeof winterOutfit>[] = [];
let wardrobe: Promise<void> | undefined;

// The shared rigs are enough to play either edition. Attach the complete
// wardrobe together, respecting any edition change during the download.
export function prepareWinter() {
  return (wardrobe ??= Promise.all([ready, loadWinterOutfits()])
    .then(([, parts]) => {
      outfits = actors.map((actor, i) =>
        winterOutfit(actor, parts[i], sideHeads[i]),
      );
      for (const outfit of outfits) outfit.setWinter(snowy);
    })
    .catch((error) => {
      wardrobe = undefined;
      console.warn("Winter costumes unavailable", error);
    }));
}
let reactionView: ReturnType<typeof reactionShot> | undefined;
let msaa: ReturnType<typeof worldTarget> | undefined;
let snowy = true;
export function setEdition(edition: Edition) {
  document.body.dataset.edition = edition;
  const winter = edition === "winter";
  snowy = winter;
  if (winter) void prepareWinter();
  setWinter(winter);
  matchLight();
  for (const outfit of outfits) outfit.setWinter(winter);
  if (!winter && !reactionView) {
    reactionView = reactionShot(actors);
    render.compile(reactionView.scene, reactionView.camera);
  }
}
// Keep wounds on the skin through changes in pose, even when upside down.
const original = actors.map((a) =>
  a.mesh.geometry.getAttribute("color").array.slice(),
);
// A small cutout with a dark cavity, torn rim and wet lower edge.
const cut = document.createElement("canvas");
cut.width = cut.height = 24;
const brush = cut.getContext("2d")!;
for (let y = 0; y < 24; y++)
  for (let x = 0; x < 24; x++) {
    const r = Math.hypot(x - 11.5, y - 11.5) + Math.sin(x * 27 + y * 17) * 1.48;
    if (r > 10.2) continue;
    brush.fillStyle =
      r < 5
        ? "#160305"
        : r < 7
          ? "#600008"
          : y > 13 && r < 8.5
            ? "#e0422e"
            : "#910e12";
    brush.fillRect(x, y, 1, 1);
  }
const cutMap = surface(new T.CanvasTexture(cut));
cutMap.colorSpace = T.SRGBColorSpace;
const holes = new T.InstancedMesh(
  new T.PlaneGeometry(1, 1),
  new T.MeshBasicMaterial({
    map: cutMap,
    alphaTest: 0.4,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  }),
  64,
);
holes.name = "Bullet holes";
holes.frustumCulled = false;
holes.count = 0;
scene.add(holes);
const patch = new T.Object3D(),
  triangle = new T.Triangle();
function sampleTriangle(skin: T.Mesh, indices: number[]) {
  skin.getVertexPosition(indices[0], triangle.a);
  skin.getVertexPosition(indices[1], triangle.b);
  skin.getVertexPosition(indices[2], triangle.c);
  return triangle;
}
const leaks: {
  id: number;
  skin: T.Mesh;
  vertex: number;
  indices: number[];
  weights: T.Vector3;
  size: number;
  age: number;
  next: number;
  duration: number;
  out: T.Vector3;
}[] = [];
const ray = new T.Raycaster();
const woundStart = new V(),
  woundOut = new V(),
  tangent = new V(),
  bitangent = new V();
const woundBasis = new T.Matrix4(),
  normalMatrix = new T.Matrix3();
const forward = new V(0, 0, 1),
  mid = new V(),
  tip = new V(),
  neck = new V();
function bleed(g: Game, dt: number) {
  let updated = 0;
  for (let j = leaks.length - 1; j >= 0; j--) {
    const w = leaks[j];
    w.age += dt;
    if (g.bs[w.id].dead) {
      leaks.splice(j, 1);
      continue;
    }
    // Sample all wounds on this pig from one update of its bone hierarchy.
    const mask = 1 << w.id;
    if (!(updated & mask)) {
      actors[w.id].root.updateMatrixWorld(true);
      updated |= mask;
    }
    const tri = sampleTriangle(w.skin, w.indices);
    const start = woundStart
      .set(0, 0, 0)
      .addScaledVector(tri.a, w.weights.x)
      .addScaledVector(tri.b, w.weights.y)
      .addScaledVector(tri.c, w.weights.z)
      .applyMatrix4(w.skin.matrixWorld);
    const out = tri.getNormal(woundOut);
    if (!out.lengthSq()) out.copy(w.out);
    out.applyNormalMatrix(normalMatrix.getNormalMatrix(w.skin.matrixWorld));
    patch.position.copy(start).addScaledVector(out, 0.016);
    tangent.subVectors(tri.b, tri.a).transformDirection(w.skin.matrixWorld);
    if (tangent.lengthSq())
      patch.quaternion.setFromRotationMatrix(
        woundBasis.makeBasis(
          tangent,
          bitangent.crossVectors(out, tangent),
          out,
        ),
      );
    else patch.quaternion.setFromUnitVectors(forward, out);
    patch.scale.setScalar(w.size);
    patch.updateMatrix();
    holes.setMatrixAt(holes.count++, patch.matrix);
    if (w.age >= w.duration) continue;
    const pressure = 1 - w.age / w.duration;
    const radius = 0.048 * Math.sqrt(pressure);
    mid.copy(start).addScaledVector(out, 0.045 + 0.066 * pressure);
    mid.y -= 0.03;
    tip.copy(mid).addScaledVector(out, 0.044 * pressure);
    tip.y -= 0.045 + 0.34 * pressure ** 2 + 0.04 * Math.sin(w.age * 28);
    line(start, mid, 0x640004, radius * 1.35);
    neck.copy(mid).lerp(tip, 0.64);
    neck.x += Math.sin(w.age * 12 + w.vertex) * 0.009;
    line(mid, neck, 0x740009, radius * 0.92);
    line(neck, tip, 0x91020a, radius * 0.67);
    obj(
      sphere,
      0x680006,
      tip.x,
      tip.y,
      tip.z,
      radius * (1.1 + Math.max(0, 1 - (w.next - w.age) * 8) * 0.6),
    ).scale.y *= 1.44;
    if (w.age >= w.next && debris.length < 256) {
      w.next = w.age + 0.092 + 0.86 * (1 - pressure) ** 2;
      debris.push({
        p: tip.clone(),
        v: new V(0, -1.15, 0).addScaledVector(out, 0.44 * pressure),
        c: 0x9b0307,
        life: 2,
        radius: radius * 1.2,
        chunk: false,
        landed: false,
      });
    }
  }
}
export function mark(
  id: number,
  x: number,
  y: number,
  z: number,
  critical: boolean,
) {
  const { mesh, pivot } = actors[id];
  const target = new V(x, y, z),
    toward = target.clone().sub(cam.position).normalize();
  ray.set(cam.position, toward);
  const body = pivot.getObjectByName("hog") as T.SkinnedMesh;
  const targets: T.Mesh[] = [mesh, body];
  pivot.traverseVisible((o) => {
    if (
      o instanceof T.Mesh &&
      (o.name === "Santa cheek" || o.userData.winterOutfit)
    )
      targets.push(o);
  });
  const hit = woundHit(ray, targets);
  const skin = hit?.object ?? mesh;
  const point = hit?.point ?? target;
  const p = skin.worldToLocal(point.clone());
  const { position, color } = skin.geometry.attributes;
  let nearest = Infinity,
    idx = 0;
  const v = new V();
  const face = hit?.face;
  const candidates = face ? [face.a, face.b, face.c] : null;
  for (let n = 0; n < (candidates?.length ?? position.count); n++) {
    const j = candidates ? candidates[n] : n;
    const d = skin.getVertexPosition(j, v).distanceToSquared(p);
    if (d < nearest) {
      nearest = d;
      idx = j;
    }
  }
  // Store barycentric coordinates so the hole follows skinning and facial morphs.
  const indices = candidates ?? [idx, idx, idx];
  const weights =
    sampleTriangle(skin, indices).getBarycoord(p, new V()) ?? new V(1, 0, 0);
  if (leaks.length >= holes.instanceMatrix.count) leaks.shift();
  leaks.push({
    id,
    skin,
    vertex: idx,
    indices,
    weights,
    size: critical ? 0.43 : 0.34,
    age: 0,
    next: 0.086,
    duration: critical ? 12 : 8,
    out: toward.negate().transformDirection(skin.matrixWorld.clone().invert()),
  });
  if (skin !== mesh) return point;
  p.fromBufferAttribute(position, idx);
  for (let j = 0; j < position.count; j++) {
    const d =
      (position.getX(j) - p.x) ** 2 +
      (position.getY(j) - p.y) ** 2 +
      (position.getZ(j) - p.z) ** 2;
    const run = p.y - position.getY(j);
    const streak =
      run > 0 &&
      run < (critical ? 1.18 : 0.72) &&
      d - run * run < 0.027 * (1 - run * 0.7);
    if (
      streak ||
      d < (critical ? 0.23 : 0.085) + Math.random() * 0.09 ||
      (d < 1.6 && Math.random() < 0.05)
    )
      color.setXYZ(
        j,
        d < 0.035 ? 0.035 : 0.14 + Math.random() * 0.34,
        0.002,
        0.001,
      );
  }
  color.needsUpdate = true;
  return point;
}
const debris: {
  p: T.Vector3;
  v: T.Vector3;
  c: number;
  life: number;
  radius: number;
  chunk: boolean;
  landed: boolean;
}[] = [];
const drops = droplets(256);
drops.frustumCulled = false;
scene.add(drops);
const tint = new T.Color(),
  direction = new V();
const stains = document.createElement("canvas");
stains.width = stains.height = 1024;
const paint = stains.getContext("2d")!,
  map = surface(new T.CanvasTexture(stains));
map.colorSpace = T.SRGBColorSpace;
const dirt = new T.Mesh(
  new T.PlaneGeometry(width * 2, depth * 2),
  new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
);
dirt.rotation.x = -Math.PI / 2;
dirt.position.y = 0.009;
dirt.name = "Ground stains";
scene.add(dirt);
let lastGame: Game,
  marked = false,
  dirty = false;
function stain(x: number, z: number, c: string, size: number) {
  paint.fillStyle = c;
  for (let k = 0; k < 15; k++) {
    paint.beginPath();
    paint.arc(
      512 + (x * 512) / width + (Math.random() - 0.5) * size * 2,
      512 + (z * 512) / depth + (Math.random() - 0.5) * size * 2,
      Math.random() * size * (k ? 0.32 : 1),
      0,
      7,
    );
    paint.fill();
  }
  dirty = marked = true;
}
const meat = remains(scene, stain);
const drawLiquid = liquid(scene, (x, z, c, size) => {
  const u = 512 + (x * 512) / width,
    v = 512 + (z * 512) / depth;
  splodge(paint, u, v, size * 0.82, c, 2);
  for (let j = 0; j < 10; j++)
    splodge(
      paint,
      u + size * Math.sin(j * 4) * 1.3,
      v + size * Math.cos(j * 7) * 1.1,
      Math.random() * size * 0.34,
      c,
      2,
    );
  dirty = marked = true;
});
const exploded = new Set<number>();
export function burst(
  x: number,
  y: number,
  z: number,
  kind: "dust" | "hit" | "far" | "crit" | "gib" | "ricochet",
  eye: { x: number; y: number; z: number },
) {
  const dust = kind === "dust",
    gib = kind === "gib",
    critical = kind === "crit";
  const small = dust || kind === "ricochet";
  const count = gib ? 144 : critical ? 62 : small ? 13 : 32;
  const back = new V(eye.x - x, eye.y + 1.85 - y, eye.z - z).normalize();
  if (debris.length + count > 256)
    debris.splice(0, debris.length + count - 256);
  for (let j = 0; j < count; j++) {
    if (kind === "ricochet") {
      const v = new V(
        (Math.random() - 0.5) * 9,
        Math.random() * 7,
        (Math.random() - 0.5) * 9,
      ).addScaledVector(back, 4 + Math.random() * 5);
      debris.push({
        p: new V(x, y, z).addScaledVector(back, 0.42),
        v,
        c: j % 2 ? 0xffbe47 : 0xfff6cf,
        life: 0.16 + Math.random() * 0.1,
        radius: 0.045,
        chunk: false,
        landed: true,
      });
      continue;
    }
    const chunk = !dust && kind !== "far" && j % (gib ? 3 : 8) === 0;
    const spread = gib ? 12 : dust ? 3 : j % 3 === 0 ? 6 : 2.5;
    const v = new V(
      (Math.random() * 2 - 1) * spread,
      Math.random() * spread * 1.35,
      (Math.random() * 2 - 1) * spread,
    );
    if (!gib)
      v.addScaledVector(
        back,
        (dust ? 1 : 3) + Math.random() * (critical ? 10 : 6),
      );
    debris.push({
      p: new V(x, y, z),
      v,
      c: dust
        ? 0x95693c
        : kind === "far"
          ? 0x190f0c
          : chunk
            ? j % 5
              ? 0x520306
              : 0xdb9578
            : blood[j % blood.length],
      life: dust ? 0.39 : 2.3,
      radius:
        (chunk ? 0.105 : 0.024) * (1 + Math.random() * 1.34) * (gib ? 1.45 : 1),
      chunk,
      landed: false,
    });
  }
}
// The canvas may change size independently of window.innerHeight in Safari.
// Apply any pending change just before drawing, so a resize can't clear an
// already painted frame. The camera and drawing buffer use the same CSS box.
let resizePending = true,
  scale = 1;
const requestResize = () => {
  resizePending = true;
};
new ResizeObserver(requestResize).observe(render.domElement);
addEventListener("resize", requestResize);
function updateViewport(dt: number, menu: boolean) {
  if (!document.hidden) graphics.sample(dt, menu);
  const next = graphics.current.scale;
  if (!resizePending && scale === next) return;
  const { width, height } = render.domElement.getBoundingClientRect();
  if (!width || !height) return;
  resizePending = false;
  scale = next;
  cam.aspect = width / height;
  raster(render, width, height, scale, mobile, !accelerated);
}
function chargedTrace(
  muzzle: T.Vector3,
  shot: NonNullable<Game["powerShot"]>,
  age: number,
  ammo: number,
) {
  if (age >= 0.155) return;
  const impact = new V().copy(shot);
  if (age < 0.096) {
    const fade = 1 - age / 0.096;
    line(muzzle, impact, 0x078aff, 0.022, fade * 0.56);
    line(muzzle, impact, 0xcfffff, 0.008, fade);
  }
  if (!shot.hit || reduced.matches) return;
  const u = age / 0.155;
  const radius = Math.min(0.33, 0.041 * impact.distanceTo(cam.position));
  const start = impact.lerp(cam.position, 0.023);
  for (let k = 0; k < 4; k++) {
    const theta = (k * Math.PI) / 2 + 0.24 + ammo * 2.4;
    const ray = new V(Math.cos(theta), Math.sin(theta), 0.4).applyQuaternion(
      cam.quaternion,
    );
    const tip = start.clone().addScaledVector(ray, radius * (0.5 + u * 0.88));
    const tail = start.clone().addScaledVector(ray, radius * u * 1.23);
    line(
      tail,
      tip,
      k % 2 ? 0xd4ffff : 0x45dfff,
      radius * 0.068 * (1 - u),
      1 - u,
    );
  }
}
export function teamHit(clientX: number, clientY: number, fallback: number) {
  const box = canvas.getBoundingClientRect();
  const x = (clientX - box.left) / box.width;
  const y = (clientY - box.top) / box.height;
  const ray = new T.Raycaster();
  ray.setFromCamera(new T.Vector2(x * 2 - 1, 1 - y * 2), cam);
  const hit = runoff.pick(ray.ray);
  if (hit) return hit;

  // Hair, ears and the gap between the legs are outside the collision mesh.
  const { root, head } = actors[fallback];
  const front = head.getWorldPosition(new T.Vector3()).project(cam);
  const back = root.localToWorld(new T.Vector3(0, 3.12, -2.65)).project(cam);
  const distance = (v: T.Vector3) =>
    Math.hypot(
      (x - (v.x + 1) / 2) * box.width,
      (y - (1 - v.y) / 2) * box.height,
    );
  return { i: fallback, rear: distance(back) < distance(front) };
}

export function menuPose(i: number, t: number, turn = 0) {
  return {
    x: (i - 1) * 7.67,
    z: i === 1 ? 1 : -1,
    face: (1 - i) * 0.81 + Math.sin(t * 0.38 + i) * 0.12 + turn,
  };
}

// Keep the optional Classic day/night timeline for future cutscenes.
// Pass 0..1 for morning through moonrise. Omit to use gameplay weather.
export function draw(
  g: Game,
  menu: boolean,
  dt: number,
  reaction?: Reaction,
  cutsceneDay?: number,
  team?: { turns: readonly number[]; shakeStarted: number },
) {
  if (!menu && !snowy && reaction?.active && reactionView) {
    updateViewport(dt, false);
    reactionView.draw(render, cam.aspect, reaction, reduced.matches);
    return;
  }
  const p = g.p,
    feeding = menu ? undefined : g.feeding,
    trip = feeding?.arrival,
    t = feeding?.time ?? g.t + g.outro + g.barnTime;
  const duel = menu ? undefined : (g.duel ?? g.victoryDuel);
  const defeat = menu ? undefined : g.defeat;
  if (duel || defeat) for (const throat of throats) throat.hide();
  const mounted = !menu && !duel && !defeat && g.hand.mount.active(g);
  report(g, cam, false);
  if (defeat) lastLook ??= defeatView(scene);
  if (lastLook) lastLook.stage.visible = !!defeat;
  if (duel) showdown ??= showdownView(scene);
  if (showdown) {
    showdown.stage.visible = !!duel;
    if (!duel) showdown.park(menu ? undefined : g.fallenRevolver);
  }
  const detonation =
    menu || defeat ? undefined : g.bs.find((b) => b.act === "Blast" && !b.dead);
  drawBlast(detonation, reduced.matches);
  if (
    !snowy &&
    setFairPhase(
      menu ? 0 : fairPhase(g),
      reduced.matches ? 0 : t,
      menu
        ? undefined
        : duel || defeat?.fromDuel
          ? 0.14 +
            0.86 * T.MathUtils.smootherstep(g.outro, splitTime, duelOutro)
          : cutsceneDay,
    )
  )
    matchLight();
  setGate(g.gateOpening);
  setExit(
    trip?.inCar
      ? T.MathUtils.smoothstep(trip.progress, 0.54, 0.83)
      : (g.ride?.opening ?? 0),
  );
  updateViewport(dt, menu);
  if (trip?.inCar) arrival ??= arrivalView(scene);
  if (arrival) arrival.car.visible = !!trip?.inCar;
  if (!menu && g !== lastGame) preparePhoto(snapshot);
  if (!menu && ((trip?.inCar && trip.progress > 0.18) || g.phase === "won")) {
    workshop ??= barnInterior(boards, snapshot);
    if (workshop.prepareStep(g.edition)) {
      render.shadowMap.enabled = true;
      render.compile(workshop.scene, cam);
      render.shadowMap.enabled = false;
    }
    // Upload the print separately from the first view of the workbench.
    if (!photoUploaded && snapshot.version && (!trip || trip.progress > 0.4)) {
      render.initTexture(snapshot);
      photoUploaded = true;
    }
  }
  if (g !== lastGame) {
    actors.forEach(({ mesh }, id) => {
      const attr = mesh.geometry.attributes.color;
      attr.array.set(original[id]);
      attr.needsUpdate = true;
    });
    lastGame = g;
    trail.clear();
    weapon.reset();
    paint.clearRect(0, 0, 1024, 1024);
    marked = false;
    dirty = snowy;
    debris.length = 0;
    meat.reset();
    exploded.clear();
    leaks.length = 0;
  }
  if (
    dirty &&
    (!dirt.visible ||
      g.phase === "won" ||
      Math.floor(t * 12) !== Math.floor((t - dt) * 12))
  ) {
    map.needsUpdate = true;
    dirty = false;
  }
  // Delay drawing the transparent yard-sized plane until the first stain.
  dirt.visible = !menu && (snowy || marked);
  count = 0;
  earth(g, menu || !!defeat);
  cabinet.update(g, menu || !!duel || !!defeat);
  if (!menu && g.edition === "classic") updatePigsty ??= pigsty(scene);
  updatePigsty?.(g, menu, reduced.matches);
  cover.visible = !menu;
  rotor.rotation.z = t * 0.2;
  if (menu) {
    const dst = Math.max(19, 25 / cam.aspect);
    cam.fov = 52;
    cam.position.set(0, 2.52, dst);
    cam.lookAt(0, 3.62, 0);
  } else if (defeat && lastLook) {
    lastLook.draw(defeat, cam, actors, p.ammo, reduced.matches);
  } else if (duel && showdown) {
    headDetail(actors[duel.boss.i].mesh.geometry, 0);
    showdown.draw(
      duel,
      actors[duel.boss.i],
      cam,
      reduced.matches,
      g.outro,
      g.p.hp,
    );
  } else if (trip?.inCar && arrival) {
    arrival.position(cam, trip, reduced.matches);
  } else if (g.phase === "reveal") {
    revealBarn(cam, g.barnTime, reduced.matches);
  } else if (g.ride) {
    rideCamera(cam, g.ride, p, reduced.matches);
  } else {
    cam.fov = 72;
    const drop = g.slots.drop;
    const impactAge = g.impact ? t - g.impact.time : 0;
    const landed =
      drop &&
      drop.age >= 0 &&
      drop.age < 0.62 &&
      (!g.impact || drop.age < impactAge);
    const age = landed ? drop.age : impactAge;
    if (detonation && !reduced.matches) {
      const h = detonation.time;
      const strength = clamp(
        1.6 - Math.hypot(detonation.x - p.x, detonation.z - p.z) / 22,
        0,
        1,
      );
      cam.fov +=
        strength * (h < 0 ? -4 * (1 + h / blast.windup) : 9 * Math.exp(-7 * h));
    }
    const force = reduced.matches
      ? 0
      : landed
        ? 0.46 * landingKick(age, Math.hypot(p.x - drop.x, p.z - drop.z))
        : g.impact
          ? landingKick(age, g.impact.distance)
          : 0;
    // A downward punch followed by damped ground vibration. Leave aim and HUD alone.
    const sway = force * 0.35 * Math.sin(74 * age);
    cam.position.set(
      p.x + sway * Math.cos(p.yaw),
      p.y + 1.85 - force * (Math.cos(49 * age) + 0.27 * Math.sin(93 * age)),
      p.z + sway * Math.sin(p.yaw),
    );
    const gun = g.night?.gun ?? 0;
    const shotAge =
      g.slots.prize === "minigun" ||
      g.slots.burst ||
      (g.night && g.night.lastGun !== gun)
        ? 2
        : Math.max(0, [0.31, 0.47, 0.54, 0.42, 1.23, 0.86][gun] - p.cd);
    const kick =
      p.cd > 0 && !g.hand.mount.active(g)
        ? Math.exp(-shotAge * 13) * (1.35 * Math.sin(shotAge * 28) + 0.42)
        : mountedKick(g);
    cam.rotation.set(
      p.pitch +
        (reduced.matches
          ? 0
          : (g.hand.mount.active(g) ? 0 : kick * 0.044) +
            0.19 * g.slots.burst ** 2),
      -p.yaw,
      0,
      "YXZ",
    );
    if (g.phase === "keep" && !reduced.matches) {
      cam.rotation.x = T.MathUtils.lerp(p.pitch, -1.53, lookDown(g.keepTime));
    }
    weapon.pose(g, t, dt, kick, reduced.matches);
    handheldPose(g, cam, weapon.arm, kick, reduced.matches);
    if (feeding?.stage === "carry") basket ??= carryApples(cam);
    basket?.(g, reduced.matches);
    if (g.cigarette) smoke ??= smokingHand(cam);
    smoke?.(g, reduced.matches);
    const { arm } = weapon;
    const flash =
      (!gun || gun === 2) && shotAge < 0.066 ? 1 - shotAge / 0.067 : 0;
    flare.color.setHex(g.powerShot ? 0x4eedff : 0xffac59);
    flare.intensity = reduced.matches ? 0 : flash * (mounted ? 1.38 : 1.9);
    const rotary = mounted && g.slots.prize === "minigun";
    muzzlePoint(flare.position, g, 0.04);
    if (rotary && !reduced.matches)
      flare.intensity = 0.78 * Math.exp(-42 * (g.t - g.hand.mount.firedAt));
    report(g, cam, mounted && !reduced.matches && g.hand.active(g));
    if (mounted && !gun && p.cd > 0 && g.powerShot)
      chargedTrace(
        arm.localToWorld(muzzlePoint(new V(), g)),
        g.powerShot,
        shotAge,
        p.ammo,
      );
    if (!mounted && p.cd > 0 && shotAge < 0.31 && (!gun || gun === 2)) {
      const f = arm.localToWorld(new V(0, 0.011, -0.37));
      if (!gun && g.powerShot) chargedTrace(f, g.powerShot, shotAge, p.ammo);
      if (flash > 0) {
        for (let j = 0; j < 6; j++) {
          const a = j * 2.4 + t * 63,
            r = j ? 0.075 : 0;
          const tip = arm.localToWorld(
            new V(r * Math.cos(a), 0.011 + r * Math.sin(a), j ? -0.47 : -0.65),
          );
          line(
            f,
            tip,
            g.powerShot ? (j ? 0x38dcff : 0xe9ffff) : j ? 0xff9030 : 0xfff4bc,
            (j ? 0.015 : 0.039) * flash,
            flash,
          );
        }
      }
      const u = shotAge / 0.31;
      for (let j = 0; j < 4; j++)
        obj(
          sphere,
          g.powerShot ? 0x2dcdff : 0xbfb5ac,
          f.x + 0.055 * u * Math.sin(j * 4),
          f.y + u * (0.21 + j * 0.024),
          f.z - u * j * 0.055,
          0.022 + 0.067 * u,
          0.098 * (1 - u),
        );
    }
  }
  cam.updateProjectionMatrix();
  drawAir.wind.visible = false;
  const protectedPig = !menu && g.finale?.bulletproof ? g.finale.boss : null;
  vest.visible = !!protectedPig;
  if (protectedPig) {
    const pivot = actors[protectedPig.i].pivot;
    if (vest.parent !== pivot) pivot.add(vest);
  }
  if (g.night?.stage === "santa" && !g.bs[1].dead) exploded.delete(1);
  for (const b of g.bs) {
    if (defeat) break;
    const { root, head, mesh, rig, pivot, rear, wound } = actors[b.i],
      i = b.i;
    if (duel?.boss === b) {
      // Land persistent pieces at the boss's real position while the
      // close-up scatters its own slow-motion debris on the set.
      if (!root.visible && !exploded.has(i)) {
        exploded.add(i);
        meat.explode(b.x, 3, b.z, b.face, true);
      }
      continue;
    }
    const { x, z, face } = menu ? menuPose(i, t, team?.turns[i]) : b;
    const act = b.act,
      h = b.time,
      alive = !b.dead,
      finish = act === "Finish";
    root.position.set(x, b.lift, z);
    root.rotation.y = face;
    root.scale.setScalar(alive ? 1 : 1 + Math.min(0.1, b.dead * 0.86));
    root.visible = b.dead < 0.115;
    if (!root.visible && !exploded.has(i)) {
      exploded.add(i);
      meat.explode(x, 3 + b.lift, z, b.face);
      burst(x, 3 + b.lift, z, "gib", p);
    }
    if (!root.visible) continue;
    headDetail(
      mesh.geometry,
      !menu && (compact || graphics.current.distantHeads)
        ? (x - cam.position.x) ** 2 + (z - cam.position.z) ** 2
        : 0,
    );
    const motion = feeding
      ? restingBody(i, feeding, reduced.matches)
      : rollPose(b);
    pivot.rotation.set(-motion.pitch, 0, motion.angle);
    pivot.position.set(motion.side, 3.37 - motion.drop, 0);
    const contactX = x + motion.side * Math.cos(b.face),
      contactZ = z - motion.side * Math.sin(b.face);
    const bend = rig.animate(
      b.stride,
      b.lift,
      h,
      act === "Slam" || act === "Shockwave",
      t,
      motion,
      act === "Spin" ? spinPose(h).spread : 0,
      act === "Charge" ? pawStroke(h) : 0,
    );
    if (snowy) outfits[i]?.pose(bend, motion.brace, motion.impact);
    head.position.y = -0.38 * bend + 0.045 * Math.sin(t * 3 + i);
    const jets = sweeping(b),
      flow = sprayTime(b);
    const launch = act === "Finale" ? appleKick(h) : 0;
    const blasting = act === "Rear blast" || jets,
      active =
        jets || act.includes("spray") || act === "Spray" || act === "Acid rain";
    rear.visible = motion.pitch < 0.12;
    rear.scale.z = blasting
      ? clamp((flow + 1.1) * 1.6, 0.15, 1.25) + 0.12 * Math.sin(26 * t)
      : 0.14;
    head.position.z =
      2.25 + (blasting && flow > 0 ? 0.11 * Math.sin(flow * 21) : 0);
    const morph = mesh.morphTargetInfluences!;
    morph[0] = (t + i * 0.55) % 3 < 0.11 ? 1 : active && flow > 0 ? 0.56 : 0;
    morph[1] = active
      ? clamp(-flow, 0, 1)
      : menu
        ? 0.2 + 0.19 * Math.sin(t * 3 + i)
        : 0.7 + 0.2 * Math.sin(t * 5 + i);
    if ((jets || (!blasting && spraying(b))) && flow >= 0)
      head.position.z += 0.13 * Math.sin(flow * 17);
    morph[2] = active && flow < 0 ? clamp(flow + 1.5, 0, 1) : 0;
    if (act === "Spin") {
      morph[0] = 0.8 * motion.brace + motion.impact;
      morph[1] = h < 0 ? 1 - motion.brace : h < spin.active ? 1 : 0.4;
      morph[2] = motion.brace;
    }
    if (act === "Charge" || act === "Dazed") {
      morph[0] = act === "Dazed" ? 0.75 : 0.48 * motion.brace;
      morph[1] = act === "Dazed" ? 0.27 : h >= 0 ? 0.92 : 0.12;
      morph[2] = motion.brace;
    }
    if (act === "Finale" && !jets) {
      morph[0] = 0.06 + 0.9 * launch;
      morph[1] = 0.91 * (1 - launch);
      morph[2] = 0.5 * (1 - launch);
    }
    if (act === "Roll" || act === "Blast") {
      morph[0] = Math.max(morph[0], motion.impact, 0.54 * motion.brace);
      morph[1] = Math.max(0, morph[1] - 0.59 * motion.tuck);
      morph[2] = motion.brace * 0.78 + motion.impact * 0.18;
    }
    wound.visible = snowy && !b.armor && !menu;
    wound.position.set(0, i === 1 ? -1 : -0.78, 2.96);
    head.rotation.x = menu
      ? 0.037 * Math.sin(t * 2 + i)
      : act === "Idle"
        ? 0.022 * Math.cos(b.stride * 2.7)
        : 0;
    head.rotation.y = 0;
    if (team && i === 2) {
      const phase = (g.t - team.shakeStarted) / 0.9;
      if (phase >= 0 && phase < 1) {
        const envelope = Math.sin(Math.PI * phase);
        head.rotation.y = reduced.matches
          ? 0.16 * envelope
          : 0.54 * envelope * Math.sin(4 * Math.PI * phase);
      }
    }
    head.rotation.z = menu ? 0.052 * Math.sin(t * 1.8 + i) : motion.lag;
    if (!menu) head.rotation.x -= Math.max(0, b.flash) * 1.12;
    if (!snowy && !menu && !feeding && alive && !duel && b !== protectedPig)
      throats[i].draw(b, g.t, reduced.matches);
    else throats[i].hide();
    if (feeding) restingFace(actors[i], i, feeding, reduced.matches);
    const glow = snowy ? (b.level ? 0x4d0800 : 0) : 0;
    const hit = snowy ? 0x380304 : 0x303030;
    mesh.material.emissive.setHex(b.flash > 0 ? hit : glow);
    if (act === "Blast" && !reduced.matches && b.flash <= 0) {
      mesh.material.emissive
        .setHex(0xf55c0e)
        .multiplyScalar(
          h < 0 ? 0.23 * (1 + h / blast.windup) ** 2 : 0.5 * Math.exp(-7 * h),
        );
    }
    const shadow = obj(
      circle,
      0x1e130a,
      contactX,
      0.018,
      contactZ,
      1,
      0.48 / (1 + b.lift * 0.15),
    );
    shadow.scale.set(
      2.56 + 0.42 * motion.tuck,
      2.35 + 2.1 * Math.cos(motion.pitch),
      1,
    );
    shadow.rotation.z = b.face;
    obj(
      circle,
      0x150f08,
      contactX,
      0.021,
      contactZ,
      2.1,
      (0.34 + 0.23 * motion.tuck) / (1 + b.lift),
    );
    if (menu || feeding || !alive || b === protectedPig) continue;
    if (snowy) {
      const q = zone(b);
      if (finish && h < 0) continue;
      const marker = obj(
        sphere,
        finish ? 0xff2138 : b.armor ? 0xffc124 : 0xff4031,
        q.x,
        q.y,
        q.z,
        finish ? 0.65 : b.armor ? 0.14 : 0.24,
        finish ? 0.96 : 0.63,
      );
      marker.scale.multiplyScalar(1 + 0.12 * Math.sin(t * 9));
      const halo = obj(
        ring,
        finish ? 0xffffff : b.armor ? 0xffdf55 : 0xffefdf,
        q.x,
        q.y,
        q.z,
        finish ? 0.93 : 0.45,
      );
      halo.lookAt(cam.position);
    }
    if (finish || act === "Idle" || act === "Watch" || act === "Finale")
      continue;
    if (act === "Charge" || act === "Brake" || act === "Dazed") {
      chargeEffects(b);
      continue;
    }
    const warn = h < 0;
    if (act === "Roll" || (act === "Blast" && warn)) {
      const toward = Math.atan2(p.x - x, p.z - z);
      const distance = Math.hypot(p.x - x, p.z - z);
      const charging = act === "Blast";
      const pullAge = charging ? blast.pullTime + blast.windup + h : h;
      const heat = T.MathUtils.smoothstep(
        pullAge,
        blast.pullTime - 1,
        blast.pullTime,
      );
      const collapse = charging ? 1 + h / blast.windup : 0;
      const flowClock = snowy
        ? t * (warn ? 0.57 : 1.15)
        : 1 + pullAge * (pullAge < 0 ? 0.57 : 1.15);
      const streams = snowy ? yardStreams : yardStreams + footStreams;
      for (let j = 0; j < streams; j++) {
        // Keep the original low sweep toward the pig. The extra lanes
        // start just beside the player's feet, even at close range.
        const feet = j >= yardStreams;
        const u = (j * 0.618 + flowClock) % 1;
        const radius = feet
          ? 2 + (1 - u) * Math.max(2, Math.min(pullReach, distance) - 0.75)
          : 3 + (1 - u) * (j % 2 ? pullReach - 3 : 11);
        const r = radius * (1 - 0.8 * collapse);
        const a =
          toward +
          (feet
            ? (j % 2 ? 1 : -1) * (0.12 + 0.12 * Math.sin(j * 13)) + u * 0.11
            : (j % 2 ? 0.69 * Math.sin(j * 32) : j * 2.4) + u * 0.43);
        const y = feet
          ? 0.09 + u * u * (0.6 + 0.4 * Math.cos(j))
          : 0.14 + (1 + Math.sin(j * 3.1)) * 0.68 * u;
        const start = streakStart.set(
          x + r * Math.sin(a),
          y,
          z + r * Math.cos(a),
        );
        const length = snowy
          ? 1.6
          : (2.25 + 0.53 * Math.sin(j * 43)) * (1 - collapse);
        const end = streakEnd.set(
          x + (r + length) * Math.sin(a - 0.053),
          y * (snowy ? 0.86 : 0.57),
          z + (r + length) * Math.cos(a - 0.053),
        );
        const fade = Math.sin(Math.PI * u);
        if (snowy) line(start, end, 0xe1d6b9, 0.027, fade * 0.64);
        else
          drawAir.streak(
            j,
            start,
            end,
            fade ** 0.6 * (1 - collapse) * (reduced.matches ? 0.48 : 1),
            heat * (1 - T.MathUtils.smoothstep(r, 3.8, 8.5)),
          );
        if (!feet) {
          const mud = obj(
            pipe,
            0x69462b,
            start.x,
            y,
            start.z,
            (0.108 + 0.053 * Math.sin(j)) *
              (snowy ? 1 : (1 - collapse) * fade ** 0.35),
          );
          mud.rotation.z = t * 9 + j;
          if (!snowy) mud.rotation.x = j + t * 6;
        }
      }
    }
    if (act === "Spin") {
      spinDust(x, z, h, face);
    } else if (act === "Roll") {
      if (!snowy) {
        if (h >= blast.pullTime * 0.5)
          obj(ring, 0xffcb49, x, 0.063, z, blast.radius, 0.78);
        continue;
      }
      for (const at of contacts) {
        const age = h - at;
        if (age < 0 || age > 0.32) continue;
        const u = age / 0.32;
        for (let j = 0; j < 14; j++) {
          const a = b.face + j * 2.4,
            r = 1.55 + u * (1.5 + Math.sin(j * 31));
          const px = contactX + r * Math.sin(a),
            pz = contactZ + r * Math.cos(a);
          const y = 0.07 + u * (1 - u) * (1.3 + Math.sin(j * 7));
          const puff = obj(
            sphere,
            j % 3 ? 0xb5ab93 : 0x705038,
            px,
            y,
            pz,
            0.19 + u * 0.36,
            (1 - u) * 0.55,
          );
          puff.scale.y *= 0.54;
        }
      }
    } else if (act === "Blast") {
      if (warn) {
        const k = -h / blast.windup;
        obj(ring, 0xffcb49, x, 0.063, z, blast.radius, 0.9);
        obj(ring, 0xff891c, x, 0.1, z, 2 + (blast.radius - 2) * k, 0.84);
        obj(circle, 0xff640c, x, 0.05, z, blast.radius, 0.27 - 0.18 * k);
      } else if (h < 0.58) {
        const u = h / 0.58;
        const radius = 2.7 + (blast.radius - 2.7) * (1 - (1 - u) ** 3);
        const heat = (1 - u) ** 2;
        obj(circle, 0xff9218, x, 0.07, z, radius, 0.68 * heat);
        const shock = obj(ridge, 0xffe6aa, x, 0.46, z, radius, 0.8 * heat);
        shock.scale.y = 1.15 * (1 - u);
        obj(ring, 0xffecb2, x, 0.14, z, radius, 1 - u);
      }
    } else if (act === "Shockwave" || act === "Slam") {
      const at = b.landing,
        slam = act === "Slam";
      if (warn) {
        const radius = 7;
        if (slam) {
          obj(ring, 0xffcb49, at.x, 0.063, at.z, radius, 0.82);
          obj(
            ring,
            0xff7624,
            at.x,
            0.075,
            at.z,
            radius * (1 + Math.min(1, -h) * 0.48),
            0.64,
          );
        }
        if (slam)
          obj(
            circle,
            0xdf3e11,
            at.x,
            0.035,
            at.z,
            radius,
            0.105 + 0.055 * Math.cos(h * 14),
          );
      } else {
        // The brown pressure front is cosmetic. Nastya's wave travels through the terrain.
        if (h < 0.78) {
          const u = h / 0.78,
            fade = (1 - u) ** 1.15;
          const radius = 1.6 + 5.4 * (1 - (1 - u) ** 3);
          if (slam)
            for (let j = 0; j < 3; j++) {
              const r = radius - j * (0.3 + u * 0.88);
              obj(
                ring,
                j === 0 ? 0xffdda4 : 0xad835a,
                x,
                0.11 + j * 0.055,
                z,
                r,
                fade * (j === 0 ? 1 : 0.76),
              );
              if (j === 0) {
                const lip = obj(ridge, 0xd4a26b, x, 0.13, z, r, fade * 0.9);
                lip.scale.y = 0.39 * fade;
              }
            }
          for (let k = 0; k < 22; k++) {
            const a = k * 2.4,
              r = radius * (0.86 + 0.12 * Math.sin(k * 57));
            const cloud = obj(
              sphere,
              k % 3 ? 0xab9375 : 0x89765a,
              x + Math.sin(a) * r,
              0.11 + u * 0.5,
              z + Math.cos(a) * r,
              1,
              0.48 * fade,
            );
            cloud.scale.set(
              0.86 + u * 1.25,
              0.17 + u * (1 + 0.45 * Math.sin(k)),
              0.85 + u,
            );
            const f = clamp(h / (0.42 + 0.015 * k), 0, 1);
            if (f < 1) {
              const d = 2 + f * (3.3 + 1.5 * Math.sin(k * 35));
              const clod = obj(
                pipe,
                k % 2 ? 0x492c1c : 0x69513a,
                x + Math.sin(a) * d,
                4 * f * (1 - f) * (1.7 + 0.9 * Math.cos(k)),
                z + Math.cos(a) * d,
                0.065 + 0.08 * Math.abs(Math.sin(k * 9)),
              );
              clod.rotation.set(k + f * 9, f * 6, k);
            }
          }
        }
      }
    } else if (act === "Acid rain") {
      for (const path of b.paths) {
        if (!path.blocked && h < 1.23)
          obj(ring, 0xdbff16, path.b.x, 0.06, path.b.z, 2.05);
        if (warn) continue;
        const u = h / 1.23;
        if (u <= path.u) {
          const p = flight(path.start, path.b, u, path.height);
          obj(sphere, 0xb4ca16, p.x, p.y, p.z, 0.48);
        } else if (path.blocked && u < path.u + 0.2) {
          const p = path.impact;
          obj(sphere, 0x9ca10d, p.x, p.y, p.z, 0.85, 0.66);
        }
      }
    } else if (act === "Laser eyes") {
      for (const side of [-1, 1]) {
        const { o, end } = beam(b, side),
          laser = g.night && side === 1 ? 0x27fa69 : 0xff143c;
        const start = new V(o.x, 4.26, o.z),
          stop = new V(end.x, 1.67, end.z);
        if (warn) {
          obj(sphere, laser, o.x, start.y, o.z, 0.4 + 0.16 * Math.sin(t * 20));
          line(start, stop, laser, 0.036, 0.68);
        } else {
          line(start, stop, laser, 0.21, 0.95);
          line(start, stop, 0xfff9bf, 0.084);
          obj(sphere, laser, stop.x, stop.y, stop.z, 0.55);
        }
      }
    }
  }
  for (const q of g.pools) {
    if (q.kind !== "acid") continue;
    obj(circle, 0x85e015, q.x, 0.035, q.z, q.radius, clamp(q.life, 0, 0.91));
    obj(ring, 0xeaff45, q.x, 0.052, q.z, q.radius);
  }
  drawFinale(menu ? undefined : g.finale, reduced.matches);
  updateSleepMarks(feeding, cam.position, reduced.matches);
  dress(g, snowy, t, reduced.matches);
  if (g.night && !menu && g.canMove) effectsNight(g);
  holes.count = 0;
  if (!menu && !defeat && leaks.length) {
    bleed(g, dt);
    uploadInstances(holes);
  }
  drawLiquid(
    g,
    scale < 0.9 || render.domElement.height < 340,
    !menu && !defeat,
    team ? runoff.draw : undefined,
  );
  meat.draw(dt, !duel && !defeat);
  if (g.afterFight || duel || defeat) debris.length = 0;
  drops.count = 0;
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i];
    d.life -= dt;
    if (d.life <= 0 || menu) {
      debris.splice(i, 1);
      continue;
    }
    d.p.addScaledVector(d.v, dt);
    d.v.y -= 19 * dt;
    if (d.p.y < 0.035) {
      if (!d.landed && d.c !== 0x95693c)
        stain(
          d.p.x,
          d.p.z,
          d.c === 0x190f0c ? "#20120dcc" : "#5a0000de",
          d.chunk ? 10 : 1 + Math.random() * 2.9,
        );
      if (!d.chunk) {
        debris.splice(i, 1);
        continue;
      }
      d.landed = true;
      d.p.y = 0.04;
      d.v.y = Math.abs(d.v.y) * 0.21;
      d.v.x *= 0.54;
      d.v.z *= 0.54;
    }
    const size = d.radius * Math.min(1, d.life * 6);
    pose.position.copy(d.p);
    if (d.chunk) pose.rotation.set(d.life * 9, i, d.life * 5);
    else
      pose.quaternion.setFromUnitVectors(up, direction.copy(d.v).normalize());
    pose.scale.set(
      size,
      d.chunk ? size * 1.5 : size * (1 + d.v.length() * 0.34),
      size * 0.78,
    );
    pose.updateMatrix();
    drops.setMatrixAt(drops.count, pose.matrix);
    drops.setColorAt(drops.count++, tint.setHex(d.c));
  }
  uploadInstances(drops);
  for (let i = count; i < pool.length; i++) pool[i].visible = false;
  snow(
    dt,
    render.domElement.height,
    graphics.current.scale,
    reduced.matches,
    g.night && !g.afterFight ? g.bs.filter((b) => b.dead).length : 0,
  );
  cam.updateWorldMatrix(true, false);
  const view = updateVisibility(cam, graphics.current.groundRange);
  const samples =
    mounted || g.phase === "keep"
      ? undefined
      : worldSamples(maxSamples, nativeSamples, graphics.current.smooth);
  if (msaa && msaa.samples !== samples) {
    msaa.release();
    msaa = undefined;
  }
  const resolve =
    samples === undefined ? undefined : (msaa ??= worldTarget(cam, samples));
  if (mounted) (optics ??= chestOptics()).begin(render);
  else optics?.reset();
  resolve?.begin(render);
  render.render(scene, cam);
  // Prepare the lighting variants after the menu and team models are ready.
  // The cabinet and the holiday lamp each add a point light in combat.
  if (menu && menuFrames < 10) {
    menuFrames++;
    if (menuFrames === 5) render.compile(foreground, cam);
    if (menuFrames === 6 && !smoke) {
      smoke = smokingHand(cam);
      render.compile(foreground, cam);
      smoke(g, reduced.matches);
    }
    if (menuFrames === 8 || menuFrames === 10) {
      const wasVisible = winterProps.visible;
      winterProps.visible = menuFrames === 10;
      cabinet.world.visible = true;
      try {
        render.compile(scene, cam);
      } finally {
        winterProps.visible = wasVisible;
        cabinet.world.visible = false;
      }
    }
  }
  const pastBarn = g.ride && g.ride.distance > barn.h + 0.5;
  if (
    (g.afterFight && !pastBarn) ||
    (feeding &&
      (!trip?.inCar || trip.progress > 0.65) &&
      view.intersectsBox(workshopBounds))
  ) {
    workshop ??= barnInterior(boards, snapshot);
    workshop.update(g, reduced.matches);
    render.autoClear = false;
    render.shadowMap.enabled = true;
    render.render(workshop.scene, cam);
    render.shadowMap.enabled = false;
    if (g.phase === "keep") {
      memory ??= keepScene(snapshot);
      const shot = memory(g.keepTime, cam.aspect, reduced.matches, g.p.hp);
      render.clearDepth();
      render.render(shot.scene, shot.camera);
    }
    render.autoClear = true;
  }
  resolve?.finish(render);
  if (
    !duel &&
    !defeat &&
    !menu &&
    !g.afterFight &&
    (!feeding || feeding.stage !== "fetch" || g.cigarette)
  ) {
    render.autoClear = false;
    render.clearDepth();
    render.render(foreground, cam);
    render.autoClear = true;
  }
  if (mounted && optics) {
    optics.finish(render, cam, g, weapon.arm);
    projectMark(g, cam);
  }
}
const paintedFX = new WeakSet<object>();
const trail = new Map<number, { x: number; z: number; side: number }>();
function effectsNight(g: Game) {
  const n = g.night!,
    p = g.p,
    t = g.t;
  for (const [i, a] of [p, ...g.bs].entries()) {
    if ("dead" in a ? a.dead || a.lift : a.y) continue;
    const q = trail.get(i);
    if (q && Math.hypot(q.x - a.x, q.z - a.z) < (i ? 1.3 : 1.05)) continue;
    if (
      q &&
      i &&
      "hp" in a &&
      a.hp < 70 &&
      Math.hypot(q.x - a.x, q.z - a.z) < 3
    ) {
      paint.strokeStyle = "#69030490";
      paint.lineWidth = 5;
      paint.beginPath();
      paint.moveTo(512 + (q.x * 512) / width, 512 + (q.z * 512) / depth);
      paint.lineTo(512 + (a.x * 512) / width, 512 + (a.z * 512) / depth);
      paint.stroke();
    }
    const side = -(q?.side ?? 1),
      angle = "face" in a ? a.face : -a.yaw;
    trail.set(i, { x: a.x, z: a.z, side });
    for (const k of i ? [-1, 1] : [side]) {
      paint.save();
      paint.translate(512 + (a.x * 512) / width, 512 + (a.z * 512) / depth);
      paint.rotate(-angle);
      paint.fillStyle =
        i && "hp" in a && a.hp < 110 ? "#610809aa" : "#44323772";
      paint.fillRect(k * (i ? 16 : 2), 0, i ? 6 : 3, i ? 9 : 5);
      if (i) paint.fillRect(k * 16, 33, 6, 9);
      paint.restore();
      dirty = marked = true;
    }
  }
  // Keep leaving footprints on the walk to the barn. The combat clock
  // has stopped, so projectiles, tethers and pickups would hang in midair.
  if (g.afterFight) return;
  for (const o of n.props)
    if (o.fire > 0) {
      for (let j = 0; j < 7; j++) {
        const u = (t * 2 + j * 0.37) % 1;
        obj(
          sphere,
          o.kind === "wire" ? 0x76ebff : j % 2 ? 0xff4800 : 0xffb528,
          o.x + Math.sin(j * 7) * o.r,
          u * 1.7 + 0.3,
          o.z + Math.cos(j * 7) * o.r,
          0.45 * (1 - u),
          0.83,
        ).scale.y *= 2.6;
      }
    }
  for (const d of n.drops) {
    obj(sphere, 0xc93232, d.x, 0.48 + 0.11 * Math.sin(t * 5), d.z, 0.48);
    obj(ring, 0xffcb45, d.x, 0.08, d.z, 0.84);
  }
  const from = g.bs[n.caster];
  const mouth = new V(
    from.x + 3 * Math.sin(from.face),
    from.lift + 2.8,
    from.z + 3 * Math.cos(from.face),
  );
  function rope(to: T.Vector3) {
    let last = mouth;
    for (let j = 1; j <= 12; j++) {
      const v = mouth.clone().lerp(to, j / 12);
      v.y += Math.sin((j * Math.PI) / 12) * (0.24 * Math.cos(t * 7) - 0.65);
      line(last, v, j % 2 ? 0x850916 : 0xcd5351, 0.15);
      last = v;
    }
  }
  if (n.pull > 0) rope(new V(p.x, p.y + 1.23, p.z));
  if (n.wind > 0 && n.turn % 3 === 2)
    obj(ring, 0xff7744, from.x, 0.08, from.z, 9, 0.63);
  for (const s of n.shots) {
    if (s.kind === "gift" || s.kind === "ember") continue;
    if (s.kind === "guts") rope(new V(s.x, s.y, s.z));
    const ice = s.kind === "ice" || s.kind === "snow";
    const m = obj(
      sphere,
      ice
        ? 0xccdeec
        : s.kind === "turkey"
          ? 0x9a6047
          : s.kind === "shard"
            ? 0xffdf8f
            : 0xbd1928,
      s.x,
      s.y,
      s.z,
      s.kind === "ice" ? 1.03 : s.kind === "shard" ? 0.11 : 0.48,
    );
    m.rotation.set(t * 9, 0, t * 6);
    m.scale.y *= 1.24;
    if (s.kind === "turkey")
      for (const k of [-1, 1])
        obj(
          sphere,
          0xe8c5a1,
          s.x + 0.36 * k,
          s.y + 0.33 * Math.sin(t * 9),
          s.z + 0.42 * Math.cos(t * 9),
          0.17,
        );
    if (s.kind === "hail") obj(circle, 0x951922, s.x, 0.056, s.z, 0.86, 0.54);
  }
  for (const f of n.fx) {
    const u = f.age / 0.65;
    if (!paintedFX.has(f)) {
      paintedFX.add(f);
      stain(f.x, f.z, f.color === 0xeee7d3 ? "#dceae9" : "#730714be", 14);
    }
    for (let j = 0; j < 10; j++) {
      const r = u * f.r * 0.72,
        a = j * 2.4;
      const h = 0.14 + u * (1 - u) * (4 + j);
      obj(
        sphere,
        f.color === 0xeee7d3 && j % 3 === 0
          ? 0x930b0d
          : j % 4
            ? f.color
            : 0xffcf98,
        f.x + r * Math.sin(a),
        h,
        f.z + r * Math.cos(a),
        (0.15 + 0.04 * j) * (1 - u),
      ).scale.y *= 1.4;
    }
  }
}
