import type { Game } from "./sim";
const canvas = document.getElementById("ember") as HTMLCanvasElement;
const btn = document.getElementById("smoke")!;
const ctx = canvas.getContext("2d")!;
function block(color: string, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}
export function drawSmoke(g: Game) {
  const age = g.t - g.litAt,
    wet = g.t - g.wetAt;
  const lit = Number.isFinite(age) && !g.cigarette?.released;
  const cig = lit ? g.cigarette : undefined;
  const phase = cig?.phase ?? "idle";
  if (btn.dataset.lit !== String(lit)) btn.dataset.lit = String(lit);
  if (
    btn.dataset.phase !== phase ||
    btn.dataset.left !== String(cig?.left ?? 0)
  ) {
    btn.dataset.phase = phase;
    btn.dataset.left = String(cig?.left ?? 0);
    const label = cig ? `Hold to inhale · ${cig.left} left` : "Light cigarette";
    btn.setAttribute("aria-label", label);
    btn.title = label + " (C)";
  }
  // Classic uses camera-space models. Keep Winter's frosty breath and flick.
  const hide = g.phase !== "fight" || !g.night;
  if (canvas.hidden !== hide) canvas.hidden = hide;
  if (canvas.hidden) return;
  ctx.clearRect(0, 0, 160, 128);
  const t = g.t % 4;
  if (t < 1.6)
    for (let j = 0; j < 20; j++) {
      const a = t - j * 0.035;
      if (a < 0) continue;
      ctx.globalAlpha = Math.max(0, 0.15 * (1 - a / 1.6));
      const r = 4 + Math.floor(a * 10);
      block(
        "#e2e8eb",
        145 - 38 * a + Math.sin(j) * a * 7,
        122 - 42 * a + Math.sin(j * 4) * 6,
        r,
        r,
      );
    }
  ctx.globalAlpha = 1;
  if (!lit && wet > 0.62) return;
  if (age < 0.56) {
    const y = 95 + Math.max(0, age - 0.31) * 155;
    block("#8a0f16", 25, y, 29, 39);
    block("#eee3be", 25, y + 8, 29, 13);
    for (let j = 0; j < 4; j++) block("#b32521", 28 + 6 * j, y + 11, 3, 7);
  }
  const puff = lit
    ? Math.pow(Math.max(0, Math.cos(((age % 4.6) - 1.1) * 1.366)), 5)
    : 0;
  const lift = lit ? Math.max(0, 1 - age * 6) : wet * wet * 4;
  const x = lit ? 78 + 8 * puff + Math.sin(age * 3) : 78;
  const y = lit ? 69 - 7 * puff + Math.sin(age * 2) : 69;
  // Clustered wisps drift off the coal. Steam expands once on contact.
  for (let i = 0; i < 42; i++) {
    const u = lit ? (age * 0.49 + i / 42) % 1 : wet * 1.35 + i / 130;
    if (u > 1 || (lit && u > (age - 0.17) * 0.49)) continue;
    const r = Math.ceil((lit ? 2 : 4) + u * (lit ? 5 : 12));
    ctx.globalAlpha = (1 - u) * (lit ? 0.39 : 0.52);
    block(
      lit && i % 3 === 0 ? "#615e5d" : "#efece6",
      x -
        r / 2 -
        u * 18 +
        Math.sin(u * 10 - g.t * 3) * u * 13 +
        (lit ? Math.sin(i * 31) * u * 6 : Math.sin(i * 31) * 11),
      y - u * 67 - r,
      r,
      r,
    );
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(x, y + lift * 65);
  ctx.rotate(0.67 + 0.06 * (lit ? puff : wet));
  block("#2b1915", -3, -6, 106, 13);
  block("#8c7761", 1, -5, 98, 11);
  block("#e7d8b7", 2, -5, 65, 8);
  block("#fff3d4", 3, -4, 63, 2);
  block("#9c4d20", 66, -5, 36, 11);
  block("#d99b51", 66, -5, 36, 7);
  block("#f1ba6d", 67, -4, 35, 2);
  for (let i = 0; i < 14; i++)
    block("#814326", 68 + ((i * 7) % 29), ((i * 17) % 9) - 4, 2, 1);
  block("#58463c", -4, -4, 10, 9);
  for (let i = 0; i < 9; i++)
    block(i % 2 ? "#b5a896" : "#332724", (i % 4) - 5, i - 4, 3, 1);
  if (lit && age > 0.12) {
    block("#a51f05", 2, -5, 6, 11);
    for (let i = 0; i < 10; i++)
      block(
        i % 3 && puff < 0.55 ? "#ff6319" : "#ffe182",
        2 + Math.sin(i * 3 + age * 12),
        i - 5,
        3,
        1,
      );
  }
  if (lit)
    for (let i = 0; i < Math.min(17, age); i++)
      block("#f6f7ff", 8 + i * 3, -6 - Math.sin(i * 9), 4, 2);
  ctx.restore();
  if (lit && age < 0.68) {
    const dy = 65 * Math.max(0, 1 - age * 9, (age - 0.44) * 4.5);
    block("#3c251a", x - 14, 84 + dy, 21, 48);
    block("#8d3018", x - 12, 86 + dy, 17, 45);
    block("#c9b9a2", x - 13, 78 + dy, 20, 10);
    block("#554c48", x - 12, 80 + dy, 5, 7);
    if (age > 0.1 && age < 0.47) {
      for (let j = 0; j < 20; j++) {
        const w = 1 + Math.round(5 * Math.sin((Math.PI * (j + 3)) / 23));
        block(
          j < 5 ? "#fff0a5" : "#ff8b18",
          x - w + Math.sin(j * 0.3 + age * 32) * 2,
          77 - j + dy,
          2 * w,
          1,
        );
      }
    }
  }
}
