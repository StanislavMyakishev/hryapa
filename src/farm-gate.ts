import * as T from "three";
import { surface } from "./retro";
import { farmExit } from "./departure";
import { bake, box, cyl, group, shape } from "./shapes";

const cream = 0xffe6aa,
  oak = 0x915335,
  red = 0xa92e1d,
  iron = 0x29272b;
const steel = 0x888d85,
  brass = 0xf6b34b,
  snow = 0xe6f4ff;
const hinge = farmExit.halfWidth,
  post = 4.91;
const quarterTurn = Math.PI / 2;
const quad = new T.PlaneGeometry();

// Five-bit rows for the ranch's painted slab-serif capitals.
const letters: Record<string, number[]> = {
  T: [31, 21, 4, 4, 4, 4, 14],
  R: [30, 17, 17, 30, 20, 18, 17],
  I: [31, 4, 4, 4, 4, 4, 31],
  P: [30, 17, 17, 30, 16, 16, 24],
  L: [24, 16, 16, 16, 16, 17, 31],
  E: [31, 16, 16, 30, 16, 16, 31],
  O: [14, 17, 17, 17, 17, 17, 14],
  U: [17, 17, 17, 17, 17, 17, 14],
  B: [30, 17, 17, 30, 17, 17, 30],
};

function signPaint() {
  const panel = document.createElement("canvas");
  panel.width = 198;
  panel.height = 36;
  const c = panel.getContext("2d")!;
  c.fillStyle = "#481817";
  c.fillRect(0, 0, 198, 36);
  c.fillStyle = "#e69946";
  c.fillRect(1, 1, 196, 34);
  c.fillStyle = "#701b1c";
  c.fillRect(2, 2, 194, 32);
  c.fillStyle = "#94261e";
  c.fillRect(2, 2, 194, 16);
  // The keyline drops two pixels below the lettering.
  for (const shadow of [true, false]) {
    let x = 6;
    for (const ch of "TRIPLE TROUBLE") {
      if (ch === " ") {
        x += 7;
        continue;
      }
      for (const [row, bits] of letters[ch].entries()) {
        c.fillStyle = shadow ? "#320f16" : row < 4 ? "#fff0c8" : "#ffbd5a";
        for (let i = 0; i < 5; i++) {
          if (bits & (16 >> i))
            c.fillRect(
              x + 2 * i + Number(shadow),
              6 + row * 3 + (shadow ? 2 : 0),
              3,
              4,
            );
        }
      }
      x += 14;
    }
  }
  const map = surface(new T.CanvasTexture(panel));
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map, toneMapped: false });
}

function lanternGlow() {
  const disc = document.createElement("canvas");
  disc.width = disc.height = 64;
  const c = disc.getContext("2d")!;
  const halo = c.createRadialGradient(32, 32, 1, 32, 32, 32);
  halo.addColorStop(0, "#ffcc7b");
  halo.addColorStop(0.24, "#ff882d99");
  halo.addColorStop(0.54, "#f9531026");
  halo.addColorStop(1, "#e54b0000");
  c.fillStyle = halo;
  c.fillRect(0, 0, 64, 64);
  const map = new T.CanvasTexture(disc);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({
    map,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
}

function postAndLamp(
  frame: T.Group,
  glass: T.Group,
  halos: T.Group,
  frost: T.Group,
  side: number,
) {
  const x = post * side;
  box(frame, oak, x, 2.95, 0, 0.62, 5.9, 0.61);
  box(frame, 0x572e20, x, 2.95, -0.314, 0.438, 5.85, 0.022);
  box(frame, 0xaf6939, x, 2.95, -0.332, 0.374, 5.85, 0.022);
  box(frame, 0x4d4643, x, 0.26, 0, 0.785, 0.52, 0.79);
  box(frame, 0x82766c, x, 0.553, 0, 0.818, 0.09, 0.82);
  for (const y of [0.66, 1.65, 4.22, 5.3]) {
    box(frame, iron, x, y, 0, 0.68, 0.161, 0.73);
    for (const d of [-1, 1])
      box(frame, steel, x + d * 0.197, y, -0.374, 0.062, 0.063, 0.029);
  }
  box(frame, oak, 4.03 * side, 4.82, 0, 0.276, 2.18, 0.346).rotation.z =
    side * 0.82;
  box(
    frame,
    0x643317,
    4.03 * side,
    4.82,
    -0.18,
    0.154,
    2.18,
    0.032,
  ).rotation.z = side * 0.82;

  const lamp = group(frame, x, 2.92, -0.692);
  box(lamp, iron, 0, -0.418, 0.139, 0.264, 0.14, 0.67);
  box(lamp, iron, 0, -0.352, 0, 0.627, 0.114, 0.611);
  box(lamp, brass, 0, -0.278, 0, 0.568, 0.057, 0.558);
  box(glass, 0xffdc77, x, 2.95, -0.692, 0.47, 0.576, 0.47);
  box(glass, 0xfff6ba, x, 2.95, -0.931, 0.341, 0.474, 0.018);
  for (const d of [-1, 1]) {
    for (const k of [-1, 1])
      box(lamp, iron, d * 0.242, 0.028, k * 0.242, 0.052, 0.61, 0.052);
  }
  box(lamp, iron, 0, 0.346, 0, 0.677, 0.11, 0.677);
  box(lamp, red, 0, 0.432, 0, 0.56, 0.091, 0.56);
  box(lamp, red, 0, 0.528, 0, 0.394, 0.11, 0.395);
  box(lamp, brass, 0, 0.639, 0, 0.117, 0.127, 0.117);
  box(frost, snow, x, 3.519, -0.692, 0.47, 0.065, 0.465);
  shape(halos, quad, 0xffffff, x, 2.95, -1.033, 2.49, 2.49, 1).rotation.y =
    Math.PI;
}

function arch(root: T.Group, frame: T.Group, frost: T.Group) {
  box(frame, 0x68351f, 0, 5.594, 0, 11.02, 0.54, 0.483);
  box(frame, 0x48251b, 0, 6.003, 0, 10.36, 0.34, 0.424);
  box(frame, 0x68351f, 0, 6.34, 0, 6.9, 0.35, 0.414);
  box(frame, 0x48251b, 0, 6.55, 0, 3.4, 0.18, 0.403);
  for (const side of [-1, 1]) {
    const x = side * 2.88;
    const slope = -side * 0.148;
    box(frame, red, x, 6.428, 0, 5.88, 0.303, 1.033).rotation.z = slope;
    box(frame, cream, x, 6.322, -0.522, 5.871, 0.087, 0.033).rotation.z = slope;
    box(frost, snow, x, 6.654, 0, 5.884, 0.178, 1.131).rotation.z = slope;
    for (let i = 0; i < 3; i++) {
      box(
        frame,
        i === 0 ? cream : brass,
        side * (4.42 - i * 0.106),
        5.734 - i * 0.145,
        -0.267,
        1.14 - i * 0.243,
        0.093,
        0.069,
      );
    }
  }
  box(frame, 0x392020, 0, 5.554, 0, 8.068, 1.51, 0.693);
  const faces = group(root);
  for (const side of [-1, 1]) {
    // A separate outward-facing plane on each side keeps both readings upright.
    const plate = shape(
      faces,
      quad,
      0xffffff,
      0,
      5.554,
      side * 0.353,
      7.88,
      1.41,
      1,
    );
    if (side < 0) plate.rotation.y = Math.PI;
  }
  bake(faces, signPaint()).name = "TRIPLE TROUBLE";
}

// A carved snout over the sign, with a pair of flared ears at the ridge.
function crest(frame: T.Group, frost: T.Group) {
  const badge = group(frame, 0, 6.88, -0.576);
  for (const d of [-1, 1]) {
    box(badge, 0x512021, d * 0.606, 0.383, 0, 0.437, 0.546, 0.165).rotation.z =
      -d * 0.321;
    box(
      badge,
      0xee815f,
      d * 0.614,
      0.377,
      -0.096,
      0.289,
      0.394,
      0.05,
    ).rotation.z = -d * 0.321;
    box(frost, snow, d * 0.68, 7.544, -0.587, 0.471, 0.075, 0.255).rotation.z =
      -d * 0.321;
  }
  function disk(color: number, y: number, z: number, rx: number, ry: number) {
    cyl(badge, color, 0, y, z, rx, 0.128, ry).rotation.x = quarterTurn;
  }
  disk(0x482124, 0, 0, 0.818, 0.702);
  disk(0xf38562, 0, -0.097, 0.731, 0.609);
  disk(0x983023, -0.163, -0.174, 0.475, 0.294);
  disk(0xffbf85, -0.127, -0.216, 0.412, 0.237);
  for (const d of [-1, 1]) {
    box(badge, iron, d * 0.351, 0.16, -0.169, 0.101, 0.153, 0.065);
    box(badge, 0x561b1b, d * 0.16, -0.125, -0.284, 0.111, 0.154, 0.04);
  }
  box(frost, snow, 0, 7.563, -0.576, 0.703, 0.117, 0.298);
}

function leaf(root: T.Group, frame: T.Group, side: number) {
  const pivot = group(root, side * hinge, 0, 0.166);
  const wood = group(pivot),
    frost = group(pivot);
  // Mirroring the joinery keeps the same hinge axis on the two leaves.
  const center = hinge / 2;
  for (const g of [wood, frost]) g.scale.x = -side;
  for (const y of [0.363, 1.032, 1.665]) {
    box(wood, y === 1.032 ? 0x8c3324 : red, center, y, 0, 4.347, 0.253, 0.152);
    box(wood, 0xcd5635, center, y + 0.096, -0.082, 4.347, 0.041, 0.018);
  }
  for (const x of [0.183, 4.316]) {
    box(wood, 0x70381f, x, 0.997, 0, 0.251, 1.69, 0.184);
    box(wood, cream, x, 0.997, -0.098, 0.138, 1.687, 0.036);
  }
  for (const d of [-1, 1]) {
    box(wood, cream, center, 1, d * 0.116, 4.293, 0.179, 0.072).rotation.z =
      d * 0.305;
  }
  for (const y of [0.368, 1.628]) {
    box(wood, iron, 0.473, y, -0.168, 0.884, 0.164, 0.067);
    for (const x of [0.249, 0.764])
      box(wood, steel, x, y, -0.215, 0.066, 0.066, 0.034);
    box(frame, iron, side * 4.68, y, 0.166, 0.474, 0.175, 0.18);
    cyl(frame, steel, side * hinge, y, 0.166, 0.1, 0.316);
    cyl(frame, iron, side * hinge, y + 0.154, 0.166, 0.124, 0.084);
  }
  box(wood, iron, 4.257, 1.032, -0.174, 0.303, 0.266, 0.069);
  box(wood, brass, 4.279, 1.032, -0.234, 0.077, 0.148, 0.085);
  box(frost, snow, center, 1.862, 0, 4.429, 0.151, 0.265);
  for (const u of [0.447, 1.733, 3.856])
    box(frost, 0xb7d4e5, u, 1.772, -0.097, 0.136, 0.154, 0.062);
  bake(wood);
  bake(frost);
  return { pivot, frost };
}

export function farmGate(
  parent: T.Object3D,
): (opening: number, winter: boolean) => void {
  const root = group(parent, farmExit.x, 0, farmExit.z);
  root.name = "Farm gate";
  const frame = group(root),
    frost = group(root),
    glass = group(root),
    halos = group(root);
  const leaves = [-1, 1].map((side) => {
    postAndLamp(frame, glass, halos, frost, side);
    return { side, ...leaf(root, frame, side) };
  });
  arch(root, frame, frost);
  crest(frame, frost);
  bake(frame);
  bake(frost);
  bake(
    glass,
    new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  );
  bake(halos, lanternGlow());
  const swing = T.MathUtils.degToRad(100);
  return (opening, winter) => {
    frost.visible = winter;
    for (const door of leaves) {
      door.pivot.rotation.y = door.side * swing * opening;
      door.frost.visible = winter;
    }
  };
}
