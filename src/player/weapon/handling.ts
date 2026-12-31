import type { Game } from "../../farm/sim";

// Seconds from a full run to hip fire, seconds to sights, recoil impulse
// and how strongly the support hand braces the weapon at the hip.
const revolver = { ready: 0.1, sights: 0.18, impulse: 1, brace: 0 };
const manual = { ready: 0.083, sights: 0.16, impulse: 0, brace: 0 };
const shotgun = { ready: 0.134, sights: 0.22, impulse: 1.24, brace: 0.22 };
const launcher = { ready: 0.15, sights: 0.25, impulse: 0.85, brace: 0.27 };
const minigun = { ready: 0.167, sights: 0.27, impulse: 0.34, brace: 0.32 };

export function handling(g: Game) {
  if (g.slots?.prize === "minigun") return minigun;
  const gun = g.night?.gun;
  if (!gun) return revolver;
  if (gun === 2) return shotgun;
  return gun === 3 ? launcher : manual;
}

// The muzzle stays on the ray at ignition. Lift peaks about two frames
// later, followed by a small return below level as the elbows settle.
export function mountedKick(g: Game) {
  const age = g.weaponTime - g.hand.mount.firedAt;
  if (
    !g.hand.mount.active(g) ||
    age < 0 ||
    age > 0.34 ||
    g.slots?.prize === "minigun"
  )
    return 0;
  const profile = handling(g);
  return (
    profile.impulse *
    1.65 *
    Math.exp(-age * 17) *
    Math.sin(age * (36 - 13 * profile.brace))
  );
}

// Carry and trigger share a clock so a quick click during the raise is
// honoured exactly once, even when it began and ended between two renders.
export class Carry {
  private lowered = 0;
  private queued = false;
  private previous = 0;
  private draw = 1;

  // Swap meshes under the frame. A rapid second switch starts with
  // whichever weapon the player can still see.
  equip(from?: number) {
    this.queued = false;
    if (from === undefined) {
      this.draw = 1;
      return;
    }
    if (this.draw >= 0.35) this.previous = from;
    this.draw = 0;
  }
  visibleGun(g: Game) {
    return this.draw < 0.35 && g.hand.mount.active(g) && !g.hand.reduced
      ? this.previous
      : (g.night?.gun ?? 0);
  }
  get dip() {
    const t = this.draw < 0.35 ? this.draw / 0.35 : (1 - this.draw) / 0.65;
    return t * t * (3 - 2 * t);
  }
  get amount() {
    const t = this.lowered;
    return t * t * (3 - 2 * t);
  }
  reset() {
    this.draw = 1;
    this.lowered = 0;
    this.queued = false;
  }
  step(g: Game, dt: number) {
    if (g.duel || g.slots?.spin || g.slots?.burst) return this.reset();
    // Changing weapons never adds a new gameplay cooldown.
    if (this.draw < 1) {
      this.draw =
        g.hand.reduced ||
        g.input.fire ||
        g.input.firePressed ||
        g.input.reload ||
        g.p.reload > 0 ||
        !g.hand.mount.active(g)
          ? 1
          : Math.min(1, this.draw + dt / (0.08 + handling(g).sights * 0.8));
    }
    if (g.runner.running)
      this.lowered = Math.min(1, this.lowered + dt / 0.19, g.runner.drive);
    else this.lowered = Math.max(0, this.lowered - dt / handling(g).ready);
  }
  trigger(g: Game, pressed: boolean, reloading: boolean) {
    const { input, hand, p, slots, night } = g;
    const requested = input.fire || pressed;
    // Leave ordinary shots, including the dedicated reel view, to Game.shot.
    if (!this.queued && (!requested || this.lowered <= 1e-6)) return requested;
    const empty =
      slots?.prize !== "minigun" &&
      ((!night?.gun && !p.ammo) ||
        (night?.gun === 2 && !night.barrels) ||
        (night?.gun === 3 && !night.meat));
    if (
      reloading ||
      input.reload ||
      p.reload > 0 ||
      p.cd > 1e-8 ||
      (hand.mount.enabled && hand.mount.body.fold > 0.01) ||
      empty
    ) {
      this.queued = false;
      return empty && requested;
    }
    if (this.lowered > 1e-6) {
      this.queued ||= pressed;
      return false;
    }
    const fire = requested || this.queued;
    this.queued = false;
    return fire;
  }
}
