import { clamp } from "../../shared/math";
import * as T from "three";
import { Vector3 as V } from "three";
import type { Game } from "../sim";
import type { EffectPool } from "./effect-pool";

import { spin, spinPose } from "./spin";
import { corrida } from "./corrida";
import { footStreams, type suctionView, yardStreams } from "./suction";
import { blast, contacts } from "./roll";
import { flight } from "../yard";
import { beam, type Boss, pullReach } from "../actors";

export function attackEffects(
  pool: EffectPool,
  cam: T.PerspectiveCamera,
  reduced: MediaQueryList,
  drawAir: ReturnType<typeof suctionView>,
) {
  const { sphere, ring, circle, ridge, pipe, obj, line } = pool;
  const streakStart = new V(),
    streakEnd = new V();
  const lane = new T.PlaneGeometry(1, 1);
  const star = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      r = i % 2 ? 0.48 : 1;
    const x = r * Math.sin(a),
      y = r * Math.cos(a);
    if (i) star.lineTo(x, y);
    else star.moveTo(x, y);
  }
  const dizzyStar = new T.ShapeGeometry(star);

  function chargeEffects(b: Boss) {
    const { x, z, face, time: t } = b;
    const running = b.act === "Charge" && t >= 0;
    const locked = b.act === "Charge" && t >= -corrida.lock && !running;
    const dazed = b.act === "Dazed";
    if (dazed) {
      const fade = clamp((corrida.stun - t) * 3, 0, 1);
      for (let i = 0; i < 5; i++) {
        const a = (i * 2 * Math.PI) / 5 + (reduced.matches ? 0 : t * 2.9);
        const spark = obj(
          dizzyStar,
          i % 2 ? 0xffad29 : 0xffe26e,
          x + 1.9 * Math.sin(a),
          6.95 + 0.29 * Math.sin(a * 2),
          z + 1.9 * Math.cos(a),
          0.38 * fade,
        );
        spark.quaternion.copy(cam.quaternion);
        spark.rotateZ(a * 0.7);
      }
    }
    const sx = Math.sin(face),
      sz = Math.cos(face);
    const mark = (v: V, along: number, side: number) =>
      v.set(x + sx * along + sz * side, 0.081, z + sz * along - sx * side);
    if (locked) {
      const length = Math.hypot(b.landing.x - x, b.landing.z - z);
      const mid = mark(streakStart, length / 2, 0);
      const floor = obj(lane, 0xf77a1a, mid.x, 0.042, mid.z, 1, 0.14);
      floor.scale.set(2 * corrida.radius, length, 1);
      floor.rotation.set(-Math.PI / 2, 0, face);
      const progress = 1 + t / corrida.lock;
      for (const side of [-1, 1]) {
        const edge = side * corrida.radius;
        line(
          mark(streakStart, 0, edge),
          mark(streakEnd, length, edge),
          0xffbd42,
          0.055,
          0.86,
        );
        for (let d = 3; d < length - 1; d += 3.2) {
          const bright = reduced.matches
            ? 0.7
            : 0.65 + 0.3 * Math.cos(d * 0.47 - progress * 6.28);
          line(
            mark(streakStart, d - 0.8, side * 1.25),
            mark(streakEnd, d, 0),
            0xffe486,
            0.085,
            bright,
          );
        }
      }
    }
    const landing = b.act === "Brake" || dazed;
    if (landing && t > 0.42) return;
    // Hooves scrape the dirt before the charge. The wake follows the
    // actual run, and the skid throws a short fan of soil to either side.
    const count = reduced.matches ? 5 : running || landing ? 22 : 10;
    for (let i = 0; i < count; i++) {
      const seed = i * 0.618;
      const u = landing ? t / 0.42 : (seed + (t + 3) * 2.5) % 1;
      const side = (i % 2 ? 1 : -1) * (1.32 + (landing ? u * 3 : u * 1.3));
      const d = running
        ? -2.8 - Math.min(t * corrida.speed, u * 8)
        : landing
          ? Math.cos(i * 2.4) * 3.1
          : 2.1 - u * 1.5;
      const dust = obj(
        sphere,
        i % 3 ? 0xc38f58 : 0x71412c,
        x + sx * d + sz * side,
        0.1 + u * (1 - u) * (running || landing ? 6 : 2),
        z + sz * d - sx * side,
        (running || landing ? 0.48 : 0.23) * (1 + 0.4 * Math.cos(i)),
        (1 - u) * 0.78,
      );
      dust.scale.y *= 0.72;
    }
  }

  // The outer edge stays on the damage boundary throughout the warning.
  function spinDust(x: number, z: number, h: number, face: number) {
    const age = h - spin.active;
    if (age < 0) {
      const wind = h < 0;
      const r = spin.radius;
      obj(ring, wind ? 0xffc13e : 0xff672a, x, 0.076, z, r, wind ? 0.9 : 0.53);
      obj(circle, 0xda4412, x, 0.044, z, r, wind ? 0.11 : 0.055);
      // Tangential marks distinguish this warning from a jump landing.
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4 + (reduced.matches ? 0 : h * 2);
        const px = x + (r - 0.8) * Math.sin(a);
        const pz = z + (r - 0.8) * Math.cos(a);
        const trail = obj(sphere, 0xffe88a, px, 0.097, pz, 1, 0.82);
        trail.scale.set(0.7, 0.04, 0.1);
        trail.rotation.y = a;
      }
    }
    if (h < 0) return;
    if (age < 0.38) {
      // Two bands of soil follow the hooves, then fall outwards on landing.
      for (let j = 0; j < (reduced.matches ? 8 : 24); j++) {
        const u =
          ((j * 0.618 + Math.min(h, spin.active) * 2.7) % 1) +
          Math.max(0, age) / 0.38;
        if (u >= 1) continue;
        const a = face + j * 2.4 - u * 0.8;
        const r = 3.2 + 3.55 * u;
        const size = 0.13 + u * 0.38;
        const dust = obj(
          sphere,
          j % 3 ? 0xcaa877 : 0x7d4929,
          x + r * Math.sin(a),
          0.1 + (0.7 + 0.5 * Math.sin(j)) * Math.sin(Math.PI * u),
          z + r * Math.cos(a),
          size,
          (1 - u) * 0.8,
        );
        dust.rotation.y = a;
        dust.scale.x *= 1.65;
      }
    }
    if (age < 0 && !reduced.matches) {
      const opacity = 0.62 * spinPose(h).spread;
      for (let j = 0; j < 8; j++) {
        const a = face + (j * Math.PI) / 4;
        const r = 4.65 + 0.47 * (j % 2);
        const y = 1.75 + 0.45 * Math.sin(j * 7 + h * 6);
        line(
          streakStart.set(x + r * Math.sin(a), y, z + r * Math.cos(a)),
          streakEnd.set(
            x + r * Math.sin(a - 0.44),
            y - 0.17,
            z + r * Math.cos(a - 0.44),
          ),
          0xffe3ab,
          0.041,
          opacity,
        );
      }
    }
  }

  return function drawAttack(
    g: Game,
    b: Boss,
    t: number,
    contactX: number,
    contactZ: number,
    snowy: boolean,
  ) {
    const { x, z, face, act, time: h } = b;
    const p = g.p;
    if (act === "Charge" || act === "Brake" || act === "Dazed") {
      chargeEffects(b);
      return;
    }
    const warn = h < 0;
    if (act === "Roll" || (act === "Blast" && warn)) {
      const toward = Math.atan2(p.x - x, p.z - z);
      const distance = Math.hypot(p.x - x, p.z - z);
      const charging = act === "Blast";
      const pullAge = charging ? blast.pullTime + blast.windup + h : h;
      const heat = T.MathUtils.smoothstep(
        pullAge,
        blast.pullTime - 1,
        blast.pullTime,
      );
      const collapse = charging ? 1 + h / blast.windup : 0;
      const flowClock = snowy
        ? t * (warn ? 0.57 : 1.15)
        : 1 + pullAge * (pullAge < 0 ? 0.57 : 1.15);
      const streams = snowy ? yardStreams : yardStreams + footStreams;
      for (let j = 0; j < streams; j++) {
        // Keep the original low sweep toward the pig. The extra lanes
        // start just beside the player's feet, even at close range.
        const feet = j >= yardStreams;
        const u = (j * 0.618 + flowClock) % 1;
        const radius = feet
          ? 2 + (1 - u) * Math.max(2, Math.min(pullReach, distance) - 0.75)
          : 3 + (1 - u) * (j % 2 ? pullReach - 3 : 11);
        const r = radius * (1 - 0.8 * collapse);
        const a =
          toward +
          (feet
            ? (j % 2 ? 1 : -1) * (0.12 + 0.12 * Math.sin(j * 13)) + u * 0.11
            : (j % 2 ? 0.69 * Math.sin(j * 32) : j * 2.4) + u * 0.43);
        const y = feet
          ? 0.09 + u * u * (0.6 + 0.4 * Math.cos(j))
          : 0.14 + (1 + Math.sin(j * 3.1)) * 0.68 * u;
        const start = streakStart.set(
          x + r * Math.sin(a),
          y,
          z + r * Math.cos(a),
        );
        const length = snowy
          ? 1.6
          : (2.25 + 0.53 * Math.sin(j * 43)) * (1 - collapse);
        const end = streakEnd.set(
          x + (r + length) * Math.sin(a - 0.053),
          y * (snowy ? 0.86 : 0.57),
          z + (r + length) * Math.cos(a - 0.053),
        );
        const fade = Math.sin(Math.PI * u);
        if (snowy) line(start, end, 0xe1d6b9, 0.027, fade * 0.64);
        else
          drawAir.streak(
            j,
            start,
            end,
            fade ** 0.6 * (1 - collapse) * (reduced.matches ? 0.48 : 1),
            heat * (1 - T.MathUtils.smoothstep(r, 3.8, 8.5)),
          );
        if (!feet) {
          const mud = obj(
            pipe,
            0x69462b,
            start.x,
            y,
            start.z,
            (0.108 + 0.053 * Math.sin(j)) *
              (snowy ? 1 : (1 - collapse) * fade ** 0.35),
          );
          mud.rotation.z = t * 9 + j;
          if (!snowy) mud.rotation.x = j + t * 6;
        }
      }
    }
    if (act === "Spin") {
      spinDust(x, z, h, face);
    } else if (act === "Roll") {
      if (!snowy) {
        if (h >= blast.pullTime * 0.5)
          obj(ring, 0xffcb49, x, 0.063, z, blast.radius, 0.78);
        return;
      }
      for (const at of contacts) {
        const age = h - at;
        if (age < 0 || age > 0.32) continue;
        const u = age / 0.32;
        for (let j = 0; j < 14; j++) {
          const a = b.face + j * 2.4,
            r = 1.55 + u * (1.5 + Math.sin(j * 31));
          const px = contactX + r * Math.sin(a),
            pz = contactZ + r * Math.cos(a);
          const y = 0.07 + u * (1 - u) * (1.3 + Math.sin(j * 7));
          const puff = obj(
            sphere,
            j % 3 ? 0xb5ab93 : 0x705038,
            px,
            y,
            pz,
            0.19 + u * 0.36,
            (1 - u) * 0.55,
          );
          puff.scale.y *= 0.54;
        }
      }
    } else if (act === "Blast") {
      if (warn) {
        const k = -h / blast.windup;
        obj(ring, 0xffcb49, x, 0.063, z, blast.radius, 0.9);
        obj(ring, 0xff891c, x, 0.1, z, 2 + (blast.radius - 2) * k, 0.84);
        obj(circle, 0xff640c, x, 0.05, z, blast.radius, 0.27 - 0.18 * k);
      } else if (h < 0.58) {
        const u = h / 0.58;
        const radius = 2.7 + (blast.radius - 2.7) * (1 - (1 - u) ** 3);
        const heat = (1 - u) ** 2;
        obj(circle, 0xff9218, x, 0.07, z, radius, 0.68 * heat);
        const shock = obj(ridge, 0xffe6aa, x, 0.46, z, radius, 0.8 * heat);
        shock.scale.y = 1.15 * (1 - u);
        obj(ring, 0xffecb2, x, 0.14, z, radius, 1 - u);
      }
    } else if (act === "Shockwave" || act === "Slam") {
      const at = b.landing,
        slam = act === "Slam";
      if (warn) {
        const radius = 7;
        if (slam) {
          obj(ring, 0xffcb49, at.x, 0.063, at.z, radius, 0.82);
          obj(
            ring,
            0xff7624,
            at.x,
            0.075,
            at.z,
            radius * (1 + Math.min(1, -h) * 0.48),
            0.64,
          );
        }
        if (slam)
          obj(
            circle,
            0xdf3e11,
            at.x,
            0.035,
            at.z,
            radius,
            0.105 + 0.055 * Math.cos(h * 14),
          );
      } else {
        // The brown pressure front is cosmetic. Nastya's wave travels through the terrain.
        if (h < 0.78) {
          const u = h / 0.78,
            fade = (1 - u) ** 1.15;
          const radius = 1.6 + 5.4 * (1 - (1 - u) ** 3);
          if (slam)
            for (let j = 0; j < 3; j++) {
              const r = radius - j * (0.3 + u * 0.88);
              obj(
                ring,
                j === 0 ? 0xffdda4 : 0xad835a,
                x,
                0.11 + j * 0.055,
                z,
                r,
                fade * (j === 0 ? 1 : 0.76),
              );
              if (j === 0) {
                const lip = obj(ridge, 0xd4a26b, x, 0.13, z, r, fade * 0.9);
                lip.scale.y = 0.39 * fade;
              }
            }
          for (let k = 0; k < 22; k++) {
            const a = k * 2.4,
              r = radius * (0.86 + 0.12 * Math.sin(k * 57));
            const cloud = obj(
              sphere,
              k % 3 ? 0xab9375 : 0x89765a,
              x + Math.sin(a) * r,
              0.11 + u * 0.5,
              z + Math.cos(a) * r,
              1,
              0.48 * fade,
            );
            cloud.scale.set(
              0.86 + u * 1.25,
              0.17 + u * (1 + 0.45 * Math.sin(k)),
              0.85 + u,
            );
            const f = clamp(h / (0.42 + 0.015 * k), 0, 1);
            if (f < 1) {
              const d = 2 + f * (3.3 + 1.5 * Math.sin(k * 35));
              const clod = obj(
                pipe,
                k % 2 ? 0x492c1c : 0x69513a,
                x + Math.sin(a) * d,
                4 * f * (1 - f) * (1.7 + 0.9 * Math.cos(k)),
                z + Math.cos(a) * d,
                0.065 + 0.08 * Math.abs(Math.sin(k * 9)),
              );
              clod.rotation.set(k + f * 9, f * 6, k);
            }
          }
        }
      }
    } else if (act === "Acid rain") {
      for (const path of b.paths) {
        if (!path.blocked && h < 1.23)
          obj(ring, 0xdbff16, path.b.x, 0.06, path.b.z, 2.05);
        if (warn) continue;
        const u = h / 1.23;
        if (u <= path.u) {
          const p = flight(path.start, path.b, u, path.height);
          obj(sphere, 0xb4ca16, p.x, p.y, p.z, 0.48);
        } else if (path.blocked && u < path.u + 0.2) {
          const p = path.impact;
          obj(sphere, 0x9ca10d, p.x, p.y, p.z, 0.85, 0.66);
        }
      }
    } else if (act === "Laser eyes") {
      for (const side of [-1, 1]) {
        const { o, end } = beam(b, side),
          laser = g.night && side === 1 ? 0x27fa69 : 0xff143c;
        const start = new V(o.x, 4.26, o.z),
          stop = new V(end.x, 1.67, end.z);
        if (warn) {
          obj(sphere, laser, o.x, start.y, o.z, 0.4 + 0.16 * Math.sin(t * 20));
          line(start, stop, laser, 0.036, 0.68);
        } else {
          line(start, stop, laser, 0.21, 0.95);
          line(start, stop, 0xfff9bf, 0.084);
          obj(sphere, laser, stop.x, stop.y, stop.z, 0.55);
        }
      }
    }
  };
}
