import * as T from "three";
import { Vector3 as V } from "three";
import type { Game } from "../sim";
import type { EffectPool } from "../combat/effect-pool";

import { width, depth } from "../yard";

export function nightEffects(
  pool: EffectPool,
  paint: CanvasRenderingContext2D,
  stain: (x: number, z: number, c: string, size: number) => void,
  markGround: () => void,
) {
  const { sphere, ring, circle, obj, line } = pool;
  const paintedFX = new WeakSet<object>();
  const trail = new Map<number, { x: number; z: number; side: number }>();
  function effectsNight(g: Game) {
    const n = g.night!,
      p = g.p,
      t = g.t;
    for (const [i, a] of [p, ...g.bs].entries()) {
      if ("dead" in a ? a.dead || a.lift : a.y) continue;
      const q = trail.get(i);
      if (q && Math.hypot(q.x - a.x, q.z - a.z) < (i ? 1.3 : 1.05)) continue;
      if (
        q &&
        i &&
        "hp" in a &&
        a.hp < 70 &&
        Math.hypot(q.x - a.x, q.z - a.z) < 3
      ) {
        paint.strokeStyle = "#69030490";
        paint.lineWidth = 5;
        paint.beginPath();
        paint.moveTo(512 + (q.x * 512) / width, 512 + (q.z * 512) / depth);
        paint.lineTo(512 + (a.x * 512) / width, 512 + (a.z * 512) / depth);
        paint.stroke();
      }
      const side = -(q?.side ?? 1),
        angle = "face" in a ? a.face : -a.yaw;
      trail.set(i, { x: a.x, z: a.z, side });
      for (const k of i ? [-1, 1] : [side]) {
        paint.save();
        paint.translate(512 + (a.x * 512) / width, 512 + (a.z * 512) / depth);
        paint.rotate(-angle);
        paint.fillStyle =
          i && "hp" in a && a.hp < 110 ? "#610809aa" : "#44323772";
        paint.fillRect(k * (i ? 16 : 2), 0, i ? 6 : 3, i ? 9 : 5);
        if (i) paint.fillRect(k * 16, 33, 6, 9);
        paint.restore();
        markGround();
      }
    }
    // Keep leaving footprints on the walk to the barn. The combat clock
    // has stopped, so projectiles, tethers and pickups would hang in midair.
    if (g.afterFight) return;
    for (const o of n.props)
      if (o.fire > 0) {
        for (let j = 0; j < 7; j++) {
          const u = (t * 2 + j * 0.37) % 1;
          obj(
            sphere,
            o.kind === "wire" ? 0x76ebff : j % 2 ? 0xff4800 : 0xffb528,
            o.x + Math.sin(j * 7) * o.r,
            u * 1.7 + 0.3,
            o.z + Math.cos(j * 7) * o.r,
            0.45 * (1 - u),
            0.83,
          ).scale.y *= 2.6;
        }
      }
    for (const d of n.drops) {
      obj(sphere, 0xc93232, d.x, 0.48 + 0.11 * Math.sin(t * 5), d.z, 0.48);
      obj(ring, 0xffcb45, d.x, 0.08, d.z, 0.84);
    }
    const from = g.bs[n.caster];
    const mouth = new V(
      from.x + 3 * Math.sin(from.face),
      from.lift + 2.8,
      from.z + 3 * Math.cos(from.face),
    );
    function rope(to: T.Vector3) {
      let last = mouth;
      for (let j = 1; j <= 12; j++) {
        const v = mouth.clone().lerp(to, j / 12);
        v.y += Math.sin((j * Math.PI) / 12) * (0.24 * Math.cos(t * 7) - 0.65);
        line(last, v, j % 2 ? 0x850916 : 0xcd5351, 0.15);
        last = v;
      }
    }
    if (n.pull > 0) rope(new V(p.x, p.y + 1.23, p.z));
    if (n.wind > 0 && n.turn % 3 === 2)
      obj(ring, 0xff7744, from.x, 0.08, from.z, 9, 0.63);
    for (const s of n.shots) {
      if (s.kind === "gift" || s.kind === "ember") continue;
      if (s.kind === "guts") rope(new V(s.x, s.y, s.z));
      const ice = s.kind === "ice" || s.kind === "snow";
      const m = obj(
        sphere,
        ice
          ? 0xccdeec
          : s.kind === "turkey"
            ? 0x9a6047
            : s.kind === "shard"
              ? 0xffdf8f
              : 0xbd1928,
        s.x,
        s.y,
        s.z,
        s.kind === "ice" ? 1.03 : s.kind === "shard" ? 0.11 : 0.48,
      );
      m.rotation.set(t * 9, 0, t * 6);
      m.scale.y *= 1.24;
      if (s.kind === "turkey")
        for (const k of [-1, 1])
          obj(
            sphere,
            0xe8c5a1,
            s.x + 0.36 * k,
            s.y + 0.33 * Math.sin(t * 9),
            s.z + 0.42 * Math.cos(t * 9),
            0.17,
          );
      if (s.kind === "hail") obj(circle, 0x951922, s.x, 0.056, s.z, 0.86, 0.54);
    }
    for (const f of n.fx) {
      const u = f.age / 0.65;
      if (!paintedFX.has(f)) {
        paintedFX.add(f);
        stain(f.x, f.z, f.color === 0xeee7d3 ? "#dceae9" : "#730714be", 14);
      }
      for (let j = 0; j < 10; j++) {
        const r = u * f.r * 0.72,
          a = j * 2.4;
        const h = 0.14 + u * (1 - u) * (4 + j);
        obj(
          sphere,
          f.color === 0xeee7d3 && j % 3 === 0
            ? 0x930b0d
            : j % 4
              ? f.color
              : 0xffcf98,
          f.x + r * Math.sin(a),
          h,
          f.z + r * Math.cos(a),
          (0.15 + 0.04 * j) * (1 - u),
        ).scale.y *= 1.4;
      }
    }
  }

  return { draw: effectsNight, reset: () => trail.clear() };
}
