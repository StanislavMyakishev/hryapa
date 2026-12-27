import type { Game } from "./sim";
import { fairPhase } from "./fair-light";

export const reactionFrames = 90;
export const reactionSeconds = reactionFrames / 60;
const lightStep = 1 - Math.exp(-1 / (60 * 1.15));

// Presentation clock at the same fixed cadence as combat. Pausing the frame
// loop freezes both. Never charge the player for a shot they cannot see.
export class Reaction {
  frame = reactionFrames;
  cast: number[] = [];
  stage = 0;
  daylight = 0;
  private filtered = 0;
  private lastLight = 0;
  cue = false;

  get active() {
    return this.frame >= 0 && this.frame < reactionFrames;
  }

  // The actual lethal event is distinct from reaching zero HP on Finish.
  // Two simultaneous kills update the same pending shot and play one snort.
  queue(g: Game) {
    if (g.edition !== "classic") return;
    this.cast = g.bs.filter((b) => !b.dead).map((b) => b.i);
    this.stage = g.bs.length - this.cast.length;
    this.cue = this.cast.length > 0;
    // Let the impact land before showing survivors. No cut on the last hit.
    this.frame = this.cue ? -10 : reactionFrames;
    if (!this.cue) this.lastLight = this.daylight;
  }

  step(g: Game) {
    if (g.edition !== "classic" || (g.phase !== "fight" && g.phase !== "won")) {
      this.frame = reactionFrames;
      g.step(1 / 60);
      return;
    }
    if (this.active) {
      this.frame++;
      return;
    }
    if (this.frame < 0) this.frame++;
    g.step(1 / 60);
    if (g.afterFight) this.daylight = 3;
    else if (g.phase === "won") {
      // Finish the sunset during the existing victory sequence.
      const t = Math.min(1, g.outro / 2.6);
      this.daylight =
        this.lastLight + (3 - this.lastLight) * t * t * (3 - 2 * t);
    } else {
      // Two successive filters ease each hit in and out. Hold both during
      // portraits so the sky is in exactly the same place when we cut back.
      this.filtered += (fairPhase(g) - this.filtered) * lightStep;
      this.daylight += (this.filtered - this.daylight) * lightStep;
    }
  }
}
