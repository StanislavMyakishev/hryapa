import type * as T from "three";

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
};

export class Graphics {
  private clock?: 30 | 60;
  private steady = 0;
  private quicker = 0;
  private step = 0;
  private elapsed = 0;
  private frames = 0;
  private longest = 0;
  private slow = 0;
  private fast = 0;
  private sinceUpgrade = Infinity;
  private retry = 0;

  get current() {
    return adaptive.steps[this.step];
  }

  get level() {
    return adaptive.steps.length - this.step;
  }

  private reset() {
    this.step = this.slow = this.fast = this.retry = 0;
    this.elapsed = this.frames = this.longest = 0;
    this.sinceUpgrade = Infinity;
  }

  // Learn the callback cadence even in the menu. A slow scene on a known
  // fast display must not lower the target. During pause there is no 3D load,
  // so a changed power setting can be detected in either direction.
  observeClock(dt: number, idle = false) {
    if (dt <= 0 || (this.clock === 60 && !idle)) return;
    this.quicker = dt < 1 / 36 ? this.quicker + 1 : 0;
    this.steady =
      Math.abs(dt - 1 / 30) <= 0.002
        ? this.steady + 1
        : Math.max(0, this.steady - 2);

    // Check spacing, not just average FPS. Alternating 16 and 50 ms
    // intervals have the same mean as a regular 30 Hz clock.
    if (this.quicker >= 5 || this.steady >= 10) {
      this.clock = this.quicker >= 5 ? 60 : 30;
      this.steady = this.quicker = 0;
    }
  }

  // One sample per displayed frame, independent of fixed simulation steps.
  sample(dt: number, menu: boolean) {
    this.observeClock(dt);
    if (menu) {
      this.reset();
      return;
    }
    if (dt <= 0) return;
    this.elapsed += dt;
    this.frames++;
    this.longest = Math.max(this.longest, dt);
    if (this.elapsed < 0.5 || this.frames < 5) return;
    // Ignore a single hitch such as a shader compile or a tab switch.
    const mean = (this.elapsed - this.longest) / (this.frames - 1);
    this.elapsed = this.frames = this.longest = 0;
    const budget = this.clock === 30 ? 2 : 1;
    this.slow = mean > adaptive.slow * budget ? this.slow + 1 : 0;
    this.fast = mean < adaptive.fast * budget ? this.fast + 1 : 0;
    this.sinceUpgrade++;
    if (this.slow >= adaptive.slowWindows || mean > adaptive.urgent * budget) {
      // If the previous step was too expensive, wait longer before probing it again.
      this.retry = this.sinceUpgrade <= 4 ? 15 : 0;
      this.sinceUpgrade = Infinity;
      this.step = Math.min(this.step + 1, adaptive.steps.length - 1);
      this.slow = 0;
    } else if (this.fast >= adaptive.fastWindows + this.retry) {
      if (this.step > 0) {
        this.step--;
        this.sinceUpgrade = 0;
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
  mobile: boolean,
  software = false,
) {
  const limit = software ? small : mobile ? touch : desktop;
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
  mobile: boolean,
  software: boolean,
) {
  const { width, height } = rasterSize(
    w,
    h,
    devicePixelRatio,
    scale,
    mobile,
    software,
  );
  if (
    renderer.domElement.width !== width ||
    renderer.domElement.height !== height
  )
    renderer.setSize(width, height, false);
}
