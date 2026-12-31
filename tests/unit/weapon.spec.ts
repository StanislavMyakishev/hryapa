import { test, expect } from "@playwright/test";
import * as T from "three";
import { readFile } from "node:fs/promises";
import { loadFarmHands } from "../../src/player/farm-hands";
import { loadClassicHands } from "../../src/player/classic-hands";
import type { Edition } from "../../src/farm/edition";
import { Game } from "../../src/farm/sim";
import { slotRules } from "../../src/farm/hog-spin/slots";
import { revolver } from "../../src/player/weapon/weapon";
import { handheldPose } from "../../src/player/camera/handheld-view";
import { smokingHand } from "../../src/player/smoking/smoking";
import { carryApples } from "../../src/farm/intro/apples";
import { barn, world } from "../../src/farm/yard";
import { headDetail, skull } from "../../src/render/retro";
import { woundHit } from "../../src/farm/combat/wound-hit";

const frame = 1 / 60;
const insertTicks = 29;

test.beforeAll(async () => {
  async function asset(name: string) {
    const bytes = await readFile("src/assets/models/" + name + ".glb");
    return bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    );
  }
  await loadClassicHands(await asset("classic-hands"));
  await loadFarmHands(await asset("farm-hands"));
});

test("Classic keeps a small wrist turn until the torso reaches its stops", () => {
  for (const heavy of [false, true]) {
    const g = new Game();
    if (heavy) g.slots.prize = "minigun";
    const h = g.hand;
    const turn = (yaw: number, pitch: number) => {
      h.turn(g, yaw, pitch);
      g.p.yaw += yaw;
      g.p.pitch += pitch;
    };
    turn(0.1, 0.05);
    for (let i = 0; i < 120; i++) h.stepAim(g, frame);
    expect(h.lead).toBeCloseTo(0.1);
    expect(h.lift).toBeCloseTo(0.05);
    h.mount.fisheye = false;
    h.held = true;
    for (let i = 0; i < 30; i++) h.stepAim(g, frame);
    expect(h.focus).toBe(1);
    expect(h.lead).toBeCloseTo(0.1);
    turn(0.2, -0.3);
    expect(h.lead).toBeCloseTo(Math.PI / 18);
    expect(h.lift).toBeCloseTo(-Math.PI / 30);
    const heading = g.p.yaw - h.lead;
    turn(-0.02, 0);
    expect(g.p.yaw - h.lead).toBeCloseTo(heading);
  }
});

test("all six winter weapons track the wrist and keep their original cooldowns", () => {
  for (let gun = 0; gun < 6; gun++) {
    const g = new Game("winter");
    const hand = g.hand;
    const night = g.night!;
    night.meat = 1;
    night.cycle(g, gun);
    hand.turn(g, 0.1, 0.05);
    Object.assign(g.p, { yaw: 0.1, pitch: 0.05 });
    hand.held = true;
    for (let i = 0; i < 30; i++) hand.stepAim(g, frame);
    expect(hand.mount.active(g)).toBe(true);
    expect(hand.focus).toBe(1);
    expect(hand.lead).toBeCloseTo(0.1);
    expect(hand.lift).toBeCloseTo(0.05);
    g.shot();
    expect(g.p.cd).toBeCloseTo([0.31, 0.47, 0.54, 0.42, 1.23, 0.86][gun]);
    expect(g.p.ammo).toBe(gun ? 6 : 5);
    if (gun >= 3) {
      const shot = night.shots[0];
      expect(Math.atan2(shot.vx, -shot.vz)).toBeCloseTo(hand.markYaw, 6);
      expect(shot.y).toBeCloseTo(g.p.y + hand.mount.dy + 1.72);
    }
    if (gun === 1 || gun >= 4) expect(hand.mount.firedAt).toBeLessThan(0);
  }
});

test("the winter launcher needs meat and does not recoil on an empty trigger", () => {
  const g = new Game("winter");
  g.night!.cycle(g, 3);
  g.shot();
  expect(g.hand.mount.firedAt).toBeLessThan(0);
  expect(g.shotsFired).toBe(0);
  expect(g.night!.shots).toHaveLength(0);
});

test("folding the barrel at the barn wall blocks a shot without spending it", () => {
  const g = new Game();
  Object.assign(g.p, world(1.3, barn.h + 0.5), { yaw: -barn.yaw, pitch: 0 });
  g.hand.stepAim(g, frame);
  expect(g.hand.mount.body.fold).toBeGreaterThan(0.01);
  g.shot();
  expect(g.shotsFired).toBe(0);
  expect(g.p.ammo).toBe(6);
  Object.assign(g.p, world(1.3, barn.h + 3));
  for (let i = 0; i < 30; i++) g.hand.stepAim(g, frame);
  g.shot();
  expect(g.shotsFired).toBe(1);
  expect(g.p.ammo).toBe(5);
});

test("a wound query poses each shared vertex once and releases the pose immediately", () => {
  const plane = new T.PlaneGeometry(2, 2);
  const weights = new T.Float32BufferAttribute(new Float32Array(16), 4);
  for (let i = 0; i < 4; i++) weights.setX(i, 1);
  plane.setAttribute(
    "skinIndex",
    new T.Uint16BufferAttribute(new Uint16Array(16), 4),
  );
  plane.setAttribute("skinWeight", weights);
  const body = new T.SkinnedMesh(plane);
  const bone = new T.Bone();
  body.add(bone);
  body.bind(new T.Skeleton([bone]));
  body.boundingSphere = new T.Sphere(new T.Vector3(), 7);
  const ray = new T.Raycaster(new T.Vector3(0, 0, 3), new T.Vector3(0, 0, -1));
  const calls = [0, 0, 0, 0];
  const read = body.getVertexPosition.bind(body);
  const pose = (i: number, v: T.Vector3) => {
    calls[i]++;
    return read(i, v);
  };
  body.getVertexPosition = pose;
  for (const z of [0.374923196, -0.5]) {
    bone.position.z = z;
    body.updateMatrixWorld();
    const expected = ray.intersectObject(body, false)[0];
    calls.fill(0);
    const hit = woundHit(ray, [body])!;
    expect(calls).toEqual([1, 1, 1, 1]);
    expect(hit.faceIndex).toBe(expected.faceIndex);
    expect(hit.point.toArray()).toEqual(expected.point.toArray());
    expect(body.getVertexPosition).toBe(pose);
    expect(body.boundingSphere.radius).toBe(7);
  }
});

test("wound picking matches the nearest face across detail, cheek and pose changes", () => {
  const head = skull(1);
  const cheek = skull(2);
  cheek.position.set(1, 0, 2);
  cheek.rotation.y = 0.48;
  cheek.updateMatrixWorld();
  const ray = new T.Raycaster(
    new T.Vector3(0.1, 0.2, 12),
    new T.Vector3(0, 0, -1),
  );
  for (const distance of [12, 24, 10]) {
    headDetail(head.geometry, distance ** 2);
    head.morphTargetInfluences![1] = distance / 25;
    head.rotation.z = distance / 3;
    head.updateMatrixWorld();
    for (const targets of [[head], [head, cheek], [cheek, head]]) {
      const expected = ray.intersectObjects(targets, false)[0];
      const hit = woundHit(ray, targets)!;
      expect(hit.object).toBe(expected.object);
      expect(hit.faceIndex).toBe(expected.faceIndex);
      expect(hit.distance).toBe(expected.distance);
      expect(hit.point.toArray()).toEqual(expected.point.toArray());
    }
  }
  ray.ray.direction.negate();
  expect(woundHit(ray, [head, cheek])).toBeUndefined();
});

function rig(edition: Edition = "classic") {
  const g = new Game(edition);
  const camera = new T.PerspectiveCamera(72);
  const weapon = revolver(camera);
  const draw = (t = 0, reduced = false) => weapon.pose(g, t, frame, 0, reduced);
  const mesh = (name: string) => camera.getObjectByName(name) as T.Mesh;
  draw();
  return { g, camera, weapon, draw, mesh };
}

test("both editions share one revolver and Winter can swap in all five extra weapons", () => {
  const { g: classic, weapon } = rig();
  const winter = new Game("winter");
  const { arm } = weapon;
  const pistol = arm.getObjectByName("Revolver")!;
  const cylinder = pistol.getObjectByName("Cylinder")!;
  const skin = arm.getObjectByName("HandR") as T.Mesh;
  const sleeve = arm.getObjectByName("FlannelR")!;
  expect(skin.geometry.hasAttribute("color")).toBe(true);
  const bone = arm.getObjectByName("SkeletonR")!;
  expect(pistol.getObjectByName("Charged chambers")).toBeUndefined();
  expect(pistol.getObjectByName("Lightning")).toBeUndefined();
  const pose = (g: Game, equipped = true) => {
    weapon.pose(g, 0, frame, 0, false);
    const visible = new Set<T.Object3D>();
    arm.traverseVisible((o) => visible.add(o));
    expect(visible.has(pistol)).toBe(equipped);
    expect(visible.has(cylinder)).toBe(equipped);
    expect(visible.has(sleeve)).toBe(true);
    expect(visible.has(skin)).toBe(g.p.hp >= 20);
    expect(visible.has(bone)).toBe(g.p.hp < 60);
    return visible;
  };
  pose(classic);
  const baseline = pose(winter);
  const extras = new Set<T.Object3D>();
  for (let id = 1; id <= 5; id++) {
    winter.night!.cycle(winter, id);
    for (let i = 0; i < 18; i++) winter.hand.stepAim(winter, frame);
    const meshes = [...pose(winter, false)].filter(
      (o) => o instanceof T.Mesh && !baseline.has(o),
    );
    expect(meshes).toHaveLength(1);
    extras.add(meshes[0]);
  }
  expect(extras.size).toBe(5);
  winter.night!.cycle(winter, 0);
  for (let i = 0; i < 18; i++) winter.hand.stepAim(winter, frame);
  winter.p.hp = 10;
  const restored = pose(winter);
  for (const mesh of extras) expect(restored.has(mesh)).toBe(false);
  pose(classic);
  expect(arm.getObjectsByProperty("name", "Cylinder")).toHaveLength(1);
  expect(arm.getObjectsByProperty("name", "HandR")).toHaveLength(1);
});

test("the mounted grip aligns the sights and reattaches the running hand before firing", () => {
  const { g, camera, weapon, draw } = rig("winter");
  const h = g.hand;
  h.held = true;
  h.turn(g, 0.1, -0.06);
  Object.assign(g.p, { yaw: 0.1, pitch: 0.14 });
  g.input.x = 1;
  g.opening = false;
  g.next = g.nextJump = g.nextRoll = 100;
  const pose = () => {
    camera.fov = 72;
    camera.position.set(g.p.x, g.p.y + 1.85, g.p.z);
    camera.rotation.set(g.p.pitch, -g.p.yaw, 0, "YXZ");
    draw(g.t);
    handheldPose(g, camera, weapon.arm, 0, false);
    camera.updateMatrixWorld(true);
    // Compare the same authored seam on the upper arm and the skinned cuff.
    // The pistol and long guns use different scales for the support palm.
    for (const side of ["L", "R"]) {
      const upper = camera.getObjectByName("UpperArm" + side)!;
      const forearm = camera.getObjectByName("Forearm" + side) as T.SkinnedMesh;
      const seam = new T.Vector3(0.425, -0.455, 0.445);
      const elbow = upper.localToWorld(seam.clone());
      const cuff = forearm.skeleton.bones[1].localToWorld(seam);
      expect(elbow.distanceTo(cuff)).toBeLessThan(0.0001);
    }
    const legs = camera.getObjectByName("ClassicLegs") as T.SkinnedMesh;
    const bones = legs.skeleton.bones;
    for (const foot of [g.gait.leftFoot, g.gait.rightFoot]) {
      const first = foot.side < 0 ? 1 : 4;
      const hip = new T.Vector3(foot.side * 0.151, 0.925, 0.022);
      const waist = bones[0].localToWorld(hip.clone());
      expect(bones[first].localToWorld(hip).distanceTo(waist)).toBeLessThan(
        0.0001,
      );
      const knee = new T.Vector3(foot.side * 0.165, 0.545, -0.004);
      const thigh = bones[first].localToWorld(knee.clone());
      const shin = bones[first + 1].localToWorld(knee);
      expect(thigh.distanceTo(shin)).toBeLessThan(0.0001);
      const ankle = new T.Vector3(foot.side * 0.188, 0.207, 0);
      const boot = bones[first + 2].localToWorld(ankle.clone());
      expect(
        bones[first + 1].localToWorld(ankle).distanceTo(boot),
      ).toBeLessThan(0.0001);
      if (foot.planted) {
        const anchor = new T.Vector3(foot.anchorX, g.p.y + 0.207, foot.anchorZ);
        expect(boot.distanceTo(anchor)).toBeLessThan(0.0001);
      }
    }
  };
  for (const [gun, x, y, z] of [
    [0, 0, 0.084, -0.297],
    [2, 0, 0.1005, -0.71],
    [3, 0, 0.17, -0.568],
  ]) {
    g.night!.cycle(g, gun);
    h.mount.tilt = gun === 2 ? -1 : 1;
    for (let i = 0; i < 22; i++) g.step(frame);
    pose();
    const sight = weapon.arm
      .localToWorld(new T.Vector3(x, y, z))
      .sub(camera.position)
      .normalize();
    const yaw = g.p.yaw + h.x;
    const target = new T.Vector3(
      Math.sin(yaw),
      Math.tan(g.p.pitch + h.y),
      -Math.cos(yaw),
    ).normalize();
    expect(sight.distanceTo(target)).toBeLessThan(0.0001);
  }
  const support = weapon.arm.children.find((part) => part.scale.x < 0)!;
  const braced = support.position.clone();
  h.held = false;
  h.mount.tilt = 0;
  Object.assign(g.input, { x: 0, z: 1, sprint: true });
  Object.assign(g.p, { x: -24, z: 29 });
  for (let i = 0; i < 54; i++) g.step(frame);
  pose();
  expect(h.carry.amount).toBeGreaterThan(0.98);
  expect(support.position.distanceTo(braced)).toBeLessThan(0.001);
  g.night!.cycle(g, 0);
  for (let i = 0; i < 24; i++) g.step(frame);
  pose();
  const grip = new T.Vector3(-0.023, -0.056, -0.052);
  expect(support.position.distanceTo(grip)).toBeGreaterThan(0.15);
  g.input.fire = true;
  for (let i = 0; i < 6; i++) g.step(frame);
  pose();
  expect(g.shotsFired).toBe(1);
  expect(support.position.distanceTo(grip)).toBeLessThan(0.001);
  g.input.fire = g.input.sprint = false;
  g.input.z = 0;
  for (let i = 0; i < 30; i++) g.step(frame);
  expect(g.gait.leftFoot.planted && g.gait.rightFoot.planted).toBe(true);
  pose();
});

test("the open revolver follows a smaller wrist arc without separating the round from the cylinder", () => {
  for (const [edition, mounted] of [
    ["classic", true],
    ["winter", true],
    ["classic", false],
  ] as const) {
    const { g, camera, weapon, draw, mesh } = rig(edition);
    g.hand.mount.enabled = mounted;
    g.p.ammo = 2;
    g.input.reload = true;
    for (let i = 0; i < 56; i++) g.step(frame);
    const pose = () => {
      camera.position.set(0, 0, 0);
      camera.rotation.set(g.p.pitch, -g.p.yaw, 0, "YXZ");
      camera.fov = 72;
      draw(g.weaponTime);
      handheldPose(g, camera, weapon.arm, 0, false);
      camera.updateMatrixWorld(true);
      const round = mesh("Fresh round");
      expect(round.parent!.visible && round.visible).toBe(true);
      return {
        grip: weapon.arm.position.clone(),
        angle: weapon.arm.quaternion.clone(),
        round: mesh("Cylinder").worldToLocal(
          round.getWorldPosition(new T.Vector3()),
        ),
      };
    };
    const start = pose();
    g.hand.turn(g, 0.12, 0.07);
    g.p.yaw += 0.12;
    g.p.pitch += 0.07;
    const moved = pose();
    expect(moved.grip.x - start.grip.x).toBeGreaterThan(0.009);
    expect(moved.grip.y - start.grip.y).toBeGreaterThan(0.004);
    expect(moved.angle.angleTo(start.angle)).toBeLessThan(0.09);
    expect(moved.angle.angleTo(start.angle)).toBeGreaterThan(0.02);
    expect(moved.round.distanceTo(start.round)).toBeLessThan(1e-6);
  }
});

test("the trigger and index finger pull and release together on successive shots", () => {
  for (const edition of ["classic", "winter"] as const) {
    const { g, draw, mesh } = rig(edition);
    const trigger = mesh("Trigger");
    const finger = mesh("HandR").morphTargetInfluences!;
    const bone = mesh("SkeletonR").morphTargetInfluences!;
    expect(trigger.rotation.x).toBeCloseTo(0);
    g.input.fire = true;
    const pulls = new Set<number>();
    for (let tick = 0; tick < 37; tick++) {
      g.step(frame);
      draw(g.t);
      expect(bone[0]).toBeCloseTo(finger[0]);
      expect(trigger.rotation.x).toBeCloseTo(-0.49 * finger[0]);
      if (finger[0] === 1) pulls.add(g.shotsFired);
    }
    expect([...pulls]).toEqual([1, 2]);
    expect(finger[0]).toBe(0);
  }
});

// Read the actual drawn triangles in cylinder space. Matching counts alone
// would miss a glowing cap left over a different, empty chamber.
function occupied(mesh: T.Mesh) {
  const { index, attributes, drawRange } = mesh.geometry;
  const pos = attributes.position;
  const sectors = new Set<number>();
  const n = Math.min(index!.count, drawRange.start + drawRange.count);
  for (let i = drawRange.start; i < n; i++) {
    const vertex = index!.getX(i);
    const angle = Math.atan2(pos.getY(vertex), pos.getX(vertex));
    sectors.add((Math.round(angle / (Math.PI / 3)) + 6) % 6);
  }
  return sectors;
}

for (const edition of ["classic", "winter"] as const)
  test(`${edition} rounds fire and reload one at a time`, () => {
    const { g, draw, mesh } = rig(edition);
    const cylinder = mesh("Cylinder");
    const rounds = mesh("Cartridges");
    const step = (frames: number) => {
      for (let i = 0; i < frames; i++) g.step(frame);
      draw(g.t);
    };
    const check = (count: number) => {
      const expected = new Set([2, 3, 4, 5, 0, 1].slice(0, count));
      const visible = new Set<T.Object3D>();
      cylinder.traverseVisible((o) => visible.add(o));
      expect(visible.has(rounds)).toBe(true);
      expect(occupied(rounds)).toEqual(expected);
    };
    step(0);
    check(6);
    // Reload manually after two shots, then let an empty drum auto-reload.
    for (const spent of [2, 6]) {
      for (let i = 1; i <= spent; i++) {
        const angle = cylinder.rotation.z;
        g.input.fire = true;
        step(1);
        g.input.fire = i === 6;
        expect(g.p.ammo).toBe(6 - i);
        check(6 - i);
        expect(cylinder.rotation.z).toBeCloseTo(angle);
        step(Math.ceil(0.31 / frame));
        expect(cylinder.rotation.z - angle).toBeCloseTo(Math.PI / 3);
        check(6 - i);
      }
      if (spent < 6) {
        g.input.fire = true;
        g.input.reload = true;
        step(1);
      }
      const duration = 0.9 + spent * insertTicks * frame;
      expect(g.p.reload).toBeCloseTo(duration);
      const shots = g.shotsFired;
      g.input.fire = true;
      // Check every round as it seats in the open drum. Holding fire
      // must not spend any of them until the reload finishes.
      let elapsed = 0;
      for (let loaded = 0; loaded <= spent; loaded++) {
        const target = 33 + loaded * insertTicks;
        step(target - elapsed);
        elapsed = target;
        expect(cylinder.position.x).toBeLessThan(-0.1);
        check(6 - spent + loaded);
        expect(g.p.ammo).toBe(6 - spent + loaded);
      }
      const lastFrame = Math.ceil(duration / frame - 1e-8) - 1;
      step(lastFrame - elapsed);
      expect(g.p.ammo).toBe(6);
      expect(g.p.reload).toBeCloseTo(duration - lastFrame * frame);
      step(1);
      expect(g.shotsFired).toBe(shots);
      expect(g.p.reload).toBe(0);
      expect(g.p.ammo).toBe(6);
      expect(cylinder.position.x).toBeCloseTo(0);
      check(6);
    }
    step(1);
    expect(g.p.ammo).toBe(5);
    check(5);
  });

test("Classic · leave the car, light up and keep smoke on the left of the apple basket", () => {
  const { g, draw, camera, mesh, weapon } = rig();
  const smoke = smokingHand(camera);
  const carry = carryApples(camera);
  function run(frames: number) {
    for (let i = 0; i < frames; i++) {
      g.step(frame);
      smoke(g, false);
    }
    draw();
    carry(g, false);
  }
  g.beginFeeding("car");
  g.smoke();
  expect(g.cigarette).toBeUndefined();
  g.feeding!.arrival!.skip();
  run(70);
  g.smoke();
  run(45);
  expect(mesh("Smoking").visible).toBe(true);
  expect(mesh("Flame").visible).toBe(true);
  run(130);
  expect(mesh("Breath").geometry.drawRange.count).toBeGreaterThan(6);
  Object.assign(g.p, world(0, 5.05), { yaw: -barn.yaw });
  expect(g.takeApples()).toBe(true);
  run(30);
  expect(weapon.arm.visible).toBe(false);
  expect(mesh("Apple basket").visible).toBe(true);
  expect(mesh("Apple basket").position.x).toBeGreaterThan(0);
  expect(mesh("Cigarette").position.x).toBeLessThan(0);
  g.smoke();
  g.input.smoke = true;
  run(50);
  expect(mesh("Smoking").visible).toBe(true);
  expect(g.cigarette?.left).toBe(2);
  expect(g.t).toBe(0);
});

test("inhaling stops new wisps without putting out the ember or suppressing the exhale", () => {
  const { g, camera, mesh } = rig();
  const pose = smokingHand(camera);
  g.beginFeeding();
  g.smoke();
  const smoke = mesh("Breath").geometry;
  const glow = mesh("Ember").parent!;
  const advance = (frames: number) => {
    for (let i = 0; i < frames; i++) {
      g.step(frame);
      pose(g, false);
    }
    return smoke.drawRange.count;
  };
  expect(advance(80)).toBe(0);
  expect(glow.visible).toBe(true);
  expect(advance(130)).toBeGreaterThan(0);
  g.smoke();
  g.input.smoke = true;
  expect(advance(30)).toBeGreaterThan(0);
  expect(advance(60)).toBe(0);
  expect(glow.visible).toBe(true);
  g.input.smoke = false;
  expect(advance(8)).toBeGreaterThan(0);
  // The exhale has filled its particle batch by 0.45s. Only the
  // cigarette should add new wisps as we cross the one-second mark.
  const exhale = advance(21);
  expect(advance(31)).toBe(exhale);
  expect(advance(1)).toBeGreaterThan(exhale);
  expect(advance(120)).toBeGreaterThan(0);
});

test("the ember follows the receding paper through a partial last draw", () => {
  const { g, camera, mesh } = rig();
  const pose = smokingHand(camera);
  g.beginFeeding();
  g.smoke();
  const c = g.cigarette!;
  const paper = mesh("Paper").parent!;
  const coal = mesh("Ember").parent!.parent!;
  const read = () => {
    pose(g, false);
    expect(coal.position.z).toBeCloseTo(-paper.scale.z, 6);
    return paper.scale.z;
  };
  for (let i = 0; i < 170; i++) g.step(frame);
  const start = read();
  c.smoulder(37.5);
  let length = read();
  expect(length).toBeLessThan(start);
  expect(c.left).toBe(1);
  g.smoke();
  g.input.smoke = true;
  for (let i = 0; i < 160; i++) {
    g.step(frame);
    const next = read();
    expect(next).toBeLessThanOrEqual(length + 1e-8);
    length = next;
  }
  expect(c.phase).toBe("toss");
  expect(c.left).toBe(0);
  expect(length).toBeCloseTo(0.043, 6);
});

test("the Classic lighter, smoke and bottle share the left hand while the gun can fire", () => {
  const { g, draw, camera, mesh } = rig();
  const pose = smokingHand(camera);
  const run = (frames: number) => {
    for (let i = 0; i < frames; i++) g.step(frame);
    draw(g.t);
    pose(g, false);
  };
  const smoke = mesh("Smoking");
  const paper = mesh("Paper").parent!;
  const coal = mesh("Ember") as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  g.smoke();
  run(45);
  expect(mesh("Flame").visible).toBe(true);
  expect(coal.parent!.visible).toBe(false);
  run(65);
  expect(mesh("Lighter").visible).toBe(false);
  expect(coal.parent!.visible).toBe(true);
  expect(mesh("Breath").geometry.drawRange.count).toBeGreaterThan(6);
  run(60);
  const length = paper.scale.z,
    dim = coal.material.color.r;
  g.smoke();
  g.input.smoke = true;
  run(50);
  expect(coal.material.color.r).toBeGreaterThan(dim);
  expect(paper.scale.z).toBeLessThan(length);
  g.input.fire = true;
  run(1);
  expect(g.p.ammo).toBe(5);
  g.input.fire = g.input.smoke = false;
  run(40);
  g.slots.result = { type: "heal", gained: 40, left: 1.55 };
  g.smoke();
  run(1);
  expect(g.cigarette?.phase).toBe("hold");
  expect(smoke.visible).toBe(false);
  expect(mesh("Drink").visible).toBe(true);
  // The hand starts below the screen and rises before the reward expires.
  run(77);
  expect(smoke.visible).toBe(true);
  expect(smoke.position.y).toBeLessThan(-0.6);
  run(8);
  expect(mesh("Drink").visible).toBe(false);
  expect(smoke.position.y).toBeGreaterThan(-0.6);
  expect(smoke.position.y).toBeLessThan(-0.1);
  run(11);
  expect(smoke.position.y).toBeCloseTo(0);
  expect(g.cigarette?.left).toBe(2);
  g.p.hp = 12;
  run(1);
  expect(smoke.getObjectByName("HandL")!.visible).toBe(false);
  expect(smoke.getObjectByName("SkeletonL")!.visible).toBe(true);
  pose(new Game("winter"), false);
  expect(smoke.visible).toBe(false);
});

test("the gun hand loses skin in stages and healing restores the original geometry", () => {
  const { g, draw, mesh } = rig();
  const skin = mesh("HandR");
  const positions = skin.geometry.attributes.position.array;
  const full = positions.slice();
  const maps = new Set();
  // The scanned hand recedes in the vertex shader without rewriting its geometry.
  const material = skin.material as T.MeshStandardMaterial;
  const shader = {
    vertexShader: "#include <morphtarget_vertex>",
    fragmentShader: "",
    uniforms: {},
  } as Parameters<typeof material.onBeforeCompile>[0];
  material.onBeforeCompile(shader, {} as T.WebGLRenderer);
  expect(shader.vertexShader).toContain("transformed -= inset");
  let previousInset = -1;
  for (const hp of [80, 79, 59, 39, 19]) {
    g.p.hp = hp;
    draw();
    expect(skin.visible).toBe(hp >= 20);
    expect(mesh("SkeletonR").visible).toBe(hp < 60);
    expect(mesh("TendonsR").visible).toBe(hp < 80 && hp >= 20);
    maps.add(material.map);
    const inset = shader.uniforms.inset.value;
    expect(inset).toBeGreaterThan(previousInset);
    previousInset = inset;
  }
  expect(maps.size).toBe(4);
  g.p.hp = 100;
  draw();
  expect(skin.visible).toBe(true);
  expect(mesh("SkeletonR").visible).toBe(false);
  expect(shader.uniforms.inset.value).toBe(0);
  expect(positions).toEqual(full);
});

test("healing leaves the revolver usable and both sips clear the sight", () => {
  const { g, camera, draw, mesh } = rig();
  const bottle = camera.getObjectByName("Drink")!;
  const tonic = mesh("Tonic");
  const left = bottle.getObjectByName("HandBottle") as T.Mesh<
    T.BufferGeometry,
    T.MeshStandardMaterial
  >;
  const margin = 0.14 * Math.tan(T.MathUtils.degToRad(camera.fov / 2));
  const v = new T.Vector3();
  for (const reduced of [true, false]) {
    for (let i = 0; i < 99; i++) {
      const t = i * frame;
      g.p.hp = !reduced ? 100 : i < 48 ? 16 : 56;
      g.slots.result = { type: "heal", gained: 40, left: slotRules.hold - t };
      draw(t, reduced);
      expect(left.visible).toBe(mesh("HandR").visible);
      expect(left.material.map).toBe(
        (mesh("HandR").material as T.MeshStandardMaterial).map,
      );
      camera.updateMatrixWorld();
      // One separating plane per mesh keeps entire triangles outside the crosshair.
      bottle.traverseVisible((o) => {
        if (!(o instanceof T.Mesh)) return;
        const pos = o.geometry.attributes.position;
        let left = true,
          below = true,
          diagonal = true;
        for (let j = 0; j < pos.count; j++) {
          v.fromBufferAttribute(pos, j).applyMatrix4(o.matrixWorld);
          left &&= v.x < margin * v.z;
          below &&= v.y < margin * v.z;
          diagonal &&= v.x + v.y < 2 * margin * v.z;
        }
        if (!(left || below || diagonal))
          throw new Error(o.name + " obscures sight at " + t);
      });
      if (i === 52) {
        expect(bottle.visible).toBe(true);
        expect(tonic.scale.y).toBeCloseTo(0.214 * 0.51);
        expect(mesh("Cork").parent!.visible).toBe(false);
      }
    }
    expect(tonic.visible).toBe(false);
  }
  g.slots.result = null;
  draw();
  expect(bottle.visible).toBe(false);
});

test("Winter lowers the revolver, supports an early close and reloads the Nutcracker separately", () => {
  const { g, draw, mesh, weapon } = rig("winter");
  const night = g.night!;
  g.p.ammo = 2;
  g.input.reload = true;
  g.step(frame);
  expect(g.p.reload).toBeCloseTo(0.9 + 4 * insertTicks * frame);
  for (let i = 0; i < 50; i++) g.step(frame);
  draw();
  expect(weapon.arm.rotation.x).toBeLessThan(-0.3);
  expect(weapon.arm.position.y).toBeLessThan(-0.2);
  expect(mesh("Fresh round").parent!.visible).toBe(true);
  night.cycle(g, 2);
  expect(night.gun).toBe(0);
  g.input.firePressed = true;
  for (let i = 50; i < 83; i++) g.step(frame);
  draw();
  expect(g.p.ammo).toBe(3);
  expect(g.p.reload).toBe(0);
  expect(mesh("Reload").visible).toBe(false);
  night.cycle(g, 2);
  night.barrels = 1;
  g.input.reload = true;
  g.step(frame);
  expect(g.p.reload).toBeCloseTo(1.28);
  expect(g.loading).toBeUndefined();
  for (let i = 0; i < 77; i++) g.step(frame);
  expect(night.barrels).toBe(2);
  expect(g.p.ammo).toBe(3);
});

test("a Winter ammo gift can fill the open cylinder without losing rounds on the next tick", () => {
  const g = new Game("winter");
  const night = g.night!;
  g.p.ammo = 2;
  g.input.reload = true;
  g.step(frame);
  night.break(g, night.props.find((o, i) => o.kind === "gift" && i % 3 === 2)!);
  g.step(frame);
  expect(g.p.ammo).toBe(6);
  expect(g.p.reload).toBe(0);
  expect(g.loading).toBeUndefined();
});

test("Classic reload opens, seats each missing round and snaps shut on the exact ticks", () => {
  for (let initial = 0; initial < 6; initial++) {
    const g = new Game();
    g.p.ammo = initial;
    g.input.reload = true;
    const cues: string[] = [];
    g.event = (name) => {
      if (["load", "seat round", "lock cylinder"].includes(name))
        cues.push(name);
    };
    g.step(frame);
    const total = 33 + insertTicks * (6 - initial) + 21;
    for (let tick = 1; tick <= total; tick++) {
      g.step(frame);
      const seated = Math.max(0, Math.floor((tick - 33) / insertTicks));
      if (g.p.ammo !== initial + seated)
        throw new Error("Wrong chamber count at tick " + tick);
      if (g.p.reload === 0 && tick !== total)
        throw new Error("Cylinder locked early at tick " + tick);
    }
    expect(g.p.ammo).toBe(6);
    expect(g.p.reload).toBe(0);
    expect(g.loading).toBeUndefined();
    expect(cues).toEqual([
      "load",
      ...Array(6 - initial).fill("seat round"),
      "lock cylinder",
    ]);
  }
});

test("a healing sip hides the left hand and its loose cartridge together", () => {
  const { g, draw, mesh } = rig();
  g.p.ammo = 3;
  g.input.reload = true;
  g.step(frame);
  for (let i = 0; i < 53; i++) g.step(frame);
  draw();
  const reach = mesh("Fresh round").parent!;
  expect(reach.visible).toBe(true);
  g.slots.result = { type: "heal", gained: 40, left: 1.55 };
  draw();
  expect(mesh("Drink").visible).toBe(true);
  expect(reach.visible).toBe(false);
  for (let i = 53; i < 33 + insertTicks; i++) g.step(frame);
  expect(g.p.ammo).toBe(4);
});

test("Classic ignores a follow-up click during extraction after firing and pressing R", () => {
  for (const [request, held] of [
    [1, false],
    [10, false],
    [32, true],
    [33, false],
  ] as const) {
    const g = new Game();
    g.p.ammo = 4;
    g.input.fire = true;
    g.step(frame);
    g.input.fire = false;
    g.input.reload = true;
    g.step(frame);
    expect(g.p.ammo).toBe(3);
    for (let tick = 1; tick <= 33 + 3 * insertTicks + 21; tick++) {
      g.input.firePressed = tick === request;
      g.input.fire = tick === request || (held && tick > request);
      g.step(frame);
    }
    expect(g.p.reload).toBe(0);
    expect(g.p.ammo).toBe(6);
    expect(g.shotsFired).toBe(1);
    g.step(frame);
    expect(g.shotsFired).toBe(held ? 2 : 1);
  }
});

test("R during automatic reload keeps filling the open cylinder without restarting it", () => {
  for (const request of [40, 50]) {
    const g = new Game();
    g.p.ammo = 1;
    g.input.fire = true;
    g.step(frame);
    g.input.fire = false;
    for (let i = 0; i < 19; i++) g.step(frame);
    expect(g.p.reload).toBeCloseTo(3.8);
    for (let tick = 1; tick <= 228; tick++) {
      g.input.fire = tick === 40;
      g.input.reload = tick === request;
      g.step(frame);
      if (tick === 40 && request > 40) expect(g.loading?.target).toBe(1);
      if (tick === request) expect(g.loading?.target).toBe(6);
    }
    expect(g.p.reload).toBe(0);
    expect(g.p.ammo).toBe(6);
    expect(g.shotsFired).toBe(1);
  }
});

test("Classic fresh fire ends after the current round, including on an empty cylinder", () => {
  for (const [initial, request, final] of [
    [0, 34, 1],
    [1, 49, 2],
    [1, 72, 3],
    [3, 104, 6],
  ]) {
    const { g, draw, mesh } = rig();
    g.p.ammo = initial;
    g.input.z = -1;
    g.input.reload = true;
    g.step(frame);
    const end = 33 + insertTicks * (final - initial) + 21;
    for (let tick = 1; tick <= end; tick++) {
      g.input.fire = tick === request;
      g.input.jump = tick === 20;
      g.step(frame);
      if (tick === 40) expect(g.p.y).toBeGreaterThan(1);
      if (tick === 53) {
        draw();
        expect(mesh("Fresh round").visible).toBe(true);
        expect(mesh("Cylinder").position.x).toBeLessThan(-0.15);
      }
    }
    draw();
    expect(g.p.z).toBeGreaterThan(28);
    expect(g.p.reload).toBe(0);
    expect(g.p.ammo).toBe(final);
    expect(g.shotsFired).toBe(0);
    expect(mesh("Reload").visible).toBe(false);
    expect(mesh("Cylinder").position.x).toBeCloseTo(0);
    g.input.fire = true;
    g.step(frame);
    expect(g.p.ammo).toBe(final - 1);
    expect(g.shotsFired).toBe(1);
  }
});

test("Classic held fire rides through auto-reload until a new press, then resumes", () => {
  const g = new Game();
  g.p.ammo = 1;
  g.input.fire = true;
  for (let i = 0; i < 20; i++) g.step(frame);
  expect(g.p.ammo).toBe(0);
  expect(g.p.reload).toBeCloseTo(3.8);
  for (let i = 0; i < 65; i++) g.step(frame);
  expect(g.loading?.target).toBe(6);
  expect(g.p.ammo).toBe(1);
  // A release and re-press can both happen between two simulation ticks.
  g.input.firePressed = true;
  for (let i = 65; i < 33 + 2 * insertTicks + 21; i++) g.step(frame);
  expect(g.p.reload).toBe(0);
  expect(g.p.ammo).toBe(2);
  expect(g.shotsFired).toBe(1);
  g.step(frame);
  expect(g.shotsFired).toBe(2);
  expect(g.p.ammo).toBe(1);
});
