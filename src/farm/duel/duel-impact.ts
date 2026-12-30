import * as T from "three";
import {
  blood,
  droplets,
  meatPieces,
  meatSize,
  piecesPerPig,
} from "../combat/remains";
import { radiograph } from "./duel-skull";
import { duelRound, shotCut } from "./duel-round";
import { type Duel, gunCut, impactTime, splitTime } from "./duel";
import { blastView } from "../combat/blast-view";
import { group } from "../../render/shapes";

const { smoothstep, lerp } = T.MathUtils;
const V = T.Vector3;
// In the unscaled head frame +Z points through the snout. This landmark
// is on the bridge between the brows of all three pigs.
const brow = new V(0, 0.49, 0.774);

// Sample the yard debris on the cinematic clock, independently of frame rate.
function burst(parent: T.Group) {
  const splash = group(parent);
  splash.name = "Duel slow burst";
  let seed = 427;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cuts = meatPieces(piecesPerPig);
  cuts.name = "Duel meat";
  const batches = [cuts, droplets(310)].map((mesh) => {
    const heavy = mesh === cuts;
    mesh.frustumCulled = false;
    splash.add(mesh);
    const particles = Array.from({ length: mesh.count }, (_, i) => {
      const a = rand() * Math.PI * 2;
      const axis = rand() * 2 - 1;
      const r = Math.sqrt(1 - axis * axis);
      const dir = new V(Math.cos(a) * r, Math.sin(a) * r, axis);
      const origin = dir.clone().multiplyScalar(rand() * 0.7);
      if (i % 4 === 0) origin.y -= rand() * 2.9;
      const speed = (heavy ? 3.9 : 7.8) * (0.44 + 0.9 * rand());
      const velocity = dir.multiplyScalar(speed).add(new V(0.22, 1.42, -1.9));
      const scale = heavy
        ? meatSize((0.18 + 0.49 * rand() ** 2) * 0.58, rand())
        : new V(0.86, 0.57, 2.15).multiplyScalar(0.052 * (0.37 + rand()));
      if (!heavy) mesh.setColorAt(i, new T.Color(blood[i % blood.length]));
      return {
        origin,
        velocity,
        scale,
        spin: (0.4 + rand()) * (heavy ? 4 : 10),
      };
    });
    const point = new T.Object3D();
    const forward = new V(0, 0, 1);
    const tangent = new V();
    return (t: number) => {
      particles.forEach(({ origin, velocity, scale, spin }, i) => {
        point.position.copy(origin).addScaledVector(velocity, t);
        point.position.y -= 4.9 * t * t;
        point.scale.copy(scale);
        if (!heavy)
          point.quaternion.setFromUnitVectors(
            forward,
            tangent.copy(velocity).normalize(),
          );
        else
          point.rotation.set(
            i + t * spin,
            2 * i - t * spin * 0.6,
            i * 8 + t * spin * 0.7,
          );
        point.updateMatrix();
        mesh.setMatrixAt(i, point.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
  });
  return (age: number) => {
    splash.visible = age >= 0;
    if (!splash.visible) return;
    const t = 0.12 * age + 0.022 * age ** 3;
    for (const animate of batches) animate(t);
  };
}

export function duelImpact(stage: T.Group, gun: T.Group) {
  const space = group(stage);
  space.name = "Duel impact";
  const xray = radiograph(space);
  const splatter = burst(space);
  const fire = group(space);
  fire.name = "Duel explosion";
  const halo = document.createElement("canvas");
  halo.width = halo.height = 96;
  const paint = halo.getContext("2d")!;
  const glow = paint.createRadialGradient(48, 48, 0, 48, 48, 48);
  glow.addColorStop(0, "#fff9b7");
  glow.addColorStop(0.24, "#ffab2cc0");
  glow.addColorStop(1, "#e32c0000");
  paint.fillStyle = glow;
  paint.fillRect(0, 0, 96, 96);
  const light = new T.CanvasTexture(halo);
  light.colorSpace = T.SRGBColorSpace;
  const flame = blastView(fire, false);
  const heat = new T.Sprite(
    new T.SpriteMaterial({
      map: light,
      blending: T.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    }),
  );
  fire.add(heat);
  const hammer = gun.clone();
  hammer.name = "Final thrown revolver";
  space.add(hammer);
  const slug = duelRound(space, true);
  return (
    head: T.Group,
    cam: T.PerspectiveCamera,
    time: number,
    reduced: boolean,
    stageType: Duel["stage"] = "shoot",
  ) => {
    space.visible = time > 0 && time < gunCut;
    if (!space.visible) return;
    head.getWorldPosition(space.position);
    space.position.sub(stage.position);
    head.getWorldQuaternion(space.quaternion);
    space.updateWorldMatrix(true, false);
    const age = time - splitTime;
    splatter(age);
    const thrown = stageType === "throw";
    slug.root.visible = !thrown && age < 0;
    hammer.visible = thrown && age < 0;
    const fly = Math.min(1, time / impactTime);
    const pierce = smoothstep(time, impactTime + 0.06, splitTime - 0.14);
    const start =
      stageType === "shoot"
        ? space.worldToLocal(stage.localToWorld(shotCut.clone()))
        : brow.clone().add(new V(0, 0, 2.85));
    const direction = brow.clone().sub(start).normalize();
    xray(thrown ? 0 : time, brow, direction);
    const tip = start.clone().lerp(brow, fly);
    if (!thrown) {
      tip.addScaledVector(direction, 0.82 * pierce);
      slug.pose(
        tip,
        direction,
        8 + start.distanceTo(tip),
        reduced,
        false,
        pierce,
      );
    } else {
      // The wooden grip hits the brow. Keep the gun outside the skull.
      hammer.position.copy(tip);
      hammer.position.z += 0.516;
      hammer.rotation.set(
        0.7 - 2 * Math.PI * fly + 0.3 * pierce,
        Math.PI,
        0.24,
        "YXZ",
      );
    }
    // A single ignition at the point of contact.
    fire.visible = age >= 0 && age < 2.3;
    if (fire.visible) {
      fire.position.copy(tip);
      fire.scale.setScalar(0.54 * smoothstep(age, -0.03, 0.4));
      flame({ time: age * 0.51, x: 0, z: 0 }, reduced);
      heat.visible = !reduced && age < 0.9;
      heat.scale.setScalar(12 + 4 * smoothstep(age, 0, 0.9));
      heat.material.opacity = 1 - smoothstep(age, 0, 0.9);
    }
    if (reduced) {
      cam.position.copy(space.localToWorld(new V(3.55, 0.48, 1.65)));
      cam.lookAt(space.localToWorld(new V(0, 0, 0.4)));
      cam.fov = 52;
      return;
    }
    const turn = smoothstep(time, impactTime - 0.31, splitTime - 0.32);
    const pull = smoothstep(age, 0, 2.8);
    const distance = lerp(2.4, 3.36, turn) + pull * 5.7;
    const angle =
      (thrown
        ? 0.23 + fly * 0.33 + turn * 0.89
        : 0.67 + fly * 0.08 + turn * 0.47) -
      pull * 0.7;
    const target = new V(
      lerp(tip.x, 0, fly),
      0.45 - turn * 0.5 - pull * 0.92,
      lerp(tip.z + 0.16, 0.32, fly * 0.71 + turn * 0.29) -
        0.27 * turn -
        pull * 0.35,
    );
    const camera = target
      .clone()
      .add(
        new V(
          Math.sin(angle) * distance,
          0.14 + 0.55 * pull,
          Math.cos(angle) * distance,
        ),
      );
    cam.position.copy(space.localToWorld(camera));
    cam.lookAt(space.localToWorld(target));
    cam.fov = lerp(32, 43, turn) + pull * 5;
  };
}
