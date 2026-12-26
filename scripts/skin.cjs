// Bake RGB vertex attributes for the visible front hemisphere only.
// Rebuild with node scripts/skin.cjs path-to-the-supplied-concept.png
const { PNG } = require("../node_modules/playwright-core/lib/utilsBundle.js");
const fs = require("node:fs");
const { width, height, data } = PNG.sync.read(fs.readFileSync(process.argv[2]));
if (width !== 1672 || height !== 941)
  throw Error("Use the original 1672 by 941 concept");
const rgb = [];
for (const [id, [cx, cy, w, h, mx, my]] of [
  [448, 388, 181, 203, 452, 453],
  [832, 318, 154, 161, 831, 392],
  [1253, 388, 184, 199, 1256, 458],
].entries()) {
  for (let j = 0; j <= 96; j++)
    for (let k = 0; k <= 128; k++) {
      const a = (k / 128 - 0.5) * Math.PI,
        b = (j / 96 - 0.5) * Math.PI,
        x = Math.sin(a) * Math.cos(b),
        y = Math.sin(b),
        X = Math.round(cx + w * x),
        Y = Math.round(cy - h * y);
      const radius = Math.hypot(
        (X - mx) / (id === 1 ? 32 : 38),
        (Y - my) / (id === 1 ? 50 : 60),
      );
      const edge = Math.min(
        1,
        Math.max(0, (Math.cos(a) * Math.cos(b) - 0.35) * 5),
      );
      const channel = (c) => data[4 * (Y * width + X) + c];
      const stream =
        Y > my - 31 &&
        channel(1) > channel(0) * 0.79 &&
        channel(2) < channel(1) * 0.65;
      const opposite = 2 * mx - X;
      const sample = (c) => data[4 * (Y * width + opposite) + c];
      const base =
        id !== 1 && (y > 0.74 || (Math.abs(x) > 0.83 && y > -0.12))
          ? id === 2
            ? [94, 48, 29]
            : [36, 23, 20]
          : [178, 116, 94];
      for (let c = 0; c < 3; c++)
        rgb.push(
          Math.round(
            radius < 0.92
              ? [35, 8, 7][c]
              : stream
                ? id === 1 || sample(1) > sample(0) * 0.79
                  ? (radius < 1.17 ? [94, 34, 28] : [143, 83, 67])[c]
                  : sample(c)
                : channel(c) * edge + base[c] * (1 - edge),
          ),
        );
    }
}
fs.writeFileSync(
  "src/assets/textures/skin.ts",
  '// Vertex pigment, 129 x 97 vertices per head. See scripts/skin.cjs.\nexport const pigment=atob("' +
    Buffer.from(rgb).toString("base64") +
    '");\n',
);
