import * as T from "three";
import { group, bake, cyl, box } from "../render/shapes";
import { windup, followThrough, recovery } from "./brawl";

const smooth = T.MathUtils.smoothstep;
const up = new T.Vector3(0, 1, 0);
// The bat and glove use the same wrist target in the rider's local frame.
// Positive X is travel, positive Z is the rider's right.
export function makeClub(rig: T.Group) {
  const bat = group(rig);
  bat.name = "Club";
  cyl(bat, 0x542a17, 0, -0.238, 0, 0.087, 0.07);
  cyl(bat, 0xd18a48, 0, 0.85, 0, 0.063, 2.1);
  cyl(bat, 0x2d1f24, 0, 0.04, 0, 0.071, 0.51);
  for (let i = 0; i < 5; i++)
    cyl(bat, 0x775548, 0, -0.176 + 0.104 * i, 0, 0.074, 0.028);
  cyl(bat, 0xb94721, 0, 0.31, 0, 0.082, 0.084);
  const wood = group(bat);
  cyl(wood, 0xd9944c, 0, 1.24, 0, 0.093, 1.08);
  cyl(wood, 0xf5bd77, 0, 1.52, 0, 0.102, 0.86);
  for (let i = 0; i < 7; i++) {
    const a = (2 * Math.PI * i) / 7;
    const streak = box(
      wood,
      i % 2 ? 0x965127 : 0xb26d33,
      Math.cos(a) * 0.098,
      1.34 + 0.09 * Math.sin(i),
      Math.sin(a) * 0.098,
      0.009,
      0.38 + 0.35 * Math.abs(Math.cos(i)),
      0.019,
    );
    streak.rotation.y = -a;
  }
  for (const y of [1.71, 1.84]) cyl(wood, 0x38252a, 0, y, 0, 0.108, 0.063);
  cyl(wood, 0xc57836, 0, 1.955, 0, 0.087, 0.032);
  bake(bat);

  const wrist = new T.Vector3(),
    direction = new T.Vector3(),
    end = new T.Vector3();
  // A short, tapered arc follows the tip through the fast part of the swing.
  const segments = 9;
  const ribbon = new T.BufferGeometry();
  const vertices = new T.BufferAttribute(
    new Float32Array(6 * (segments + 1)),
    3,
  );
  vertices.setUsage(T.DynamicDrawUsage);
  ribbon.setAttribute("position", vertices);
  const ix: number[] = [];
  for (let j = 0; j < segments * 2; j += 2)
    ix.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
  ribbon.setIndex(ix);
  const streak = new T.Mesh(
    ribbon,
    new T.MeshBasicMaterial({
      color: 0xffdc91,
      transparent: true,
      opacity: 0.43,
      side: T.DoubleSide,
      depthWrite: false,
      forceSinglePass: true,
    }),
  );
  streak.frustumCulled = false;
  rig.add(streak);
  function pose(t: number, lean: number) {
    const contact = smooth(t, 0.129, 0.232) * (1 - smooth(t, 0.255, 0.36));
    const lift = smooth(t, 0, windup);
    const sweep = smooth(t, windup, followThrough);
    const reset = smooth(t, followThrough, recovery);
    const motion = lift * (1 - reset);
    const arc = 0.46 + 2.1 * sweep;
    wrist.set(
      -0.28 + motion * (0.86 - 1.5 * sweep),
      2.16 + motion * (0.89 - 0.99 * sweep) + contact * lean * 1.1,
      1.33 + motion * (0.35 * Math.sin(arc) - 0.23 * Math.cos(2.6 * sweep)),
    );
    const yaw = 0.19 + 1.63 * sweep + 0.58 * smooth(t, 0.235, 0.34);
    const angle =
      (1 - motion) * 0.91 +
      motion *
        (1.15 * (1 - smooth(t, windup, windup + 0.083)) + 0.36 - 0.38 * sweep) +
      contact * (0.223 + lean * 1.37);
    const a = 1.84 + motion * (yaw - 1.84);
    direction.set(
      Math.cos(a) * Math.cos(angle),
      Math.sin(angle),
      Math.sin(a) * Math.cos(angle),
    );
  }
  return (
    t: number,
    lean: number,
    hand: (target: T.Vector3) => T.Vector3,
    motion: number,
  ) => {
    pose(t, lean);
    bat.position.copy(hand(wrist));
    bat.quaternion.setFromUnitVectors(up, direction);
    streak.visible =
      motion > 0 && t > windup + 0.025 && t < followThrough + 0.055;
    if (!streak.visible) return;
    for (let i = 0; i <= segments; i++) {
      const f = i / segments;
      pose(Math.max(windup + 0.025, t - f * 0.067), lean);
      for (let j = 0; j < 2; j++) {
        end.copy(wrist).addScaledVector(direction, 1.79 - (1 - f) * 0.32 * j);
        vertices.setXYZ(i * 2 + j, end.x, end.y, end.z);
      }
    }
    vertices.needsUpdate = true;
    streak.material.opacity =
      0.52 * (1 - smooth(t, followThrough, followThrough + 0.055));
  };
}
