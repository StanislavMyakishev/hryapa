export const nutcrackerReload = 1.28;

// Both revolvers use the combat clock, including pauses between kills.
export const reloadTiming = {
  open: 0.55,
  insert: 29 / 60,
  close: 0.35,
} as const;

export type ReloadRequest = "fire" | "reload";

export class CylinderReload {
  elapsed = 0;
  target = 6;
  constructor(readonly initial: number) {}

  get duration() {
    const { open, insert, close } = reloadTiming;
    return open + (this.target - this.initial) * insert + close;
  }

  get remaining() {
    return Math.max(0, this.duration - this.elapsed);
  }

  get seated() {
    const { open, insert } = reloadTiming;
    const count = Math.floor((this.elapsed - open + 1e-8) / insert);
    return Math.min(this.target, this.initial + Math.max(0, count));
  }

  // Time since the current insertion began, or since the last round seated
  // if the cylinder is closing. Negative during extraction.
  get stroke() {
    return (
      this.elapsed -
      reloadTiming.open -
      (this.seated - this.initial) * reloadTiming.insert
    );
  }

  get closing() {
    return this.seated === this.target;
  }

  advance(dt: number, request?: ReloadRequest) {
    // Discard clicks during extraction. Only a fresh press while inserting
    // a round can end the reload early. R can undo that until closing starts.
    if (!this.closing) {
      if (request === "reload") this.target = 6;
      else if (request === "fire" && this.elapsed + 1e-8 >= reloadTiming.open)
        this.target = this.seated + 1;
    }
    this.elapsed += dt;
    if (this.remaining < 1e-8) this.elapsed = this.duration;
  }
}
