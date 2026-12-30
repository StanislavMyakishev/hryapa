import * as T from "three";
import { gunBounce, gunCut, gunLanding, splitTime } from "./duel";
import type { Pt } from "../yard";

const { clamp, lerp, smoothstep } = T.MathUtils;

// Separate from the cutscene group so the same gun can stay in the yard.
export function gunDrop(scene: T.Scene, held: T.Group) {
  const gun = held.clone();
  gun.name = "Dropped revolver";
  gun.children
    .filter((part) => !part.visible)
    .forEach((part) => part.removeFromParent());
  const rest = new T.Box3().setFromObject(gun, true).max.x + 0.008;
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 24),
    new T.MeshBasicMaterial({
      color: 0x170e09,
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.set(-Math.PI / 2, 0, 0.24);
  scene.add(gun, shadow);
  function pose(x: number, y: number, z: number, u: number, rock: number) {
    gun.position.set(x, y, z);
    gun.rotation.set(
      -2 * Math.PI * u + 0.09 * rock,
      Math.PI / 2 + 0.24 * u,
      (-Math.PI / 2) * smoothstep(u, 0.42, 1) - 0.095 * rock,
      "YXZ",
    );
    shadow.position.set(x - 0.25, 0.016, z + 0.22);
    shadow.material.opacity = 0.52 / (1 + y);
    shadow.scale.set(0.9 + y * 0.13, 0.38 + y * 0.09, 1);
  }
  function park(at?: Pt) {
    gun.visible = shadow.visible = !!at;
    if (at) pose(at.x, rest, at.z, 1, 0);
  }
  function draw(cam: T.PerspectiveCamera, time: number, reduced: boolean) {
    gun.visible = shadow.visible = time >= splitTime;
    if (!gun.visible) return;
    const origin = held.getWorldPosition(new T.Vector3());
    const u = clamp((time - splitTime) / (gunLanding - splitTime), 0, 1);
    const bounce = clamp((time - gunLanding) / gunBounce, 0, 1);
    const x = origin.x - 2.42 * u;
    const z = origin.z + 1.6 * u;
    const y = lerp(origin.y, rest, u) + 6.2 * u * (1 - u);
    pose(
      x - 0.26 * (2 - bounce) * bounce,
      y + 0.72 * bounce * (1 - bounce),
      z + 0.07 * bounce,
      u,
      Math.sin(Math.PI * bounce),
    );
    if (time < gunCut) return;
    if (reduced) {
      cam.position.set(origin.x - 3.4, 2.6, origin.z + 7.4);
      cam.lookAt(origin.x - 2.3, 1.86, origin.z + 1.36);
      cam.fov = 49;
    } else {
      const settle = smoothstep(time, gunCut + 0.27, gunLanding + 0.65);
      cam.position.set(
        x - 0.6,
        y + lerp(0.18, 2.58, settle),
        z + lerp(3.62, 1.66, settle),
      );
      cam.lookAt(x - 0.12 - 0.42 * settle, y + 0.19, z + 0.27 * settle);
      cam.fov = lerp(44, 37, settle);
    }
  }
  return { draw, park };
}
