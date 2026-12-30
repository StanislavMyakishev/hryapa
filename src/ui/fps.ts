import type { Graphics } from "../render/graphics";

const interval = 250;
const windowMs = 5000;
const bars = windowMs / interval;

// Count actual animation frames. The simulation caps its delta at 100 ms
// and can run several physics steps in a single frame during a hitch.
export class FrameRate {
  private start?: number;
  private count = 0;
  readonly history: { end: number; fps: number }[] = [];

  reset() {
    this.start = undefined;
    this.count = 0;
    this.history.length = 0;
  }

  sample(now: number) {
    if (this.start === undefined) {
      this.start = now;
      return;
    }
    this.count++;
    const elapsed = now - this.start;
    if (elapsed < interval) return;

    const fps = Math.round((1000 * this.count) / elapsed);
    this.start = now;
    this.count = 0;
    const history = this.history;
    while (history.length && now - history[0].end >= windowMs) history.shift();
    history.push({ end: now, fps });
    let min = fps,
      peak = 1;
    for (const point of history) {
      min = Math.min(min, point.fps);
      peak = Math.max(peak, point.fps);
    }
    return { fps, min, peak };
  }
}

function tint(rate: number) {
  return rate < 30 ? "#ff7963" : rate < 50 ? "#ffbf54" : "#b7ed87";
}

export function setupFPS() {
  const meter = new FrameRate();
  const button = document.getElementById("fps-toggle")!;
  const panel = document.getElementById("fps")!;
  const current = document.getElementById("fps-now")!;
  const low = document.getElementById("fps-min")!;
  const quality = document.getElementById("fps-quality")!;
  const chart = panel.querySelector("canvas")!.getContext("2d")!;

  function reset() {
    meter.reset();
    quality.hidden = true;
    if (panel.hidden) return;
    current.textContent = low.textContent = "–";
    current.style.color = low.style.color = "";
    chart.clearRect(0, 0, chart.canvas.width, chart.canvas.height);
  }
  function toggle() {
    panel.hidden = !panel.hidden;
    button.setAttribute("aria-pressed", String(!panel.hidden));
    reset();
  }
  button.onclick = toggle;

  return {
    toggle,
    reset,
    frame(now: number, graphics?: Graphics) {
      if (panel.hidden || document.hidden) return;
      const sample = meter.sample(now);
      if (!sample) return;
      const { fps, min, peak } = sample;
      quality.hidden = !graphics;
      if (graphics) {
        const percent = Math.round(graphics.current.scale * 100);
        quality.textContent = `AUTO ${graphics.level} · ${percent}%`;
      }
      current.textContent = String(fps);
      current.style.color = tint(fps);
      low.textContent = String(min);
      low.style.color = tint(min);
      const { width, height } = chart.canvas;
      chart.clearRect(0, 0, width, height);
      const step = width / bars;
      let x = width - meter.history.length * step;
      for (const point of meter.history) {
        const h = Math.max(1, Math.round((height * point.fps) / peak));
        chart.fillStyle = tint(point.fps);
        chart.fillRect(x, height - h, step - 1, h);
        x += step;
      }
    },
  };
}
