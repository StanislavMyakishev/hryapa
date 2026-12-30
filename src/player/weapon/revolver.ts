import * as T from "three";
import { grade, surface } from "../../render/retro";
import { bake, box, group, shape } from "../../render/shapes";

const oxide = 0x24222a,
  iron = 0x48515d,
  steel = 0x727c89,
  edge = 0xb7ad94;
const brass = 0xd89548,
  gold = 0xf7cb7f,
  bronze = 0x884a28;
const quarter = Math.PI / 2;

// Draw in firing order from the end of the buffer. As the cylinder turns
// one sixth of a turn, the next live round lines up with the hammer.
export const chambers = Array.from({ length: 6 }, (_, i) => {
  const angle = ((i + 2) * Math.PI) / 3;
  return { x: 50 * Math.cos(angle), y: 50 * Math.sin(angle) };
});

export function showRounds(mesh: T.Mesh, count: number) {
  const geo = mesh.geometry;
  const perRound =
    (geo.index ?? geo.attributes.position).count / chambers.length;
  geo.setDrawRange(0, count * perRound);
}

// Long fine scratches on blued steel, broader grain on the walnut stock.
// Keep the two finishes in separate halves of one small texture.
function finish() {
  const pixels = new Uint8Array(128 * 128 * 4);
  let seed = 41;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < 128; y++) {
    const streak = noise();
    for (let x = 0; x < 128; x++) {
      const i = (y * 128 + x) * 4;
      const patina = Math.sin(0.22 * x + 0.37 * y) * Math.cos(0.16 * y);
      let value = 190 + 25 * noise() + 16 * patina + 27 * streak;
      if (y < 64) {
        const grain = Math.sin(x * 0.95 + 0.06 * y + 2.6 * patina);
        value = 189 + 27 * grain + 23 * patina + 16 * noise();
        if (
          x > 14 &&
          x < 104 &&
          y > 8 &&
          y < 55 &&
          ((x + y) % 7 === 0 || (x - y) % 7 === 0)
        )
          value *= 0.63;
      } else if (
        Math.abs(Math.sin(0.11 * x + 11.7 * y)) > 0.95 &&
        streak > 0.65
      )
        value = 255;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = value;
      pixels[i + 3] = 255;
    }
  }
  const map = surface(new T.DataTexture(pixels, 128, 128));
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return grade(
    new T.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      map,
      metalness: 0.16,
      roughness: 0.57,
    }),
  );
}

// All parts use the same local millimetres as the hand. A ring profile gives
// narrow polished bevels without smoothing the broad faces of the castings.
function turned(
  root: T.Group,
  color: number,
  x: number,
  y: number,
  sides: number,
  ...profile: [z: number, radius: number, flute?: number][]
) {
  const geo = new T.CylinderGeometry(1, 1, 1, sides, profile.length - 1, true);
  const { position, uv } = geo.attributes;
  profile.forEach(([z, radius, depth = 0], i) => {
    for (let j = 0; j <= sides; j++) {
      const a = (-2 * Math.PI * (j + 0.5)) / sides;
      const k = i * (sides + 1) + j;
      // Six tapered flutes milled between the chambers.
      const inset = depth > 0 && (j % 6 === 2 || j % 6 === 3);
      const r = inset ? radius - depth : radius;
      position.setXYZ(k, r * Math.cos(a), r * Math.sin(a), z);
      // Negative U marks the oiled recesses until baking assigns the vertex colours.
      const u = i / (profile.length - 1);
      uv.setXY(k, inset ? -u : u, j / sides);
    }
  });
  geo.computeVertexNormals();
  return shape(root, geo, color, x, y, 0, 1, 1, 1);
}

function pin(
  root: T.Group,
  color: number,
  x: number,
  y: number,
  z: number,
  r: number,
  d: number,
) {
  return shape(
    root,
    new T.CylinderGeometry(0.93, 1, 1, 8),
    color,
    x,
    y,
    z,
    r,
    d,
    r,
  );
}

// A stamping sits flush against its backing. Only the rim projects.
const stamp = new T.CircleGeometry(1, 8);
function disc(
  g: T.Group,
  color: number,
  x: number,
  y: number,
  z: number,
  r: number,
  h = r,
) {
  shape(g, stamp, color, x, y, z, r, h, 1);
}

// Rounded walnut sides between the steel neck and flared butt plate.
// Each profile row gives height, front, back, half width and heel rise.
function stock(g: T.Group) {
  type Row = [number, number, number, number, number];
  const neck: Row = [-99, 2, 104, 35, -5];
  const foot: Row = [-221, 36, 152, 47, 13];
  const trim: Row = [-225, 36, 153, 47, 13];
  const sides = 20;
  const round = (t: number) => Math.sign(t) * Math.pow(Math.abs(t), 0.73);
  function shell(color: number, rows: Row[], wood = false) {
    const geo = new T.CylinderGeometry(1, 1, 1, sides, rows.length - 1, true);
    const { position, uv } = geo.attributes;
    for (let i = 0; i < position.count; i++) {
      const [y, front, back, width, rise] = rows[Math.floor(i / (sides + 1))];
      const depth = 0.5 + 0.5 * round(position.getZ(i));
      position.setXYZ(
        i,
        width * round(position.getX(i)),
        y + rise * (depth - 0.5),
        T.MathUtils.lerp(front, back, depth),
      );
      // Wood occupies the bottom strip of the finish atlas.
      if (wood) uv.setXY(i, Math.abs(uv.getX(i) * 2 - 1), uv.getY(i) - 1);
    }
    geo.computeVertexNormals();
    shape(g, geo, color, 0, 0, 0, 1, 1, 1);
  }
  shell(iron, [
    [-76, 63, 63, 0, 0],
    [-77, 42, 94, 17, -2],
    [-84, -5, 106, 25, -5],
    [-92, -2, 108, 31, -5],
    neck,
  ]);
  const walnut: Row[] = [
    neck,
    [-105, 4, 103, 38, -3],
    [-122, 5, 105, 41, 1],
    [-150, 15, 112, 43, 3],
    [-178, 26, 121, 42, 6],
    [-197, 33, 134, 43, 9],
    [-212, 36, 148, 46, 12],
    foot,
  ];
  shell(0xaf5c32, walnut, true);
  // Follow the same curve with a slim blued steel backstrap.
  const strap = new T.PlaneGeometry(1, 1, 4, walnut.length - 1);
  const pos = strap.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [y, , back, , rise] = walnut[Math.floor(i / 5)];
    const x = pos.getX(i) * 2;
    pos.setXYZ(i, 8 * x, y + rise / 2, back + 1.8 - 3.2 * x * x);
  }
  strap.computeVertexNormals();
  shape(g, strap, iron, 0, 0, 0, 1, 1, 1);
  shell(brass, [foot, trim]);
  shell(iron, [
    trim,
    [-230, 36, 153, 47, 13],
    [-234, 43, 146, 41, 13],
    [-234, 94, 94, 0, 0],
  ]);
  for (const s of [-1, 1]) {
    pin(g, bronze, 43 * s, -156, 66, 10, 4).rotation.z = -s * quarter;
    pin(g, gold, 45 * s, -156, 66, 6, 2).rotation.z = -s * quarter;
    box(g, oxide, 46 * s, -156, 66, 2, 2, 9).rotation.x = 0.6;
  }
}

function frame(g: T.Group) {
  // Barrel, interrupted sight rib, ejector rod and dovetailed front sight.
  turned(
    g,
    iron,
    0,
    11,
    8,
    [-357, 32],
    [-350, 39],
    [-170, 39],
    [-151, 44],
    [-115, 44],
  );
  turned(g, edge, 0, 11, 8, [-358, 31], [-353, 37], [-350, 39]);
  turned(g, oxide, 0, 11, 8, [-358, 32], [-358, 12], [-354, 10]);
  for (const z of [-340, -158]) {
    turned(
      g,
      steel,
      0,
      11,
      8,
      [z - 7, 39],
      [z - 5, 42],
      [z + 5, 42],
      [z + 7, 39],
    );
    turned(g, brass, 0, 11, 8, [z - 2, 42.4], [z + 1, 42.4]);
  }
  turned(g, steel, 0, -29, 8, [-325, 0], [-325, 11], [-319, 14], [-120, 14]);
  box(g, oxide, 0, 48, -223, 25, 11, 194);
  box(g, steel, 0, 55, -207, 34, 6, 265);
  box(g, edge, 0, 58, -229, 6, 2, 210);
  box(g, oxide, 0, 65, -322, 15, 17, 28);
  box(g, 0xff792e, 0, 72, -314, 10, 13, 26);
  for (const s of [-1, 1]) {
    box(g, brass, s * 36, 19, -247, 2, 3, 162);
    for (let j = 0; j < 4; j++)
      box(g, oxide, s * 36, 3, -189 - 14 * j, 2.4, 17, 7).rotation.x = 0.45;
  }

  // The cylinder swings out from under this bridge when reloading.
  box(g, iron, 0, 56, -23, 41, 20, 211);
  box(g, steel, 0, 67, -24, 42, 4, 210);
  box(g, oxide, 0, 69, -23, 20, 2, 203);
  box(g, iron, 0, -88, -30, 38, 17, 187);
  const bridge = group(g, -10);
  box(bridge, iron, 0, -84, 68, 19, 34, 30);
  box(bridge, steel, 0, -12, 78, 19, 122, 10);
  box(bridge, iron, 0, -10, 84, 14, 116, 5);
  for (const y of [-43, 13]) {
    disc(bridge, edge, 0, y, 87, 4.5);
    box(bridge, oxide, 0, y, 88, 6, 2, 1).rotation.z = 0.58;
  }
  for (const s of [-1, 1]) {
    box(g, edge, 16 * s, 74, 9, 10, 12, 22);
    box(g, oxide, 16 * s, 74, 15, 11, 12, 12);
    box(g, brass, 16 * s, 76, 21.5, 6, 5, 1.5);
  }
  // Angle the hammer back to clear the sight picture.
  const hammer = group(bridge, 0, 29, 76);
  hammer.rotation.x = 0.71;
  const lever = group(hammer, 0, -29, -76);
  box(lever, steel, 0, 55, 81, 17, 59, 22).rotation.x = 0.27;
  box(lever, iron, 0, 56, 93, 11, 52, 4).rotation.x = 0.27;
  const spur = group(lever, 0, 80, 89);
  spur.rotation.x = 0.16;
  box(spur, steel, 0, 0, 0, 32, 12, 37);
  box(spur, edge, 0, 4, 19, 32, 3, 2);
  box(spur, oxide, 0, -1, 19, 24, 5, 2);
  for (let i = 0; i < 5; i++) box(spur, edge, 0, 7, i * 7 - 14, 31, 2, 3);

  const guard = new T.TorusGeometry(43, 5, 6, 16);
  shape(g, guard, bronze, 0, -108, -58, 1.18, 0.8, 1).rotation.y = quarter;
  stock(g);
}

function drum(g: T.Group, rounds: T.Group) {
  turned(g, steel, 0, 0, 36, [-108, 78], [-86, 78, 11], [3, 78, 11], [30, 78]);
  // Raised bands sit just proud of the two ends of the fluted drum.
  for (const z of [-117, 40]) {
    turned(
      g,
      iron,
      0,
      0,
      12,
      [z - 14, 75],
      [z - 10, 81],
      [z + 10, 81],
      [z + 14, 75],
    );
    turned(g, edge, 0, 0, 12, [z + 7, 81.5], [z + 10, 81.5], [z + 14, 75.5]);
  }
  turned(g, oxide, 0, 0, 12, [-131, 0], [-131, 75]);
  turned(g, steel, 0, 0, 12, [54, 75], [57, 70], [57, 0]);
  // Extractor spindle exposed when the cylinder opens.
  pin(g, oxide, 0, 0, 61, 13, 8).rotation.x = quarter;
  disc(g, steel, 0, 0, 66, 9);
  disc(g, iron, 0, 0, 67, 5);
  for (const { x, y } of chambers) {
    // Keep the bevel and dark bore visible after the brass disappears.
    turned(g, iron, x, y, 8, [57.5, 22], [60, 19], [60, 17], [58, 15]);
    disc(g, 0x0e0b0c, x, y, 58, 17);
    pin(rounds, brass, x, y, 64, 18, 13).rotation.x = quarter;
    disc(rounds, gold, x, y, 71, 16);
    disc(rounds, bronze, x, y, 72, 9);
    disc(rounds, edge, x, y, 73, 6);
  }
}

export function makeRevolver(arm: T.Group) {
  const pistol = group(arm);
  pistol.name = "Revolver";
  const body = group(pistol);
  const cylinder = group(pistol, 0, -0.013, 0);
  cylinder.name = "Cylinder";
  const metal = finish();
  const rounds = new T.Group();
  frame(body);
  drum(cylinder, rounds);
  function finishPart(part: T.Group) {
    const mesh = bake(part, metal);
    const { uv, color } = mesh.geometry.attributes;
    for (let i = 0; i < uv.count; i++) {
      uv.setY(i, 0.5 + 0.47 * uv.getY(i));
      if (uv.getX(i) < 0) {
        uv.setX(i, -uv.getX(i));
        color.setXYZ(i, 0.027, 0.031, 0.04);
      }
    }
    mesh.geometry.scale(0.001, 0.001, 0.001);
    return mesh;
  }
  finishPart(body);
  const trigger = group(pistol, 0, -0.094, -0.052);
  trigger.name = "Trigger";
  box(trigger, steel, 0, -12, -2, 12, 26, 9).rotation.x = 0.15;
  box(trigger, edge, 0, -30, -8, 12, 17, 8).rotation.x = 0.56;
  finishPart(trigger);
  finishPart(cylinder);
  const cartridges = finishPart(rounds);
  cartridges.name = "Cartridges";
  cylinder.add(cartridges);
  const yoke = group(pistol, 0, -0.06, -0.115);
  box(yoke, iron, -0.5, 0, 0, 1, 0.024, 0.03);
  box(yoke, steel, -0.5, 0.009, 0.015, 1, 0.004, 0.002);
  bake(yoke, metal);
  return { pistol, cylinder, cartridges, yoke, trigger };
}
