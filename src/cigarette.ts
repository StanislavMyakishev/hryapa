// All cues run on the simulation clock, including the first automatic draw.
export const smoking = {
  open: 0.34,
  strike: 0.6,
  light: 0.96,
  close: 1.33,
  breathe: 1.6,
  pickup: 2.19,
  ready: 2.75,
  lift: 0.38,
  minimum: 0.32,
  maximum: 1.65,
  lower: 0.52,
  trailDelay: 1,
  release: 0.3,
  toss: 1.12,
  puffs: 3,
  secondsPerPuff: 15,
};

type Phase = "lighting" | "hold" | "puff" | "lower" | "toss";
type Emit = (name: string) => void;

export class Cigarette {
  constructor(private readonly tapToFlick = false) {}
  private flickEarly = false;
  // Smoke particles need one continuous clock across feeding and combat.
  elapsed = 0;
  phase: Phase = "lighting";
  age = 0;
  // Measure paper in draws. A short last draw uses only the paper left.
  spent = 0;
  drawSize = 0;
  exhale = Infinity;
  duration = 0;

  private enter(phase: Phase) {
    this.phase = phase;
    this.age = 0;
  }

  get left() {
    return Math.ceil(smoking.puffs - this.spent);
  }

  smoulder(seconds: number) {
    if (this.phase !== "hold" && this.phase !== "lower") return;
    this.spent = Math.min(
      smoking.puffs,
      this.spent + seconds / smoking.secondsPerPuff,
    );
    if (!this.left && this.phase === "hold") this.enter("toss");
  }

  draw() {
    if (this.phase !== "hold") return;
    this.drawSize = Math.min(1, smoking.puffs - this.spent);
    this.enter("puff");
  }

  private breathe(emit: Emit, duration: number) {
    this.exhale = 0;
    this.duration = Math.min(duration, smoking.maximum);
    emit("exhale");
  }

  get released() {
    return this.phase === "toss" && this.age >= smoking.release;
  }

  tick(dt: number, held: boolean, emit: Emit) {
    const before = this.age;
    this.elapsed += dt;
    this.age += dt;
    this.exhale += dt;
    const crossed = (at: number) => before < at && this.age >= at;
    switch (this.phase) {
      case "lighting":
        if (crossed(smoking.open)) emit("lighter-open");
        if (crossed(smoking.strike)) emit("lighter-strike");
        if (crossed(smoking.light)) emit("puff");
        if (crossed(smoking.close)) emit("lighter-close");
        if (crossed(smoking.breathe))
          this.breathe(emit, smoking.breathe - smoking.light);
        if (this.age >= smoking.ready) this.enter("hold");
        break;
      case "puff": {
        // A short second tap is Winter's manual throw. Lower the hand
        // smoothly first, without charging for a draw.
        if (!held && before < smoking.lift) {
          this.flickEarly = this.tapToFlick;
          this.enter("lower");
          this.age = smoking.lower * (1 - before / smoking.lift);
          break;
        }
        if (crossed(smoking.lift)) emit("puff");
        const duration = this.age - smoking.lift;
        if (crossed(smoking.lift + smoking.minimum))
          this.spent += this.drawSize;
        if (
          duration >= smoking.maximum ||
          (!held && duration >= smoking.minimum)
        ) {
          this.breathe(emit, duration);
          this.enter("lower");
        }
        break;
      }
      case "lower":
        if (this.age >= smoking.lower)
          this.enter(this.flickEarly || !this.left ? "toss" : "hold");
        break;
      case "toss":
        if (crossed(smoking.release)) emit("flick");
        break;
    }
    return this.phase === "toss" && this.age >= smoking.toss;
  }
}
