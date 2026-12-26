// Some WebKit versions only expose the prefixed fullscreen methods.
type WebKitDocument = Document & {
  webkitFullscreenElement?: Element;
  webkitExitFullscreen?: () => void;
};
type WebKitRoot = HTMLElement & { webkitRequestFullscreen?: () => void };

export function setupFullscreen() {
  const button = document.getElementById("fullscreen")!;
  const note = document.getElementById("screen-note")!;
  const doc = document as WebKitDocument;
  const root = document.documentElement as WebKitRoot;
  const enter = root.requestFullscreen ?? root.webkitRequestFullscreen;
  const exit = doc.exitFullscreen ?? doc.webkitExitFullscreen;
  const active = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement);
  const installed = matchMedia(
    "(display-mode: standalone), (display-mode: fullscreen)",
  );
  let busy = false;
  let timeout: number;

  function sync() {
    const on = active();
    const label = on ? "Exit fullscreen" : "Enter fullscreen";
    button.title = label;
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-pressed", String(on));
    button.hidden =
      !on &&
      (installed.matches ||
        !!(navigator as Navigator & { standalone?: boolean }).standalone);
    note.hidden = true;
  }
  function help() {
    const apple =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    note.textContent = apple
      ? "Fullscreen unavailable. In Safari, tap Share, then Add to Home Screen. Launch Triple Trouble from its icon."
      : "Fullscreen unavailable. Open the game in its own tab or use the browser’s fullscreen menu.";
    note.hidden = false;
    clearTimeout(timeout);
    timeout = window.setTimeout(() => {
      note.hidden = true;
    }, 6500);
  }

  button.addEventListener("click", async (event) => {
    // A keyboard-activated button also dispatches click, with zero clicks.
    if (!event.detail || busy) return;
    button.blur();
    if (!enter || !exit) return help();
    busy = true;
    try {
      if (active()) await exit.call(doc);
      else await enter.call(root);
      sync();
    } catch {
      help();
    } finally {
      busy = false;
    }
  });
  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("webkitfullscreenchange", sync);
  document.addEventListener("fullscreenerror", help);
  document.addEventListener("webkitfullscreenerror", help);
  installed.addEventListener("change", sync);
  sync();
}
