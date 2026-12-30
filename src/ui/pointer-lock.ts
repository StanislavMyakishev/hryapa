export function pointerLock(
  el: HTMLElement,
  touch: boolean,
  playing: () => boolean,
  pause: () => void,
) {
  let locked = false;
  let lastUnlock = -Infinity;
  let retryLock = 0;
  let retryOnInput = false;

  // Esc can temporarily block a new lock even on a trusted Skip Intro click.
  // Keep mouse look live while unlocked. A fresh input can restore capture
  // in browsers that require another gesture.
  function captureMouse(retry = false) {
    if (touch || !playing() || document.pointerLockElement) return;
    retryOnInput = retry;
    try {
      el.requestPointerLock()?.catch(() => {
        // Windowed mouse look also works when the browser refuses capture.
      });
    } catch {
      retryOnInput = false;
    }
  }

  document.onpointerlockchange = () => {
    if (document.pointerLockElement === el) {
      clearTimeout(retryLock);
      retryOnInput = false;
      if (!playing()) return document.exitPointerLock();
      locked = true;
    } else if (locked) pause();
  };

  function release() {
    clearTimeout(retryLock);
    retryOnInput = false;
    if (locked || document.pointerLockElement === el)
      lastUnlock = performance.now();
    if (document.pointerLockElement === el) document.exitPointerLock();
    locked = false;
  }
  function resume() {
    captureMouse(true);
    const cooldown = 1400 - (performance.now() - lastUnlock);
    if (!touch && cooldown > 0)
      retryLock = window.setTimeout(() => captureMouse(true), cooldown);
  }
  return {
    release,
    resume,
    captureMouse,
    get locked() {
      return locked;
    },
    get retryOnInput() {
      return retryOnInput;
    },
  };
}
