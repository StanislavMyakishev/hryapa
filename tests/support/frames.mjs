// Installed by Playwright in the page before the game loads. A callback
// scheduled during a frame belongs to the next frame, just like native RAF.
export function stepFrames({ startOnAdvance = false } = {}) {
  let time = startOnAdvance ? 0 : performance.now();
  let pending = [];
  window.requestAnimationFrame = (fn) => pending.push(fn);
  window.advance = (count = 1, dt = 100) => {
    if (!time) time = performance.now();
    for (let i = 0; i < count; i++) {
      time += dt;
      const frame = pending;
      pending = [];
      for (const fn of frame) fn(time);
    }
  };
}
