import * as T from "three";
import { surface } from "./retro";
import { bake, box, cyl, group } from "./shapes";

// Hand-lettered block capitals. The club name is slanted, the roster upright.
const title: Record<string, string> = {
  H: "#...#/#...#/#...#/#####/#...#/#...#/#...#",
  O: ".###./#...#/#...#/#...#/#...#/#...#/.###.",
  G: ".####/#..../#..../#.###/#...#/#...#/.###.",
  R: "####./#...#/#...#/####./#.#../#..#./#...#",
  I: "#####/..#../..#../..#../..#../..#../#####",
  D: "####./#...#/#...#/#...#/#...#/#...#/####.",
  E: "#####/#..../#..../####./#..../#..../#####",
  S: ".####/#..../#..../.###./....#/....#/####.",
};
const roster: Record<string, string> = {
  N: "#..#/##.#/#.##/#..#/#..#",
  A: ".#./#.#/###/#.#/#.#",
  S: "###/#../###/..#/###",
  T: "###/.#./.#./.#./.#.",
  Y: "#.#/#.#/.#./.#./.#.",
  D: "##./#.#/#.#/#.#/##.",
  I: "###/.#./.#./.#./###",
  L: "#../#../#../#../###",
  R: "##./#.#/##./#.#/#.#",
  "/": "..#/..#/.#./#../#..",
};

const ink = "#150f17",
  cream = "#fff1bd",
  honey = "#f4b24e";
const palette: Record<string, string> = {
  "#": ink,
  p: "#f8846b",
  h: "#ffc892",
  s: "#bc4142",
  d: "#832434",
  b: "#453038",
  v: "#99615b",
  r: "#bb4020",
  o: "#f37726",
  y: honey,
  w: cream,
  c: "#86d9d4",
  t: "#285164",
};

const nastya = [
  ".......#####.........",
  ".....##vvbbb###......",
  "....#vb###bbb#b#.....",
  "###.##b#bb#b###b#.###",
  "#hp##b#b#b##pp#bb##p#",
  "#sph#bb#bhhhhhh#b#ps#",
  ".#sd#b#hpppppppp##d#.",
  "..##b#pppppppppppb#..",
  "..#bb#d##ppppp##d##..",
  "..#b#ppp##ppp##ppp#..",
  ".#bb#pppwhhhhhhppps#.",
  ".#b#hph#ww#####hppps#",
  ".#b#pp#hppppppp#hpps#",
  ".###ps#ph##p##p#spss#",
  ".#b#ss#ps##p##s#sss#.",
  "..###ss#ssswsss#ss#..",
  "....#pss##w#y##ssp#..",
  ".....#pss#w#y#ssp#...",
  "......##sswyys##.....",
  "........#######......",
];
const stas = [
  ".......#######.......",
  "....###hhhhhhh###....",
  "####hhwwhhhhhhhsp####",
  "#phh#hhhhhhhhppp#hhp#",
  "#spdhhhppppppppphdps#",
  ".#sdhppppppppppppds#.",
  ".##hpppppppppppppps#.",
  ".###################.",
  ".##wcccc###wcccc####.",
  "..#tcct##p#tcct###s#.",
  ".###tt###h##tt###ps#.",
  ".#ph####hhh#####hpps#",
  "#phppp#hhhhhhh#pppps#",
  "#pppp#hpppppppp#ppps#",
  "#sppp#pp##p##pp#ppss#",
  ".#ssp#ps##p##sp#sss#.",
  "..#sss#sssssss#sss#..",
  "...##ss#######ss##...",
  ".....##pppppss##.....",
  ".......#######.......",
];
const dilyara = [
  "......###..####......",
  "....##yoo##yoor##....",
  "###.#oorrroorrroo####",
  "#hp#roroo#roo##rr#hp#",
  "#sp#oor#hh#rrph#ordp#",
  ".#rro#hhhhh#hppp#or#.",
  ".#yo#hpppppppppp#ro#.",
  ".#or#pppppppppppp#yr#",
  "#yr#pp###pppp###p#or#",
  "#or#p#hw#pppp#wh#p#r#",
  "#r#hp####pppp####h#o#",
  ".#phppp#######pphp#r#",
  "#r#ppd#hhhhhhh#dpp#o#",
  "#o#pd#hpppppppp#dp#r#",
  "#r#ps#pp##p##pp#ss#o#",
  ".#o#s#ps##p##sp#s#yr#",
  "#yr#ss#sssssss#ss#or#",
  "#or##ss#######ss##r#.",
  ".###.##pppppss##.##..",
  ".......#######.......",
];

function enamel() {
  const panel = document.createElement("canvas");
  panel.width = 168;
  panel.height = 84;
  const c = panel.getContext("2d")!;
  function paint(x: number, y: number, w: number, h: number, color: string) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  paint(0, 0, 168, 84, "#481b1a");
  paint(1, 1, 166, 82, honey);
  paint(3, 3, 162, 78, "#1b262b");
  paint(3, 30, 162, 36, "#9f3024");
  paint(3, 32, 162, 8, "#e35a27");
  paint(3, 42, 162, 6, "#d04223");
  paint(3, 50, 162, 5, "#b73624");
  paint(3, 57, 162, 7, "#822526");
  for (const right of [false, true]) {
    const stripe = (
      x: number,
      y: number,
      w: number,
      h: number,
      color: string,
    ) => paint(right ? 168 - x - w : x, y, w, h, color);
    for (let i = 0; i < 4; i++) {
      const x = 5 + i * 4,
        y = 35 + i * 7;
      stripe(x, y, 31 - x, 5, ink);
      stripe(x, y, 31 - x, 3, cream);
      stripe(x + 2, y + 3, 29 - x, 2, honey);
    }
    for (let i = 0; i < 3; i++)
      stripe(6 + i * 3, 17 + i * 3, 13 - i * 3, 2, i === 0 ? cream : honey);
  }
  function text(label: string, y: number, large: boolean) {
    const font = large ? title : roster;
    const glyphs = [...label].map((ch) => font[ch]?.split("/") ?? []);
    const width = (rows: string[]) =>
      rows.length ? 2 * rows[0].length + (large ? 3 : 2) : large ? 5 : 1;
    let x = Math.round(
      (170 - glyphs.reduce((sum, g) => sum + width(g), 0)) / 2,
    );
    for (const [k, rows] of glyphs.entries()) {
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          if (row[i] !== "#") continue;
          if (large) {
            const left = x + 2 * i + 1 - Math.floor(j / 2),
              top = y + Math.round((16 * j) / 6);
            paint(left + 1, top + 2, 3, 3, "#ae3121");
            paint(left, top, 3, 3, j < 4 ? cream : honey);
          } else
            paint(x + 2 * i, y + 2 * j, 2, 2, label[k] === "/" ? honey : cream);
        }
      });
      x += width(rows);
    }
  }
  text("HOG RIDERS", 5, true);
  text("NASTYA / STAS / DILYARA", 69, false);
  for (const [index, face] of [nastya, stas, dilyara].entries()) {
    const x = 19 + 44 * index;
    for (const outline of [true, false]) {
      face.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          const color = palette[row[i]];
          if (!color) continue;
          if (outline) paint(x + 2 * i - 1, 26 + 2 * j, 4, 4, honey);
          else paint(x + 2 * i, 27 + 2 * j, 2, 2, color);
        }
      });
    }
  }
  // Chip the enamel along the rolled edge.
  let seed = 193;
  const pick = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
  for (let i = 0; i < 50; i++) {
    paint(pick(168), i % 2 ? pick(4) : 83 - pick(4), 1 + pick(4), 1, "#632a1b");
    paint(i % 2 ? 167 - pick(4) : pick(4), pick(84), 1, 1 + pick(3), "#632a1b");
  }
  const map = surface(new T.CanvasTexture(panel));
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function barnSign(parent: T.Object3D): void {
  const sign = group(parent, 0, 4.24, -5.12);
  sign.name = "HOG RIDERS";
  const frame = group(sign);
  box(frame, 0x542a1f, 0, 0, -0.05, 5.2, 2.65, 0.1);
  for (const side of [-1, 1]) {
    box(frame, 0xa55b34, side * 2.56, 0, 0, 0.08, 2.65, 0.07);
    box(frame, 0xcc8957, 0, side * 1.29, 0, 5.06, 0.07, 0.07);
    for (const end of [-1, 1]) {
      const x = side * 2.4,
        y = end * 0.64;
      box(frame, 0x302320, x, y, -0.23, 0.2, 0.22, 0.32);
      cyl(frame, 0x422516, x, y, 0.027, 0.078, 0.038).rotation.x = Math.PI / 2;
      cyl(frame, 0xffcb77, x, y, 0.056, 0.048, 0.035).rotation.x = Math.PI / 2;
    }
  }
  bake(frame);
  const plate = new T.Mesh(
    new T.PlaneGeometry(5.06, 2.53),
    new T.MeshBasicMaterial({
      map: enamel(),
      color: 0xe9ddd4,
      toneMapped: false,
    }),
  );
  plate.position.z = 0.01;
  sign.add(plate);
}
