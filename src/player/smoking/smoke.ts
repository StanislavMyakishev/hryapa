import type { Game } from "../../farm/sim";
const canvas = document.getElementById("ember") as HTMLCanvasElement;
const btn = document.getElementById("smoke")!;
const ctx = canvas.getContext("2d")!;

export function drawSmoke(g: Game) {
  const lit = Number.isFinite(g.litAt);
  const cig = lit ? g.cigarette : undefined;
  const phase = cig?.phase ?? "idle";
  const left = String(cig?.left ?? 0);
  if (btn.dataset.lit !== String(lit)) btn.dataset.lit = String(lit);
  if (btn.dataset.phase !== phase || btn.dataset.left !== left) {
    btn.dataset.phase = phase;
    btn.dataset.left = left;
    const label = cig
      ? `Hold to inhale${g.night ? " · Tap to flick" : ""}`
      : "Light cigarette";
    btn.setAttribute("aria-label", cig ? `${label} · ${left} left` : label);
    btn.title = label + " (C)";
  }

  // The only overlay is Winter's cold breath. The hand handles smoke and
  // steam in both editions, so don't breathe a second cloud over them.
  const hide = g.phase !== "fight" || !g.night;
  if (canvas.hidden !== hide) canvas.hidden = hide;
  if (hide) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (g.cigarette) return;
  const t = g.t % 4;
  if (t >= 1.6) return;
  ctx.fillStyle = "#e2e8eb";
  for (let j = 0; j < 20; j++) {
    const a = t - j * 0.035;
    if (a < 0) break;
    ctx.globalAlpha = 0.15 * (1 - a / 1.6);
    const r = 4 + Math.floor(a * 10);
    ctx.fillRect(
      Math.round(145 - 38 * a + Math.sin(j) * a * 7),
      Math.round(122 - 42 * a + Math.sin(j * 4) * 6),
      r,
      r,
    );
  }
  ctx.globalAlpha = 1;
}
