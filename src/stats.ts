const digits = (n: number) => String(Math.floor(n)).padStart(2, "0");

// Each result screen owns its printing progress. Leaving it stops the
// sequence without pending timers or sounds leaking into the next level.
export function printStats(
  panel: HTMLElement,
  seconds: number,
  shots: number,
  slots: { classic: boolean; spins: number; collected: number },
  grunt: (index: number) => void,
) {
  const stats = document.createElement("dl");
  stats.id = "stats";
  stats.dataset.typing = "true";
  stats.setAttribute("aria-busy", "true");
  panel.replaceChildren(stats);
  const fields: { node: HTMLElement; text: string }[] = [];
  for (const [label, value] of [
    ["TIME", digits(seconds / 60) + ":" + digits(seconds % 60)],
    ["SHOTS FIRED", String(shots)],
    slots.classic
      ? ["HOG SPINS", String(slots.spins)]
      : ["COINS COLLECTED", String(slots.collected)],
  ]) {
    const row = document.createElement("div");
    const name = document.createElement("dt");
    const total = document.createElement("dd");
    row.append(name, total);
    stats.append(row);
    fields.push({ node: name, text: label }, { node: total, text: value });
  }

  let field = 0,
    pos = 0,
    sounded = 0,
    wait = 0;
  return (dt: number) => {
    wait -= dt;
    if (wait > 0) return false;
    const { node, text } = fields[field];
    // Spaces travel with the next letter and don't add a sound.
    if (text[pos] === " ") pos++;
    node.textContent = text.slice(0, ++pos);
    grunt(sounded++);
    wait = Math.max(0, wait + 1 / 14);
    if (pos === text.length) {
      field++;
      pos = 0;
      if (field % 2 === 0) wait += 0.16;
    }
    if (field < fields.length) return false;
    delete stats.dataset.typing;
    stats.removeAttribute("aria-busy");
    return true;
  };
}
