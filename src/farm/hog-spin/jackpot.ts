import * as T from "three";
import { rotaryGun } from "../../player/weapon/minigun";
import { bake, box, cyl, group, uploadInstances } from "../../render/shapes";
import { skyRules } from "./sky-spin";
import type { HogSlots } from "./slots";

export function jackpot(base: T.Group, token: T.Texture) {
  const root = group(base);
  root.name = "Jackpot";
  const lift = group(root);
  const post = group(lift);
  cyl(post, 0x211c28, 0, -0.87, 0, 0.27, 1.56);
  cyl(post, 0xf5a01d, 0, -0.72, 0, 0.34, 0.26);
  cyl(post, 0xffd668, 0, -0.98, 0, 0.34, 0.065);
  for (const s of [-1, 1]) {
    box(post, 0x91191d, s * 0.52, -0.22, 0, 0.17, 0.64, 0.56);
    box(post, 0xffc333, s * 0.52, 0.09, 0, 0.18, 0.08, 0.57);
  }
  bake(post);
  const pivot = group(lift);
  const gun = group(pivot);
  gun.scale.setScalar(2.48);
  const { barrel, flash } = rotaryGun(gun);
  const ray = new T.Mesh(
    new T.BoxGeometry(0.048, 0.048, 1),
    new T.MeshBasicMaterial({ color: 0xffe251 }),
  );
  pivot.add(ray);
  const coins = new T.InstancedMesh(
    new T.PlaneGeometry(0.46, 0.46),
    new T.MeshBasicMaterial({ map: token, side: T.DoubleSide, alphaTest: 0.3 }),
    42,
  );
  coins.frustumCulled = false;
  root.add(coins);
  const coin = new T.Object3D();
  const target = new T.Vector3();
  return (q: HogSlots, reduced: boolean) => {
    const { turret, drop } = q;
    root.visible = !!turret;
    if (!turret || !drop) return;
    const age = skyRules.jackpot - q.remaining;
    const up = T.MathUtils.smoothstep(Math.min(age, q.remaining), 0, 0.45);
    // Keep the gun level and the post anchored behind the tilted marquee.
    lift.position.x = -3.4 * Math.sin(drop.tilt);
    lift.position.y = skyRules.turretHeight - skyRules.buried - 1.6 * (1 - up);
    lift.scale.setScalar(up);
    const aim = turret.target;
    ray.visible = !!aim && turret.cooldown > 0.042 && up === 1;
    flash.visible = !reduced && ray.visible;
    if (aim) {
      target.set(aim.x - drop.x, aim.y - lift.position.y, aim.z - drop.z);
      target.applyAxisAngle(base.up, -drop.yaw);
      target.x -= lift.position.x;
      pivot.rotation.set(
        Math.atan2(target.y, Math.hypot(target.x, target.z)),
        Math.atan2(-target.x, -target.z),
        0,
        "YXZ",
      );
      const d = target.length();
      ray.position.z = -(d + 2.25) * 0.5;
      ray.scale.z = Math.max(0, d - 2.25);
      barrel.rotation.z = age * (reduced ? 2 : 23);
    } else pivot.rotation.set(0, age * 0.55, 0);
    coins.count = 0;
    for (let i = 0; i < coins.instanceMatrix.count; i++) {
      const u = age * 0.72 - i / coins.instanceMatrix.count;
      if (u < 0 || (reduced && i % 4)) continue;
      const t = u % 1,
        a = i * 2.39 + Math.floor(u) * 1.61;
      const r = 0.69 + t * (1.85 + 1.6 * Math.sin(i) ** 2);
      coin.position.set(
        Math.sin(a) * r,
        3.8 + (6 + (i % 4)) * t - 13 * t * t,
        Math.cos(a) * r,
      );
      if (coin.position.y < 0.08) continue;
      coin.scale.setScalar(up);
      coin.rotation.set(0.36 * Math.sin(a), t * 11 + a, t * 5);
      coin.updateMatrix();
      coins.setMatrixAt(coins.count++, coin.matrix);
    }
    uploadInstances(coins);
  };
}
