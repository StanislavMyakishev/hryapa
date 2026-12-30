import * as T from "three";
import { blast } from "./roll";
import { uploadInstances } from "../../render/shapes";
import type { Boss } from "../actors";

// Derive every trajectory from the attack clock so
// pause, low frame rates and killing the pig never leave a stray explosion.
export function blastView(scene: T.Object3D, ground = true) {
  const facets = new T.IcosahedronGeometry(1, 0);
  const { normal } = facets.attributes;
  const colors = [];
  for (let i = 0; i < normal.count; i++) {
    const light = 0.79 - 0.32 * normal.getY(i) + 0.14 * normal.getX(i);
    colors.push(light, light ** 2, light ** 2);
  }
  facets.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const debris = new T.InstancedMesh(
    facets,
    new T.MeshBasicMaterial({ vertexColors: true }),
    178,
  );
  const dust = new T.InstancedMesh(
    facets,
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
    }),
    44,
  );
  for (const batch of [debris, dust]) {
    batch.frustumCulled = false;
    batch.visible = false;
    scene.add(batch);
  }
  const pose = new T.Object3D();
  const color = new T.Color(),
    target = new T.Color();
  function particle(
    a: number,
    r: number,
    height: number,
    width: number,
    length: number,
    tilt: number,
    twist: number,
    batch = debris,
  ) {
    pose.position.set(Math.sin(a) * r, height, Math.cos(a) * r);
    pose.rotation.set(tilt, a, twist, "YXZ");
    pose.scale.set(width, length, width);
    pose.updateMatrix();
    batch.setMatrixAt(batch.count, pose.matrix);
    batch.setColorAt(batch.count++, color);
  }

  return (b: Pick<Boss, "x" | "z" | "time"> | undefined, reduced: boolean) => {
    debris.visible = !!b;
    dust.visible = ground && !!b && b.time >= 0;
    if (!b) return;
    debris.position.set(b.x, 0, b.z);
    debris.count = 0;
    const t = b.time;
    if (t < 0) {
      // The last sparks get sucked under the hooves just before ignition.
      const k = -t / blast.windup;
      for (let i = 0; i < 48; i++) {
        const a = i * 2.4 - k;
        color.setHex(i % 3 ? 0xffac27 : 0xffef99);
        particle(
          a,
          2 + k * (6 + 2.5 * Math.sin(i)),
          0.3 + k * (2 + 1.8 * Math.cos(i * 3)),
          0.06,
          0.3 + k * 0.65,
          1.27,
          0,
        );
      }
    } else {
      // Scalloped tongues of fire. Their bright cores fade into rising smoke.
      for (let i = 0; i < 54; i++) {
        const life = 0.67 + 0.33 * Math.sin(i * 31);
        const u = Math.min(1, t / life);
        if (u >= 1) continue;
        const a = i * 2.4,
          hot = i % 3 === 0;
        const size =
          (hot ? 1.48 : 1.06) * (1 - u ** 2) * (0.78 + 0.29 * Math.sin(i * 43));
        const rise = (hot ? 2 : 3.8) + 1.7 * Math.cos(i * 17);
        const r = 2.1 + (hot ? 1.8 : 3.2) * (1 - (1 - u) ** 4);
        const heat = Math.min(1, 2.4 * u);
        color
          .setHex(hot ? 0xfff49e : 0xff9f23)
          .lerp(target.setHex(hot ? 0xff851a : 0xbd3512), heat);
        color.lerp(
          target.setHex(i % 2 ? 0x614436 : 0x302a29),
          Math.max(0, Math.min(1, (u - 0.27) * 2.9)),
        );
        particle(
          a,
          r,
          0.48 + rise * (1 - (1 - u) ** 2),
          size,
          size * (1.3 + 0.48 * Math.sin(i)),
          0.58 - u,
          i + u,
        );
      }
      // A low skirt of dust follows the pressure front.
      if (ground) {
        const front = 1 - Math.max(0, 1 - t / 0.52) ** 3;
        dust.position.copy(debris.position);
        dust.count = 0;
        dust.material.opacity = 0.48 * (1 - t / blast.settle);
        for (let i = 0; i < 44; i++) {
          const size = 1.65 + 0.45 * Math.sin(i * 9);
          color.setHex(i % 2 ? 0xc98d5d : 0xa46e43);
          particle(
            i * 2.4,
            2.7 + (blast.radius - 2.7) * front + 0.64 * Math.cos(i * 17),
            0.06 + t * 0.36,
            size,
            size * (0.33 + 0.45 * t),
            0.11,
            0.16 * Math.sin(i),
            dust,
          );
        }
        uploadInstances(dust);
      }
      for (let i = 0; i < (reduced ? 54 : 124); i++) {
        const spark = i % 3 !== 0;
        const life = (spark ? 0.51 : 0.86) + 0.26 * Math.cos(i * 21);
        const u = t / life;
        if (u >= 1) continue;
        const high = 1.2 + 5.3 * Math.sin(i * 13) ** 2;
        const reach = 4.1 + 5.3 * Math.cos(i * 57) ** 2;
        const size = (spark ? 0.071 : 0.25) * (1 - u ** 2);
        color.setHex(
          spark ? (i % 2 ? 0xffdf59 : 0xfff8d7) : i % 2 ? 0x503225 : 0x79462a,
        );
        particle(
          i * 2.4,
          2.3 + reach * u,
          0.28 + high * 4 * u * (1 - u),
          size,
          spark ? size * 9 : size * 1.46,
          spark ? Math.atan2(reach, 4 * high * (1 - 2 * u)) : i + u * 7,
          spark ? 0 : i,
        );
      }
    }
    uploadInstances(debris);
  };
}
