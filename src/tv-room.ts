// Paint the room only when the screen size changes. Leave the live picture
// to the game's canvas so pointer coordinates and WebGL resolution stay intact.
export function paintRoom(room: HTMLElement, screen: HTMLElement) {
  const canvas = room.querySelector("canvas")!;
  const c = canvas.getContext("2d")!;
  const scale = 420 / room.clientHeight;
  const w = (canvas.width = Math.round(room.clientWidth * scale)),
    h = (canvas.height = 420);
  const bounds = screen.getBoundingClientRect();
  const sw = Math.round(bounds.width * scale),
    sh = Math.round(bounds.height * scale);
  const x = (w - sw) / 2,
    y = (h - sh) / 2;
  const rim = Math.max(6, Math.min(23, y * 0.49, x * 0.58));
  const l = x - rim,
    r = w - l,
    top = y - rim,
    b = y + sh + rim * 1.72;
  let seed = 505;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function rect(
    x: number,
    y: number,
    width: number,
    height: number,
    color: string | CanvasGradient,
  ) {
    c.fillStyle = color;
    c.fillRect(
      Math.floor(x),
      Math.floor(y),
      Math.ceil(width),
      Math.ceil(height),
    );
  }
  function glow(x: number, y: number, r: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    rect(x - r, y - r, 2 * r, 2 * r, g);
  }
  function panel(
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    color: string | CanvasGradient,
  ) {
    c.beginPath();
    c.roundRect(x, y, width, height, radius);
    c.fillStyle = color;
    c.fill();
  }
  function line(x: number, y: number, a: number, b: number, color: string) {
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(a, b);
    c.stroke();
  }
  function fade(y: number, height: number, from: string, to: string) {
    const g = c.createLinearGradient(0, y, 0, y + height);
    g.addColorStop(0, from);
    g.addColorStop(1, to);
    return g;
  }
  const desk = b + 5;
  rect(0, 0, w, h, fade(0, h, "#0a0a17", "#222039"));
  for (let i = 0; i < w; i += 16) {
    rect(i, 0, 2, h, "#080c1a55");
    for (let j = 0; j < h; j += 26) {
      line(i + 2, j + 8, i + 8, j, "#49406133");
      line(i + 8, j, i + 14, j + 8, "#49406133");
    }
  }
  // Old shelves, a stack of records and a crooked framed landscape.
  const shelf = l - 10;
  rect(shelf - 96, 0, 99, desk, "#090911");
  for (let row = 0; row < 5; row++) {
    const bottom = desk - row * 77;
    rect(shelf - 96, bottom - 5, 98, 6, "#392439");
    rect(shelf - 96, bottom - 4, 98, 1, "#735251");
    for (let i = 0; i < 7; i++) {
      const left = shelf - 16 - i * 13,
        high = 32 + Math.floor(random() * 28);
      rect(
        left,
        bottom - high - 5,
        12,
        high,
        ["#3a2735", "#2b3543", "#422342", "#57312e", "#242436"][
          Math.floor(random() * 5)
        ],
      );
      rect(left + 10, bottom - high - 5, 2, high, "#0b0c1ba0");
      rect(left + 2, bottom - high + 1, 6, 2, "#b8a28455");
      rect(left + 3, bottom - 17, 5, 7, "#100e19aa");
      for (let j = 0; j < 4; j++)
        rect(left + 4, bottom - high + 5 + j * 3, 3, 1, "#c0c6c352");
    }
  }
  const lamp = r + Math.min(73, (w - r) * 0.54);
  c.save();
  c.translate(lamp - 19, top + 18);
  c.rotate(0.06);
  rect(-35, -15, 72, 65, "#0c0914");
  rect(-32, -12, 66, 59, "#453135");
  rect(-28, -8, 58, 51, "#181423");
  rect(-25, -5, 52, 44, fade(-5, 44, "#34273f", "#ab6745"));
  rect(6, 7, 8, 7, "#c18762");
  for (let i = 0; i < 52; i++) {
    const dy = Math.floor(6 * Math.sin(i * 0.14) + 4 * Math.cos(i * 0.22));
    rect(i - 25, 21 + dy, 1, 18 - dy, "#302036");
  }
  c.restore();
  rect(0, desk - 16, w, 100, fade(desk - 15, 52, "#372135", "#100e19"));
  for (let i = 0; i < 320; i++)
    rect(
      random() * w,
      desk - 16 + random() * 60,
      2 + random() * 55,
      1,
      "#c07d5c12",
    );
  rect(0, desk + 26, w, 3, "#57353a");
  rect(0, desk + 29, w, 42, "#110b13");
  glow(w / 2, y + sh / 2, sw * 0.84, "#4274b897");
  glow(w / 2, desk, sw * 0.53, "#669ad960");
  // A small pleated amber lamp casts a separate pool of light.
  const ly = desk - 102;
  glow(lamp, ly, 138, "#f46b2085");
  glow(lamp, desk - 11, 60, "#ff953caa");
  panel(lamp - 23, desk - 14, 46, 9, 5, "#20111a");
  rect(lamp - 2, ly + 8, 5, 82, "#412129");
  rect(lamp - 1, ly + 10, 1, 76, "#ffd275");
  panel(
    lamp - 16,
    desk - 46,
    32,
    34,
    14,
    fade(desk - 46, 32, "#b35b33", "#41202a"),
  );
  rect(lamp - 10, desk - 42, 2, 15, "#efab60");
  line(lamp + 20, ly + 13, lamp + 20, ly + 46, "#eda251");
  rect(lamp + 19, ly + 46, 3, 5, "#ffe09a");
  glow(lamp, ly + 8, 75, "#ff822db0");
  for (let j = 0; j <= 42; j++) {
    const width = 18 + Math.floor(j * 0.4);
    rect(
      lamp - width,
      ly - 24 + j,
      width * 2,
      1,
      j === 0 || j === 42 ? "#ad5032" : "#ffb953",
    );
    for (let i = 0; i < 14; i++)
      rect(lamp - width + (i * width) / 7, ly - 24 + j, 2, 1, "#9f332a55");
  }
  glow(lamp, ly, 42, "#fff8aadb");
  // Tapes on top of the set, with handwritten spine labels.
  for (let i = 0; i < 3; i++) {
    const tx = l + rim + 12 + (i === 1 ? 10 : 0),
      ty = top - 11 * (i + 1);
    rect(tx, ty, 86, 11, "#090c15");
    rect(tx + 1, ty + 1, 83, 1, "#474455");
    rect(tx + 8, ty + 3, 65, 6, ["#897365", "#535d77", "#884645"][i]);
    for (let j = 0; j < 11; j++)
      rect(tx + 11 + j * 3, ty + 4, 2, 1 + random() * 3, "#211520aa");
    rect(tx + 76, ty + 3, 5, 6, "#182338");
  }
  panel(l - 3, b - 4, r - l + 6, 10, 5, "#050610");
  panel(l - 3, top - 3, r - l + 6, b - top + 6, 12, "#090913");
  panel(l, top, r - l, b - top, 10, fade(top, b - top, "#697184", "#221f2c"));
  panel(
    l + 2,
    top + 2,
    r - l - 4,
    b - top - 5,
    9,
    fade(top, b - top, "#343746", "#151521"),
  );
  rect(l + 10, top + 1, r - l - 20, 1, "#a3aec890");
  panel(
    x - rim * 0.53,
    y - rim * 0.54,
    sw + rim * 1.06,
    sh + rim * 1.1,
    rim,
    fade(y, sh, "#090916", "#58657b"),
  );
  panel(x - 4, y - 4, sw + 8, sh + 8, rim, "#060b18");
  // Raised trim, recessed side vents and screw heads.
  for (const edge of [l + rim * 0.26, r - rim * 0.26]) {
    for (let i = -8; i <= 8; i++) {
      rect(edge - 3, h / 2 + i * 4 + 1, 6, 2, "#686779");
      rect(edge - 3, h / 2 + i * 4, 6, 2, "#080916");
    }
    for (const sy of [top + 9, b - 10]) {
      panel(edge - 2, sy - 2, 5, 5, 2, "#10101b");
      rect(edge - 1, sy, 3, 1, "#818292");
    }
  }
  rect(x + 12, y - 7, sw - 24, 1, "#72819b");
  rect(x + 12, y + sh + 5, sw - 24, 1, "#9eb1cd");
  const cy = y + sh + rim * 0.98;
  for (const start of [x, x + sw * 0.74]) {
    for (let i = 0; i < sw * 0.24; i += 3)
      rect(start + i, cy - rim * 0.37, 2, rim * 0.79, "#080912");
  }
  rect(w / 2 - 48, cy - 5, 96, 10, "#070b13");
  rect(w / 2 - 46, cy - 3, 92, 1, "#353648");
  c.fillStyle = "#99adc4";
  c.font = "bold 7px monospace";
  c.textAlign = "center";
  c.fillText("T R I P L E   •   5", w / 2, cy + 3);
  rect(w / 2 + 57, cy - 2, 5, 3, "#ff5233");
  glow(w / 2 + 60, cy, 9, "#ff45279c");
  for (let i = 0; i < 4; i++) rect(w / 2 + 68 + i * 8, cy - 3, 6, 6, "#555264");
  for (let i = 0; i < 4; i++) rect(w / 2 + 68 + i * 8, cy - 3, 6, 1, "#aaaabb");
  if (screen.id === "factory-choice") {
    const deck = b + 3;
    panel(w / 2 - 149, deck, 298, 35, 3, "#060711");
    panel(
      w / 2 - 147,
      deck + 1,
      294,
      30,
      2,
      fade(deck, 30, "#444555", "#191827"),
    );
    rect(w / 2 - 145, deck + 1, 290, 1, "#77778c");
    rect(w / 2 - 77, deck + 6, 154, 20, "#575766");
    rect(w / 2 - 76, deck + 6, 152, 19, "#04040b");
    rect(w / 2 - 74, deck + 8, 148, 3, "#14141f");
    rect(w / 2 - 138, deck + 7, 51, 17, "#060810");
    c.font = "bold 9px monospace";
    c.fillStyle = "#49efc0";
    c.fillText("CH 05", w / 2 - 113, deck + 19);
    glow(w / 2 - 113, deck + 14, 21, "#26ffc733");
    for (let i = 0; i < 5; i++) {
      rect(w / 2 + 84 + i * 11, deck + 13, 10, 9, "#080a15");
      rect(
        w / 2 + 85 + i * 11,
        deck + 13,
        8,
        7,
        i === 4 ? "#a34846" : "#646579",
      );
      rect(w / 2 + 85 + i * 11, deck + 13, 8, 1, "#b2a0a5");
    }
    room.style.setProperty("--deck", ((deck + 15) / h) * 100 + "%");
  }
  for (let i = 0; i < 16000; i++)
    rect(random() * w, random() * h, 1, 1, "#f2dfff0a");
  const vignette = c.createRadialGradient(
    w / 2,
    h / 2,
    h * 0.33,
    w / 2,
    h / 2,
    Math.max(h * 0.7, w * 0.6),
  );
  vignette.addColorStop(0, "transparent");
  vignette.addColorStop(1, "#02020cca");
  rect(0, 0, w, h, vignette);
  // The cut-out shows the actual menu as the camera pulls back.
  c.globalCompositeOperation = "destination-out";
  panel(x, y, sw, sh, sw * 0.04, "#000");
  c.globalCompositeOperation = "source-over";
  const moths = room.querySelector("#moths")!;
  moths.replaceChildren();
  for (let i = 0; i < 16; i++) {
    const moth = document.createElement("i");
    moth.style.left =
      ((i < 7
        ? lamp + random() * 94 - 47
        : i < 12
          ? x - 15 - random() * 45
          : w - x + 15 + random() * 45) /
        w) *
        100 +
      "%";
    moth.style.top =
      ((i < 7 ? ly + random() * 108 - 68 : y + random() * sh) / h) * 100 + "%";
    moth.style.animationDelay = -random() * 8 + "s";
    moth.style.animationDuration = 2 + random() * 4 + "s";
    moths.append(moth);
  }
}
