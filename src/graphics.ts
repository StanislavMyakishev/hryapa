import type * as T from "three";
import type { Edition } from "./edition";

const desktop = { height: 1080, maxWidth: 1920 };
const touch = { height: 640, maxWidth: 1280 };
const small = { height: 414, maxWidth: 960 };

// Shared by every level. The first step saves geometry at full resolution.
// Ground range only applies to small, non-interactive decorations.
const full = {
  scale: 1,
  groundRange: Infinity,
  distantHeads: false,
  smooth: true,
};
const adaptive = {
  steps: [
    full,
    { ...full, groundRange: 36, distantHeads: true },
    { scale: 0.9, groundRange: 28, distantHeads: true, smooth: true },
    { scale: 0.8, groundRange: 23, distantHeads: true, smooth: false },
    { scale: 0.7, groundRange: 18, distantHeads: true, smooth: false },
  ],
  slow: 1 / 54,
  fast: 1 / 58,
  urgent: 1 / 40,
  slowWindows: 2,
  fastWindows: 5,
  trimHitch: true,
};

// Keep the original Winter raster, geometry and half-second timing thresholds.
const winter = {
  steps: [1, 0.9, 0.8, 0.7].map((scale) => ({ ...full, scale })),
  slow: 0.04,
  fast: 0.035,
  urgent: Infinity,
  slowWindows: 1,
  fastWindows: 4,
  trimHitch: false,
};

export class Graphics {
  private policy = adaptive;
  private step = 0;
  private elapsed = 0;
  private frames = 0;
  private longest = 0;
  private slow = 0;
  private fast = 0;
  private sinceUpgrade = Infinity;
  private retry = 0;

  get current() {
    return this.policy.steps[this.step];
  }

  get automatic() {
    return this.policy === adaptive;
  }

  get level() {
    return this.policy.steps.length - this.step;
  }

  select(edition: Edition) {
    const next = edition === "winter" ? winter : adaptive;
    if (this.policy === next) return;
    this.policy = next;
    this.reset();
  }

  private reset() {
    this.step = this.slow = this.fast = this.retry = 0;
    this.elapsed = this.frames = this.longest = 0;
    this.sinceUpgrade = Infinity;
  }

  // One sample per displayed frame, independent of fixed simulation steps.
  sample(dt: number, menu: boolean) {
    if (menu) {
      this.reset();
      return;
    }
    const p = this.policy;
    if (p.trimHitch && dt <= 0) return;
    this.elapsed += dt;
    this.frames++;
    this.longest = Math.max(this.longest, dt);
    if (this.elapsed < 0.5 || (p.trimHitch && this.frames < 5)) return;
    const mean = p.trimHitch
      ? (this.elapsed - this.longest) / (this.frames - 1)
      : this.elapsed / this.frames;
    this.elapsed = this.frames = this.longest = 0;
    this.slow = mean > p.slow ? this.slow + 1 : 0;
    this.fast = mean < p.fast ? this.fast + 1 : 0;
    this.sinceUpgrade++;
    if (this.slow >= p.slowWindows || mean > p.urgent) {
      // If the previous step was too expensive, wait longer before probing it again.
      this.retry = this.sinceUpgrade <= 4 ? 15 : 0;
      this.sinceUpgrade = Infinity;
      this.step = Math.min(this.step + 1, p.steps.length - 1);
      this.slow = 0;
    } else if (this.fast >= p.fastWindows + this.retry) {
      if (this.step > 0) {
        this.step--;
        if (this.automatic) this.sinceUpgrade = 0;
      }
      this.fast = this.retry = 0;
    }
  }
}

// A canvas keeps its native sample count for its lifetime. Only use a world
// target when the selected quality differs from the native path. Zero means
// a single-sample target. The HUD stays on the original canvas.
export function worldSamples(max: number, native: number, smooth: boolean) {
  if (max <= 1) return;
  if (smooth) return native < max ? max : undefined;
  return native > 1 ? 0 : undefined;
}

export function rasterSize(
  w: number,
  h: number,
  dpr: number,
  scale: number,
  winter: boolean,
  mobile: boolean,
  software = false,
) {
  const limit = winter || software ? small : mobile ? touch : desktop;
  const ratio = Math.min(limit.height / h, limit.maxWidth / w, dpr) * scale;
  return {
    width: Math.max(1, Math.round(w * ratio)),
    height: Math.max(1, Math.round(h * ratio)),
  };
}

export function raster(
  renderer: T.WebGLRenderer,
  w: number,
  h: number,
  scale: number,
  winter: boolean,
  mobile: boolean,
  software: boolean,
) {
  const { width, height } = rasterSize(
    w,
    h,
    devicePixelRatio,
    scale,
    winter,
    mobile,
    software,
  );
  if (
    renderer.domElement.width !== width ||
    renderer.domElement.height !== height
  )
    renderer.setSize(width, height, false);
}
