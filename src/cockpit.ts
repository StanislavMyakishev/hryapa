import type { Edition } from "./edition";

const width = 360,
  height = 104;
const ink = "#110e19",
  black = "#24202c",
  iron = "#474657",
  steel = "#777e8d",
  blue = "#b5d1dc",
  shine = "#fffbe3",
  cream = "#ffe6a1",
  wine = "#680e24",
  red = "#c51c24",
  scarlet = "#fb4330",
  coral = "#ff9071",
  bronze = "#7e3819",
  copper = "#c36622",
  gold = "#ffb333",
  lemon = "#ffeb81",
  ice = "#9abdda",
  snow = "#fffdf1";

// Whole-pixel strokes and scan lines keep the silhouettes sharp at game resolution.
class Pixels {
  readonly c: CanvasRenderingContext2D;
  flip = false;
  constructor(canvas: HTMLCanvasElement) {
    this.c = canvas.getContext("2d")!;
    this.c.imageSmoothingEnabled = false;
  }
  rect(color: string, x: number, y: number, w = 1, h = 1) {
    this.c.fillStyle = color;
    this.c.fillRect(this.flip ? width - x - w : x, y, w, h);
  }
  oval(color: string, x: number, y: number, w: number, h = w) {
    for (let i = -h; i <= h; i++) {
      const r = Math.floor(w * Math.sqrt(1 - (i / (h + 0.4)) ** 2));
      this.rect(color, x - r, y + i, r * 2 + 1);
    }
  }
  line(color: string, r: number, path: number[], dy = 0) {
    for (let i = 2; i < path.length; i += 2) {
      const x = path[i - 2],
        y = path[i - 1] + dy,
        dx = path[i] - x,
        delta = path[i + 1] + dy - y;
      const n = Math.max(Math.abs(dx), Math.abs(delta), 1);
      for (let j = 0; j <= n; j++)
        this.oval(
          color,
          Math.round(x + (j * dx) / n),
          Math.round(y + (j * delta) / n),
          r,
        );
    }
  }
  poly(color: string, points: number[]) {
    const ys = points.filter((_, i) => i % 2);
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
      const xs: number[] = [];
      for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
        const a = points[i + 1],
          b = points[j + 1];
        if (y < a !== y < b)
          xs.push(
            Math.round(
              points[i] + ((points[j] - points[i]) * (y - a)) / (b - a),
            ),
          );
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i < xs.length; i += 2)
        this.rect(color, xs[i], y, xs[i + 1] - xs[i]);
    }
  }
}

function layer() {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height + 4;
  return new Pixels(canvas);
}

function bolt(p: Pixels, x: number, y: number) {
  p.oval(ink, x, y, 3);
  p.oval(steel, x, y, 2);
  p.rect(shine, x - 1, y - 2, 3);
  p.line(black, 0, [x - 1, y + 1, x + 1, y - 1]);
}

function mirror(p: Pixels) {
  const stem = [78, 55, 72, 48, 57, 38, 43, 33];
  p.line(ink, 3, stem);
  p.line(steel, 1, stem);
  p.line(shine, 0, stem, -1);
  p.oval(ink, 34, 25, 20, 15);
  p.oval(steel, 34, 24, 18, 14);
  p.oval(shine, 34, 23, 17, 13);
  p.oval(black, 34, 24, 16, 12);
  // A slice of pale sky, distant pines and the receding dirt track.
  p.oval("#6889a1", 34, 24, 14, 10);
  p.oval("#d8e0cd", 34, 26, 13, 7);
  p.oval("#c5986c", 34, 29, 11, 4);
  for (let x = 22; x <= 46; x += 3) {
    const y = 25 + ((x + Number(p.flip)) % 4);
    p.poly("#34414a", [x - 2, y + 1, x, y - (x % 5) - 2, x + 2, y + 1]);
  }
  p.poly("#756056", [32, 27, 34, 27, 42, 31, 37, 33]);
  if (p.flip) {
    p.rect("#693932", 29, 22, 9, 6);
    p.poly(ink, [27, 22, 33, 18, 40, 22]);
    p.rect(black, 32, 24, 4, 4);
    p.rect(cream, 33, 21, 2);
    p.line("#f9ffff", 1, [38, 17, 45, 24]);
    p.line(shine, 0, [34, 17, 42, 25]);
  } else {
    p.line("#f9ffff", 1, [25, 23, 32, 16]);
    p.line(shine, 0, [29, 24, 37, 16]);
  }
  p.line(blue, 0, [40, 31, 46, 25]);
  p.line(shine, 0, [16, 23, 18, 18, 22, 14, 28, 11]);
  p.line(iron, 1, [46, 35, 51, 31]);
}

function handlebar(p: Pixels) {
  const wire = [79, 53, 92, 44, 106, 42, 122, 46, 154, 70];
  p.line(ink, 1, wire);
  p.line(steel, 0, wire, -1);
  p.line(ink, 1, [75, 65, 84, 78, 99, 86, 125, 89, 145, 86]);
  const tube = [69, 59, 96, 55, 103, 56, 124, 75, 138, 80, 183, 80];
  p.line(ink, 7, tube);
  p.line(iron, 5, tube);
  p.line(blue, 4, tube, -1);
  p.line(shine, 1, tube, -3);
  p.line(steel, 1, tube);
  p.line(black, 1, tube, 2);
  p.line("#c68859", 0, tube, 4);
  for (const x of [91, 94, 98]) p.rect(x === 94 ? shine : iron, x, 51, 2, 9);
  // Lever and rubber grip with a brass collar.
  p.line(ink, 3, [80, 55, 73, 45, 54, 43, 17, 49, 11, 53]);
  p.line(steel, 1, [80, 55, 73, 45, 54, 43, 17, 49, 11, 53]);
  p.line(shine, 0, [73, 44, 54, 42, 17, 48]);
  p.oval(ink, 11, 53, 4);
  p.oval(steel, 11, 53, 3);
  p.rect(shine, 9, 51, 3, 2);
  p.line(ink, 8, [17, 67, 79, 56]);
  p.line(iron, 5, [17, 67, 79, 56]);
  for (let i = 0; i < 5; i++)
    p.line(black, 1, [18 + i * 3, 61, 20 + i * 3, 72]);
  p.line(blue, 1, [14, 62, 16, 72]);
  p.poly(ink, [68, 48, 83, 46, 89, 52, 89, 65, 75, 69, 69, 64]);
  p.poly(iron, [70, 49, 83, 48, 87, 53, 87, 62, 74, 65]);
  p.rect(steel, 73, 49, 11, 3);
  p.rect(black, 75, 53, 11, 10);
  p.rect(p.flip ? red : "#3e9287", 77, 55, 7, 5);
  p.rect(p.flip ? coral : "#93f9c2", 77, 55, 6);
  p.line(bronze, 2, [69, 51, 72, 66]);
  p.line(gold, 1, [69, 51, 71, 62]);
  p.rect(cream, 68, 51, 3, 4);
  bolt(p, 82, 48);
}

function tank(p: Pixels) {
  for (let y = 81; y < 108; y++) {
    const span = Math.round(78 * Math.sqrt(1 - ((y - 112) / 32) ** 2));
    const x = 180 - span;
    p.rect(ink, x, y, span + 1);
    p.rect(wine, x + 3, y, span - 2);
    p.rect(red, x + 9, y, span - 8);
    p.rect(copper, x + 13, y, 6);
    p.rect(cream, x + 14, y, 4);
    if (span > 22) p.rect(scarlet, x + 23, y, span - 22);
    if (y < 99 && span > 45) p.rect(coral, x + 31, y, 14);
  }
  p.line(shine, 1, [134, 98, 142, 94, 152, 92]);
  p.line(coral, 0, [126, 105, 131, 101]);
}

const digits = [
  "75557",
  "26227",
  "71747",
  "71717",
  "55711",
  "74717",
  "74757",
  "71111",
  "75757",
  "75717",
];
function digitsAt(p: Pixels, value: number, x: number, y: number) {
  const str = String(value);
  let left = x - 2 * str.length + 1;
  for (const char of str) {
    [...digits[Number(char)]].forEach((bits, j) => {
      for (let i = 0; i < 3; i++)
        if (Number(bits) & (4 >> i)) p.rect(cream, left + i, y - 2 + j);
    });
    left += 4;
  }
}

function instruments(p: Pixels) {
  p.oval(ink, 180, 77, 49, 17);
  p.oval(iron, 180, 75, 47, 16);
  p.oval(black, 180, 73, 46, 15);
  for (const x of [145, 215]) {
    p.oval(ink, x, 67, 14);
    p.oval(steel, x, 66, 12);
    p.oval(shine, x, 65, 11);
    p.oval(black, x, 66, 10);
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.4;
      p.oval(
        i === 3 ? scarlet : cream,
        x + Math.round(8 * Math.sin(a)),
        66 - Math.round(8 * Math.cos(a)),
        1,
      );
    }
    p.line(coral, 0, [x, 68, x + (x < 180 ? 4 : -3), 61]);
    p.oval(steel, x, 68, 2);
    p.rect(shine, x - 1, 67, 2);
    p.rect(ink, x - 3, 72, 7, 3);
    p.rect(x < 180 ? "#5ce9a8" : gold, x - 2, 72, 5, 2);
    bolt(p, x, 84);
  }
  p.oval(ink, 180, 64, 26);
  p.oval(steel, 180, 63, 24);
  p.oval(shine, 180, 62, 23);
  p.oval(iron, 180, 63, 22);
  p.oval(ink, 180, 63, 21);
  p.oval("#263048", 180, 63, 19);
  p.oval("#141526", 180, 65, 17);
  for (let i = 0; i <= 24; i++) {
    const a = -2.25 + (i * 4.5) / 24;
    const point = (r: number) => [
      180 + Math.round(r * Math.sin(a)),
      63 - Math.round(r * Math.cos(a)),
    ];
    p.line(i >= 21 ? scarlet : cream, 0, [
      ...point(i % 4 ? 18 : 16),
      ...point(19),
    ]);
    if (i % 8 === 0) {
      const [x, y] = point(12);
      digitsAt(p, i * 2.5, x, y);
    }
  }
  p.line(blue, 0, [164, 53, 168, 49, 173, 47]);
  p.line(shine, 0, [159, 55, 164, 48, 171, 42]);
  p.rect("#545474", 170, 46, 3);
  p.rect(ink, 174, 75, 13, 5);
  for (let i = 0; i < 4; i++)
    p.rect(i === 3 ? scarlet : blue, 175 + 3 * i, 76, 2, 3);
  // Polished filler cap and the winged snout from the tank badge.
  p.oval(wine, 180, 102, 24, 10);
  p.oval(ink, 180, 101, 21, 10);
  p.oval(blue, 180, 99, 19, 8);
  p.oval(iron, 180, 100, 17, 7);
  p.oval(black, 180, 99, 16, 6);
  p.oval(gold, 180, 99, 7, 4);
  p.oval(coral, 180, 99, 6, 3);
  for (const x of [177, 183]) p.oval(ink, x, 99, 1, 2);
  for (const x of [167, 188]) {
    p.rect(gold, x, 97, 5);
    p.rect(copper, x, 100, 5);
  }
}

// Both views use the same curled fingers around a grip. Change the leather,
// gauntlet and jacket for the sleigh, then slide the hands in along the rail.
function glove(p: Pixels, winter: boolean) {
  const edge = winter ? wine : black,
    fabric = winter ? red : iron,
    fold = winter ? scarlet : steel;
  p.poly(ink, [-36, 112, 14, 78, 28, 74, 57, 90, 55, 112]);
  p.poly(edge, [-30, 112, 16, 80, 27, 76, 54, 93, 43, 112]);
  p.poly(fabric, [-24, 112, 14, 83, 27, 78, 50, 91, 36, 101, 17, 112]);
  p.poly(fold, [-12, 109, 15, 85, 23, 83, 15, 92, 5, 97]);
  p.poly(edge, [3, 108, 27, 91, 21, 100, 36, 96, 23, 104, 28, 108]);
  p.line(fold, 1, [3, 101, 20, 91]);
  p.line(ink, 1, [36, 108, 42, 102, 46, 99]);
  if (!winter) {
    p.line(ink, 2, [7, 88, 21, 94, 34, 105]);
    p.line(wine, 1, [7, 88, 21, 94, 34, 105]);
    p.line(cream, 0, [7, 88, 21, 94, 34, 105], -2);
  }

  const shadow = winter ? "#0c2930" : "#361c26";
  const hide = winter ? "#155045" : "#65332c";
  const mid = winter ? "#267962" : "#995039";
  const light = winter ? "#5cac7e" : "#d48550";
  p.poly(
    ink,
    [17, 80, 22, 62, 32, 55, 58, 50, 67, 61, 73, 69, 67, 79, 51, 91, 34, 94],
  );
  p.poly(
    shadow,
    [20, 78, 23, 64, 35, 55, 58, 52, 66, 64, 71, 69, 66, 77, 49, 89, 33, 90],
  );
  p.poly(hide, [21, 77, 27, 59, 59, 54, 63, 66, 57, 74, 47, 83, 33, 87]);
  p.poly(mid, [23, 73, 30, 61, 55, 57, 52, 67, 40, 74, 29, 79]);
  // Raised padded knuckles, with the index finger furthest inboard.
  for (let i = 0; i < 4; i++) {
    const x = 24 + i * 10,
      y = [58, 52, 48, 47][i];
    p.poly(ink, [
      x - 2,
      y + 7,
      x + 2,
      y,
      x + 8,
      y - 1,
      x + 13,
      y + 4,
      x + 12,
      y + 13,
      x + 3,
      y + 15,
    ]);
    p.poly(hide, [
      x,
      y + 8,
      x + 2,
      y + 1,
      x + 8,
      y + 1,
      x + 11,
      y + 4,
      x + 10,
      y + 11,
      x + 3,
      y + 14,
    ]);
    p.poly(mid, [
      x + 1,
      y + 7,
      x + 3,
      y + 2,
      x + 7,
      y + 1,
      x + 10,
      y + 4,
      x + 8,
      y + 7,
      x + 4,
      y + 9,
    ]);
    p.line(light, 1, [x + 2, y + 5, x + 4, y + 2, x + 7, y + 2]);
    p.line(shadow, 0, [x + 3, y + 11, x + 7, y + 9, x + 10, y + 9]);
    p.rect(shadow, x + 4, y + 6, 3, 2);
  }
  p.poly(shadow, [25, 74, 33, 68, 46, 62, 56, 62, 52, 72, 41, 81, 31, 81]);
  p.poly(hide, [26, 73, 34, 68, 45, 64, 53, 64, 49, 69, 33, 78]);
  p.line(light, 0, [30, 73, 43, 66, 51, 64]);
  p.line(mid, 1, [32, 78, 45, 73]);
  for (let i = 0; i < 5; i++) p.rect(light, 34 + i * 3, 75 - i * 2, 2);
  // Thumb tucked below the grip.
  p.poly(ink, [48, 82, 56, 69, 64, 62, 68, 62, 74, 68, 73, 74, 60, 83, 52, 84]);
  p.poly(hide, [50, 82, 57, 71, 65, 64, 68, 64, 72, 69, 69, 74, 58, 82]);
  p.poly(mid, [54, 78, 64, 65, 68, 64, 70, 68, 64, 70, 60, 76]);
  p.line(light, 1, [59, 71, 65, 65, 67, 65]);
  p.line(shadow, 1, [63, 72, 67, 74]);

  const seam = [17, 77, 29, 78, 42, 83, 53, 91];
  p.line(ink, 7, seam);
  if (winter) {
    for (let i = 0; i < 8; i++) {
      const x = 14 + i * 6,
        y = 77 + Math.floor(i * i * 0.32);
      p.oval(ice, x, y + 2, 6, 7);
      p.oval(snow, x - 1, y, 6, 6 + (i % 2));
      p.rect("#d4e5e9", x - 3, y + 4, 4, 2);
    }
  } else {
    p.line(black, 5, seam);
    p.line(iron, 2, seam, -2);
    p.line(steel, 0, seam, -4);
    p.line(ink, 0, seam, 3);
    for (let i = 0; i < 8; i++)
      p.rect("#b58c67", 17 + 5 * i, 79 + Math.floor(i * i * 0.28), 3);
    p.oval(bronze, 42, 83, 4);
    p.oval(gold, 42, 82, 3);
    p.rect(cream, 40, 80, 3, 2);
    p.rect(copper, 42, 83, 2);
  }
}

function sleigh(p: Pixels) {
  // A curved red coach panel edged with scalloped brass and packed snow.
  for (let x = 0; x < 180; x++) {
    const y = 70 - Math.round(27 * ((180 - x) / 180) ** 2);
    p.rect(ink, x, y, 1, 108 - y);
    p.rect(wine, x, y + 3, 1, 105 - y);
    p.rect(red, x, y + 9, 1, 15);
    p.rect(scarlet, x, y + 11, 1, 5);
    p.rect(copper, x, y + 23, 1, 3);
    p.rect(gold, x, y + 23);
    p.rect(bronze, x, y + 2, 1, 9);
    p.rect(gold, x, y + 3, 1, 5);
    p.rect(lemon, x, y + 3, 1, 2);
    const depth = Math.max(
      0,
      1 + Math.round(1.7 * Math.sin(x * 0.13) + 1.2 * Math.sin(x * 0.32)),
    );
    p.rect(ice, x, y - depth, 1, depth + 3);
    p.rect(snow, x, y - depth, 1, depth + 1);
  }
  for (let i = 0; i < 5; i++) {
    const x = 101 + i * 16,
      y = 78 - Math.round(23 * ((180 - x) / 180) ** 2);
    p.oval(bronze, x, y, 3);
    p.oval(gold, x, y - 1, 2);
    p.rect(shine, x - 1, y - 2, 2);
  }
  // The rein runs from a brass eye at the bow into the rider's palm.
  p.oval(ink, 128, 64, 7);
  p.oval(gold, 128, 63, 5);
  p.oval(wine, 128, 64, 3);
  const rein = [
    128, 64, 116, 59, 107, 58, 93, 61, 79, 73, 67, 87, 68, 100, 78, 111,
  ];
  p.line(ink, 4, rein);
  p.line("#703324", 2, rein);
  p.line("#bd6842", 1, rein, -1);
  p.line("#ffbf68", 0, rein, -2);
  p.line(ink, 0, rein, 1);
  // Swept runners and curled tips beside the lamps.
  const runner = [-5, 83, 10, 75, 18, 65, 18, 53, 13, 48, 8, 49, 7, 55];
  p.line(ink, 7, runner);
  p.line(bronze, 5, runner);
  p.line(gold, 3, runner, -1);
  p.line(lemon, 1, runner, -3);
  p.oval(copper, 8, 56, 3);
  p.oval(cream, 8, 55, 2);
  // A pair of embossed gold stars on the outer panels.
  for (const [x, y, r] of [
    [22, 91, 7],
    [120, 97, 5],
  ]) {
    p.line(bronze, 1, [x - r, y, x + r, y]);
    p.line(bronze, 1, [x, y - r, x, y + r]);
    p.poly(gold, [
      x - r,
      y,
      x - 2,
      y - 2,
      x,
      y - r,
      x + 2,
      y - 2,
      x + r,
      y,
      x + 2,
      y + 2,
      x,
      y + r,
      x - 2,
      y + 2,
    ]);
    p.oval(lemon, x, y, 2);
    p.rect(shine, x - 1, y - 1, 2, 2);
  }
}

function lantern(p: Pixels) {
  const x = 38;
  p.oval(ink, x, 64, 13, 5);
  p.oval(copper, x, 63, 11, 4);
  p.oval(ink, x, 18, 5, 6);
  p.oval(gold, x, 18, 3, 4);
  p.oval("#311c25", x, 18, 2, 3);
  p.poly(
    ink,
    [
      22, 32, 25, 26, 34, 18, 42, 18, 51, 26, 54, 32, 50, 58, 44, 64, 32, 64,
      26, 58,
    ],
  );
  p.poly(bronze, [25, 32, 51, 32, 48, 57, 41, 62, 34, 62, 28, 57]);
  p.poly(copper, [25, 30, 51, 30, 48, 56, 28, 56]);
  p.poly(gold, [27, 32, 49, 32, 46, 54, 30, 54]);
  p.poly("#ff8b23", [29, 33, 47, 33, 45, 48, 31, 48]);
  for (const d of [-1, 1]) {
    p.line(bronze, 1, [x + d * 8, 32, x + d * 6, 54]);
    p.line(lemon, 0, [x + d * 7, 32, x + d * 5, 54]);
  }
  p.rect(ink, 25, 54, 26, 3);
  p.rect(gold, 26, 55, 24, 2);
  p.rect(cream, 28, 55, 12);
  p.rect(gold, 33, 59, 10, 2);
  p.poly(red, [24, 30, 30, 24, 35, 20, 41, 20, 51, 30]);
  p.poly(scarlet, [27, 29, 35, 20, 39, 20, 35, 29]);
  p.rect(gold, 24, 29, 28, 3);
  p.rect(cream, 24, 29, 25);
  for (let i = 0; i < 6; i++) {
    const y = 21 + Math.abs(i - 2) * 2;
    p.oval(ice, 27 + i * 4, y + 2, 5, 3);
    p.oval(snow, 27 + i * 4, y, 5, 3);
  }
}

function wreath(p: Pixels) {
  for (const flip of [false, true]) {
    p.flip = flip;
    for (let i = 0; i < 4; i++) {
      const x = 141 + i * 9,
        y = 95 - Math.floor(i * 6);
      p.poly("#0c2021", [
        x - 5,
        y - 9,
        x + 6,
        y - 5,
        x + 5,
        y - 12,
        x + 16,
        y - 2,
        x + 14,
        y + 3,
        x + 4,
        y + 9,
        x + 3,
        y + 5,
        x - 8,
        y + 4,
      ]);
      p.poly("#176447", [
        x - 4,
        y - 6,
        x + 6,
        y - 2,
        x + 7,
        y - 9,
        x + 14,
        y,
        x + 2,
        y + 5,
        x - 6,
        y + 3,
      ]);
      p.line("#72b45b", 1, [x - 1, y + 1, x + 10, y - 2]);
    }
    for (const [x, y] of [
      [151, 91],
      [158, 97],
      [165, 92],
    ]) {
      p.oval(wine, x, y, 4);
      p.oval(scarlet, x - 1, y - 1, 3);
      p.rect(cream, x - 2, y - 3, 2);
    }
    p.poly(
      ink,
      [155, 68, 157, 60, 165, 59, 180, 69, 180, 76, 166, 81, 157, 78],
    );
    p.poly(
      wine,
      [157, 68, 159, 61, 166, 61, 180, 70, 180, 74, 166, 79, 159, 77],
    );
    p.poly(
      scarlet,
      [
        158, 67, 160, 61, 166, 61, 178, 70, 167, 66, 162, 69, 165, 74, 175, 73,
        165, 78, 159, 75,
      ],
    );
    p.line(coral, 1, [160, 66, 162, 63, 165, 63, 171, 66]);
  }
  p.flip = false;
  p.oval(wine, 180, 72, 8, 7);
  p.oval(scarlet, 180, 71, 6, 5);
  p.rect(coral, 177, 67, 5, 2);
  p.oval(ink, 180, 90, 15);
  p.oval(bronze, 180, 89, 14);
  p.oval(gold, 180, 88, 13);
  p.oval(lemon, 179, 84, 11, 8);
  p.oval(shine, 175, 82, 4, 2);
  p.line(copper, 2, [168, 92, 180, 95, 192, 92]);
  p.line(cream, 1, [168, 90, 180, 92, 192, 90]);
  p.oval(ink, 180, 96, 3);
  p.rect(ink, 179, 96, 3, 7);
}

function sprite(winter: boolean) {
  const base = layer(),
    hands = layer();
  for (const flip of [false, true]) {
    base.flip = hands.flip = flip;
    if (winter) {
      sleigh(base);
      lantern(base);
    } else {
      mirror(base);
      handlebar(base);
      tank(base);
    }
    glove(hands, winter);
  }
  base.flip = false;
  if (winter) wreath(base);
  else instruments(base);
  return { base: base.c.canvas, hands: hands.c.canvas, winter };
}

function needle(p: Pixels, angle: number, y: number) {
  const x = 180,
    dx = Math.round(16 * Math.sin(angle)),
    dy = -Math.round(16 * Math.cos(angle));
  p.line(ink, 1, [x, y + 1, x + dx, y + dy + 1]);
  p.line(scarlet, 1, [x, y, x + dx, y + dy]);
  p.line(cream, 0, [x, y - 1, x + dx, y + dy]);
  p.oval(ink, x, y, 4);
  p.oval(copper, x, y, 3);
  p.oval(cream, x - 1, y - 1, 2);
}

function flame(p: Pixels, x: number, y: number, tilt: number) {
  p.oval(lemon, x, y, 5, 7);
  p.poly(shine, [
    x - 4,
    y,
    x + tilt,
    y - 11,
    x + 1,
    y - 5,
    x + 4,
    y,
    x + 2,
    y + 5,
    x - 2,
    y + 5,
  ]);
  p.rect("#fff", x - 1, y - 2, 3, 7);
  p.rect(copper, x - 3, y + 5, 7, 2);
}

export function makeCockpit(
  canvas: HTMLCanvasElement,
): (
  edition: Edition,
  seconds: number,
  speed: number,
  reduced: boolean,
) => void {
  canvas.width = width;
  canvas.height = height;
  const p = new Pixels(canvas);
  let art: ReturnType<typeof sprite> | undefined;
  let lastBob: number | undefined, lastGrip: number, lastDetail: number;
  return (edition, seconds, speed, reduced) => {
    const winter = edition === "winter";
    if (!art || art.winter !== winter) {
      art = sprite(winter);
      lastBob = undefined;
    }
    const t = reduced ? 0 : seconds,
      v = Math.min(1, Math.max(0, speed / 15));
    const bob = Math.round(
      (0.5 + v) * Math.sin(t * (winter ? 6 : 15)) + 0.6 * v * Math.sin(t * 37),
    );
    const grip = Math.round((0.6 + v * 0.45) * Math.sin(t * 7));
    // Animate the flames in pixels or the dial in whole km/h. A frame with
    // no visible change needs no work, including when motion is reduced.
    const detail = winter
      ? Math.round(Math.sin(t * 14) * 2)
      : Math.round(54 * v);
    if (bob === lastBob && grip === lastGrip && detail === lastDetail) return;
    lastBob = bob;
    lastGrip = grip;
    lastDetail = detail;
    p.c.clearRect(0, 0, width, height);
    p.c.drawImage(art.base, 0, bob);
    if (winter) {
      flame(p, 38, 46 + bob, detail);
      flame(p, 321, 46 + bob, -detail);
    } else needle(p, -2.25 + (4.5 * detail) / 60, 63 + bob);
    const inward = winter ? 36 : 0;
    const y = bob + (winter ? 9 : 0);
    p.c.drawImage(art.hands, 0, 0, 80, 108, inward, y + grip, 80, 108);
    p.c.drawImage(art.hands, 280, 0, 80, 108, 280 - inward, y - grip, 80, 108);
  };
}
