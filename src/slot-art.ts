import * as T from "three";
import { slotRules, type HogSlots } from "./slots";

type Context = CanvasRenderingContext2D;

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function texture(c: HTMLCanvasElement) {
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.magFilter = map.minFilter = T.NearestFilter;
  map.generateMipmaps = false;
  return map;
}

function rect(
  c: Context,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

const ink = "#1d0e18",
  red = "#ef3629",
  shine = "#fff99d",
  brass = "#b45914";
const alphabet: Record<string, string> = {
  H: "101101111101101",
  C: "111100100100111",
  J: "111001001101111",
  M: "1000111011101011000110001",
  O: "111101101101111",
  G: "111100101101111",
  S: "111100111001111",
  P: "111101111100100",
  I: "111010010010111",
  N: "10011101101110011001",
  W: "1000110001101011010101010",
  R: "110101110101101",
  Y: "101101010010010",
  A: "010101111101101",
  D: "110101101101110",
  E: "111100110100111",
  T: "111010010010010",
  U: "101101101101111",
  L: "100100100100111",
  K: "101101110101101",
  X: "101101010101101",
  F: "111100110100100",
  V: "101101101101010",
  "+": "000010111010000",
  "0": "111101101101111",
  "2": "111001111100111",
  "3": "111001111001111",
  "4": "101101111001001",
  " ": "0000000000",
  "-": "000000111000000",
};
function lettering(
  c: Context,
  str: string,
  cx: number,
  y: number,
  k: number,
  color: string,
) {
  const cells = [...str].map((a) => alphabet[a] || alphabet[" "]);
  let x = Math.round(
    cx - (cells.reduce((v, s) => v + s.length / 5 + 1, -1) * k) / 2,
  );
  for (const s of cells) {
    const w = s.length / 5;
    for (let i = 0; i < s.length; i++)
      if (s[i] === "1")
        rect(c, x + k * (i % w), y + Math.floor(i / w) * k, k, k, color);
    x += k * (w + 1);
  }
}
function stamp(
  c: Context,
  rows: string[],
  x: number,
  y: number,
  k: number,
  pal: Record<string, string>,
) {
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < rows[j].length; i++) {
      const v = pal[rows[j][i]];
      if (v) rect(c, x + k * i, y + k * j, k, k, v);
    }
}
const pig = [
  "##.........##",
  "#p##.....##p#",
  "#hpp#####pph#",
  "#hhppppppphh#",
  ".#phhhhhhhp#.",
  ".#ppppppppp#.",
  "#pp##ppp##pp#",
  "#pp##ppp##pp#",
  "#ppp#####ppp#",
  "#sp#hhhhh#ps#",
  ".#s#h#h#h#s#.",
  "..##sssss##..",
  "....#####....",
];
const symbols = [
  [
    ".............",
    "..###...###..",
    ".#hhh###hhh#.",
    "#hwwwrhrwrrr#",
    "#hwwrrrrrrrr#",
    "#hwrrrrrrrrs#",
    "#hrrrrrrrrrs#",
    ".#rrrrrrrrs#.",
    "..#rrrrrrs#..",
    "...#rrrrs#...",
    "....#rrs#....",
    ".....#s#.....",
    "......#......",
  ],
  [
    ".....#######.",
    "....#wwwwgy#.",
    "....#wgggy#..",
    "...#wgggy#...",
    "..#wgggy#....",
    "..#wgggg####.",
    ".#wgggggggy#.",
    ".#####gggy#..",
    "....#gggy#...",
    "....#ggy#....",
    "...#ggy#.....",
    "...#gy#......",
    "..###........",
  ],
  pig,
  [
    ".....###.....",
    "....#hhh#....",
    "...#hwwhg#...",
    "...#hwhgg#...",
    ".##.#ggg#.##.",
    "#hh##ggg##hh#",
    "#hwhggggghwg#",
    "#wgggggggggg#",
    ".#ggg#g#ggg#.",
    "..###.g.###..",
    ".....#g#.....",
    "....#ggg#....",
    "....#####....",
  ],
];
const palettes: Record<string, string>[] = [
  { "#": "#5a1324", h: "#ff604e", w: "#fff4d5", r: "#f12439", s: "#a10d33" },
  { "#": "#662717", w: "#fffde6", g: "#ffd522", y: "#ff8515" },
  { "#": ink, p: "#ff8880", h: "#ffccae", s: "#d74862" },
  { "#": "#052f38", w: "#fffddf", h: "#96fff1", g: "#00b995" },
];
const seven = [
  "#############",
  "#hhhhhhhhhhh#",
  "#hwwwwwwwwrh#",
  "#hrrrrrrrhrs#",
  "#rs#####hrs#.",
  "###...#hrrs#.",
  ".....#hrrs#..",
  "....#hwrs#...",
  "....#hrrs#...",
  "...#hwrs#....",
  "...#hrrs#....",
  "...#rrss#....",
  "...######....",
];
function symbol(c: Context, i: number, x: number, y: number, classic: boolean) {
  if (i === 3 && classic) stamp(c, seven, x, y, 2, palettes[0]);
  else stamp(c, symbols[i], x, y, 2, palettes[i]);
}
function drawReels(c: Context, q: HogSlots) {
  rect(c, 0, 0, 110, 46, ink);
  for (let i = 0; i < 3; i++) {
    const x = 2 + 36 * i;
    c.save();
    c.beginPath();
    c.rect(x, 2, 34, 42);
    c.clip();
    const f = q.reel(i),
      k = Math.floor(f),
      frac = f - k;
    rect(c, x, 2, 34, 42, "#fff5ce");
    for (let j = -1; j <= 1; j++) {
      const s = (k + j + 4) % 4,
        y = Math.round(10 + (frac - j) * 36);
      symbol(c, s, x + 4, y, q.classic);
    }
    for (const [dy, h, a] of [
      [0, 3, 0.76],
      [3, 3, 0.52],
      [6, 2, 0.19],
      [8, 2, 0.08],
    ]) {
      c.globalAlpha = a;
      rect(c, x, 2 + dy, 34, h, "#603341");
      rect(c, x, 44 - h - dy, 34, h, "#542334");
    }
    c.restore();
  }
  if (q.aiming) {
    c.strokeStyle = "#13eafa";
    c.lineWidth = 2;
    c.strokeRect(74, 1, 35, 44);
  }
  for (let i = 0; i < 4; i++) {
    rect(c, i, 19 + i, 2, 8 - 2 * i, red);
    rect(c, 108 - i, 19 + i, 2, 8 - 2 * i, red);
  }
}

export function makeDisplays() {
  // All four symbols are painted around each drum. θ = 0 faces the player.
  // Position changes rotate the solid drum, including the strip on its rim.
  const drumArt = canvas(36, 4 * 44),
    dc = drumArt.getContext("2d")!;
  const drumMap = texture(drumArt);
  let classic: boolean | undefined;
  function paintDrums(isClassic: boolean) {
    classic = isClassic;
    for (let i = 0; i < 4; i++) {
      const row = (3 - i) * 44;
      rect(dc, 0, row, 36, 44, "#ffefc6");
      rect(dc, 2, row, 32, 44, "#fff6d8");
      rect(dc, 0, row, 1, 44, "#bc8957");
      rect(dc, 35, row, 1, 44, "#bc8957");
      rect(dc, 2, row, 32, 1, "#e4bf87");
      symbol(dc, i, 5, row + 9, isClassic);
    }
    drumMap.needsUpdate = true;
  }
  const title = canvas(114, 24),
    tc = title.getContext("2d")!;
  rect(tc, 0, 0, 114, 24, "#290f1b");
  for (let j = 0; j < 6; j++) rect(tc, 0, 1 + j * 4, 114, 1, "#421426");
  lettering(tc, "HOG SPIN", 57, 6, 3, "#a12a1d");
  lettering(tc, "HOG SPIN", 57, 4, 3, "#ffca44");
  tc.save();
  tc.beginPath();
  tc.rect(0, 0, 114, 10);
  tc.clip();
  lettering(tc, "HOG SPIN", 57, 4, 3, "#fff6bc");
  tc.restore();
  const panel = canvas(94, 16),
    pc = panel.getContext("2d")!,
    panelMap = texture(panel);
  const money = canvas(24, 24),
    coinArt = money.getContext("2d")!;
  for (const [gap, col] of [
    [0, "#742b0d"],
    [1, "#ffbd12"],
    [3, "#ffec6e"],
    [4, "#b45b0b"],
    [5, "#f7a516"],
  ] as const) {
    for (let row = gap; row < 24 - gap; row++) {
      const inset = Math.max(
        gap,
        Math.ceil(
          12 - Math.sqrt(Math.max(0, (12 - gap) ** 2 - (row - 11.5) ** 2)),
        ),
      );
      rect(coinArt, inset, row, 24 - 2 * inset, 1, col);
    }
  }
  rect(coinArt, 6, 9, 12, 6, brass);
  rect(coinArt, 7, 8, 10, 7, shine);
  rect(coinArt, 6, 9, 12, 5, shine);
  rect(coinArt, 9, 10, 2, 3, brass);
  rect(coinArt, 13, 10, 2, 3, brass);
  rect(coinArt, 7, 3, 6, 2, "#fffedd");
  document
    .querySelector<HTMLCanvasElement>("#wallet-coin")!
    .getContext("2d")!
    .drawImage(money, 0, 0);
  const mini = document.querySelector<HTMLCanvasElement>("#slot-line")!,
    mc = mini.getContext("2d")!;
  const tint = {
    heal: "#ff696a",
    power: "#ffe84c",
    minigun: "#ffe84c",
    jackpot: "#ffce55",
    disco: "#ff86ff",
    miss: "#d8abb1",
  };
  function paintPanel(q: HogSlots) {
    rect(pc, 0, 0, 94, 16, "#180f18");
    let display = q.aiming
      ? "SHOOT"
      : q.spin
        ? "SPIN"
        : q.classic
          ? "FREE SPIN"
          : "READY";
    if (q.result)
      display = {
        heal: q.shield ? "SHIELD" : q.result.gained ? "HEAL" : "FULL HP",
        minigun: "MINIGUN",
        disco: "DISCO",
        jackpot: "JACKPOT",
        power: "X2 POWER",
        miss: "NO WIN",
      }[q.result.type];
    if (!q.classic && !q.ready && !q.spin && !q.result) {
      lettering(pc, "SPIN", 29, 3, 2, shine);
      pc.imageSmoothingEnabled = false;
      pc.drawImage(money, 56, 1, 14, 14);
      lettering(pc, String(slotRules.cost), 77, 3, 2, shine);
    } else
      lettering(
        pc,
        display,
        47,
        3,
        2,
        q.result ? tint[q.result.type] : q.spin ? shine : "#82ffe2",
      );
    panelMap.needsUpdate = true;
  }

  // The HUD and the physical drums read the same positions. Always redraw the
  // final arrangement, even if it settled within the last 40 Hz HUD frame.
  let lastReady: boolean | undefined,
    lastAim = false,
    lastSpin: HogSlots["spin"],
    lastResult: HogSlots["result"],
    lastStep = -1;
  function update(q: HogSlots) {
    const ready = q.ready;
    const changed =
      classic !== q.classic ||
      lastAim !== q.aiming ||
      ready !== lastReady ||
      q.spin !== lastSpin ||
      q.result !== lastResult;
    if (changed) {
      if (classic !== q.classic) paintDrums(q.classic);
      lastAim = q.aiming;
      paintPanel(q);
      lastReady = ready;
      lastSpin = q.spin;
      lastResult = q.result;
    }
    const step = Math.floor((q.spin?.age ?? 0) * 40);
    if ((q.spin && (changed || step !== lastStep)) || (q.result && changed)) {
      drawReels(mc, q);
      lastStep = step;
    }
  }
  return {
    drumMap,
    titleMap: texture(title),
    panelMap,
    tokenMap: texture(money),
    update,
  };
}

export function makeGlow() {
  const halo = canvas(64, 64),
    hc = halo.getContext("2d")!;
  const grad = hc.createRadialGradient(32, 32, 1, 32, 32, 32);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.42, "#ffffff70");
  grad.addColorStop(1, "#ffffff00");
  hc.fillStyle = grad;
  hc.fillRect(0, 0, 64, 64);
  const glowMap = texture(halo);
  return (color: number, opacity: number) =>
    new T.MeshBasicMaterial({
      map: glowMap,
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      toneMapped: false,
    });
}

export function jumpArrow() {
  const arrow = canvas(18, 16),
    ac = arrow.getContext("2d")!;
  for (let i = 0; i < 2; i++)
    for (let x = 0; x < 16; x++)
      rect(
        ac,
        x + 1,
        Math.floor(Math.abs(7.5 - x) * 0.64) + i * 7,
        1,
        3,
        "#b3fffb",
      );
  return texture(arrow);
}
