import * as T from "three";
import { group } from "./shapes";
import { surface } from "./retro";
import { feedingTrough } from "./trough";
import { pigBeds, trough } from "./yard";
import type { Game } from "./sim";

const straw = ["#6e411c", "#d39941", "#b57b34", "#f0c666", "#945e26"];
const turn = Math.PI * 2;

// The pressed straw, hoofprints and damp soil share one ground decal.
function bedding(parent: T.Group, random: () => number) {
  const ground = document.createElement("canvas");
  ground.width = 896;
  ground.height = 512;
  const ink = ground.getContext("2d")!;
  ink.setTransform(32, 0, 0, 32, 448, 192);
  function oval(
    x: number,
    z: number,
    w: number,
    h: number,
    angle: number,
    color: string,
  ) {
    ink.beginPath();
    ink.ellipse(x, z, w, h, angle, 0, turn);
    ink.fillStyle = color;
    ink.fill();
  }
  for (let i = 0; i < 620; i++) {
    const x = (random() - 0.5) * 22;
    const z = (random() - 0.5) * 10 + 1 + Math.abs(x) * 0.23;
    oval(
      x,
      z,
      0.2 + random() * 1.7,
      0.18 + random() * 0.8,
      random(),
      i % 3 ? "#48301e36" : "#1e18162a",
    );
  }
  for (const bed of pigBeds) {
    for (let i = 0; i < 2600; i++) {
      const a = random() * turn;
      const r = Math.sqrt(random()) * (0.86 + random() * 0.3);
      const x = bed.x + Math.cos(a) * r * 3.86;
      const z = bed.z + Math.sin(a) * r * 5.2;
      const tilt = a + (random() - 0.5) * 2.8;
      const length = 0.13 + random() * 0.69;
      const width = 0.023 + random() * 0.06;
      const dx = Math.cos(tilt) * length;
      const dz = Math.sin(tilt) * length;
      ink.strokeStyle =
        r < 0.58 && random() < 0.65 ? "#714720" : straw[i % straw.length];
      ink.lineWidth = width;
      ink.beginPath();
      ink.moveTo(x, z);
      ink.lineTo(x + dx, z + dz);
      ink.stroke();
    }
    // Paired prints leading away from each wallow.
    for (let i = 0; i < 5; i++) {
      const x = bed.x + (i % 2 ? 0.5 : -0.5) + random() * 0.3;
      const z = bed.z + 3.25 + i * 0.98;
      for (const side of [-1, 1]) {
        oval(x + side * 0.15, z, 0.13, 0.28, side * 0.25, "#9d7347a0");
        oval(x + side * 0.14, z - 0.045, 0.12, 0.26, side * 0.25, "#281912d0");
      }
    }
  }
  oval(
    trough.x,
    trough.z,
    trough.length / 2 + 0.55,
    trough.width / 2 + 0.345,
    -trough.yaw,
    "#180e0a96",
  );
  const map = surface(new T.CanvasTexture(ground));
  map.colorSpace = T.SRGBColorSpace;
  const pad = new T.Mesh(
    new T.PlaneGeometry(28, 16),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  pad.position.set(0, 0.008, 2);
  pad.rotation.x = -Math.PI / 2;
  pad.renderOrder = -2;
  parent.add(pad);
}

export function pigsty(scene: T.Scene) {
  let seed = 391;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const yard = group(scene);
  yard.name = "Classic pigsty";
  bedding(yard, random);
  const tub = group(yard, trough.x, 0, trough.z);
  tub.rotation.y = trough.yaw;
  feedingTrough(tub);

  // Sparse raised stalks catch the light along the edges of the beds.
  const blade = new T.PlaneGeometry();
  const material = new T.MeshLambertMaterial({ side: T.DoubleSide });
  const piles = new T.InstancedMesh(blade, material, pigBeds.length * 360);
  const loose = new T.InstancedMesh(blade, material, pigBeds.length * 24);
  loose.frustumCulled = false;
  yard.add(piles, loose);
  const pose = new T.Object3D();
  const palette = straw.map((tint) => new T.Color(tint));
  for (let i = 0; i < piles.count; i++) {
    const bed = pigBeds[i % pigBeds.length];
    const a = random() * turn,
      r = 0.65 + 0.38 * random();
    const height = 0.07 + random() * 0.24;
    pose.position.set(
      bed.x + Math.cos(a) * r * 3.8,
      height * 0.42,
      bed.z + Math.sin(a) * r * 5.2,
    );
    pose.rotation.set(
      random(),
      a + random() * 1.3,
      0.28 + random() * 0.68,
      "YXZ",
    );
    pose.scale.set(0.026 + random() * 0.057, height * 2.7, 1);
    pose.updateMatrix();
    piles.setMatrixAt(i, pose.matrix);
    piles.setColorAt(i, palette[i % palette.length]);
  }
  const chaff = Array.from({ length: loose.count }, (_, i) => {
    loose.setColorAt(i, palette[i % palette.length]);
    return {
      bed: pigBeds[i % pigBeds.length],
      angle: random() * turn,
      velocity: 2 + random() * 4,
      delay: 0.06 + random() * 0.27,
    };
  });
  return (g: Game, menu: boolean, reduced: boolean) => {
    yard.visible = !menu && g.edition === "classic";
    const f = g.feeding;
    loose.visible = !reduced && f?.stage === "wake";
    if (!yard.visible || !loose.visible || !f) return;
    loose.count = 0;
    for (const { bed, angle, velocity, delay } of chaff) {
      const t = f.age - delay;
      const y = t * (velocity - 6 * t);
      if (t < 0 || y <= 0) continue;
      pose.position.set(
        bed.x + (2.6 + t * 3) * Math.cos(angle),
        y,
        bed.z + (3.8 + t * 2) * Math.sin(angle),
      );
      pose.rotation.set(t * 9, angle + t * 3, angle + t * 12);
      pose.scale.set(0.055, 0.19 + velocity * 0.035, 1);
      pose.updateMatrix();
      loose.setMatrixAt(loose.count++, pose.matrix);
    }
    loose.instanceMatrix.needsUpdate = true;
  };
}
