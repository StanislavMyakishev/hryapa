import * as T from "three";
import { group, uploadInstances } from "../../render/shapes";
import { skyRules, type Drop } from "./sky-spin";
import type { makeGlow } from "./slot-art";

const soil = [0x49271b, 0x84442a, 0x663219, 0xab6739];
const fire = [0xff4b0d, 0xff9517, 0xffde4a, 0xfff6b8];
const scrap = [0xc5291e, 0x852122, 0x39212b, 0xe59a33, 0x50111e];

// Work in the landing site's frame so the flight, wake and debris stay
// together even when the player turns or pauses halfway through the dive.
export function meteor(
  base: T.Group,
  haze: ReturnType<typeof makeGlow>,
  token: T.Texture,
) {
  const root = group(base);
  root.name = "Meteor";
  const cube = new T.BoxGeometry();
  const earth = new T.InstancedMesh(cube, new T.MeshLambertMaterial(), 128);
  const sparks = new T.InstancedMesh(
    cube,
    new T.MeshBasicMaterial({ toneMapped: false }),
    128,
  );
  const smoke = new T.InstancedMesh(
    new T.DodecahedronGeometry(1),
    new T.MeshLambertMaterial({ transparent: true, depthWrite: false }),
    48,
  );
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: haze(0xff9a26, 1).map,
      color: 0xff8a15,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const coins = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({ map: token, side: T.DoubleSide, alphaTest: 0.3 }),
    16,
  );
  const batches = [earth, sparks, smoke, coins];
  for (const mesh of batches) mesh.frustumCulled = false;
  root.add(...batches, glow);
  const pose = new T.Object3D(),
    tint = new T.Color();
  function put(
    batch: T.InstancedMesh,
    color: number,
    x: number,
    y: number,
    z: number,
    size: number,
    rotation: number,
    height = size,
    depth = size,
    pitch = rotation,
    roll = rotation,
  ) {
    pose.position.set(x, y, z);
    pose.scale.set(size, height, depth);
    pose.rotation.set(pitch, rotation, roll);
    pose.updateMatrix();
    batch.setMatrixAt(batch.count, pose.matrix);
    batch.setColorAt(batch.count++, tint.setHex(color));
  }

  // k counts down to zero. A fixed horizontal velocity and increasing
  // vertical velocity give the last few metres a harder impact.
  const altitude = (k: number) => 16 * k * (1.3 - 0.3 * k);
  return (
    cab: T.Group,
    drop: Drop | undefined,
    fade: number,
    reduced: boolean,
  ) => {
    root.visible = !!drop;
    if (!drop) return;
    const { age, tilt } = drop;
    const side = Math.sign(tilt);
    const k = Math.max(0, -age / skyRules.fall);
    const settle = T.MathUtils.smoothstep(age, 0, skyRules.boot);
    cab.position.x += side * 20 * k;
    cab.position.z = -9 * k;
    cab.position.y +=
      altitude(k) - skyRules.buried * T.MathUtils.smoothstep(age, 0, 0.05);
    cab.rotation.z += tilt * settle;
    if (!reduced && settle < 1) {
      cab.rotation.z +=
        age < 0
          ? -side * 0.48 * Math.sin(k * 1.8)
          : tilt * 1.5 * Math.sin(settle * Math.PI);
    }

    for (const batch of batches) batch.count = 0;
    glow.visible = age < 0.22;
    if (glow.visible) {
      glow.position.copy(cab.position);
      glow.position.y += 1.8;
      glow.scale.setScalar(age < 0 ? 9 : 9 + age * 28);
      glow.material.opacity =
        (reduced ? 0.4 : 0.95) * (1 - Math.max(0, age / 0.22));
    }

    // Sample earlier positions along the same arc. Hot, chunky tongues
    // taper into streaks of charcoal smoke and tiny trailing sparks.
    if (age < 0.65) {
      for (let i = 0; i < 80; i++) {
        if (reduced && i % 3) continue;
        const u = (i / 80 + age * 1.35 + 2) % 1;
        const past = u * 0.52 - age / skyRules.fall;
        if (past < 0 || past > 1) continue;
        const a = i * 2.4;
        const ember = i % 4 === 1;
        const spread = ember ? 1.6 + u : 1.45 * (1 - u);
        const x = side * 20 * past + spread * Math.cos(a);
        const y = altitude(past) + 2.1 + spread * Math.sin(a);
        const z = -9 * past - 0.82;
        if (u > 0.64) {
          put(smoke, i % 2 ? 0x624b45 : 0x9b7662, x, y, z, 2.6 * (1 - u), a);
        } else {
          const size = (ember ? 0.17 : 1.22) * (1 - u);
          put(
            sparks,
            fire[3 - Math.floor(u * 5)],
            x,
            y,
            z,
            size,
            0.42 * side,
            size * 0.65,
            size * 0.8,
            0,
            side * 0.7,
          );
        }
      }
    }
    if (age >= 0) {
      // Scorched earth and a ragged raised lip. Leave the scar until the
      // dust settles, then shrink each clod into the grass separately.
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * 2 * Math.PI;
        const r = 1.61 + 0.28 * Math.sin(i * 83);
        const x = Math.sin(a),
          z = Math.cos(a) * 0.84;
        put(
          earth,
          0x311a17,
          x,
          0.012,
          z,
          0.68 * (1 - fade),
          a,
          0.045,
          r * 1.31 * (1 - fade),
          0,
          0,
        );
        const size =
          (0.26 + 0.24 * Math.sin(i * 17) ** 2) *
          (1 -
            T.MathUtils.smoothstep(
              fade,
              0,
              0.65 + 0.35 * Math.sin(i * 7) ** 2,
            ));
        if (size <= 0) continue;
        put(
          earth,
          soil[i % 4],
          x * r,
          0.02,
          z * r,
          size,
          a,
          size * 0.94,
          size * 1.22,
          i,
          0.4,
        );
      }
      if (age < 1.1) {
        for (let i = 0; i < 68; i++) {
          if (reduced && i % 4) continue;
          const a = i * 2.4;
          const u = age / (0.36 + 0.71 * Math.cos(i * 13) ** 2);
          if (u >= 1) continue;
          const r = 1.1 + (1.2 + 3.5 * Math.sin(i * 17) ** 2) * u;
          const hot = i % 3 === 0;
          const size = (hot ? 0.12 : 0.18 + (i % 5) * 0.048) * (1 - u ** 4);
          put(
            hot ? sparks : earth,
            hot ? fire[i % 4] : soil[i % 4],
            r * Math.cos(a),
            0.18 + 10 * age * (1 - u),
            r * Math.sin(a),
            size,
            a + age * 9,
          );
        }
      }
      if (age < 2.5) {
        for (let i = 0; i < 20; i++) {
          const u = (age - 0.06 * i) / 1.34;
          if (u < 0 || u >= 1) continue;
          const a = 2.4 * i;
          const r = 1.15 + u * (i < 6 ? 4.5 : 1.35);
          put(
            smoke,
            i < 6 ? 0xcb9266 : 0x79645b,
            r * Math.cos(a),
            0.17 + u * (i < 6 ? 0.55 : 2.65),
            r * Math.sin(a),
            (0.4 + 0.42 * Math.sin(u * Math.PI)) * (1 - u ** 3),
            a + u,
          );
        }
      }
    }
    let opacity = 1 - T.MathUtils.smoothstep(age, 0.2, 2.5);
    const t = (drop.breakAge ?? 0) - skyRules.rattle;
    if (t >= 0) {
      // Short mechanical pop. Keep the fragments low and close to the
      // machine so the player can keep aiming through the payout.
      glow.visible = t < 0.23;
      glow.position.set(-1.75 * Math.sin(tilt), 1.45, 0);
      glow.scale.setScalar(5.5 + 9 * t);
      glow.material.opacity =
        (reduced ? 0.22 : 0.9) * (1 - Math.min(1, t / 0.23));
      opacity = 1 - T.MathUtils.smoothstep(t, 0.15, 1.35);
      for (let i = 0; i < 60; i++) {
        if (reduced && i % 3) continue;
        const a = i * 2.4,
          x = Math.cos(a),
          z = Math.sin(a);
        const h = 0.28 + (2.4 * ((i * 13) % 31)) / 31;
        const r = 0.72 + t * (1.45 + 2.4 * Math.cos(i * 19) ** 2);
        const y = h + (1 + 3.3 * Math.sin(i * 11) ** 2) * t - 11 * t * t;
        const size =
          (0.25 + (i % 5) * 0.06) *
          (1 - T.MathUtils.smoothstep(t, 0.52, 0.85 + (i % 7) * 0.06));
        if (size > 0) {
          const d = Math.min(r, 2.4);
          put(
            earth,
            scrap[i % 5],
            x * d - h * Math.sin(tilt),
            Math.max(size * 0.3, y),
            z * d * 0.6,
            size,
            a + 8 * Math.min(t, 0.74),
            size * 0.6,
            size * 0.87,
          );
        }
        if (i < 16 && t < 1) {
          const height = 1.1 + (4.4 + (i % 5) * 1.16) * t - 12 * t * t;
          if (height > 0)
            put(
              coins,
              0xffdf83,
              x * (0.26 + t * 3.8),
              height,
              z * t * 1.5,
              0.29,
              a + t * 10,
              0.29,
              1,
              t * 4,
              a,
            );
        }
        if (i < 21) {
          const spread = 0.35 + t * 1.63;
          put(
            smoke,
            i % 2 ? 0xb08765 : 0x806454,
            x * spread,
            0.23 + h * Math.max(0, 0.72 - t) + t * 0.44,
            z * spread,
            0.38 + Math.sin(t * 2.1) * 0.55,
            a + t,
          );
        }
        if (t < 0.35) {
          const scale = 0.13 * (1 - t / 0.35);
          put(
            sparks,
            fire[i % 4],
            x * r,
            h + 1.1 * t,
            z * r * 0.68,
            scale,
            a,
            scale * 1.9,
          );
        }
      }
    }
    smoke.material.opacity = (reduced ? 0.16 : 0.42) * opacity;
    for (const batch of batches) {
      batch.visible = batch.count > 0;
      uploadInstances(batch);
    }
  };
}
