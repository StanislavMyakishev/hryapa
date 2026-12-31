import { clamp } from "../shared/math";
import { mountedKick } from "../player/weapon/handling";
import { loadClassicHands } from "../player/classic-hands";
import { loadFarmHands } from "../player/farm-hands";
import { warmClassicTextures } from "./world/classic-textures";
import { teamRunoff } from "../ui/team-runoff";
import type { Edition } from "./edition";
import { makeHogCabinet } from "./hog-spin/cabinet";
import { spin, spinPose } from "./combat/spin";
import { pawStroke } from "./combat/corrida";
import { appleKick } from "./combat/finale";
import { finaleView } from "./combat/finale-view";
import { bulletproofVest } from "./combat/vest";
import { suctionView } from "./combat/suction";
import { rollPose, blast } from "./combat/roll";
import { blastView } from "./combat/blast-view";
import { uploadInstances } from "../render/shapes";
import { terrainWave } from "./combat/terrain-wave";
import { spraying, sprayTime, sweeping } from "./combat/spray";
import { loadWinterOutfits, winterOutfit } from "./winter/winter-outfit";
import { holiday } from "./winter/holiday";
import { snowfall } from "./winter/winter";
import { impactView } from "./combat/impact-view";
import { barn } from "./yard";
import { throatView } from "./combat/throat-view";
import { headDetail } from "../render/retro";
import { Graphics, raster, worldSamples } from "../render/graphics";
import * as T from "three";
import { counterPortraits, reactionShot } from "./reaction-shot";
import type { Reaction } from "./reaction";
import { defeatView } from "./combat/defeat-view";
import { showdownView } from "./duel/duel-view";
import { duelOutro, splitTime } from "./duel/duel";
import { fairPhase } from "./world/fair-light";
import { worldTarget } from "../render/world-target";
import { farm, pig } from "./art";
import { choreCamera } from "./barn/chores/camera";
import { barnInterior, revealBarn, rideCamera } from "./barn/barn";
import { keepScene, lookDown } from "./barn/keepsake";
import { photoTexture, preparePhoto } from "./barn/photo";
import { Vector3 as V } from "three";
import { handheldPose } from "../player/camera/handheld-view";
import { chestOptics } from "../player/camera/optics";
import { projectMark } from "../player/camera/mounted-view";
import { muzzleFX, muzzlePoint } from "../player/weapon/muzzle";
import { revolver } from "../player/weapon/weapon";
import { smokingHand } from "../player/smoking/smoking";
import { carryApples } from "./intro/apples";
import { restingBody, restingFace, sleepMarks } from "./intro/sleep";
import { pigsty } from "./intro/pigsty";
import { bitePose } from "./intro/day-one";
import { arrivalView } from "./intro/arrival-view";
import { galleryView } from "./range/gallery-view";
import { strapView } from "./range/strap-view";
import { friendCar } from "./intro/friend-car";
import { pickupTiming } from "./intro/day-one";
import { overnightTiming } from "./intro/feeding";
import { landingKick, waveSpeed, waveLags, zone } from "./actors";
import type { Game } from "./sim";

import { effectPool } from "./combat/effect-pool";
import { attackEffects } from "./combat/attack-effects";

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
let friend: ReturnType<typeof friendCar> | undefined;
let range: ReturnType<typeof galleryView> | undefined;
let strap: ReturnType<typeof strapView> | undefined;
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

const effects = effectPool(scene);
const { sphere, ring, circle, obj, line } = effects;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const drawFinale = finaleView(scene, cam);
const drawBlast = blastView(scene);
const drawAir = suctionView(scene, cam);

const drawAttack = attackEffects(effects, cam, reduced, drawAir);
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
  loadFarmHands(),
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

let lastGame: Game;
const impacts = impactView(scene, cam, actors, effects, pose);
const { meat, exploded } = impacts;
export const { mark, burst } = impacts;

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

type Team = { turns: readonly number[]; shakeStarted: number };
type Frame = ReturnType<typeof stageFrame>;

export function draw(
  g: Game,
  menu: boolean,
  dt: number,
  reaction?: Reaction,
  cutsceneDay?: number,
  team?: Team,
) {
  if (!menu && !snowy && reaction?.active && reactionView) {
    updateViewport(dt, false);
    reactionView.draw(render, cam.aspect, reaction, reduced.matches);
    return;
  }

  const frame = stageFrame(g, menu, dt, cutsceneDay);
  poseCamera(frame);
  posePigs(frame, team);
  drawEffects(frame, team);
  renderFrame(frame);
}

function stageFrame(g: Game, menu: boolean, dt: number, cutsceneDay?: number) {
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
          : (cutsceneDay ?? feeding?.daylight),
    )
  )
    matchLight();
  setGate(g.gateOpening);
  const pickup = feeding?.day?.pickup ?? 0;
  const home =
    g.overnight !== undefined &&
    g.overnight >= overnightTiming.seat &&
    g.overnight < overnightTiming.morning;
  setExit(
    pickup > 0
      ? 1.56 * T.MathUtils.smoothstep(pickup, 0, pickupTiming.cut)
      : trip?.inCar
        ? T.MathUtils.smoothstep(trip.progress, 0.54, 0.83)
        : (g.ride?.opening ?? 0),
  );
  updateViewport(dt, menu);
  if (trip?.inCar || home) arrival ??= arrivalView(scene);
  if (arrival) arrival.car.visible = !!trip?.inCar || home;
  if (feeding?.day && !trip?.inCar) {
    range ??= galleryView(scene, weapon.pistol);
    range.root.visible = true;
    range.draw(feeding.day.gallery, feeding.farmTime, reduced.matches);
  } else if (range) range.root.visible = false;
  if (g.practice?.mounting) strap ??= strapView(cam);
  if (strap) strap.shot.visible = !menu && !!g.practice?.mounting;
  if (pickup > 0) friend ??= friendCar(scene);
  if (friend) {
    friend.car.visible = pickup > 0 && !home;
    if (friend.car.visible) friend.draw(pickup, reduced.matches);
  }
  if (!menu && g !== lastGame) preparePhoto(snapshot);
  if (!menu && ((trip?.inCar && trip.progress > 0.18) || g.phase === "won")) {
    workshop ??= barnInterior(boards, snapshot);
    if (workshop.prepareStep(g.edition)) {
      render.shadowMap.enabled = true;
      render.compile(workshop.scene, cam);
      render.shadowMap.enabled = false;
    }
    // Upload the print separately from the first view of the cabinet.
    if (!photoUploaded && snapshot.version && (!trip || trip.progress > 0.4)) {
      render.initTexture(snapshot);
      photoUploaded = true;
    }
  }
  if (g !== lastGame) {
    lastGame = g;
    weapon.reset();
    impacts.reset(snowy);
  }
  impacts.updateGround(g, menu, snowy, t, dt);
  effects.begin();
  earth(g, menu || !!defeat);
  cabinet.update(g, menu || !!duel || !!defeat);
  if (!menu && g.edition === "classic") updatePigsty ??= pigsty(scene);
  cover.visible = !menu;
  rotor.rotation.z = t * 0.2;

  return {
    g,
    p,
    menu,
    dt,
    t,
    feeding,
    trip,
    duel,
    defeat,
    mounted,
    detonation,
  };
}
function poseCamera({
  g,
  p,
  menu,
  dt,
  t,
  feeding,
  trip,
  duel,
  defeat,
  mounted,
  detonation,
}: Frame) {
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
  } else if (feeding?.day?.showingCar && friend) {
    friend.shot(cam, reduced.matches);
  } else if (g.overnight !== undefined && arrival && arrival.car.visible) {
    arrival.home(cam, g.overnight, reduced.matches);
  } else if (trip?.inCar && arrival) {
    arrival.position(cam, trip, reduced.matches);
  } else if (g.phase === "reveal") {
    revealBarn(cam, g.barnTime, reduced.matches);
  } else if (g.ride) {
    rideCamera(cam, g.ride, p, reduced.matches);
  } else {
    cam.fov = 72;
    const drop = g.slots?.drop;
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
      g.slots?.prize === "minigun" ||
      g.slots?.burst ||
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
            0.19 * (g.slots?.burst ?? 0) ** 2),
      -p.yaw,
      0,
      "YXZ",
    );
    if (g.phase === "keep" && !reduced.matches) {
      cam.rotation.x = T.MathUtils.lerp(p.pitch, -1.53, lookDown(g.keepTime));
    }
    weapon.pose(g, t, dt, kick, reduced.matches);
    handheldPose(g, cam, weapon.arm, kick, reduced.matches);
    if (g.practice?.leaving) {
      // Return the chest camera to eye height as the gun clears the frame.
      const fade = g.practice.fade;
      cam.fov += (72 - cam.fov) * fade;
      cam.position.x += (p.x - cam.position.x) * fade;
      cam.position.y += (p.y + 1.85 - cam.position.y) * fade;
      cam.position.z += (p.z - cam.position.z) * fade;
      cam.rotation.x += (p.pitch - cam.rotation.x) * fade;
      cam.rotation.y += (-p.yaw - cam.rotation.y) * fade;
      cam.rotation.z *= 1 - fade;
      weapon.arm.position.y -= fade * 0.88;
      weapon.arm.rotateX(-fade * 0.68);
    }
    if (g.practice?.mounting) strap?.draw(g.practice.time, reduced.matches);
    if (feeding?.day?.chores.active)
      choreCamera(cam, feeding.day.chores, reduced.matches);
    if (feeding?.stage === "carry") basket ??= carryApples(cam);
    basket?.(g, reduced.matches);
    if (g.cigarette) smoke ??= smokingHand(cam);
    smoke?.(g, reduced.matches);
    const { arm } = weapon;
    const flash =
      (!gun || gun === 2) && shotAge < 0.066 ? 1 - shotAge / 0.067 : 0;
    flare.color.setHex(0xffac59);
    flare.intensity = reduced.matches ? 0 : flash * (mounted ? 1.38 : 1.9);
    const rotary = mounted && g.slots?.prize === "minigun";
    muzzlePoint(flare.position, g, 0.04);
    if (rotary && !reduced.matches)
      flare.intensity = 0.78 * Math.exp(-42 * (g.t - g.hand.mount.firedAt));
    report(g, cam, mounted && !reduced.matches && g.hand.active(g));
    if (!mounted && p.cd > 0 && shotAge < 0.31 && (!gun || gun === 2)) {
      const f = arm.localToWorld(new V(0, 0.011, -0.37));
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
            j ? 0xff9030 : 0xfff4bc,
            (j ? 0.015 : 0.039) * flash,
            flash,
          );
        }
      }
      const u = shotAge / 0.31;
      for (let j = 0; j < 4; j++)
        obj(
          sphere,
          0xbfb5ac,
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
}
function posePigs(
  { g, p, menu, t, feeding, duel, defeat }: Frame,
  team?: Team,
) {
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
    const bite = feeding?.day ? bitePose(feeding.day.ages[i]) : undefined;
    const bend = rig.animate(
      b.stride,
      b.lift,
      h,
      act === "Slam" || act === "Shockwave",
      t,
      motion,
      act === "Spin" ? spinPose(h).spread : 0,
      act === "Charge" ? pawStroke(h) : 0,
      0,
      0.85 * (bite?.dip ?? 0),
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
    if (feeding) restingFace(actors[i], i, feeding, reduced.matches, bite);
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

    drawAttack(g, b, t, contactX, contactZ, snowy);
  }
}

function drawEffects(
  { g, menu, dt, t, feeding, duel, defeat }: Frame,
  team?: Team,
) {
  for (const q of g.pools) {
    if (q.kind !== "acid") continue;
    obj(circle, 0x85e015, q.x, 0.035, q.z, q.radius, clamp(q.life, 0, 0.91));
    obj(ring, 0xeaff45, q.x, 0.052, q.z, q.radius);
  }
  drawFinale(menu ? undefined : g.finale, reduced.matches);
  updateSleepMarks(feeding, cam.position, reduced.matches);
  updatePigsty?.(g, menu, reduced.matches);
  dress(g, snowy, t, reduced.matches);

  impacts.draw(
    g,
    dt,
    menu,
    !!duel,
    !!defeat,
    scale < 0.9 || render.domElement.height < 340,
    team ? runoff.draw : undefined,
  );
  effects.end();
  snow(
    dt,
    render.domElement.height,
    graphics.current.scale,
    reduced.matches,
    g.night && !g.afterFight ? g.bs.filter((b) => b.dead).length : 0,
  );
}
function renderFrame({ g, menu, feeding, trip, duel, defeat, mounted }: Frame) {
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
      cabinet.world.visible = menuFrames === 8;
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
    !feeding?.day?.showingCar &&
    g.overnight === undefined &&
    (!feeding || feeding.stage !== "fetch" || g.cigarette || g.practice)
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
