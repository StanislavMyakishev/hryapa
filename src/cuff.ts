import * as T from "three";
import { bake, group, shape } from "./shapes";

// A single strip wraps around the wrist. The first 32 rows are leather,
// the remaining rows are canvas. Metal fittings sample the white corner.
function fabric() {
  const width = 256,
    height = 96;
  const pixels = new Uint8Array(width * height * 4);
  let seed = 953;
  const grain = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let rgb: number[];
      const noise = grain();
      const edge = Math.min(y, 31 - y);
      if (edge >= 0) {
        const worn =
          Math.sin(0.16 * x + 0.09 * y) + Math.cos(0.27 * x - 0.48 * y);
        const thread = (x + (y > 16 ? 4 : 0)) % 8;
        if (edge === 5 || edge === 6) {
          rgb = thread < 5 ? [246, 203, 138] : [58, 31, 24];
        } else if (edge === 4 || edge === 7 || edge === 0) {
          rgb = [57, 29, 20];
        } else if (edge <= 2 || noise + worn * 0.18 > 1.04) {
          rgb = [170, 104, 61];
        } else {
          rgb = [119 + 14 * worn, 66 + 10 * worn, 42 + 7 * worn];
        }
      } else {
        const weave =
          ((x + y) % 3 ? 0 : 13) + 6 * Math.sin(x * 0.29 + y * 0.42);
        rgb = [83 + weave, 77 + weave, 54 + weave];
      }
      const shade =
        (0.72 + noise * 0.35) *
        ((y >= 32 && y <= 35) || (y >= 42 && y <= 44) || (y >= 53 && y <= 55)
          ? 0.61
          : 1);
      const i = 4 * (width * y + x);
      for (let k = 0; k < 3; k++) pixels[i + k] = Math.min(255, rgb[k] * shade);
      pixels[i + 3] = 255;
    }
  pixels.fill(255, 0, 4);
  const map = new T.DataTexture(pixels, width, height);
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}

const face = 2.32; // The inside of the wrist faces the camera on both hands.

function buildCuff() {
  const parts = new T.Group();
  // Same local millimetres as the hand. Turn the leather in at the wrist
  // so the inside stays dark even when only the bones are visible.
  const hoops = [
    // center X/Y, Z, radii, texture row
    [37, -130, 198, 0, 0, 0],
    [37, -130, 198, 51, 55, 0],
    [39, -131, 201, 55, 60, 2],
    [40, -132, 205, 56, 61, 5],
    [56, -139, 239, 61, 66, 27],
    [59, -140, 243, 61, 67, 30],
    [60, -141, 246, 58, 63, 31],
    [61, -142, 246, 59, 65, 33],
    [64, -143, 251, 65, 72, 36],
    [69, -145, 261, 68, 74, 40],
    [75, -146, 271, 65, 72, 43],
    [78, -147, 277, 68, 74, 46],
    [84, -150, 285, 70, 78, 50],
    [90, -154, 296, 68, 77, 54],
    [108, -165, 324, 74, 83, 64],
    [120, -174, 344, 80, 89, 70],
    [165, -199, 438, 98, 96, 95],
  ];
  const sides = 14;
  const tube = new T.CylinderGeometry(1, 1, 1, sides, hoops.length - 1, true);
  const { position, uv } = tube.attributes;
  hoops.forEach(([x, y, z, rx, ry, row], i) => {
    for (let j = 0; j <= sides; j++) {
      const a = face - ((j - 0.5) * 2 * Math.PI) / sides;
      const k = i * (sides + 1) + j;
      const fold = row >= 36 ? Math.sin(a * 3 + row * 0.16) * 3 : 0;
      position.setXYZ(
        k,
        x + (rx + fold) * Math.cos(a),
        y + (ry + fold) * Math.sin(a),
        z + fold,
      );
      uv.setXY(k, j / sides, (row + 0.5) / 96);
    }
  });
  tube.computeVertexNormals();
  shape(parts, tube, 0xffffff, 0, 0, 0, 1, 1, 1);

  // The clasp and rivets sit on adjacent flat facets of the leather band.
  function fitting(theta: number) {
    const c = Math.cos(theta),
      s = Math.sin(theta);
    const g = group(parts, 48 + 56.9 * c, -135 + 61.9 * s, 221);
    const across = new T.Vector3(-s, c, 0);
    const normal = across
      .clone()
      .cross(new T.Vector3(0.47 + 0.15 * c, -0.2 + 0.15 * s, 1))
      .normalize();
    g.quaternion.setFromRotationMatrix(
      new T.Matrix4().makeBasis(across, normal.clone().cross(across), normal),
    );
    return g;
  }
  const block = new T.BoxGeometry();
  const cap = new T.CylinderGeometry(0.76, 1, 1, 8);
  for (const geo of [block, cap]) geo.attributes.uv.array.fill(0);
  const clasp = fitting(face);
  shape(clasp, block, 0x462519, 0, 0, 1, 28, 23, 4);
  for (const s of [-1, 1]) {
    shape(clasp, block, 0xd18c3a, 12 * s, 0, 4, 4, 27, 5);
    shape(clasp, block, 0xf2bc68, 0, 12 * s, 4, 23, 3.7, 5);
    const stud = fitting(face + (s * 2 * Math.PI) / sides);
    shape(stud, cap, 0x482519, 0, 0, 1, 7.6, 3, 7.6).rotation.x = Math.PI / 2;
    shape(stud, cap, 0xeab45f, 0, 0, 3.5, 6.1, 4, 6.1).rotation.x = Math.PI / 2;
  }
  shape(clasp, block, 0xe3aa52, -4, 0, 5, 17, 3.7, 4);
  const mesh = bake(
    parts,
    new T.MeshStandardMaterial({
      map: fabric(),
      vertexColors: true,
      flatShading: true,
      roughness: 0.72,
    }),
  );
  mesh.name = "Cuff";
  mesh.geometry.scale(0.001, 0.001, 0.001);
  return mesh;
}

const cuff = buildCuff();
export function makeCuff(root: T.Group): void {
  root.add(cuff.clone());
}
