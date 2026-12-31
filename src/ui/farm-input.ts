import { clamp } from "../shared/math";
import { controls } from "../farm/actors";
import type { Game } from "../farm/sim";
import { $ } from "./dom";
import { pointerLock } from "./pointer-lock";

type InputHost = {
  readonly playing: boolean;
  readonly game: Game;
  readonly reacting: boolean;
  readonly teamOpen: boolean;
  message(text: string): void;
  closeHelp(): void;
  toggleFPS(): void;
  pause(): void;
};

export function setupFarmInput(
  el: HTMLCanvasElement,
  touch: boolean,
  host: InputHost,
) {
  const lock = pointerLock(el, touch, () => host.playing, host.pause);
  let tap = false,
    mouse = false,
    aimMouse = false;
  const keys = new Set<string>(),
    pointers = new Map<number, { id: string; x: number; y: number }>();
  for (const type of [
    "gesturestart",
    "gesturechange",
    "gestureend",
    "touchstart",
    "touchmove",
    "touchend",
  ]) {
    document.addEventListener(
      type,
      (e) => {
        if (!host.playing || !e.cancelable) return;
        if (
          type.startsWith("touch") &&
          (e.target as Element).closest("#pause") &&
          (e as TouchEvent).touches.length < 2
        )
          return;
        e.preventDefault();
      },
      { passive: false, capture: true },
    );
  }
  function clear() {
    const g = host.game;
    aimMouse = false;
    g.hand.cancel();
    g.feeding?.day?.placement.cancel();
    g.feeding?.day?.chores.cancel();
    g.input = controls();
    keys.clear();
    pointers.clear();
    tap = false;
    mouse = false;
    $("stick").firstElementChild!.removeAttribute("style");
  }
  $("arsenal").onpointerdown = (e) => {
    const g = host.game;
    e.preventDefault();
    e.stopPropagation();
    if (host.playing) g.night?.cycle(g);
  };
  $("arsenal").onclick = (e) => {
    const g = host.game;
    if (!e.detail && host.playing) g.night?.cycle(g);
  };
  $("smoke").onpointerdown = (e) => {
    const g = host.game;
    if (e.button !== 0 || !host.playing || host.reacting) return;
    e.preventDefault();
    e.stopPropagation();
    $("smoke").setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { id: "smoke", x: e.clientX, y: e.clientY });
    g.smoke();
  };
  $("smoke").onclick = (e) => {
    const g = host.game;
    if (host.playing && !host.reacting && e.detail === 0) g.smoke();
  };
  function interact() {
    const g = host.game;
    if (!host.playing || host.reacting) return;
    if (g.feeding) {
      if (
        g.toggleRange() ||
        g.getInCar() ||
        g.feeding.day?.chores.begin(g) ||
        (!g.takeApples() && g.feedPigs())
      )
        clear();
    } else if (g.phase === "fight") g.trySpin();
    else if (g.phase === "photo") g.keepPhoto();
    else if (g.takePhoto() || g.tryRide()) clear();
  }
  for (const id of ["spin-btn", "interact", "keep"]) {
    $(id).onpointerdown = (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      interact();
    };
    $(id).onclick = (e) => {
      if (e.detail === 0) interact();
    };
  }
  $("skip-fall").onpointerdown = (e) => {
    const g = host.game;
    if (!host.playing || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    g.defeat?.skip();
  };
  $("skip-trip").onpointerdown = (e) => {
    const g = host.game;
    if (!host.playing || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    lock.captureMouse(true);
    g.feeding?.arrival?.skip();
  };
  function look(dx: number, dy: number, k: number) {
    const g = host.game;
    // Unlocked previews send mouse moves while the player is still reaching
    // for the basket. Keep the whole serving sequence in the same frame.
    if (
      !g.canMove ||
      g.practice?.mounting ||
      g.feeding?.day?.placement.active ||
      g.duel ||
      host.reacting
    )
      return;
    const free = g.hand.active(g);
    if (free) k *= 1 - g.hand.focus * 0.3;
    const pitch = clamp(g.p.pitch - dy * k, -1.34, 1.34);
    if (free) g.hand.turn(g, dx * k, pitch - g.p.pitch);
    g.p.yaw += dx * k;
    g.p.pitch = pitch;
  }
  document.onkeydown = (e) => {
    const g = host.game;
    if (host.teamOpen) return;
    if (e.code === "Escape" && !$("pause-help").hidden) {
      e.preventDefault();
      host.closeHelp();
      return;
    }
    if (e.code === "KeyF" && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      if (!e.repeat) host.toggleFPS();
      return;
    }
    if (e.code === "Escape" || e.code === "KeyP") {
      host.pause();
      return;
    }
    if (!host.playing) return;
    e.preventDefault();
    if (g.defeat) {
      if (!e.repeat && e.code === "Space") g.defeat.skip();
      return;
    }
    if (g.feeding?.arrival) {
      if (!e.repeat && e.code === "Space") {
        lock.captureMouse(true);
        g.feeding.arrival.skip();
      }
      return;
    }
    if (host.reacting) {
      if (
        [
          "KeyW",
          "ShiftLeft",
          "ShiftRight",
          "KeyS",
          "KeyD",
          "KeyA",
          "ArrowLeft",
          "ArrowRight",
          "ArrowDown",
          "ArrowUp",
        ].includes(e.code)
      )
        keys.add(e.code);
      return;
    }
    if (
      lock.retryOnInput &&
      !e.repeat &&
      ["KeyW", "KeyA", "KeyS", "KeyD"].includes(e.code)
    )
      lock.captureMouse();
    if (!e.repeat && e.code === "KeyE") {
      if ((g.canFeedPigs || g.canPractice) && lock.retryOnInput)
        lock.captureMouse(true);
      return interact();
    }
    if (!g.canMove && !g.feeding) return;
    keys.add(e.code);
    if (!g.canMove) return;
    if (!e.repeat && e.code === "Space") g.input.jump = true;
    if (!e.repeat && e.code === "KeyB" && !g.duel && g.phase === "fight") {
      g.hand.mount.enabled = !g.hand.mount.enabled;
      host.message(
        g.hand.mount.enabled ? "BODYCAM" : g.night ? "CROSSHAIR" : "FREE AIM",
      );
    }
    if (!e.repeat && e.code === "KeyH" && g.hand.mount.active(g)) {
      g.hand.mount.minimal = !g.hand.mount.minimal;
    }
    if (!e.repeat && e.code === "KeyR") g.input.reload = true;
    if (!e.repeat && e.code === "KeyQ") g.night?.cycle(g);
    if (!e.repeat && /^Digit[1-6]$/.test(e.code))
      g.night?.cycle(g, Number(e.code.at(-1)) - 1);
    if (!e.repeat && e.code === "KeyC") g.smoke();
  };
  document.onkeyup = (e) => keys.delete(e.code);
  // Absolute positions in an unlocked preview and touch coordinates share
  // the same origin. A captured mouse moves the hand by relative deltas.
  function pointAtTask(e: MouseEvent) {
    const day = host.game.feeding?.day;
    if (!day) return;
    const task = day.chores.active ? day.chores : day.placement;
    const box = el.getBoundingClientRect();
    if (!box.height) return;
    task.point(
      (e.clientX - box.left - box.width / 2) / box.height,
      (e.clientY - box.top) / box.height,
    );
  }
  document.onmousedown = (e) => {
    if (lock.retryOnInput && e.target === el) lock.captureMouse();
    if (
      host.playing &&
      e.button === 2 &&
      !touch &&
      !host.reacting &&
      e.target === el
    )
      aimMouse = true;
    if (
      host.playing &&
      e.button === 0 &&
      !touch &&
      !host.reacting &&
      e.target === el
    ) {
      const day = host.game.feeding?.day;
      if (day?.chores.active) {
        if (!lock.locked) pointAtTask(e);
        day.chores.press();
        mouse = true;
        return;
      }
      const placement = day?.placement;
      if (placement?.active) {
        if (!lock.locked) pointAtTask(e);
        mouse = placement.grab();
        return;
      }
      mouse = tap = true;
    }
  };
  document.oncontextmenu = (e) => {
    if (host.playing) e.preventDefault();
  };
  document.onmouseup = (e) => {
    if (e.button === 0) {
      host.game.feeding?.day?.chores.release(host.game);
      const placement = host.game.feeding?.day?.placement;
      if (placement?.grip) {
        placement.release();
        if (!lock.locked) pointAtTask(e);
      }
      mouse = false;
    }
    if (e.button === 2) aimMouse = false;
  };
  document.onmousemove = (e) => {
    if (
      !touch &&
      host.playing &&
      (lock.locked || e.target === el || mouse || e.buttons & 2)
    ) {
      const day = host.game.feeding?.day;
      if (day?.chores.active) {
        if (lock.locked) {
          const height = el.getBoundingClientRect().height;
          if (height)
            day.chores.point(e.movementX / height, e.movementY / height, true);
        } else pointAtTask(e);
        return;
      }
      const placement = day?.placement;
      if (!placement?.active) return look(e.movementX, e.movementY, 0.0024);
      const dx = e.movementX / innerHeight,
        dy = e.movementY / innerHeight;
      if (placement.grip && !placement.grip.released)
        placement.grip.move(dx, dy);
      else if (lock.locked)
        placement.point(placement.handX + dx, placement.handY + dy);
      else pointAtTask(e);
    }
  };
  document.onpointerdown = (e) => {
    const g = host.game;
    if (!host.playing || g.feeding?.arrival || host.reacting) return;
    const target = e.target as HTMLElement;
    if (g.phase === "photo" && e.button === 0 && !target.closest("#pause")) {
      e.preventDefault();
      return interact();
    }
    if (e.pointerType === "mouse") {
      if (
        target === el &&
        !lock.locked &&
        e.button === 0 &&
        (g.feeding?.day?.placement.active || g.feeding?.day?.chores.active)
      )
        el.setPointerCapture(e.pointerId);
      return;
    }
    const id = target.closest("button,#stick")?.id || "look";
    const chores = g.feeding?.day?.chores;
    if (id === "look" && chores?.active) {
      if (Array.from(pointers.values()).some((p) => p.id === "tool")) return;
      pointAtTask(e);
      chores.press();
      target.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { id: "tool", x: e.clientX, y: e.clientY });
      return;
    }
    const placement = g.feeding?.day?.placement;
    if (
      id === "look" &&
      placement?.active &&
      !placement.grip &&
      !Array.from(pointers.values()).some((p) => p.id === "apple")
    ) {
      pointAtTask(e);
      placement.grab();
      target.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { id: "apple", x: e.clientX, y: e.clientY });
      return;
    }
    if (!g.canMove && !(g.feeding && id === "stick")) return;
    if (id === "pause" || id === "spin-btn") return;
    target.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { id, x: e.clientX, y: e.clientY });
    if (id === "sights") g.hand.latched = !g.hand.latched;
    if (id === "fire") tap = true;
    if (id === "jump") g.input.jump = true;
    if (id === "reload") g.input.reload = true;
  };
  document.onpointermove = (e) => {
    const g = host.game;
    const q = pointers.get(e.pointerId);
    if (!q) return;
    const x = e.clientX - q.x,
      y = e.clientY - q.y;
    if (q.id === "tool") {
      if (g.feeding?.day?.chores.active) pointAtTask(e);
    } else if (q.id === "apple") {
      const placement = g.feeding?.day?.placement;
      if (placement?.grip)
        placement.grip.move(x / innerHeight, y / innerHeight);
      else if (placement?.active) {
        pointAtTask(e);
        placement.grab();
      }
      q.x = e.clientX;
      q.y = e.clientY;
    } else if (q.id === "stick") {
      const r = Math.max(innerHeight * 0.09, Math.hypot(x, y));
      g.input.x = x / r;
      g.input.z = -y / r;
      g.input.sprint = r > innerHeight * (g.input.sprint ? 0.133 : 0.158);
      $("stick").firstElementChild!.setAttribute(
        "style",
        "transform:translate(" + (x / r) * 70 + "%," + (y / r) * 70 + "%)",
      );
    } else if (q.id === "look" || q.id === "fire" || q.id === "sights") {
      look(x, y, 2 / innerHeight);
      q.x = e.clientX;
      q.y = e.clientY;
    }
  };
  document.onlostpointercapture =
    document.onpointerup =
    document.onpointercancel =
      (e) => {
        const g = host.game;
        if (e.pointerType === "mouse" && e.type === "pointercancel") {
          g.feeding?.day?.placement.cancel();
          g.feeding?.day?.chores.cancel();
          mouse = false;
        }
        if (pointers.get(e.pointerId)?.id === "tool") {
          const chores = g.feeding?.day?.chores;
          if (e.type === "pointerup") chores?.release(g);
          else chores?.cancel();
        }
        if (pointers.get(e.pointerId)?.id === "apple") {
          const placement = g.feeding?.day?.placement;
          if (e.type === "pointerup") placement?.release();
          else placement?.cancel();
        }
        if (pointers.get(e.pointerId)?.id === "stick") {
          g.input.x = g.input.z = 0;
          g.input.sprint = false;
          $("stick").firstElementChild!.removeAttribute("style");
        }
        pointers.delete(e.pointerId);
      };

  function sample(dt: number, reduced: boolean) {
    const g = host.game;
    if (!touch && (g.canMove || g.feeding)) {
      look(
        +keys.has("ArrowRight") - +keys.has("ArrowLeft"),
        +keys.has("ArrowDown") - +keys.has("ArrowUp"),
        dt * 1.45,
      );
      g.input.x = +keys.has("KeyD") - +keys.has("KeyA");
      g.input.z = +keys.has("KeyW") - +keys.has("KeyS");
    }
    g.hand.mount.tilt = +keys.has("KeyX") - +keys.has("KeyZ");
    g.hand.reduced = reduced;
    g.hand.held = !touch && aimMouse;
    if (!touch)
      g.input.sprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
    g.input.fire = tap || mouse;
    g.input.firePressed = tap;
    g.input.smoke = keys.has("KeyC");
    for (const pointer of pointers.values()) {
      if (pointer.id === "fire") g.input.fire = true;
      if (pointer.id === "smoke") g.input.smoke = true;
    }
  }
  return {
    clear,
    sample,
    release: lock.release,
    resume: lock.resume,
    consumePress() {
      tap = false;
    },
  };
}
