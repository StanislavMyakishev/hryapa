import * as T from "three";
import { barShot, barrelY, gunCut, hipX } from "./duel";
import { makeRevolver } from "../../player/weapon/revolver";
import { farmExit } from "../barn/departure";
import { bake, box, cyl, group, orb, ring } from "../../render/shapes";

const V = T.Vector3;
const { smoothstep, lerp } = T.MathUtils;
const wood = 0x844123,
  oak = 0xb7662c,
  panel = 0x51231a,
  gold = 0xe7a542;
const skin = 0xea995f,
  hair = 0x42201a,
  shirt = 0xffefd0,
  vest = 0x25313c,
  tie = 0xba211b;

const scale = 1.15;
const setback = 1.42;

// A narrow serving board rests on the top rail of the closed gate.
function counter(prop: T.Group) {
  const set = group(prop);
  const z = (setback - 0.166) / scale;
  const top = 1.91 / scale;
  box(set, oak, 0, top - 0.05, z, 3.54, 0.1, 0.51);
  box(set, panel, 0, top - 0.116, z + 0.112, 3.48, 0.065, 0.09);
  cyl(set, gold, 0, top - 0.085, z + 0.254, 0.021, 3.52).rotation.z =
    Math.PI / 2;
  for (const [x, h, c] of [
    [-1.42, 0.49, 0x236651],
    [-1.11, 0.34, 0x763614],
  ]) {
    cyl(set, c, x, top + h / 2, z, 0.138, h);
    orb(set, c, x, top + h, z, 0.138, 0.081, 0.138);
    cyl(set, c, x, top + h + 0.113, z, 0.063, 0.24);
    cyl(set, gold, x, top + h + 0.23, z, 0.07, 0.07);
    cyl(set, shirt, x, top + h * 0.48, z, 0.14, 0.178);
    cyl(set, panel, x, top + h * 0.46, z, 0.142, 0.037);
  }
  cyl(set, wood, 1.3, top + 0.19, z, 0.176, 0.38);
  for (const y of [0.05, 0.33]) cyl(set, gold, 1.3, top + y, z, 0.18, 0.036);
  ring(set, oak, 1.49, top + 0.19, z, 0.096, 0.029);
  bake(set);
}

function barkeep(prop: T.Group) {
  const jacket = group(prop);
  box(jacket, vest, 0, 1.76, 0, 1.07, 1.36, 0.63);
  box(jacket, shirt, 0, 2.14, 0.32, 0.49, 0.59, 0.08);
  cyl(jacket, skin, 0, 2.53, 0, 0.24, 0.31);
  for (const s of [-1, 1]) {
    box(jacket, 0x332220, s * 0.247, 0.6, 0, 0.406, 1.2, 0.53);
    box(jacket, 0x281b12, s * 0.247, 0.09, 0.079, 0.423, 0.18, 0.68);
    box(jacket, vest, 0.299 * s, 2.04, 0.39, 0.29, 0.86, 0.06).rotation.z =
      -s * 0.39;
    box(jacket, shirt, 0.196 * s, 2.39, 0.416, 0.23, 0.26, 0.061).rotation.z =
      -s * 0.63;
    box(jacket, tie, 0.114 * s, 2.328, 0.488, 0.19, 0.139, 0.084).rotation.z =
      s * 0.16;
    orb(jacket, shirt, 0.557 * s, 2.19, 0, 0.203, 0.244, 0.25);
  }
  box(jacket, 0x7f191b, 0, 2.33, 0.52, 0.094, 0.1, 0.09);
  for (let i = 0; i < 3; i++)
    orb(jacket, gold, 0, 1.87 - i * 0.19, 0.37, 0.036);
  bake(jacket);

  const head = group(prop, 0, 2.6, 0.044);
  box(head, skin, 0, 0.396, 0, 0.855, 0.888, 0.73);
  box(head, skin, 0, 0.027, 0.059, 0.663, 0.194, 0.677);
  box(head, hair, 0, 0.636, -0.248, 0.904, 0.58, 0.395);
  box(head, hair, 0, 0.881, 0.009, 0.955, 0.194, 0.824);
  box(head, 0x67331e, -0.105, 0.971, 0.139, 0.74, 0.15, 0.65).rotation.z = 0.08;
  box(head, 0xd66e47, 0, 0.327, 0.434, 0.19, 0.197, 0.229);
  box(head, 0x553229, 0, 0.088, 0.405, 0.29, 0.041, 0.039);
  const eyes = group(prop);
  for (const s of [-1, 1]) {
    box(head, skin, s * 0.451, 0.371, 0, 0.126, 0.22, 0.186);
    box(head, hair, s * 0.397, 0.651, 0, 0.133, 0.443, 0.7);
    box(head, shirt, s * 0.182, 0.463, 0.371, 0.181, 0.105, 0.04);
    box(eyes, hair, s * 0.18, 0.461, 0.403, 0.063, 0.095, 0.025);
    box(head, hair, s * 0.189, 0.603, 0.394, 0.245, 0.072, 0.061).rotation.z =
      s * 0.17;
    orb(head, hair, s * 0.135, 0.203, 0.445, 0.203, 0.089, 0.092).rotation.z =
      -s * 0.19;
    orb(head, hair, s * 0.311, 0.2, 0.447, 0.088, 0.04, 0.049).rotation.z =
      s * 0.69;
  }
  bake(head);
  bake(eyes);
  head.add(eyes);
  return { head, eyes };
}

function glassware(prop: T.Group, target: T.Vector3) {
  const hold = group(prop);
  const glass = group(hold);
  glass.name = "Tumbler";
  const crystal = 0xc9f8ff;
  for (const y of [-0.23, 0.23])
    ring(glass, crystal, 0, y, 0, y > 0 ? 0.193 : 0.151, 0.014).rotation.x =
      Math.PI / 2;
  cyl(glass, 0xaedce5, 0, -0.209, 0, 0.156, 0.036);
  for (let i = 0; i < 9; i++) {
    const a = (2 * i * Math.PI) / 9;
    box(
      glass,
      crystal,
      0.155 * Math.sin(a),
      -0.166,
      0.155 * Math.cos(a),
      0.018,
      0.068,
      0.018,
    );
  }
  bake(glass, new T.MeshBasicMaterial({ vertexColors: true }));
  const shell = new T.Mesh(
    new T.CylinderGeometry(0.194, 0.153, 0.46, 24, 1, true),
    new T.MeshPhongMaterial({
      color: 0x8be4ff,
      specular: 0xffffff,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  glass.add(shell);
  const shine = group(glass);
  box(shine, 0xfff9d1, 0, 0.068, 0.189, 0.026, 0.228, 0.009).rotation.x = 0.089;
  box(shine, 0xffffff, 0.046, 0.118, 0.181, 0.013, 0.105, 0.009).rotation.x =
    0.089;
  bake(shine, new T.MeshBasicMaterial({ vertexColors: true }));
  const rag = group(hold);
  orb(rag, shirt, 0, 0.193, 0, 0.16, 0.217, 0.177);
  box(rag, shirt, -0.134, 0.292, 0.012, 0.345, 0.202, 0.331).rotation.z = 0.21;
  for (let i = 0; i < 4; i++) {
    const z = 0.167 - 0.098 * i;
    const y = 0.058 + 0.042 * Math.sin(i * 2);
    box(rag, shirt, -0.298, y, z, 0.114, 0.553, 0.116).rotation.z = -0.16;
    box(rag, 0x43707e, -0.338, y - 0.191, z, 0.126, 0.039, 0.12).rotation.z =
      -0.16;
  }
  bake(rag);
  const up = new V(0, 1, 0);
  function arm(s: number, parent: T.Group, x: number, y: number) {
    const upper = group(prop);
    cyl(upper, shirt, 0, 0, 0, 0.16, 1.07);
    cyl(upper, tie, 0, -0.066, 0, 0.166, 0.117);
    cyl(upper, shirt, 0, 0.37, 0, 0.191, 0.24);
    bake(upper);
    const lower = group(prop);
    cyl(lower, skin, 0, 0, 0, 0.124, 1.07);
    orb(lower, skin, 0, -0.49, 0, 0.129, 0.19, 0.129);
    bake(lower);
    const hand = group(parent, x, y, 0.01);
    orb(hand, skin, 0, 0, 0, 0.147, 0.122, 0.16);
    for (let i = 0; i < 3; i++)
      orb(
        hand,
        skin,
        -s * 0.104,
        0.074 - i * 0.064,
        0.106,
        0.114,
        0.042,
        0.065,
      );
    orb(hand, skin, -s * 0.134, 0.103, -0.021, 0.106, 0.063, 0.078);
    bake(hand);
    const shoulder = new V(s * 0.56, 2.19, 0);
    function link(bone: T.Group, start: T.Vector3, end: T.Vector3) {
      bone.position.lerpVectors(start, end, 0.5);
      bone.scale.y = start.distanceTo(end);
      bone.quaternion.setFromUnitVectors(
        up,
        end.clone().sub(start).normalize(),
      );
    }
    const rest = hand.position.clone();
    return (reach = 0, to = rest) => {
      hand.position.copy(rest);
      if (reach)
        hand.position.lerp(
          parent.worldToLocal(prop.localToWorld(to.clone())),
          reach,
        );
      const wrist = prop.worldToLocal(hand.getWorldPosition(new V()));
      const elbow = new V(s * 0.796, 1.66 + 0.16 * (wrist.y - 1.8), 0.456);
      link(upper, shoulder, elbow);
      link(lower, elbow, wrist);
    };
  }
  const steady = arm(1, hold, 0.201, -0.16);
  const polish = arm(-1, rag, -0.35, 0.245);
  const grip = group(prop);
  grip.name = "Barkeep's revolver";
  const { pistol, yoke } = makeRevolver(grip);
  yoke.visible = false;
  pistol.scale.setScalar(1.75);
  pistol.position.set(0, 0.245, -0.1015);
  const flare = group(grip, 0, 0.26, -0.78);
  const flash = new T.MeshBasicMaterial({ color: 0xffe6a3 });
  for (let i = 0; i < 8; i++) {
    const ray = new T.Mesh(new T.ConeGeometry(0.12, 0.72, 5), flash);
    ray.rotation.z = (Math.PI * i) / 4;
    flare.add(ray);
  }
  return (t: number, look: number, ending = false, outro = 0) => {
    const rub = ending
      ? Math.min(t, 2.25) * 10 + 10 * Math.max(0, outro - gunCut - 1.42)
      : t * 10 * (1 - smoothstep(t, 1.39, 1.91)) +
        16 * smoothstep(t, 1.39, 1.91);
    const stow = outro - gunCut;
    const reach = ending
      ? smoothstep(t, 2.52, 3.04) * (1 - smoothstep(stow, 0.87, 1.43))
      : 0;
    const draw = smoothstep(t, 3.1, 3.89) * (1 - smoothstep(stow, 0.25, 0.84));
    const sinceShot = t - barShot + outro;
    const kick =
      sinceShot > 0
        ? Math.sin(Math.PI * Math.min(1, sinceShot / 0.43)) *
          Math.exp(-5 * sinceShot)
        : 0;
    grip.visible = ending && t >= 3 && stow < 0.89;
    flare.visible = sinceShot >= 0 && sinceShot < 0.18;
    flare.scale.setScalar(Math.max(0, 1 - sinceShot / 0.18));
    grip.position.set(
      -0.67 - 0.21 * draw,
      lerp(1.34, 2.28, draw) + 0.13 * kick,
      lerp(0.28, 1.14, draw) - 0.25 * kick,
    );
    const aim = target.clone().sub(grip.position);
    grip.rotation.set(
      -1.16 * (1 - draw) +
        0.64 * kick +
        draw * Math.atan2(aim.y - 0.26, Math.hypot(aim.x, aim.z)),
      Math.atan2(-aim.x, -aim.z),
      0,
      "YXZ",
    );
    hold.position.set(
      0.03 + 0.043 * Math.sin(rub),
      2.099 + 0.045 * Math.cos(rub) - 0.032 * look,
      0.919,
    );
    hold.position.x += 0.31 * reach;
    hold.rotation.z = 0.31 + 0.089 * Math.cos(rub);
    glass.rotation.y = 0.85 * Math.sin(rub);
    rag.rotation.y = -0.29 * Math.sin(rub);
    rag.position.y = 0.044 * Math.sin(rub);
    steady();
    polish(reach, grip.position);
  };
}

// Behind the right leaf, facing the same yard as the two shooters.
export function saloon(stage: T.Group) {
  const prop = group(
    stage,
    farmExit.x + farmExit.halfWidth / 2,
    0,
    farmExit.z + setback - stage.position.z,
  );
  prop.rotation.y = Math.PI;
  prop.scale.setScalar(scale);
  prop.name = "Duel saloon";
  counter(prop);
  const { head, eyes } = barkeep(prop);
  const wipe = glassware(
    prop,
    prop.worldToLocal(new V(hipX - 0.95, barrelY, stage.position.z)),
  );
  function ending(
    cam: T.PerspectiveCamera,
    t: number,
    outro: number,
    reduced: boolean,
  ) {
    const pan = reduced ? Number(t > 1.2) : smoothstep(t, 0.48, 1.86);
    const sigh = smoothstep(t, 1.86, 2.3) * (1 - smoothstep(t, 2.35, 2.99));
    head.rotation.set(0.24 + 0.18 * sigh, -0.07, 0.035);
    eyes.position.set(0, 0.39 * sigh, 0);
    eyes.scale.y = 1 - 0.85 * sigh;
    wipe(t, sigh, true, outro);
    if (!pan) return;
    const start = cam.quaternion.clone();
    const slide = reduced ? 1 : smoothstep(t, 1.6, barShot);
    cam.position.lerp(
      prop.localToWorld(
        new V(lerp(1.9, 1.26, slide), 2.18, lerp(6.32, 5.25, slide)),
      ),
      pan,
    );
    cam.lookAt(prop.localToWorld(new V(-0.23, 2.36, 0.57)));
    cam.quaternion.slerp(start, 1 - pan);
    cam.fov = lerp(cam.fov, 38, pan);
  }
  function shot(cam: T.PerspectiveCamera, t: number) {
    const look = smoothstep(t, 1.39, 1.86);
    const push = smoothstep(t, 0, 2.6);
    head.rotation.set(
      0.28 * (1 - look),
      -0.068 - 0.48 * look,
      0.054 * (1 - look),
    );
    eyes.position.x = -0.035 * smoothstep(t, 1.26, 1.44);
    eyes.position.y = 0.055 * look;
    eyes.scale.y = 1 - 0.12 * look;
    wipe(t, look);
    cam.fov = lerp(39, 35, push);
    cam.position.copy(
      prop.localToWorld(
        new V(
          lerp(2.12, 0.23, push),
          lerp(1.81, 2.38, push),
          lerp(10.64, 5.46, push),
        ),
      ),
    );
    cam.lookAt(
      prop.localToWorld(
        new V(lerp(0.57, -0.03, push), lerp(2.88, 2.42, push), 0.4),
      ),
    );
  }
  return { prop, shot, ending };
}
