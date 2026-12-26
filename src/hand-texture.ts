import * as T from "three";

// Row ranges on one small palette texture. U runs around a cross section,
// V runs from the first joint to the last. Both hands use the same maps.
export const rows = {
  wrist: [0, 79],
  palm: [80, 143],
  finger: [144, 207],
  nail: [208, 231],
  bone: [232, 255],
} as const;
const width = 128,
  height = 256;

// Keep blemishes fixed through the damage stages, including on healing.
function paintHands() {
  let seed = 76211;
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  const marks = Array.from({ length: 63 }, () => [
    rand() * width,
    rand() * 208,
    4 + 12 * rand(),
    0.5 + 0.55 * rand(),
  ]);
  const layers = [0, 1, 2, 3].map(() => new Uint8Array(width * height * 4));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const grit = rand();
      const blotch =
        Math.sin(0.14 * x + 0.23 * y) +
        0.55 * Math.cos(0.32 * x - 0.11 * y) +
        0.3 * Math.sin(0.53 * x + 0.34 * y);
      let value = 230 + 9 * blotch + 23 * (grit - 0.5);
      let green = 1,
        blue = 0.98;
      if (y < 80) {
        // Compressed folds under the heel of the hand and two faded veins.
        const crease = y + 0.34 * x + 1.6 * Math.sin(x * 0.31);
        if (Math.abs(crease - 52) < 0.72 || Math.abs(crease - 57) < 0.58)
          value *= 0.64;
        if (Math.abs(crease - 53) < 0.7) value += 23;
        const vein = x - 0.16 * y + 1.8 * Math.sin(0.18 * y);
        if (Math.abs(vein - 39) < 1.3 || Math.abs(vein - 51) < 0.84) {
          green = 1.09;
          blue = 1.13;
          value *= 0.9;
        }
      } else if (y < 144) {
        const seam = x + 0.24 * (y - 116) + 1.2 * Math.sin(y * 0.19);
        if (Math.abs(seam - 44) < 1.05 && y < 128) value *= 0.84;
        if (Math.abs(seam - 46) < 1.1) value += 20;
      } else if (y < 208) {
        const crease = ((y - 144) * 3.25 + 1.3 * Math.sin(x * 0.2) + 64) % 64;
        if (crease < 3.6 || (crease > 8 && crease < 10)) value *= 0.79;
        if (crease > 10 && crease < 14) value += 18;
      } else if (y < 232) {
        value = y < 211 || y > 229 ? 156 : y > 226 ? 255 : 234 + grit * 12;
        green = y < 216 ? 0.89 : 1;
      } else {
        value = 236 + 9 * blotch + 14 * (grit - 0.5);
        if (y < 236 || y > 251) {
          green = 0.83;
          blue = 0.69;
          value *= 0.86;
        }
      }
      let stain = 0;
      if (y < 208)
        for (const [a, b, r, t] of marks) {
          const dx = Math.min(Math.abs(a - x), width - Math.abs(a - x));
          const dy = b - y;
          if (dx < r && Math.abs(dy) < r)
            stain = Math.max(stain, (1 - (dx * dx + dy * dy) / (r * r)) * t);
        }
      stain += 0.09 * blotch + 0.12 * grit;
      for (let stage = 0; stage < 4; stage++) {
        const pixels = layers[stage];
        const i = 4 * (y * width + x);
        if (stage >= 2 && stain > (stage === 2 ? 0.94 : 0.64)) continue;
        let r = value,
          g = value * green,
          b = value * blue;
        if (stage && stain > 1.17 - 0.22 * stage) {
          r *= 0.48;
          g *= 0.19;
          b *= 0.24;
        } else if (stage && stain > 0.93 - 0.17 * stage) {
          r *= 0.8;
          g *= 0.47;
          b *= 0.48;
        } else if (stain > 0.6 - 0.1 * stage) {
          r *= 0.98;
          g *= 0.91;
          b *= 0.86;
        }
        pixels[i] = Math.min(255, r);
        pixels[i + 1] = Math.min(255, g);
        pixels[i + 2] = Math.min(255, b);
        pixels[i + 3] = 255;
      }
    }
  }
  return layers.map((pixels) => {
    const map = new T.DataTexture(pixels, width, height);
    map.colorSpace = T.SRGBColorSpace;
    map.needsUpdate = true;
    return map;
  });
}
export const maps = paintHands();
