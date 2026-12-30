import * as T from "three";
import { box, cyl, group, shape } from "../render/shapes";

const seam = 0x292621,
  brass = 0xb67b3a;

// Use the same weave density for each section of the trousers.
function fabric(g: T.Group, color: number, geo: T.BufferGeometry, z: number) {
  const { position: p, uv } = geo.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 38, p.getY(i) / 38);
  geo.computeVertexNormals();
  shape(g, geo, color, 0, 0, z, 1, 1, 1);
}

// Horizontal rings follow the belt, knees and boots.
type Section = [y: number, x: number, z: number, width: number, depth: number];
function cloth(
  g: T.Group,
  color: number,
  rings: Section[],
  flat = false,
  crease = 0,
) {
  const count = flat ? 32 : 16;
  const geo = new T.CylinderGeometry(1, 1, 1, count, rings.length - 1, true);
  const p = geo.attributes.position;
  const curve = (v: number) => (flat ? Math.sign(v) * Math.abs(v) ** 0.56 : v);
  for (let i = 0; i < p.count; i++) {
    const row = Math.floor(i / (count + 1));
    const [y, x, z, w, d] = rings[row];
    const u = curve(p.getX(i)),
      v = curve(p.getZ(i));
    const fold = crease * Math.sin(row * 1.7 + 4 * u) * u;
    p.setXYZ(i, x + w * u, y + 2 * fold, z + (d + fold) * v);
  }
  fabric(g, color, geo, 0);
}

export function trousers(g: T.Group) {
  const denim = 0x373a38,
    hide = 0x462e23;
  cloth(
    g,
    denim,
    [
      [-86, 46, -30, 65, 24],
      [-104, 46, -30, 67, 25],
      [-121, 46, -30, 63, 23],
      [-131, 46, -30, 44, 15],
    ],
    true,
  );
  cloth(
    g,
    hide,
    [
      [-87, 46, -30, 69, 26],
      [-89, 46, -30, 69, 29],
      [-101, 46, -30, 69, 29],
      [-103, 46, -30, 69, 26],
    ],
    true,
  );
  box(g, seam, 46, -95, 0, 24, 15, 2.6);
  for (const s of [-1, 1]) {
    box(g, brass, 46 + s * 11, -95, 1.8, 2.1, 16, 2.3);
    box(g, brass, 46, -95 + s * 7, 1.8, 22, 2.1, 2.3);
    box(g, denim, 46 + s * 35, -95, -2, 6, 18, 4);
    const leg = group(g, 46, 0, -25);
    cloth(
      leg,
      denim,
      [
        [-104, s * 32, -5, 32, 24],
        [-127, s * 32, -3, 31, 24],
        [-158, s * 33, 0, 26, 22],
        [-170, s * 35, 1, 22, 20],
        [-176, s * 35, 1, 24, 22],
        [-184, s * 35, 0, 21, 18],
        [-198, s * 37, 0, 22, 19],
        [-220, s * 39, -1, 18, 17],
        [-228, s * 40, -1, 22, 20],
        [-233, s * 40, -1, 18, 17],
      ],
      false,
      1.6,
    );
    const boot = group(leg, s * 40, 0, 0);
    boot.rotation.y = s * 0.17;
    cloth(
      boot,
      hide,
      [
        [-228, 0, 0, 18, 18],
        [-235, 0, 0, 19, 18],
        [-242, 0, 0, 17, 17],
        [-248, 0, 5, 17, 21],
        [-253, 0, 12, 18, 31],
        [-262, 0, 13, 19, 33],
        [-266, 0, 13, 19, 33],
      ],
      true,
    );
    cyl(boot, 0x261d1b, 0, -265, 13, 21, 8, 36);
    cyl(boot, 0x825438, 0, -262, 13, 20, 2, 35);
    for (let i = 0; i < 4; i++)
      box(
        boot,
        0x98785a,
        0,
        -235 - i * 4.2,
        18 + i * i,
        16,
        1.7,
        2,
      ).rotation.z = i % 2 ? 0.16 : -0.16;
  }
  box(g, brass, 52, -95, 2, 13, 1.7, 2);
}
