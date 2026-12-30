import type { Game } from "../../farm/sim";
import { depth, width, coverFor, trough, type Pt } from "../../farm/yard";

// Distance along a swept barrel. The fence rails have real gaps; the player
// can aim above them or jump across the trough without hitting an infinite wall.
function boxEntry(
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  w: number,
  h: number,
  d: number,
) {
  dx ||= 1e-10;
  dy ||= 1e-10;
  dz ||= 1e-10;
  const x0 = (-w - x) / dx,
    x1 = (w - x) / dx,
    y0 = (-h - y) / dy,
    y1 = (h - y) / dy,
    z0 = (-d - z) / dz,
    z1 = (d - z) / dz;
  const start = Math.max(
    0,
    Math.min(x0, x1),
    Math.min(y0, y1),
    Math.min(z0, z1),
  );
  return start <= Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1))
    ? start
    : Infinity;
}

const radius = 0.068;
function fence(
  along: number,
  out: number,
  y: number,
  da: number,
  du: number,
  dy: number,
) {
  if (out < -2.35 || y > 4.1) return Infinity;
  let gap = Math.min(
    boxEntry(
      along,
      y - 0.5,
      out,
      da,
      dy,
      du,
      60,
      0.11 + radius,
      0.055 + radius,
    ),
    boxEntry(
      along,
      y - 1.24,
      out,
      da,
      dy,
      du,
      60,
      0.11 + radius,
      0.055 + radius,
    ),
  );
  const first = Math.floor(along / 2) * 2;
  for (let post = first; post <= first + 2; post += 2)
    gap = Math.min(
      gap,
      boxEntry(
        along - post,
        y - 0.87,
        out,
        da,
        dy,
        du,
        0.115 + radius,
        0.87 + radius,
        0.115 + radius,
      ),
    );
  return gap;
}

const ct = Math.cos(trough.yaw),
  st = Math.sin(trough.yaw);
function probe(
  p: Pt,
  height: number,
  dx: number,
  dy: number,
  dz: number,
  winter: boolean,
) {
  const x = p.x - trough.x,
    z = p.z - trough.z;
  return Math.min(
    coverFor(winter ? "winter" : "classic").wall(p, dx, dz, 2.25, radius),
    fence(p.x, Math.abs(p.z) - depth, height, dx, dz * Math.sign(p.z), dy),
    fence(p.z, Math.abs(p.x) - width, height, dz, dx * Math.sign(p.x), dy),
    winter
      ? Infinity
      : boxEntry(
          x * ct - z * st,
          height - trough.height / 2,
          x * st + z * ct,
          dx * ct - dz * st,
          dy,
          dx * st + dz * ct,
          trough.length / 2 + radius,
          trough.height / 2 + radius,
          trough.width / 2 + radius,
        ),
  );
}

export function weaponClearance(g: Game) {
  const p = g.p,
    h = g.hand,
    m = h.mount;
  const yaw = p.yaw + h.x,
    pitch = p.pitch + h.y;
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw),
    forward = Math.cos(pitch);
  const x = p.x + m.dx,
    z = p.z + m.dz;
  const height = p.y + 1.85 + m.dy;
  // Test along the sights and again through the offset fore-end. The hand
  // shifts toward centre on raising the sights.
  const heavy = g.slots?.prize === "minigun";
  const side = (heavy ? 0.155 : 0.115) * (1 - h.focus);
  const dx = sin * forward,
    dy = Math.sin(pitch),
    dz = -cos * forward;
  const gap = Math.min(
    probe({ x, z }, height - 0.055, dx, dy, dz, !!g.night),
    probe(
      { x: x + side * cos, z: z + side * sin },
      height - (heavy ? 0.205 : 0.08) - 0.09 * (1 - h.focus),
      dx,
      dy,
      dz,
      !!g.night,
    ),
  );
  const cabinet =
    g.slots?.drop && g.slots?.hit({ ...p, x, z, y: p.y + m.dy, yaw, pitch });
  return cabinet ? Math.min(gap, cabinet.d / forward - radius) : gap;
}
