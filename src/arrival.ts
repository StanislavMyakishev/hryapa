// The door shuts at 10.1 seconds in arrival.mp3. Switch scenes under black.
const stop = 10.1;
const reveal = 10.42;
const end = 11.55;

const ease = (u: number) => {
  const t = Math.max(0, Math.min(1, u));
  return t * t * (3 - 2 * t);
};

export class Arrival {
  time = 0;
  skipped = false;
  get inCar() {
    return this.time < stop;
  }
  get progress() {
    return Math.min(1, this.time / 9.55);
  }
  get blackout() {
    return this.inCar
      ? Math.max(1 - ease(this.time / 0.45), ease((this.time - 9.35) / 0.65))
      : 1 - ease((this.time - reveal) / (end - reveal));
  }
  get dialogue() {
    if (this.time >= 0.6 && this.time < 4.25)
      return {
        speaker: "Friend",
        line: "You really like all this?\nTaking care of those pigs?",
      };
    if (this.time >= 4.55 && this.time < 9.25)
      return {
        speaker: "You",
        line: "Yeah. My little pigs are the kindest,\nsweetest things in the world.",
      };
  }
  skip() {
    if (!this.inCar) return;
    this.skipped = true;
    this.time = reveal;
  }
  step(dt: number) {
    this.time += dt;
    return this.time >= end;
  }
}
