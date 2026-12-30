import * as T from "three";
import { group } from "../../render/shapes";
import { surface } from "../../render/retro";
import { feedingTrough } from "../world/trough";
import { pigBeds, pigstyX, trough } from "../yard";
import type { Game } from "../sim";

const straw = ["#835427", "#c1883b", "#aa6e2d", "#d9a64d", "#986029"];
const turn = Math.PI * 2;

// One continuous swath follows the shallow arc of the sleeping pigs.
function strawPoint(random: () => number) {
  const dx = (random() - 0.5) * 24;
  const halfDepth = 5.3 - Math.max(0, Math.abs(dx) - 9) ** 2 * 0.28;
  const z = 0.65 + dx * dx * 0.014 + (random() * 2 - 1) * halfDepth;
  return { x: pigstyX + dx, z };
}

// The pressed straw, hoofprints and damp soil share one ground decal.
function bedding(parent: T.Group, random: () => number) {
  const ground = document.createElement("canvas");
  ground.width = 896;
  ground.height = 512;
  const ink = ground.getContext("2d")!;
  ink.setTransform(32, 0, 0, 32, 448 - pigstyX * 32, 192);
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
    const { x, z } = strawPoint(random);
    oval(
      x,
      z,
      0.2 + random() * 1.7,
      0.18 + random() * 0.8,
      random(),
      i % 3 ? "#93591d55" : "#4e321b45",
    );
  }
  for (let i = 0; i < 9800; i++) {
    const { x, z } = strawPoint(random);
    const tilt = random() * turn;
    const length = 0.13 + random() * 0.69;
    ink.strokeStyle = straw[i % straw.length];
    ink.lineWidth = 0.028 + random() * 0.056;
    ink.beginPath();
    ink.moveTo(x, z);
    ink.lineTo(x + Math.cos(tilt) * length, z + Math.sin(tilt) * length);
    ink.stroke();
  }
  for (const bed of pigBeds) {
    // Paired prints leading out of the straw.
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
    new T.MeshLambertMaterial({ map, transparent: true, depthWrite: false }),
  );
  pad.position.set(pigstyX, 0.008, 2);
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

  // Raised stalks catch the light between the pigs.
  const blade = new T.PlaneGeometry();
  const material = new T.MeshLambertMaterial({ side: T.DoubleSide });
  const piles = new T.InstancedMesh(blade, material, 1080);
  const loose = new T.InstancedMesh(blade, material, pigBeds.length * 24);
  loose.frustumCulled = false;
  yard.add(piles, loose);
  const pose = new T.Object3D();
  const palette = straw.map((tint) => new T.Color(tint));
  for (let i = 0; i < piles.count; i++) {
    const { x, z } = strawPoint(random);
    const pressed = pigBeds.some((p) => Math.hypot(p.x - x, p.z - z) < 3);
    const height = 0.07 + random() * (pressed ? 0.036 : 0.18);
    pose.position.set(x, height * 0.42, z);
    pose.rotation.set(random(), random() * turn, 0.28 + random() * 0.68, "YXZ");
    pose.scale.set(0.047 + random() * 0.058, height * 2.7, 1);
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
