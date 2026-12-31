import { wrapAngle } from "../../shared/math";
import { barnFinishes, workshopGlass } from "../world/classic-barn";
import * as T from "three";
import { barn, local, world } from "../yard";
import { bake, box, cyl, group, orb, shape } from "../../render/shapes";
import { grade } from "../../render/retro";
import { motorcycle } from "./motorcycle";
import { barnProps } from "./barn-props";
import { sleigh } from "./sleigh";
import { familyPhoto } from "./photo";
import { broomView } from "./chores/broom-view";
import { repairView } from "./chores/repair-view";
import { appleCrate } from "../intro/apples";
import { gateDistance, rideTiming, type Departure } from "./departure";

import { reveal, type Game } from "../sim";
import type { Edition } from "../edition";

// Camera only. The player's position and aim survive the cut unchanged.
export function revealBarn(
  cam: T.PerspectiveCamera,
  seconds: number,
  reduced: boolean,
) {
  const u = reduced ? 0.58 : T.MathUtils.smootherstep(seconds, 0, reveal.end);
  const a = world(0.35 + 2.68 * u ** 3, 14 - 9.53 * u);
  const b = world(0, 0);
  cam.fov = 58 + 9 * u;
  cam.position.set(a.x, 2.56 - 0.86 * u, a.z);
  cam.lookAt(b.x, 2.98 - 0.86 * u, b.z);
}

export function rideCamera(
  cam: T.PerspectiveCamera,
  ride: Departure,
  p: Game["p"],
  reduced: boolean,
) {
  const { from, time, dashboard } = ride;
  const motion = reduced ? 0 : ride.throttle;
  cam.fov = 72 + 8 * motion;
  if (ride.boarding) {
    const t = reduced ? 0 : T.MathUtils.smoothstep(time, 0, rideTiming.seated);
    const side = local(from).x < 0 ? -1 : 1;
    const seat = world(side * 1.06, -0.24);
    const x = T.MathUtils.lerp(from.x, seat.x, t),
      z = T.MathUtils.lerp(from.z, seat.z, t);
    const aim = Math.atan2(barn.x - x, z - barn.z);
    cam.position.set(x, 1.85 + Math.sin(t * 2.1) * 0.97, z);
    cam.rotation.set(
      T.MathUtils.lerp(from.pitch, -0.89, t),
      -from.yaw - t * wrapAngle(aim - from.yaw),
      -0.1 * side * t,
      "YXZ",
    );
  } else {
    const bob = motion * 0.023 * Math.sin(22 * time);
    cam.position.set(p.x, 1.69 + (1 - dashboard) * 0.44 + bob, p.z);
    cam.rotation.set(
      p.pitch,
      -p.yaw,
      -0.038 *
        motion *
        T.MathUtils.smoothstep(ride.distance, gateDistance, gateDistance + 10),
      "YXZ",
    );
  }
}

function carpentry(
  root: T.Group,
  boards: T.Texture,
  finishes: ReturnType<typeof barnFinishes>,
) {
  const wood = group(root),
    beams = group(root),
    glass = group(root);
  // A continuous subfloor seals the gaps between the worn boards.
  box(beams, 0x281a14, 0, -0.07, 0, 13.6, 0.11, 11.46);
  for (let j = 0; j < 24; j++) {
    const z = -5.44 + j * 0.474;
    const seam = ((j * 17) % 19) * 0.43 - 3.9;
    const color = [0x9b8270, 0xb5a088, 0x998474, 0xb0967c][j % 4];
    for (const edge of [-6.75, 6.75]) {
      box(
        wood,
        color,
        (seam + edge) / 2,
        -0.04,
        z,
        Math.abs(edge - seam) - 0.02,
        0.08,
        0.458,
      );
    }
  }
  box(wood, 0x8a583f, 0, 3.72, -5.44, 13.55, 7.5, 0.16);
  box(wood, 0x73503b, 0, 7.27, 0, 13.55, 0.24, 11.2);
  for (const d of [-1, 1]) {
    const x = 6.62 * d;
    box(wood, 0x916048, 6.71 * d, 3.72, 0, 0.16, 7.5, 10.96);
    box(wood, 0x936348, 5.1 * d, 3.72, 5.36, 3.4, 7.5, 0.15);
    for (let i = 0; i < 4; i++) {
      const z = (i - 1.5) * 2.66;
      box(beams, 0x211c1c, x, 5.04, z, 0.17, 1.85, 1.96);
      for (const s of [-1, 1])
        for (const k of [-1, 1])
          box(
            glass,
            0x6a8495,
            x - d * 0.09,
            5.04 + s * 0.398,
            z + k * 0.42,
            0.025,
            0.73,
            0.78,
          );
      box(beams, 0xc18a54, x - d * 0.11, 4.13, z, 0.33, 0.13, 2.13);
    }
    for (let j = -2; j <= 2; j++) {
      const z = j * 2.61;
      box(beams, 0x5b3621, d * 6.46, 3.6, z, 0.31, 7.2, 0.33);
      box(beams, 0x754a2e, d * 5.59, 5.74, z, 0.2, 2.31, 0.28).rotation.z =
        d * 0.87;
    }
    for (const y of [0.22, 3.9, 6.12])
      box(beams, 0x5c3726, d * 6.49, y, 0, 0.27, 0.21, 10.74);
  }
  for (const z of [-5.2, -2.61, 0, 2.61, 5.2])
    box(beams, 0x6d432a, 0, 6.58, z, 13.3, 0.34, 0.31);
  for (let j = -3; j <= 3; j++)
    box(beams, 0x503428, j * 1.94, 3.58, -5.33, 0.17, 7.16, 0.16);
  box(wood, 0x795039, 0, 6.36, 5.36, 6.8, 1.49, 0.15);
  const panels = bake(
    wood,
    grade(
      new T.MeshStandardMaterial({
        map: boards,
        vertexColors: true,
        roughness: 0.91,
      }),
    ),
  );
  panels.receiveShadow = true;
  finishes.add(panels, "room");
  finishes.add(bake(beams), "props");
  return workshopGlass(
    bake(glass, new T.MeshBasicMaterial({ vertexColors: true })),
  );
}

function lamp(root: T.Group) {
  const y = 4.17;
  const fixture = group(root, 0, y);
  cyl(fixture, 0x171719, 0, 1.43, 0, 0.025, 1.97);
  cyl(fixture, 0x333632, 0, 0.42, 0, 0.13, 0.34);
  cyl(fixture, 0xcf963e, 0, 0.37, 0, 0.14, 0.08);
  shape(
    fixture,
    new T.CylinderGeometry(0.16, 0.61, 0.26, 16),
    0x435951,
    0,
    0.25,
    0,
    1,
    1,
    1,
  );
  cyl(fixture, 0x2a2923, 0, 0.12, 0, 0.63, 0.057);
  bake(fixture);
  const bulb = group(fixture);
  cyl(bulb, 0xffcb64, 0, 0.082, 0, 0.58, 0.022);
  orb(bulb, 0xfffbe0, 0, -0.032, 0, 0.175, 0.212, 0.175);
  bake(bulb, new T.MeshBasicMaterial({ vertexColors: true }));

  const spot = new T.SpotLight(0xffdf9a, 108, 8, 0.79, 0.41, 2);
  spot.position.set(0, -0.08, 0);
  spot.target = root;
  spot.castShadow = true;
  spot.shadow.mapSize.set(768, 768);
  spot.shadow.normalBias = 0.015;
  spot.shadow.bias = -0.0004;
  spot.shadow.autoUpdate = false;
  spot.shadow.needsUpdate = true;
  fixture.add(spot);
  const spill = new T.PointLight(0xffbf6b, 28, 10.5, 2);
  spill.position.set(0, -0.31, 0.24);
  fixture.add(spill);

  // The halo and cone fade to zero at their edges. Depth testing keeps
  // the pool of amber light behind the doors until the latch opens.
  const haze = new T.Mesh(
    new T.CylinderGeometry(0.11, 3.84, y, 28, 1, true),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.BackSide,
      vertexShader: `varying vec3 eye, n;
        void main() {
          vec4 p=modelViewMatrix*vec4(position,1.);
          n=normalMatrix*normal; eye=-p.xyz;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader: `varying vec3 eye, n;
        void main() {
          float edge=abs(dot(normalize(eye),normalize(n)));
          gl_FragColor=vec4(1.,.72,.31,.095*edge);
        }`,
    }),
  );
  haze.position.y = -y / 2;
  fixture.add(haze);
  const tex = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 4096; i++) {
    const d = Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 32;
    tex.set([255, 205, 98, Math.round(220 * Math.max(0, 1 - d) ** 3)], i * 4);
  }
  const halo = new T.DataTexture(tex, 64, 64);
  halo.magFilter = T.LinearFilter;
  halo.needsUpdate = true;
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  glow.scale.set(2.8, 2.8, 1);
  fixture.add(glow);
  const dust = new T.BufferGeometry();
  const positions = new T.Float32BufferAttribute(new Float32Array(126 * 3), 3);
  dust.setAttribute("position", positions);
  const motes = new T.Points(
    dust,
    new T.PointsMaterial({
      color: 0xffe6a3,
      size: 0.024,
      opacity: 0.57,
      transparent: true,
      depthWrite: false,
    }),
  );
  motes.frustumCulled = false;
  root.add(motes);
  return (time: number, refreshShadow: boolean, classic: boolean) => {
    motes.material.opacity = classic ? 0.33 : 0.57;
    if (refreshShadow) {
      spot.angle = classic ? 0.92 : 0.79;
      spot.intensity = classic ? 82 : 108;
      spill.intensity = classic ? 31 : 28;
      glow.scale.setScalar(classic ? 3.6 : 2.8);
      spot.shadow.needsUpdate = true;
    }
    for (let i = 0; i < positions.count; i++) {
      const h = (i * 0.413 + time * 0.036) % 1;
      const r = (0.25 + h * 2.9) * (0.3 + 0.68 * ((i * 0.127) % 1));
      const a = i * 2.399 + 0.16 * time;
      positions.setXYZ(
        i,
        r * Math.cos(a) + 0.08 * Math.sin(i + time),
        (1 - h) * y,
        r * Math.sin(a),
      );
    }
    positions.needsUpdate = true;
  };
}

// A separate lighting pass shares the farm's depth buffer. Daylight stays
// outside and the spotlight shadow only changes with the parked vehicle.
export function barnInterior(boards: T.Texture, snapshot: T.Texture) {
  const scene = new T.Scene();
  const root = group(scene, barn.x, 0.085, barn.z);
  const taskLight = new T.PointLight(0xffedcd, 2.4, 3.5, 2);
  taskLight.position.set(-0.37, 2.947, -4.508);
  root.add(taskLight);
  root.rotation.y = barn.yaw;
  const vehicles: Partial<Record<Edition, T.Group>> = {};
  let parked: T.Group | undefined;
  let cylinder: T.Object3D | undefined;
  function vehicle(edition: Edition) {
    const model = edition === "winter" ? sleigh(root) : motorcycle(root);
    if (edition === "classic")
      cylinder = model.getObjectByName("Front cylinder head");
    model.rotation.y = -Math.PI / 2;
    model.visible = false;
    model.traverse((o) => {
      if (o instanceof T.Mesh) o.castShadow = true;
    });
    return model;
  }

  // Spread the batches across approach frames. The first draw also handles
  // a skipped drive or a switch to an edition with no prepared vehicle.
  let photo: ReturnType<typeof familyPhoto>;
  let apples: ReturnType<typeof appleCrate>;
  let light: ReturnType<typeof lamp>;
  let loose: T.Mesh;
  let chores:
    | {
        root: T.Group;
        sweep: ReturnType<typeof broomView>;
        repair: ReturnType<typeof repairView>;
      }
    | undefined;
  const finishes = barnFinishes();
  let windows: ReturnType<typeof workshopGlass>;
  const batches = [
    () => {
      windows = carpentry(root, boards, finishes);
    },
    () => {
      const props = barnProps(root);
      loose = props.loose;
      finishes.add(props.mesh, "props");
      finishes.add(loose, "props");
    },
    () => {
      photo = familyPhoto(root, snapshot);
      apples = appleCrate(root);
      light = lamp(root);
    },
  ];
  // Signal the first complete model so the renderer can prepare its shaders.
  function prepareStep(edition: Edition) {
    finishes.classic(edition === "classic");
    const batch = batches.shift();
    if (batch) batch();
    windows(edition === "classic");
    if (!batch && !vehicles[edition]) {
      vehicles[edition] = vehicle(edition);
      return true;
    }
    return false;
  }

  function update(g: Game, reduced: boolean) {
    while (batches.length) prepareStep(g.edition);
    const classic = g.edition === "classic";
    finishes.classic(classic);
    const daylight = g.feeding
      ? 1 - T.MathUtils.smoothstep(g.feeding.daylight ?? 0, 0.18, 0.9)
      : 0;
    windows(classic, daylight);
    ambient.intensity = classic ? 0.95 + 0.49 * daylight : 0.72;
    fill.intensity = classic ? 0.81 + 0.56 * daylight : 0.78;
    const jobs = g.feeding?.day?.chores ?? g.feeding?.previousWork;
    loose.visible = !jobs;
    if (jobs) {
      if (!chores) {
        const tools = group(root);
        tools.name = "Day one tools";
        chores = {
          root: tools,
          sweep: broomView(tools),
          repair: repairView(tools),
        };
      }
      chores.root.visible = true;
      chores.sweep(jobs, reduced);
      chores.repair(jobs, reduced);
    } else if (chores) chores.root.visible = false;
    apples.crate.visible = !!g.feeding;
    apples.pickup.visible = g.feeding?.stage === "fetch";
    const next =
      !g.ride || g.ride.boarding
        ? (vehicles[g.edition] ??= vehicle(g.edition))
        : undefined;
    const attached = !jobs?.repair.onBench;
    const changed =
      parked !== next || (!!cylinder && cylinder.visible !== attached);
    if (cylinder) cylinder.visible = attached;
    if (changed) {
      if (parked) parked.visible = false;
      parked = next;
      if (parked) parked.visible = true;
    }
    const time = reduced
      ? 0
      : (g.feeding?.time ?? g.barnTime + (g.ride?.time ?? 0));
    photo(g.photoTaken, time);
    light(time, changed, classic);
  }
  const ambient = new T.HemisphereLight(0xffefd7, 0x925847, 0.72);
  scene.add(ambient);
  const fill = new T.DirectionalLight(0xb7dcff, 0.78);
  fill.position.set(1, 2.3, 4);
  scene.add(fill);
  return { scene, prepareStep, update };
}
