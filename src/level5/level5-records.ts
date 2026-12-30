type Mode = "pie-shift" | "cream-counter";
const fallback = { "pie-shift": 0, "cream-counter": 0 };

function key(mode: Mode) {
  return "hryapa.level5." + mode + ".best";
}

export function bestScore(mode: Mode) {
  let best = fallback[mode];
  try {
    const saved = Number(localStorage.getItem(key(mode)));
    if (Number.isSafeInteger(saved)) best = Math.max(best, saved);
  } catch {
    // Storage can be disabled or unavailable in the standalone file.
  }
  return best;
}

export function finishRun(mode: Mode, score: number) {
  const best = bestScore(mode);
  if (score <= best) return { best, improved: false };
  try {
    localStorage.setItem(key(mode), String(score));
  } catch {
    fallback[mode] = score;
  }
  return { best: score, improved: true };
}
