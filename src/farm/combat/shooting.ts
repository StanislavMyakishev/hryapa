import type { Game } from "../sim";
import {
  type Boss,
  type player,
  range,
  offset,
  throatOpen,
  throatRadius,
  zone,
} from "../actors";
import { distance as dist, type Pt, coverFor } from "../yard";
import { classicRevolverDamage } from "../duel/duel";
import { feedingTiming } from "../intro/feeding";
import { skyRules } from "../hog-spin/sky-spin";
import { finale, type Apple } from "./finale";
import { rollPose } from "./roll";

// The snout sphere covers ordinary hits too. Only a front-facing shot
// through the plate earns a critical, with a little room for jaw travel.
function hitsThroat(
  face: number,
  mouth: Pt & { y: number },
  p: ReturnType<typeof player>,
  dx: number,
  dy: number,
  dz: number,
) {
  const s = Math.sin(face),
    c = Math.cos(face);
  const facing = -dx * s - dz * c;
  if (facing <= 0.32) return false;
  const depth = ((p.x - mouth.x) * s + (p.z - mouth.z) * c) / facing;
  const side =
    (p.x + dx * depth - mouth.x) * c - (p.z + dz * depth - mouth.z) * s;
  const height = 1.85 + p.y + dy * depth - mouth.y;
  return (
    depth > 0 &&
    (side / (throatRadius + 0.08)) ** 2 +
      (height / (throatRadius + 0.11)) ** 2 <=
      1
  );
}

// HUD range feedback and a live round follow exactly the same shot ray.
export function fireShot(g: Game, preview: boolean) {
  if (
    g.duel &&
    (preview ||
      !g.duel.aiming ||
      g.duel.stage !== "shoot" ||
      !g.p.ammo ||
      g.p.cd > 1e-8)
  )
    return false;
  if (
    g.practice?.leaving ||
    g.drawTime < feedingTiming.draw ||
    (!preview && g.loading)
  )
    return false;
  const m = g.hand.mount;
  const p =
    m.active(g) && !g.slots?.spin
      ? {
          ...g.p,
          x: g.p.x + m.dx,
          y: g.p.y + m.dy,
          z: g.p.z + m.dz,
        }
      : g.p;
  const rapid = g.slots?.prize === "minigun";
  const hand = g.hand.active(g) ? g.hand : undefined;
  // Keep the round in the cylinder while the muzzle is folded up against cover.
  if (hand && m.active(g) && m.body.fold > 0.01) return false;
  const yaw = p.yaw + (hand?.x ?? 0),
    pitch = p.pitch + (hand?.y ?? 0);
  const aim = hand ? { ...p, yaw, pitch } : p;
  if (g.night?.gun) return preview ? false : g.night.fire(g, aim);
  if (!preview) hand?.fired(g);
  if (!preview) {
    if (g.night) g.night.lastGun = 0;
    if (!rapid) g.p.ammo--;
    if (!g.practice) g.shotsFired++;
    g.p.cd = rapid ? skyRules.shot : 0.31;
    g.event("shot");
    if (g.duel) {
      g.p.cd = 0.78;
      g.duel.shoot();
      return;
    }
  }
  if (g.practice) {
    if (!preview) g.practice.shoot(g, aim);
    return false;
  }
  const dx = Math.sin(yaw),
    dz = -Math.cos(yaw),
    dy = Math.tan(pitch);
  const cabinet = g.slots?.hit(aim);
  let near = Math.min(
      coverFor(g.edition).wall(p, dx, dz),
      dy < 0 ? -(1.85 + p.y) / dy : 80,
      cabinet?.d ?? Infinity,
    ),
    solid = near,
    victim: Boss | undefined,
    weak = false;
  const test = (q: Pt & { y: number }, r: number) => {
    const x = q.x - p.x,
      y = q.y - 1.85 - p.y,
      z = q.z - p.z,
      h = x * dx + y * dy + z * dz,
      k = 1 + dy * dy,
      D = h * h - k * (x * x + y * y + z * z - r * r);
    if (D < 0 || h <= 0) return Infinity;
    // Jumping at the snout can put the eye inside the target sphere.
    // A forward shot is already touching it at the start of the ray.
    return Math.max(Number.EPSILON, (h - Math.sqrt(D)) / k);
  };
  for (const b of g.bs) {
    if (b.dead) continue;
    // Intersect a rotated ellipsoid in the boss frame so high shots miss
    // above the new low back and side shots can reach the haunches.
    const bodyHit = () => {
      const s = Math.sin(b.face),
        c = Math.cos(b.face),
        pose = rollPose(b),
        cr = Math.cos(pose.angle),
        sr = Math.sin(pose.angle),
        cp = Math.cos(pose.pitch),
        sp = Math.sin(pose.pitch);
      const local = (x: number, y: number, z: number) => {
        const u = x * c - z * s;
        const forward = x * s + z * c;
        const vertical = y * cp - forward * sp;
        return [
          (u * cr + vertical * sr) / 2.24,
          (vertical * cr - u * sr) / 2.17,
          (forward * cp + y * sp) / 4.31,
        ];
      };
      const o = local(
          p.x - b.x + s * 0.12 * cp - pose.side * c,
          1.85 + p.y - (3.37 + b.lift - pose.drop) + 0.12 * sp,
          p.z - b.z + c * 0.12 * cp + pose.side * s,
        ),
        v = local(dx, dy, dz);
      const dot = (a: number[], b: number[]) =>
        a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const h = dot(o, v),
        a = dot(v, v),
        d = h * h - a * (dot(o, o) - 1);
      return d < 0 ? Infinity : (-h - Math.sqrt(d)) / a;
    };
    const cheek = (side: number) => {
      const pose = rollPose(b),
        x = side * 2.54;
      return test(
        {
          ...offset(
            offset(b, b.face, 1.28),
            b.face + Math.PI / 2,
            pose.side + x * Math.cos(pose.angle) - 0.4 * Math.sin(pose.angle),
          ),
          y:
            b.lift +
            3.37 -
            pose.drop +
            x * Math.sin(pose.angle) +
            0.4 * Math.cos(pose.angle),
        },
        1.49,
      );
    };
    const body =
        g.night?.stage === "santa"
          ? Math.min(bodyHit(), cheek(-1), cheek(1))
          : bodyHit(),
      mouth = zone(b),
      spot = test(mouth, b.act === "Finish" ? 0.95 : 0.76);
    // A steep shot at an apple may cross the snout sphere. Only the
    // physical body and cover can hide a flying apple.
    if (body > 0) solid = Math.min(solid, body);
    const hit = Math.min(body, spot);
    if (hit > 0 && hit < near) {
      near = hit;
      victim = b;
      weak =
        spot <= body + 0.05 &&
        isFinite(spot) &&
        (!!g.night ||
          (throatOpen(b, g.t) && hitsThroat(b.face, mouth, p, dx, dy, dz)));
    }
  }
  if (g.finale) {
    let apple: Apple | undefined;
    for (const a of g.finale.apples) {
      if (a.state !== "flying") continue;
      const hit = test(a, finale.radius);
      if (hit > 0 && hit < solid) {
        solid = hit;
        apple = a;
      }
    }
    if (apple) {
      const far = dist(g.p, apple) > range;
      if (preview) return far;
      if (!far) g.finale.reflect(g, apple);
      else g.event("far", apple.x, apple.y, apple.z);
      return;
    }
  }
  if (cabinet?.reel && near === cabinet.d && g.slots?.aiming) {
    if (!preview) g.slots.stopReel(p, g.slotSound);
    return false;
  }
  const prop = g.night?.target(aim, near);
  if (prop) {
    if (!preview) g.night!.break(g, prop);
    return false;
  }
  const far = victim && dist(g.p, victim) > range;
  if (preview) return far;
  const x = p.x + dx * near,
    y = 1.85 + p.y + dy * near,
    z = p.z + dz * near;
  if (victim && !far && g.bulletproof(victim)) {
    g.event("ricochet", x, y, z, victim.i);
    return;
  }
  if (!victim && near >= 80) return;
  g.event(
    far ? "far" : victim ? (weak ? "crit" : "hit") : "dust",
    x,
    y,
    z,
    victim?.i,
  );
  if (victim && !far) {
    const revolver = g.night ? 10 : classicRevolverDamage;
    g.damage(victim, rapid ? skyRules.minigunDamage : revolver, weak);
  }
}
