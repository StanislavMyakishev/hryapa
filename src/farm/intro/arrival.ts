import { smoothStep } from "../../shared/math";
const subtitles = [
  {
    start: 0.6,
    end: 4.1,
    speaker: "Friend",
    line: "Don’t you think your pigs\nare getting a little too big?",
  },
  { start: 4.3, end: 6.1, speaker: "You", line: "They’re still growing." },
  {
    start: 6.3,
    end: 8.8,
    speaker: "Friend",
    line: "That one’s bigger than my car.",
  },
  { start: 9, end: 10.95, speaker: "You", line: "That’s the little one." },
  {
    start: 11.2,
    end: 13.35,
    speaker: "Friend",
    line: "And what’s with their faces?",
  },
  { start: 13.55, end: 15.15, speaker: "You", line: "What about ’em?" },
  {
    start: 15.4,
    end: 17.8,
    speaker: "Friend",
    line: "Why do they have human faces?",
  },
  {
    start: 18.1,
    end: 20.45,
    speaker: "You",
    line: "You know, I never really noticed.",
  },
  {
    start: 20.75,
    end: 24.15,
    speaker: "You",
    line: "They’re the sweetest little pigs\nin the world.",
  },
];

const warning = [
  {
    start: 0.62,
    end: 3.92,
    speaker: "Friend",
    line: "They showed this farm on the news last night.",
  },
  {
    start: 4.12,
    end: 6.44,
    speaker: "Friend",
    line: "Guy whistles for his pigs.",
  },
  {
    start: 6.98,
    end: 9.24,
    speaker: "Friend",
    line: "Something in the fog whistles back.",
  },
  { start: 9.95, end: 11.55, speaker: "Friend", line: "Be careful out there." },
  { start: 12.06, end: 13.42, speaker: "You", line: "Sure" },
];

// Both rides end at the same door slam in the car ambience.
const doorSlam = 25.1;
export class Arrival {
  readonly audioOffset: number;
  constructor(readonly returning = false) {
    this.audioOffset = returning ? doorSlam - 14.45 : 0;
  }
  private get door() {
    return doorSlam - this.audioOffset;
  }
  private get reveal() {
    return this.door + 0.32;
  }
  private get end() {
    return this.door + 1.45;
  }
  time = 0;
  skipped = false;
  get inCar() {
    return this.time < this.door;
  }
  get progress() {
    return Math.min(1, this.time / 12.5);
  }
  get blackout() {
    return this.inCar
      ? Math.max(
          1 - smoothStep(this.time / 0.45),
          smoothStep((this.time - this.door + 0.75) / 0.65),
        )
      : 1 - smoothStep((this.time - this.reveal) / (this.end - this.reveal));
  }
  get dialogue() {
    return (this.returning ? warning : subtitles).find(
      ({ start, end }) => this.time >= start && this.time < end,
    );
  }
  skip() {
    if (!this.inCar) return;
    this.skipped = true;
    this.time = this.reveal;
  }
  step(dt: number) {
    this.time += dt;
    return this.time >= this.end;
  }
}
