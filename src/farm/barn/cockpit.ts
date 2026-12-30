import { winterMaps } from "../../assets/textures/winter";
import { handlebars } from "../../assets/textures/classic";
import type { Departure } from "./departure";
import type { Edition } from "../edition";
import { barn } from "../yard";

// Two lighting passes of the same low-poly set, baked by scripts/ride-sprites.mjs.
// Use the game's pixel density while keeping the rider entirely in screen space.
const width = 720,
  height = 208,
  rows = 216;
const views: Partial<Record<Edition, HTMLImageElement>> = {};
export function prepareCockpit(edition: Edition) {
  if (views[edition]) return;
  const img = new Image();
  img.src = edition === "winter" ? winterMaps.sleigh().href : handlebars().href;
  views[edition] = img;
}

type Context = CanvasRenderingContext2D;
const digits = ["75557", "26227", "71747", "71717", "55711", "74717", "74757"];
function speedometer(c: Context, speed: number) {
  c.save();
  c.translate(360, 138);
  c.fillStyle = "#d6ccb1";
  for (let n = 0; n <= 6; n++) {
    const angle = (n - 3) * 0.75;
    const x = Math.round(23 * Math.sin(angle)) - (n ? 7 : 3),
      y = -Math.round(23 * Math.cos(angle)) - 5;
    Array.from(String(n * 10)).forEach((ch, k) => {
      Array.from(digits[Number(ch)]).forEach((bits, j) => {
        for (let i = 0; i < 3; i++)
          if (Number(bits) & (4 >> i))
            c.fillRect(x + k * 8 + 2 * i, y + j * 2, 2, 2);
      });
    });
  }
  c.rotate(-2.25 + (4.5 * (3.6 * speed)) / 60);
  c.fillStyle = "#181613";
  c.fillRect(-1, -30, 4, 43);
  c.fillStyle = "#d4562c";
  c.fillRect(-1.5, -32, 3, 42);
  c.fillStyle = "#fac47d";
  c.fillRect(-1.5, -32, 1, 25);
  c.fillStyle = "#655c4f";
  c.beginPath();
  c.arc(0, 0, 6, 0, 2 * Math.PI);
  c.fill();
  c.fillStyle = "#b4a893";
  c.fillRect(-2, -3, 4, 3);
  c.restore();
}

// Small parallax reflections. The timber wall falls away as the rider clears
// the doorway. Beyond it the barn recedes toward the inside edge of each lens.
function mirror(c: Context, side: number, distance: number) {
  c.save();
  c.translate(360 + 288 * side, 50);
  c.scale(-side, 1);
  c.beginPath();
  c.ellipse(0, 0, 25.5, 21.5, 0, 0, Math.PI * 2);
  c.clip();
  const d = Math.max(0, distance - barn.h);
  const x = Math.round(9 + 12 / (1 + d / 18));
  const size = Math.round(270 / (d + 2));
  c.fillStyle = "#989c97";
  c.fillRect(-26, -22, 52, 44);
  for (let j = -13; j <= 13; j++) {
    const px = 2 * j;
    const h = 4 + 3 * Math.sin(j * 8 + side) + 2 * Math.cos(j * 2.7);
    c.fillStyle = j % 3 ? "#464c41" : "#545746";
    c.beginPath();
    c.moveTo(px - 4, 5);
    c.lineTo(px, -h);
    c.lineTo(px + 4, 5);
    c.fill();
  }
  c.fillStyle = "#655744";
  c.fillRect(-26, 5, 52, 19);
  c.fillStyle = "#89765b";
  c.beginPath();
  c.moveTo(x, 4);
  c.lineTo(x - 23, 22);
  c.lineTo(x - 6, 22);
  c.fill();
  const y = 4 + Math.round(0.1 * size);
  c.fillStyle = "#574337";
  c.fillRect(x - size, y - size, size * 2, size);
  c.fillStyle = "#302e29";
  c.beginPath();
  c.moveTo(x - size - 2, y - size);
  c.lineTo(x, y - 1.6 * size);
  c.lineTo(x + size + 2, y - size);
  c.fill();
  c.fillStyle = "#241c15";
  c.fillRect(x - size * 0.47, y - size * 0.8, size * 0.94, size * 0.8);
  c.fillStyle = "#513929";
  const slat = 5 + size * 0.12;
  for (let i = -4; i <= 4; i++)
    c.fillRect(x + i * slat, y - size * 0.8, slat * 0.78, size * 0.8);
  c.fillStyle = "#ffffff20";
  c.rotate(0.45);
  c.fillRect(-36, -21, 72, 8);
  c.fillRect(-36, -10, 72, 2);
  c.restore();
}

function lampGlow(c: Context, x: number, heat: number) {
  const glow = c.createRadialGradient(x, 88, 0, x, 88, 52);
  glow.addColorStop(0, "#fff4c4");
  glow.addColorStop(0.28, "#ffc465a0");
  glow.addColorStop(1, "#ec821500");
  c.globalAlpha = heat;
  c.fillStyle = glow;
  c.fillRect(x - 52, 36, 104, 104);
  c.globalAlpha = 1;
}

export function makeCockpit(canvas: HTMLCanvasElement) {
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d")!;
  c.imageSmoothingEnabled = false;
  return (edition: Edition, ride: Departure, reduced: boolean) => {
    const img = views[edition];
    if (!img?.naturalWidth || !ride.dashboard) return;
    const winter = edition === "winter";
    const t = reduced ? 0 : ride.time;
    const bob = Math.round(
      (0.8 + ride.throttle * 1.6) * Math.sin(t * (winter ? 6 : 15)) +
        0.6 * ride.throttle * Math.sin(t * 37),
    );
    const daylight = Math.min(1, Math.max(0, (ride.distance - barn.h + 2) / 4));
    c.clearRect(0, 0, width, height);
    c.save();
    c.translate(0, bob);
    // Add premultiplied samples so the combined silhouette remains opaque.
    if (daylight < 1) {
      c.globalAlpha = 1 - daylight;
      c.drawImage(img, 0, 0, width, rows, 0, 0, width, rows);
    }
    if (daylight > 0) {
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = daylight;
      c.drawImage(img, 0, rows, width, rows, 0, 0, width, rows);
    }
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    if (winter) {
      for (const x of [76, 644])
        lampGlow(c, x, 0.72 - 0.27 * daylight + 0.08 * Math.sin(13 * t + x));
    } else {
      for (const side of [-1, 1]) mirror(c, side, ride.distance);
      speedometer(c, ride.speed);
    }
    c.restore();
  };
}
