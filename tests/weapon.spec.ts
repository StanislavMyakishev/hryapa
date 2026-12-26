import { test, expect } from "@playwright/test";
import * as T from "three";
import { Game, reloadTime } from "../src/sim";
import { slotRules } from "../src/slots";
import { revolver } from "../src/weapon";

const frame = 1 / 60;
function rig() {
  const g = new Game();
  const camera = new T.PerspectiveCamera(72);
  const weapon = revolver(camera);
  const draw = (t = 0, reduced = false) => weapon.pose(g, t, frame, 0, reduced);
  const mesh = (name: string) => camera.getObjectByName(name) as T.Mesh;
  draw();
  return { g, camera, weapon, draw, mesh };
}

test("one camera switches revolvers and winter weapons while sharing the gun hand", () => {
  const { g: classic, weapon } = rig();
  const winter = new Game("winter");
  const { arm } = weapon;
  const classicGun = arm.getObjectByName("Classic revolver")!;
  const winterGun = arm.getObjectByName("Winter revolver")!;
  const skin = arm.getObjectByName("Skin")!;
  const bone = arm.getObjectByName("Skeleton")!;
  const chambers = arm.getObjectByName("Charged chambers")!;
  const pose = (g: Game, model: T.Object3D | null) => {
    weapon.pose(g, 0, frame, 0, false);
    const visible = new Set<T.Object3D>();
    arm.traverseVisible((o) => visible.add(o));
    expect(visible.has(classicGun)).toBe(model === classicGun);
    expect(visible.has(winterGun)).toBe(model === winterGun);
    expect(visible.has(chambers)).toBe(model !== null);
    expect(visible.has(skin)).toBe(g.p.hp >= 20);
    expect(visible.has(bone)).toBe(g.p.hp < 60);
    return visible;
  };
  for (const [g, model] of [
    [classic, classicGun],
    [winter, winterGun],
  ] as const) {
    g.slots.power = 4;
    const cylinder = model.getObjectByName("Cylinder")!;
    expect(pose(g, model).has(cylinder)).toBe(true);
    expect(cylinder.getObjectByName("Charged chambers")).toBe(chambers);
    const { x } = cylinder.position;
    const angle = cylinder.rotation.z;
    g.p.ammo--;
    pose(g, model);
    expect(cylinder.rotation.z - angle).toBeCloseTo(Math.PI / 3);
    g.p.reload = reloadTime / 2;
    pose(g, model);
    expect(cylinder.position.x).not.toBeCloseTo(x);
    g.p.reload = 0;
    pose(g, model);
    expect(cylinder.position.x).toBeCloseTo(x);
  }
  const pistol = pose(winter, winterGun);
  winter.night!.cycle(winter, 1);
  const candy = [...pose(winter, null)].find(
    (o) => o instanceof T.Mesh && !pistol.has(o),
  );
  expect(candy).toBeDefined();
  winter.night!.cycle(winter, 0);
  winter.p.hp = 10;
  expect(pose(winter, winterGun).has(candy!)).toBe(false);
  pose(classic, classicGun);
  expect(arm.getObjectsByProperty("name", "Skin")).toHaveLength(1);
});

test("the gun hand loses skin in stages and healing restores the original geometry", () => {
  const { g, draw, mesh } = rig();
  const skin = mesh("Skin");
  const positions = skin.geometry.attributes.position.array;
  const full = positions.slice();
  const maps = new Set();
  let volumeChange = -1;
  for (const hp of [80, 79, 59, 39, 19]) {
    g.p.hp = hp;
    draw();
    expect(skin.visible).toBe(hp >= 20);
    expect(mesh("Skeleton").visible).toBe(hp < 60);
    expect(mesh("Tendons").visible).toBe(hp < 80 && hp >= 20);
    maps.add((skin.material as T.MeshStandardMaterial).map);
    let delta = 0;
    for (let i = 0; i < full.length; i++)
      delta += (positions[i] - full[i]) ** 2;
    expect(delta).toBeGreaterThan(volumeChange);
    volumeChange = delta;
  }
  expect(maps.size).toBe(4);
  g.p.hp = 100;
  draw();
  expect(skin.visible).toBe(true);
  expect(mesh("Skeleton").visible).toBe(false);
  expect(positions).toEqual(full);
});

test("healing leaves the revolver usable and both sips clear the sight", () => {
  const { g, camera, draw, mesh } = rig();
  const bottle = camera.getObjectByName("Drink")!;
  const tonic = mesh("Tonic");
  const left = bottle.getObjectByName("Skin") as T.Mesh<
    T.BufferGeometry,
    T.MeshStandardMaterial
  >;
  const margin = 0.14 * Math.tan(T.MathUtils.degToRad(camera.fov / 2));
  g.slots.power = 4;
  const v = new T.Vector3();
  for (const reduced of [true, false]) {
    for (let i = 0; i < 99; i++) {
      const t = i * frame;
      g.p.hp = !reduced ? 100 : i < 48 ? 16 : 56;
      g.slots.result = { type: "heal", gained: 40, left: slotRules.hold - t };
      draw(t, reduced);
      expect(left.visible).toBe(mesh("Skin").visible);
      expect(left.material.map).toBe(
        (mesh("Skin").material as T.MeshStandardMaterial).map,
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
        expect(mesh("Lightning").visible).toBe(true);
      }
    }
    expect(tonic.visible).toBe(false);
  }
  g.slots.result = null;
  draw();
  expect(bottle.visible).toBe(false);
});

test("charged chambers follow ammo, and reduced motion stops the pulse and arcs", () => {
  const { g, draw, mesh } = rig();
  const arcs = mesh("Lightning");
  const heads = mesh("Charged chambers").geometry;
  g.slots.power = 1.5;
  for (const ammo of [6, 5, 4, 3, 2, 1, 0, 6]) {
    g.p.ammo = ammo;
    draw();
    expect(heads.drawRange.count).toBe((heads.index!.count / 6) * ammo);
  }
  const light = (arcs.material as T.MeshBasicMaterial).color;
  expect(light.r).toBeLessThan(0.65);
  draw(0.1, true);
  expect(light.r).toBe(1);
  const fixed = arcs.geometry.attributes.position.array.slice();
  draw(0.4, true);
  expect(arcs.geometry.attributes.position.array).toEqual(fixed);
  draw(0.4);
  expect(arcs.geometry.attributes.position.array).not.toEqual(fixed);
  g.slots.power = 0;
  draw();
  expect(arcs.visible).toBe(false);
  expect(mesh("Charged chambers").parent!.visible).toBe(false);
});
