import * as T from "three";
import type { pig } from "../art";
import { copyTriggerHand } from "../../player/classic-hands";
import { fallTime, gunTime, type Defeat } from "./defeat";
import { makeRevolver, showRounds } from "../../player/weapon/revolver";
import { neutral } from "./roll";
import { group } from "../../render/shapes";
import { headDetail } from "../../render/retro";

const { smoothstep, lerp, clamp } = T.MathUtils;
const lane = 22;
type Actor = ReturnType<typeof pig>;

// A low insert in the open lane keeps the lens clear of the barn and fences.
// The wrist and weapon follow the same arc until the impact opens the grip.
export function defeatView(scene: T.Scene) {
  const stage = group(scene, 0, 0, lane);
  stage.name = "Last look";
  const arm = group(stage);
  arm.name = "Fallen hand";
  const hand = copyTriggerHand(arm);
  const { pistol, yoke, cartridges } = makeRevolver(stage);
  pistol.name = "Fallen six-shooter";
  yoke.visible = false;
  arm.scale.setScalar(1.65);
  pistol.scale.copy(arm.scale);
  const disc = new T.CircleGeometry(1, 24);
  const shade = new T.MeshBasicMaterial({
    color: 0x231607,
    transparent: true,
    opacity: 0.43,
    depthWrite: false,
  });
  function shadow(w: number, h: number) {
    const oval = new T.Mesh(disc, shade);
    stage.add(oval);
    oval.rotation.x = -Math.PI / 2;
    oval.scale.set(w, h, 1);
    return oval;
  }
  const hoofShadows = [0, 1, 2].map(() => shadow(1.6, 2.4));
  const armShade = shadow(0.64, 0.22),
    gunShade = shadow(0.43, 0.16);
  const dust = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshStandardMaterial({ color: 0x905330 }),
    24,
  );
  const chip = new T.Object3D();
  dust.frustumCulled = false;
  stage.add(dust);

  function draw(
    d: Defeat,
    cam: T.PerspectiveCamera,
    actors: Actor[],
    ammo: number,
    reduced: boolean,
  ) {
    const t = d.time;
    const fall = clamp(t / fallTime, 0, 1);
    const drop = fall * fall;
    const settle = smoothstep(t, 0.22, fallTime);
    const bounce = Math.max(
      0,
      Math.sin(Math.PI * clamp((t - fallTime) / 0.28, 0, 1)),
    );
    arm.position.set(
      lerp(0.31, 0.21, settle),
      lerp(1.47, 0.225, drop) + 0.085 * bounce,
      lerp(-1.04, -1.34, settle),
    );
    arm.rotation.set(
      0.035 * (1 - settle),
      lerp(0.32, 0.38, settle),
      0.89 * settle + 0.05 * bounce,
      "YXZ",
    );
    hand?.pose(0, 1 - smoothstep(t, 0.3, fallTime));
    armShade.visible = t >= fallTime - 0.18;
    armShade.position.set(0.66, 0.023, -1.4);
    pistol.visible = d.armed;
    gunShade.visible = d.armed && t >= fallTime;
    if (d.armed) {
      showRounds(cartridges, ammo);
      const air = clamp((t - fallTime) / (gunTime - fallTime), 0, 1);
      const slide = smoothstep(t, fallTime, gunTime + 0.47);
      const rebound = Math.sin(Math.PI * clamp((t - gunTime) / 0.21, 0, 1));
      pistol.position.copy(arm.position);
      pistol.rotation.copy(arm.rotation);
      if (t >= fallTime) {
        pistol.position.set(
          0.21 - 0.83 * slide,
          lerp(0.225, 0.074, air) + 0.38 * air * (1 - air) + 0.053 * rebound,
          -1.34 - 0.24 * slide,
        );
        pistol.rotation.set(
          0,
          0.38 + 1.35 * slide,
          lerp(0.89, 1.57, air) +
            0.18 * Math.sin(Math.PI * air) +
            0.1 * rebound,
          "YXZ",
        );
      }
      gunShade.position.set(pistol.position.x - 0.06, 0.02, pistol.position.z);
    }
    const age = t - fallTime;
    dust.visible = !reduced && age >= 0 && age < 0.55;
    if (dust.visible) {
      for (let i = 0; i < dust.count; i++) {
        const a = i * 2.4;
        const u = Math.min(1, age / (0.22 + 0.04 * (i % 9)));
        const r = u * (0.48 + 0.09 * (i % 7));
        chip.position.set(
          0.2 + Math.cos(a) * r,
          0.04 + (0.5 + 0.09 * (i % 6)) * u * (1 - u),
          -1.34 + Math.sin(a) * r * 0.56,
        );
        chip.scale.setScalar(0.047 * (1 - u));
        chip.rotation.set(i, u * 8, a);
        chip.updateMatrix();
        dust.setMatrixAt(i, chip.matrix);
      }
      dust.instanceMatrix.needsUpdate = true;
    }
    const lift = smoothstep(t, 1.28, 2.82);
    const sniff = smoothstep(t, 3.01, 3.68);
    cam.fov = reduced ? 59 : 55 + 7 * settle;
    cam.position.set(
      0,
      reduced ? 0.48 : lerp(1.68, 0.37, drop) + 0.054 * bounce,
      lane + 0.32,
    );
    cam.lookAt(
      -0.02,
      reduced ? 0.74 : lerp(1.39, 0.11, settle) + 0.86 * lift,
      lane - 1.45,
    );
    if (!reduced) cam.rotateZ(0.13 * settle - 0.07 * lift);
    cam.updateProjectionMatrix();

    actors.forEach(({ root, head, rig, pivot, rear, wound, mesh }, i) => {
      const index = d.cast.indexOf(i);
      root.visible = hoofShadows[i].visible = index >= 0;
      if (index < 0) return;
      const side = [0, -1, 1][index];
      const wait = index * 0.16;
      const walk = smoothstep(t, 0.42 + wait, 3.05 + wait);
      const peer = smoothstep(t, 2.43 + wait, 3.2 + wait);
      const look = sniff * (1 - smoothstep(t, 3.81, 4.24));
      const nod = side ? 0.12 * Math.sin(6 * t) : look * 0.32;
      const pace = 8.6 * walk;
      const stride = pace / 0.65;
      const x = side * lerp(5.1, 3.7, walk),
        z = -14.62 + pace - (side ? 1.46 : 0);
      root.position.set(x, 0, lane + z);
      root.scale.setScalar(0.65);
      root.rotation.y = -side * 0.34;
      pivot.rotation.set(0, 0, 0);
      pivot.position.set(0, 3.37, 0);
      rear.visible = wound.visible = false;
      rig.animate(stride, 0, 0, false, t, neutral, 0, 0);
      headDetail(mesh.geometry, 0);
      head.position.set(
        0,
        -peer * (0.35 + nod) + 0.05 * Math.sin(4 * t + i),
        2.25 + (side ? 0 : look * 0.71),
      );
      head.rotation.set(
        0.12 + peer * (0.34 + nod),
        side * 0.13,
        peer * (side * 0.28 + 0.12 * Math.sin(t * 5 + i)),
      );
      const face = mesh.morphTargetInfluences!;
      face[0] =
        smoothstep(t, 3.65 + wait, 3.76 + wait) *
        (1 - smoothstep(t, 3.8 + wait, 3.94 + wait));
      face[1] = 0.58 + 0.18 * Math.sin(t * 6 + i) - look * 0.33;
      face[2] = 0.1 + 0.52 * look;
      mesh.material.emissive.setHex(0);
      hoofShadows[i].position.set(x, 0.025, z);
    });
  }
  return { stage, draw };
}
