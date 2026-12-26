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

// Switch to the player's view under black when the door shuts in arrival.mp3.
const doorSlam = 25.1;
const reveal = doorSlam + 0.32;
const end = doorSlam + 1.45;

const ease = (u: number) => {
  const t = Math.max(0, Math.min(1, u));
  return t * t * (3 - 2 * t);
};

export class Arrival {
  time = 0;
  skipped = false;
  get inCar() {
    return this.time < doorSlam;
  }
  get progress() {
    return Math.min(1, this.time / 12.5);
  }
  get blackout() {
    return this.inCar
      ? Math.max(
          1 - ease(this.time / 0.45),
          ease((this.time - doorSlam + 0.75) / 0.65),
        )
      : 1 - ease((this.time - reveal) / (end - reveal));
  }
  get dialogue() {
    return subtitles.find(
      ({ start, end }) => this.time >= start && this.time < end,
    );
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
