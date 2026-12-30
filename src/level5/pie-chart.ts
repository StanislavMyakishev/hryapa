const colors = [0xf14d45, 0x33c6fb, 0xffbc22, 0x58dd72];
const laneWidth = 1.75;
const laneX = (n: number) => (n - 1.5) * laneWidth;
const pieRadius = 0.67;
// Times follow the source track so playback speed and pause stay in sync.
const chart: number[] = [],
  beats: number[] = [];
// Two choruses around a verse. Each character spans an eighth note.
const phrases = [
  "1-1-2-3-2-1-0---",
  "1-1-2-3-2-1-0-1-",
  "2-2-3-2-1-0-1-2-",
  "1-1-2-3-2-1-0---",
  "0-1-2-3-2-1-0-1-",
  "2-3-2-101-2-3-2-",
  "1-0-1-232-1-0-1-",
  "2-3-2-1-0-1-2---",
  "1-1-232-1-0-1-2-",
  "1-1-232-1-0-101-",
  "2-2-321-0-1-232-",
  "1-1-232-1-0-1---",
];
// Start and length in eighth notes. Leave room to release before the next pie.
const holds = new Map<number, [number, number]>([
  [0, [10, 4]],
  [2, [0, 4]],
  [3, [8, 6]],
  [4, [4, 3]],
  [5, [10, 4]],
  [7, [8, 6]],
  [8, [0, 3]],
  [9, [8, 4]],
  [10, [0, 3]],
  [11, [8, 6]],
]);
const durations: number[] = [];
const speed = 2.7;
phrases.forEach((phrase, section) => {
  for (const [i, lane] of [...phrase].entries()) {
    const [head, length] = holds.get(section) ?? [-1, 0];
    if (lane === "-" || (i > head && i <= head + length)) continue;
    durations.push(i === head ? (length * 30) / 76 : 0);
    beats.push(((4 + section * 8 + i / 2) * 60) / 76);
    chart.push(Number(lane));
  }
});

export { colors, laneWidth, laneX, pieRadius, chart, durations, speed, beats };
