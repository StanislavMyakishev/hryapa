// One random stream for the road, isolated from audio noise and drawing.
// Replaying a seed with the same controls reproduces all encounters.
export class RunRandom {
  constructor(private state: number) {}
  next() {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return this.state / 4294967296;
  }
  pick(count: number) {
    return Math.floor(this.next() * count);
  }
  range(a: number, b: number) {
    return a + (b - a) * this.next();
  }
  different(previous: number) {
    return previous < 0 ? this.pick(3) : (previous + 1 + this.pick(2)) % 3;
  }
}
