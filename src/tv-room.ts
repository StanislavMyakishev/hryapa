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
  const lamp = Math.round(r + Math.max(23, Math.min(73, (w - r) * 0.54)));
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
  const base = Math.floor(desk) - 5;
  const ly = base - 70;
  glow(lamp, ly, 108, "#bb315b66");
  glow(lamp, base, 54, "#fa61397a");
  panel(lamp - 24, base - 3, 48, 6, 3, "#100c19");
  for (let j = 0; j < 12; j++)
    rect(
      lamp - 12 + random() * 11,
      base + 4 + j * 2,
      5 + random() * 15,
      1,
      "#e8655236",
    );
  // Stepped metal cap and foot share the TV's blue edge light.
  function metal(y: number, radius: number) {
    rect(lamp - radius, y, radius * 2, 1, "#100d1b");
    rect(lamp - radius + 2, y, radius * 2 - 4, 1, "#312439");
    rect(lamp - radius + 2, y, 2, 1, "#53617b");
    rect(lamp - radius + 5, y, 3, 1, "#78647a");
    rect(lamp + 1, y, radius - 4, 1, "#21192e");
  }
  for (let i = 0; i < 11; i++) metal(base - 123 + i, 10 + Math.floor(i / 4));
  for (let i = 0; i < 26; i++)
    metal(base - 26 + i, 12 + Math.floor(Math.abs(13 - i) * 0.51));
  rect(lamp - 10, base - 123, 20, 1, "#9991a1");
  rect(lamp - 11, base - 113, 22, 1, "#c86061");
  rect(lamp - 16, base - 26, 32, 2, "#b84c43");
  rect(lamp - 14, base - 24, 28, 1, "#603143");
  rect(lamp - 19, base - 2, 38, 2, "#100e1a");
  const glass = room.querySelector<HTMLCanvasElement>("#lava")!;
  glass.style.left = ((lamp - 19) / w) * 100 + "%";
  glass.style.top = ((base - 112) / h) * 100 + "%";
  glass.style.width = (38 / w) * 100 + "%";
  glass.style.height = (86 / h) * 100 + "%";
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
  for (let i = 0; i < 5; i++) {
    const moth = document.createElement("i");
    moth.style.left = ((lamp + random() * 58 - 29) / w) * 100 + "%";
    moth.style.top = ((ly + random() * 65 - 50) / h) * 100 + "%";
    moth.style.rotate = random() * 360 + "deg";
    moth.style.scale = 0.55 + random() * 0.55 + "";
    moth.style.animationDelay = -random() * 8 + "s";
    moth.style.animationDuration = 2 + random() * 4 + "s";
    moths.append(moth);
  }
}

// A small scalar field gives the wax a shared surface, including the pools
// at either end of the glass. Only this sprite updates while the TV is on.
export function waxAnimator(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const { width, height } = canvas;
  const image = ctx.createImageData(width, height);
  const field = new Float32Array(width * height);
  const colors = [
    "191322",
    "684058",
    "aa6771",
    "461731",
    "651b40",
    "872046",
    "a22948",
    "d24543",
    "ef6339",
    "ff9c49",
    "ffd779",
    "ffc1a0",
  ].map((hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  function blob(cx: number, cy: number, rx: number, ry: number) {
    for (let y = 0; y < height; y++) {
      const dy = (y - cy) / ry;
      if (Math.abs(dy) > 2) continue;
      for (let x = 0; x < width; x++) {
        const dx = (x - cx) / rx;
        const v = 1 - (dx * dx + dy * dy) * 0.25;
        if (v > 0) field[y * width + x] += v * v * v;
      }
    }
  }
  let time = 0,
    last = -1;
  function animate(dt: number) {
    time += dt;
    const frame = Math.floor(time * 15);
    if (frame === last) return;
    last = frame;
    field.fill(0);
    blob(19, 91, 23, 13 + Math.sin(time * 0.5));
    blob(18, -5, 13, 9);
    for (let i = 0; i < 4; i++) {
      const phase = time * (0.18 + i * 0.019) + i * 1.63 + 0.5;
      const radius = [8, 5, 7, 4][i];
      const stretch = 1 + 0.32 * Math.abs(Math.sin(phase));
      blob(
        19 + Math.sin(phase * 1.6 + i) * 4,
        43 + 39 * Math.cos(phase),
        radius / stretch,
        radius * stretch,
      );
    }
    for (let y = 0; y < height; y++) {
      const half = 11 + Math.floor(y / 10);
      for (let x = 19 - half; x < 19 + half; x++) {
        const i = y * width + x;
        const edge = half - Math.abs(x - 18.5) - 0.5;
        const v = field[i];
        let k =
          v > 0.42
            ? v > 0.82
              ? 9
              : v > 0.53
                ? 8
                : 7
            : 3 + Math.floor(y / 30) + (v > 0.2 ? 1 : 0);
        if (v > 0.42 && field[i + width] > v + 0.07) k = 10;
        if (edge === 0) k = 0;
        else if (edge === 1) k = x < 19 ? 2 : 1;
        else if (x < 19 && edge === 3 && (y < 19 || (y > 23 && y < 39))) k = 11;
        else if (edge === 2) k = 3;
        const color = colors[k];
        image.data[i * 4] = color[0];
        image.data[i * 4 + 1] = color[1];
        image.data[i * 4 + 2] = color[2];
        image.data[i * 4 + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }
  animate(0);
  return animate;
}
