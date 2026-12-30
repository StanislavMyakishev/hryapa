import * as T from "three";
import type { pig } from "./art";
import {
  barStart,
  barrelY,
  farmerX,
  gripX,
  hipX,
  hogScale,
  hogThrow,
  pigPose,
  playerScale,
  regrip,
  size,
  craneStart,
  drawTime,
  glareTime,
  hogInsert,
  lookUp,
  noon,
  splitTime,
  tumbleStart,
  type Duel,
} from "./duel";
import { copyTriggerHand } from "./classic-hands";
import { tumbleweed } from "./tumbleweed";
import { saloon } from "./saloon";
import { barnClock } from "./barn-clock";
import { barnRun } from "./duel-run";
import { gunDrop } from "./gun-drop";
import { barn } from "./yard";
import { duelImpact } from "./duel-impact";
import { makeRevolver } from "./revolver";
import { rollPose } from "./roll";
import { bake, box, cyl, group, orb } from "./shapes";

const { smoothstep, lerp } = T.MathUtils;
const V = T.Vector3;
const lane = 16;
const red = 0xb4251e,
  denim = 0x184477,
  boots = 0x382122,
  skin = 0xe8995b;
const right = new V(1, 0, 0),
  up = new V(0, 1, 0);

// The shot is staged in the open south lane of the farm. Keep the two
// combat positions untouched so fences and the barn never clip the lens.
function farmer(stage: T.Group, pistol: T.Group) {
  const waist = group(stage, farmerX, 1.4);
  waist.name = "Duel farmer";
  const shirt = group(waist);
  box(shirt, red, 0, 0.54, 0, 0.57, 1.04, 0.82);
  box(shirt, denim, 0, 0.12, 0, 0.65, 0.45, 0.85);
  box(shirt, boots, 0, 0.25, 0, 0.68, 0.14, 0.88);
  box(shirt, 0xffc54d, 0.36, 0.25, 0, 0.05, 0.18, 0.25);
  for (const s of [-1, 1]) {
    box(shirt, denim, 0, 0.7, s * 0.23, 0.61, 0.85, 0.12);
    box(shirt, 0xffd26b, 0.32, 0.7, s * 0.23, 0.05, 0.07, 0.07);
  }
  box(shirt, denim, 0.3, 0.49, 0, 0.05, 0.36, 0.55);
  bake(shirt);
  const head = group(waist, 0, 1.14);
  box(head, skin, 0, 0.28, 0, 0.62, 0.71, 0.63);
  box(head, 0x542514, -0.23, 0.38, 0, 0.25, 0.56, 0.67);
  box(head, 0x632811, 0.07, 0.02, 0, 0.56, 0.25, 0.66);
  for (const s of [-1, 1]) {
    box(head, skin, -0.02, 0.29, s * 0.32, 0.13, 0.18, 0.12);
    box(head, 0x331612, 0.3, 0.32, s * 0.17, 0.09, 0.1, 0.08);
    box(head, 0x562014, 0.31, 0.43, s * 0.16, 0.12, 0.066, 0.25).rotation.x =
      -s * 0.24;
  }
  box(head, 0xe27545, 0.37, 0.21, 0, 0.21, 0.18, 0.21);
  box(head, 0x381712, 0.36, 0.1, 0, 0.13, 0.12, 0.65);
  const hat = group(head, 0, 0.59);
  hat.rotation.z = -0.08;
  cyl(hat, 0x985121, 0, -0.04, 0, 0.69, 0.085);
  cyl(hat, 0xffbb4e, 0, 0, 0, 0.71, 0.05);
  cyl(hat, 0xe69d36, 0, 0.14, 0, 0.436, 0.32);
  cyl(hat, 0x7d2314, 0, 0.075, 0, 0.45, 0.12);
  bake(head);
  const legs = [-1, 1].map((s) => {
    const foot = group(stage, farmerX + 0.42 * s, 0, 0.24 * s);
    box(foot, boots, 0.13, 0.14, 0, 0.67, 0.26, 0.37);
    box(foot, 0x1e1415, 0.13, 0.045, 0, 0.68, 0.09, 0.38);
    box(foot, boots, 0, 0.31, 0, 0.37, 0.31, 0.35);
    bake(foot);
    return {
      foot,
      s,
      calf: limb(stage, denim, 0.32),
      thigh: limb(stage, denim, 0.4),
    };
  });
  const arms = [-1, 1].map((s) => ({
    s,
    sleeve: limb(stage, red, 0.31),
    forearm: s < 0 ? limb(stage, skin, 0.22) : undefined,
    hand: s < 0 ? limb(stage, skin, 0.26) : undefined,
  }));
  function limb(parent: T.Group, color: number, w: number) {
    const part = group(parent);
    box(part, color, 0, 0, 0, w, 1, w);
    bake(part);
    return (a: T.Vector3, b: T.Vector3) => {
      part.position.lerpVectors(a, b, 0.5);
      part.scale.y = a.distanceTo(b) + 0.085;
      part.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    };
  }
  return (lean: number, flinch: number, glance: number) => {
    waist.rotation.z = lean * 1.52 + flinch * 0.21;
    waist.position.y = 1.44 - lean * 0.56;
    head.rotation.z = -lean * 0.61 - 0.36 * glance + 0.1 * flinch;
    for (const { foot, s, calf, thigh } of legs) {
      const ankle = foot.position.clone().setY(0.31);
      const hip = waist.position.clone().setZ(s * 0.21);
      const knee = hip.clone().lerp(ankle, 0.5);
      knee.x += Math.sqrt(
        Math.max(0, 0.64 ** 2 - hip.distanceToSquared(ankle) / 4),
      );
      calf(ankle, knee);
      thigh(knee, hip);
    }
    for (const { s, sleeve, forearm, hand } of arms) {
      const shoulder = new V(
        -0.88 * Math.sin(waist.rotation.z),
        0.88 * Math.cos(waist.rotation.z),
        0.48 * s,
      ).add(waist.position);
      if (s > 0) {
        // WristR includes the entire plaid forearm. Join the upper arm
        // to its elbow in gun space so the hand stays on the grip.
        const elbow = pistol
          .localToWorld(new V(0.45, -0.48, 0.46))
          .sub(stage.getWorldPosition(new V()));
        sleeve(shoulder, elbow);
        continue;
      }
      const fist = shoulder
        .clone()
        .add(new V(-0.28 - lean * 0.3, -0.9 + lean * 0.36, -0.16));
      const elbow = shoulder.clone().lerp(fist, 0.49);
      elbow.y -= 0.23;
      elbow.x -= 0.33;
      sleeve(shoulder, elbow);
      forearm?.(elbow, fist);
      hand?.(
        fist.clone().add(new V(0, -0.11, 0)),
        fist.clone().add(new V(0, 0.11, 0)),
      );
    }
  };
}

function gripPoint(lean: number, draw = 1) {
  return new V(
    gripX(lean, draw),
    lerp(1.42, barrelY - 0.151 * playerScale, draw),
    0.49,
  );
}
// The grip sits 14 cm below and 5.8 cm behind the cylinder before scaling.
// Both barrels share a horizontal firing line, including during a dodge.
function muzzle(enemy: boolean, grip: T.Vector3) {
  const scale = enemy ? hogScale : playerScale;
  const direction = new V(enemy ? -1 : 1, 0, 0);
  const tip = grip.clone().addScaledVector(direction, 0.416 * scale);
  tip.y = barrelY;
  return { tip, direction };
}

function gun(stage: T.Group, enemy: boolean) {
  const mount = group(stage);
  const { pistol, cylinder, yoke, trigger } = makeRevolver(mount);
  yoke.visible = false;
  const wrist = group(mount);
  const hand = enemy ? undefined : copyTriggerHand(wrist);
  const flying = pistol.clone();
  flying.name = enemy ? "Flying hog gun" : "Flying farmer gun";
  stage.add(flying);
  pistol.name = enemy ? "Hog six-shooter" : "Farmer six-shooter";
  const scale = enemy ? hogScale : playerScale;
  pistol.scale.setScalar(scale);
  wrist.scale.setScalar(scale);
  flying.scale.setScalar(scale);
  const flash = group(stage);
  const fire = new T.MeshBasicMaterial({ color: 0xffedac });
  for (let i = 0; i < 9; i++) {
    const ray = new T.Mesh(new T.ConeGeometry(0.1, i ? 0.84 : 1.42, 5), fire);
    ray.rotation.z = i ? 0.72 : -Math.PI / 2;
    const ring = group(flash);
    ring.rotation.x = (i * Math.PI) / 4;
    ring.add(ray);
  }
  function pose(
    grip: T.Vector3,
    age: number,
    lower: number,
    reduced: boolean,
    hp = 100,
  ) {
    mount.visible = pistol.visible = true;
    flying.visible = false;
    const { direction, tip } = muzzle(enemy, grip);
    const kick =
      Math.exp(-8 * age) * Math.sin(Math.min(1, age / 0.35) * Math.PI);
    mount.position.copy(grip).addScaledVector(direction, -0.19 * kick);
    mount.quaternion.setFromUnitVectors(new V(0, 0, -1), direction);
    pistol.rotation.x = 0.4 * kick - lower;
    const pull =
      smoothstep(age, -0.02, 0.035) * (1 - smoothstep(age, 0.085, 0.23));
    trigger.rotation.x = -0.49 * pull;
    hand?.pose(hp, pull);
    pistol.position
      .set(0, 0.14, -0.058)
      .multiplyScalar(scale)
      .applyQuaternion(pistol.quaternion);
    wrist.position.copy(pistol.position);
    wrist.quaternion.copy(pistol.quaternion);
    cylinder.rotation.z = (Math.PI / 3) * smoothstep(age, 0, 0.18);
    flash.visible = age < 0.16;
    flash.position.copy(tip);
    flash.scale.setScalar(
      (reduced ? 0.4 : 1) * (enemy ? 1.2 : 0.85) * Math.max(0, 1 - age / 0.16),
    );
  }
  function flip(d: Duel, outro: number, reduced: boolean) {
    if (d.stage === "shoot") return;
    if (d.stage === "bar") {
      pistol.visible = false;
      return;
    }
    const t = d.age;
    const turn = smoothstep(t, 0.74, regrip);
    const release = enemy ? hogThrow : d.thrown;
    // Rotate about the grip, then catch the barrel in the stationary fist.
    pistol.visible = t < release - 1e-8;
    if (pistol.visible) {
      pistol.rotation.x = Math.PI * turn;
      pistol.position
        .set(0, lerp(0.14, 0.015, turn), lerp(-0.058, 0.246, turn))
        .multiplyScalar(scale)
        .applyQuaternion(pistol.quaternion);
      pistol.position.y += (reduced ? 0.12 : 0.66) * Math.sin(turn * Math.PI);
      return;
    }
    const r = d.rounds.find((r) => r.enemy === enemy);
    if (!r || outro) return;
    const f = r.age / r.flight;
    const arc = enemy ? 2.4 : 4.7;
    const dir = enemy ? -1 : 1;
    flying.visible = true;
    flying.position.set(
      r.x + (dir * 0.246 * scale - (enemy ? 0 : 0.28)) * (1 - f),
      barrelY -
        (1 - f) * (0.16 * scale - (enemy ? 0 : 0.39)) +
        arc * f * (1 - f),
      enemy ? 1.12 : 0.36,
    );
    flying.rotation.set(
      Math.PI * (1 - (reduced ? 2 : 6) * f),
      (-dir * Math.PI) / 2,
      0.18 * Math.sin(f * Math.PI),
      "YXZ",
    );
  }
  return { pistol, wrist, mount, pose, flip };
}
function round(parent: T.Group) {
  const root = group(parent);
  const slug = group(root);
  cyl(slug, 0xed973a, 0, 0, 0, 0.079, 0.3).rotation.z = Math.PI / 2;
  orb(slug, 0xffde81, 0.15, 0, 0, 0.114, 0.08, 0.08);
  cyl(slug, 0x4b2216, -0.09, 0, 0, 0.082, 0.027).rotation.z = Math.PI / 2;
  bake(slug);
  const trails = Array.from({ length: 6 }, (_, i) => {
    const material = new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.54 - 0.075 * i,
      depthWrite: false,
      side: T.DoubleSide,
    });
    const wave = new T.Mesh(new T.TorusGeometry(1, 0.046, 5, 28), material);
    wave.rotation.y = Math.PI / 2;
    root.add(wave);
    return wave;
  });
  const streak = new T.Mesh(
    new T.ConeGeometry(0.054, 1.65, 7),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.83,
      depthWrite: false,
    }),
  );
  streak.rotation.z = -Math.PI / 2;
  root.add(streak);
  return { root, trails, streak };
}

export function showdownView(scene: T.Scene) {
  const stage = group(scene, 0, 0, lane);
  stage.name = "Slow draw";
  const tumble = tumbleweed(stage);
  const bar = saloon(stage);
  const clock = barnClock(stage);
  const run = barnRun(stage);
  const laneProps = group(stage);
  const playerGun = gun(laneProps, false),
    pigGun = gun(stage, true);
  const drop = gunDrop(scene, pigGun.pistol);
  const impact = duelImpact(stage, playerGun.pistol);
  const poseFarmer = farmer(laneProps, playerGun.wrist);
  const sparks = group(laneProps);
  sparks.name = "Bullet clash";
  const sparkMaterial = new T.MeshBasicMaterial({ color: 0xffe994 });
  for (let i = 0; i < 14; i++) {
    const ray = new T.Mesh(new T.ConeGeometry(0.054, 0.71, 4), sparkMaterial);
    const spoke = group(sparks);
    spoke.rotation.z = (Math.PI * i) / 7;
    ray.position.y = 0.39;
    ray.scale.y = i % 2 ? 0.6 : 1;
    spoke.add(ray);
  }
  const shots = Array.from({ length: 5 }, () => round(laneProps));
  for (const x of [farmerX, hipX]) {
    const shadow = new T.Mesh(
      new T.CircleGeometry(1, 30),
      new T.MeshBasicMaterial({
        color: 0x1f120a,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, 0.018, 0);
    shadow.scale.set(x > 0 ? 2.45 : 1.44, x > 0 ? 1.3 : 0.83, 1);
    laneProps.add(shadow);
  }
  function draw(
    d: Duel,
    actor: ReturnType<typeof pig>,
    cam: T.PerspectiveCamera,
    reduced: boolean,
    outro: number,
    hp: number,
  ) {
    const t = d.time + outro;
    run.set.visible = t < 0;
    laneProps.visible = t >= 0;
    clock.pose(t);
    if (t < 0) {
      bar.prop.visible = tumble.prop.visible = false;
      drop.park();
      impact(actor.head, cam, 0, reduced);
      const { hand, lower } = run.draw(d, actor, cam, reduced);
      pigGun.pose(hand.clone().sub(stage.position), Infinity, lower, reduced);
      pigGun.mount.rotation.set(0, barn.yaw, 0);
      cam.updateProjectionMatrix();
      return;
    }
    const draw = smoothstep(t, craneStart, craneStart + 0.5);
    const glance =
      smoothstep(t, lookUp + 0.08, lookUp + 0.86) *
      (1 - smoothstep(t, noon - 0.25, noon + 0.19));
    const anger = smoothstep(t, 0.87, 1.56);
    const breath = Math.sin(d.time * 3.4) * (1 - 0.8 * anger);
    const peek =
      d.stage === "throw"
        ? smoothstep(d.age, 0, 0.28) * (1 - smoothstep(d.age, 0.52, 0.88))
        : 0;
    const shiver = reduced ? 0 : Math.sin(t * 35) * 0.07;
    const playerPanic =
      d.panic === "player"
        ? smoothstep(t - d.lastShot, 0.12, 0.45) * (1 - d.lean)
        : 0;
    const pigPanic =
      d.panic === "pig"
        ? smoothstep(t - d.lastEnemy, 0.12, 0.45) * (1 - d.pigLean)
        : 0;
    const release =
      d.stage === "throw"
        ? d.age - hogThrow
        : d.stage === "bar"
          ? Infinity
          : -Infinity;
    const windup =
      smoothstep(release, -0.46, -0.14) * (1 - smoothstep(release, -0.14, 0));
    const { pitch, recoil, arm, x, y, z } = pigPose(
      d.pigLean + pigPanic * (0.1 + shiver * 0.25),
      draw + 0.46 * windup - 0.49 * smoothstep(release, 0.07, 0.47),
    );
    const hoof = new V(x, y, z);
    const { root, head, mesh, rig, pivot, wound, rear } = actor;
    root.visible = outro < splitTime;
    root.position.set(hipX - size * 2.91, 0, lane);
    root.rotation.y = -Math.PI / 2;
    root.scale.setScalar(size);
    pivot.rotation.set(-pitch, 0, 0);
    pivot.position.set(
      0,
      3.54 - 0.17 * Math.cos(pitch) + 2.91 * Math.sin(pitch) - 0.5 * recoil,
      -2.91 + 0.17 * Math.sin(pitch) + 2.91 * Math.cos(pitch),
    );
    rig.animate(
      0,
      0,
      0,
      false,
      t,
      { ...rollPose(d.boss), pitch, recoil },
      0,
      0,
      arm,
    );
    head.position.set(0, 0, 2.25);
    head.rotation.set(
      pitch + 0.1 + 0.08 * anger + 0.048 * breath - 0.25 * d.pigLean,
      0.28 + shiver * pigPanic,
      -0.07 * (1 - anger) + 0.26 * peek,
    );
    if (glance > 0) {
      // Follow the barn roof with the shoulders first, then the head.
      const shoulderTurn = -1.41 * glance;
      const anchor = new V(hipX, 0, lane);
      root.position.sub(anchor).applyAxisAngle(up, shoulderTurn).add(anchor);
      root.rotation.y += shoulderTurn;
      head.position.set(-0.49 * glance, -0.28 * glance, 2.25 + 0.56 * glance);
      head.quaternion
        .setFromAxisAngle(right, pitch)
        .multiply(
          new T.Quaternion().setFromEuler(
            new T.Euler(0.18 - 0.38 * glance, 0.28 - 0.87 * glance, 0, "YXZ"),
          ),
        );
      anchor.z = 0;
      hoof.sub(anchor).applyAxisAngle(up, shoulderTurn).add(anchor);
    }
    rear.visible = wound.visible = false;
    const face = mesh.morphTargetInfluences!;
    const drawAge = t - craneStart;
    const snarl =
      smoothstep(drawAge, 0, 0.12) * (1 - smoothstep(drawAge, 0.86, 1.12));
    face[0] = 0.68 * anger * (1 - pigPanic);
    face[1] =
      0.14 +
      0.22 * breath +
      0.62 * anger -
      snarl * (0.39 + 0.21 * Math.sin(drawAge * 18)) -
      0.45 * pigPanic;
    face[2] = anger * (1 - pigPanic);
    mesh.material.emissive.setHex(0x2d0502);
    const grip = gripPoint(d.lean, draw);
    const unarmed =
      d.stage === "bar"
        ? 1
        : d.stage === "throw"
          ? smoothstep(d.age - d.thrown, 0.05, 0.55)
          : 0;
    if (d.stage === "throw") {
      const toss = d.age - d.thrown;
      const cock =
        smoothstep(d.age, regrip - 0.42, regrip) *
        (1 - smoothstep(toss, -0.01, 0.1));
      grip.x += 0.2 * (1 - unarmed) - 0.48 * cock;
      grip.y += 0.39 * cock;
    }
    grip.x -= 0.34 * playerPanic + 0.32 * unarmed;
    grip.y += shiver * playerPanic - 0.48 * unarmed;
    playerGun.pose(
      grip,
      t - d.lastShot,
      (1 - draw) * 1.48 + playerPanic * (0.38 + shiver * 1.6) + 0.4 * unarmed,
      reduced,
      hp,
    );
    poseFarmer(d.lean, playerPanic, peek);
    pigGun.pose(
      hoof,
      t - d.lastEnemy,
      (1 - draw) * 1.32 + pigPanic * (0.33 + shiver * 2.1),
      reduced,
    );
    pigGun.mount.visible = root.visible;
    playerGun.flip(d, outro, reduced);
    pigGun.flip(d, outro, reduced);
    const clash = d.clashes[0];
    sparks.visible = !!clash && !outro;
    if (sparks.visible) {
      sparks.position.set(clash.x, barrelY, 0.72);
      sparks.scale.setScalar((reduced ? 0.58 : 1.1) * (1 - clash.age / 0.3));
      sparks.rotation.z = clash.age;
    }
    shots.forEach(({ root, trails, streak }, i) => {
      const r = d.rounds[i];
      root.visible =
        d.stage === "shoot" &&
        !outro &&
        !!r &&
        !(!r.missed && r.age >= r.flight);
      if (!root.visible) return;
      const startZ = r.enemy ? 0.96 : 0.49;
      root.position.set(
        r.x,
        barrelY,
        lerp(startZ, 0.72, smoothstep(r.age, 0, 0.22)),
      );
      root.rotation.y = r.enemy ? Math.PI : 0;
      const color = r.enemy ? 0xff651e : 0x77edff;
      streak.material.color.setHex(color);
      streak.scale.y = Math.min(1, r.age * 6);
      streak.position.x = -0.825 * streak.scale.y;
      trails.forEach((wave, j) => {
        wave.visible = !reduced && r.age > 0.042 * j;
        wave.material.color.setHex(color);
        wave.position.x = -0.25 - j * 0.36;
        wave.scale.setScalar(0.13 + 0.07 * j + 0.025 * Math.cos(14 * t + j));
      });
    });
    const eye = d.boss.i === 1 ? 0.9 : 0.99;
    const rolling = !reduced && t >= tumbleStart && t < barStart;
    bar.prop.visible = !reduced && t >= barStart && t < noon - 2.15;
    tumble.prop.visible = rolling;
    if (rolling) {
      tumble.shot(cam, (t - tumbleStart) / (barStart - tumbleStart));
    } else if (bar.prop.visible && t < hogInsert) {
      bar.shot(cam, t - barStart);
    } else if (!reduced && t < glareTime) {
      // Keep the eye line in the slit while moving in on the real face.
      const push = smoothstep(t, 0, glareTime);
      cam.fov = (2 * Math.atan(0.55 / cam.aspect) * 180) / Math.PI;
      cam.position.copy(
        head.localToWorld(new V(0, eye + 0.06, 9.55 - 1.75 * push)),
      );
      head.getWorldQuaternion(cam.quaternion);
    } else if (!reduced && t >= lookUp && t < craneStart) {
      if (t < noon - 2.15) {
        const u = smoothstep(t, lookUp, noon - 2.15);
        const face = head.getWorldPosition(new V());
        const arc = lerp(1.03, 0.22, u);
        cam.position
          .copy(face)
          .add(
            new V(
              -4.42 * Math.sin(arc),
              0.14 + 0.24 * u,
              -4.42 * Math.cos(arc),
            ),
          );
        cam.lookAt(face);
        cam.fov = 38;
      } else clock.shot(cam, t);
    } else if (!reduced && t < lookUp) {
      const enemy = t >= hogInsert;
      const hand = enemy ? hoof : grip;
      const sign = enemy ? -1 : 1;
      const slide = enemy
        ? smoothstep(t, hogInsert, lookUp)
        : smoothstep(t, glareTime, tumbleStart);
      const x = hand.x + sign * 0.18;
      const y = hand.y - (enemy ? 0.38 : 0.25);
      cam.fov = 43;
      cam.position.set(
        x + sign * (1.1 - 1.3 * slide),
        y - 0.24,
        lane + hand.z + (enemy ? 2.84 : 1.98),
      );
      cam.lookAt(x, y, lane + hand.z);
    } else {
      // Frame both draws from the first moment the clock strikes.
      // Widen the lens on narrow screens to stay inside the south gate.
      const u = reduced
        ? 1
        : T.MathUtils.smootherstep(t, craneStart, drawTime - 0.26);
      const arc = 0.54 * (1 - u);
      const swing = reduced ? 0 : Math.sin(Math.max(0, t - drawTime) * 0.61);
      const wide =
        (2 * Math.atan(Math.max(4.62, 10.36 / cam.aspect) / 12) * 180) /
        Math.PI;
      cam.fov = lerp(Math.max(46, wide), wide, u);
      cam.position.set(
        swing * 1.54 - 10.1 * Math.sin(arc),
        1.3 + 0.94 * u,
        lane + 12 * Math.cos(arc),
      );
      cam.lookAt(lerp(-1.46, 0.44, u), lerp(2.3, 2.2, u), lane);
    }
    if (d.stage === "bar") {
      bar.prop.visible = true;
      bar.ending(cam, d.age, outro, reduced);
    }
    impact(head, cam, outro, reduced, d.stage === "throw");
    if (d.stage === "shoot") drop.draw(cam, outro, reduced);
    else drop.park();
    cam.updateProjectionMatrix();
  }
  return { stage, draw, park: drop.park };
}
