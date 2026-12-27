import type { Game } from "./sim";

export const reactionFrames = 90;
export const reactionSeconds = reactionFrames / 60;

// Presentation clock at the same fixed cadence as combat. Pausing the frame
// loop freezes both. Never charge the player for a shot they cannot see.
export class Reaction {
  frame = reactionFrames;
  cast: number[] = [];
  stage = 0;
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
  }
}
