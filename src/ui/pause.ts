import type { Game } from "../farm/sim";
import { range } from "../farm/actors";
import { $ } from "./dom";

export function pauseOptions(game: () => Game, touch: boolean) {
  const lensPreference = "hryapa.fisheye";
  const lensSwitch = $("fisheye");
  let fisheye = true;
  try {
    fisheye = localStorage.getItem(lensPreference) !== "off";
  } catch {
    // The standalone HTML can run with storage disabled.
  }
  function updateLens() {
    game().hand.mount.fisheye = fisheye;
    lensSwitch.setAttribute("aria-pressed", String(fisheye));
    lensSwitch.querySelector("span")!.textContent = fisheye ? "ON" : "OFF";
  }
  lensSwitch.onclick = () => {
    fisheye = !fisheye;
    updateLens();
    try {
      localStorage.setItem(lensPreference, fisheye ? "on" : "off");
    } catch {
      // The in-memory choice still survives retries and edition switches.
    }
  };
  function showPauseHelp(open: boolean) {
    $("panel-main").hidden = open;
    $("pause-help").hidden = !open;
    if (open) {
      const text = $("help-text");
      text.innerHTML = pauseHelp(game(), touch);
      text.scrollTop = 0;
      text.focus({ preventScroll: true });
    } else $("how-to-play").focus();
  }

  return { updateLens, lensSwitch, showPauseHelp };
}

function pauseHelp(g: Game, touch: boolean) {
  const walk = touch
    ? "Left pad to walk · Drag farther to sprint · Drag right to look"
    : "WASD to walk · Hold Shift to sprint · Mouse or arrows to look";
  if (g.feeding) {
    const { stage, day } = g.feeding;
    if (g.practice)
      return (
        "<p><strong>SHOOTING RANGE</strong> · " +
        (touch
          ? "AIM to steady the revolver. Drag FIRE to shoot. Tap RELOAD or LEAVE."
          : "Hold right click to aim. Left click shoots. R reloads. E leaves the range.") +
        "</p><p>Practice as long as you like. You can see where your shots landed on the boards.</p>"
      );
    if (day?.chores.active) {
      const leave = touch ? "Tap LEAVE" : "Press E";
      return (
        "<p>" +
        (day.chores.active === "sweep"
          ? "Sweep in short rows toward the striped pan. It switches sides as you advance. Lift the broom to reposition it."
          : "Hold to test compression before and after the repair. Drag up on a bolt to loosen it, down to tighten it. Move back and forth for more turns. Drag parts to the outlined spot. Scrub the valve seat in circles and roll the lapping stick side to side. Oil the stem end to end. Press around the gasket. Release the dial wrench in the orange band.") +
        "</p><p>" +
        leave +
        " to put the tools down. Your work stays here.</p>"
      );
    }
    if (day?.placement.active)
      return (
        "<p><strong>FEED THE PIGS</strong> · " +
        (touch
          ? "Touch an apple and drag up."
          : "Move your hand to an apple. When it glows, hold the left mouse button and drag up.") +
        " Release above the trough. Step away to leave.</p>"
      );
    if (g.overnight !== undefined) return "<p>Resume the ride home.</p>";
    if (day?.waiting || day?.showingCar)
      return `<p>${walk}</p><p>Your friend is at the front gate. ${touch ? "Tap GET IN" : "Press E"} by the car to go home. Sweeping is optional.</p>`;
    if (stage === "fed")
      return `<p>${walk}</p><p>${day?.chores.repair.done ? "Your friend is on the way." : "Fix the motorcycle from its right side to call your friend."} The broom by the hay is optional.</p>`;
    const hint =
      stage === "fetch"
        ? "Check the barn."
        : day
          ? "Bring the apples to the wooden trough."
          : "Follow the snores.";
    return `<p>${walk}${touch ? "" : " · E to interact"}</p>
      <p><strong>FEED THE PIGS</strong> · ${hint}</p>
      ${day ? "<p>Feed the pigs and fix the bike to call your friend. Sweeping and the shooting range behind the barn are optional.</p>" : ""}`;
  }
  if (g.afterFight) {
    if (g.ride)
      return "<p>The ride out of the barn is automatic. Resume to continue.</p>";
    const action = touch ? "Tap RIDE" : "Press E";
    const vehicle = g.edition === "winter" ? "sleigh" : "motorcycle";
    return `<p>${walk}</p><p><strong>LEAVE THE FARM</strong> · ${action} near the ${vehicle} to leave the farm.</p>`;
  }
  const guide = touch
    ? "Left pad to move · Drag right to aim · Hold FIRE and drag to shoot"
    : "WASD to move · Mouse, right drag or arrows to aim · Hold left click to fire<br>Space to jump · R to reload · Esc to pause · F for FPS";
  const sights = touch
    ? "<br>Tap AIM to steady your weapon · Push the stick farther to sprint."
    : "<br>Right mouse to aim · Shift to sprint · Z/X to lean · H for HUD · B for camera";
  const cigarette = touch ? "the cigarette button" : "C";
  const switchWeapon = touch ? "Tap the weapon name" : "Press Q or 1–6";
  return `<p><strong>CONTROLS</strong> · ${guide}${sights}</p>
    <p><strong>CIGARETTE</strong> · ${touch ? "Tap" : "Press"} ${cigarette} to light up. Hold to inhale. Release to exhale. Moving burns it faster.</p>
    ${
      g.night
        ? `<p><strong>VIOLENT NIGHT</strong> · ${switchWeapon} to switch. Collect meat after kills. Shoot presents, tanks and the tree trunk. ${touch ? "Tap the cigarette" : "Press C"} again to flick it into fuel early. Watch the barn after the third kill.</p>
    <p><strong>Revolver</strong> · Reload one round at a time. Fire during insertion to close after that round.</p>
    <p><strong>Break the gold spots</strong> within ${range} m for extra damage. Hit the final red target to win.</p>
    <p>Back away from rolls, jump waves and dodge rear blasts. The barn blocks lasers and spray. Acid can clear its roof.</p>`
        : `<p><strong>Reload one round at a time.</strong> ${touch ? "Tap RELOAD" : "Press R"} to top up. Once the first round comes up, ${touch ? "tap FIRE" : "click"} to close after the current round. Hold to shoot when ready.</p>`
    }
    ${g.slots ? `<p><strong>HOG SPIN</strong> · Watch for a falling machine. Face it and ${touch ? "tap SPIN" : "press E"} for a free spin. Shoot the right reel to lock your symbol, or let it stop by itself.</p>` : ""}`;
}
