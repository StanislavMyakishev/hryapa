// Six pixels across, nine scanlines high. Draw the tape deck's characters
// at a fixed pitch so the timecode never shifts or uses a fallback font.
const glyphs: Record<string, number[]> = {
  "▶": [48, 56, 60, 62, 63, 62, 60, 56, 48],
  P: [62, 51, 51, 51, 62, 48, 48, 48, 48],
  L: [48, 48, 48, 48, 48, 48, 48, 48, 63],
  A: [12, 30, 51, 51, 51, 63, 51, 51, 51],
  Y: [51, 51, 51, 30, 12, 12, 12, 12, 12],
  S: [30, 51, 48, 48, 30, 3, 3, 51, 30],
  ":": [0, 0, 12, 12, 0, 0, 12, 12, 0],
  0: [30, 51, 51, 51, 51, 51, 51, 51, 30],
  1: [12, 28, 60, 12, 12, 12, 12, 12, 63],
  2: [30, 51, 3, 3, 14, 24, 48, 48, 63],
  3: [30, 51, 3, 3, 14, 3, 3, 51, 30],
  4: [6, 14, 30, 54, 54, 54, 63, 6, 6],
  5: [63, 48, 48, 62, 51, 3, 3, 51, 30],
  6: [14, 24, 48, 48, 62, 51, 51, 51, 30],
  7: [63, 3, 3, 6, 12, 12, 24, 24, 24],
  8: [30, 51, 51, 51, 30, 51, 51, 51, 30],
  9: [30, 51, 51, 51, 31, 3, 3, 6, 28],
};

export function tapeDisplay(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d")!;
  function print(text: string, x: number) {
    for (const char of text) {
      glyphs[char]?.forEach((bits, y) => {
        for (let i = 0; i < 6; i++) {
          if (bits & (32 >> i)) c.fillRect(x + i, y + 1, 1, 1);
        }
      });
      x += 8;
    }
  }
  const inset = Math.round(canvas.width * 0.052);
  let previous = -1;
  return (seconds: number) => {
    if (seconds === previous) return;
    previous = seconds;
    const time = [3600, 60, 1]
      .map((unit) => String(Math.floor(seconds / unit) % 60).padStart(2, "0"))
      .join(":");
    c.clearRect(0, 0, canvas.width, canvas.height);
    for (const shift of [1, 0]) {
      c.setTransform(1, 0, 0, 1, shift, shift);
      c.fillStyle = shift ? "#090716" : "#e2fff9";
      print("▶", inset);
      print("PLAY", inset + 11);
      print("SP " + time, canvas.width - inset - 86);
    }
  };
}
