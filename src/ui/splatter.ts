import { splodge } from "../render/pixels";
import { $ } from "./dom";
export function setupSplatter() {
  const smear = document.createElement("canvas");
  smear.id = "smear";
  smear.width = 900;
  smear.height = 480;
  $("shade").after(smear);
  const ink = smear.getContext("2d")!;
  function splat(color: string, light = false, liquid = false) {
    ink.clearRect(0, 0, 900, 480);
    for (let i = 0; i < (light ? 32 : 94); i++) {
      const x = (i % 2 ? 70 : 830) + (Math.random() - 0.5) * 410,
        y = Math.random() * 480,
        r = Math.random() ** 3 * (light ? 13 : 44) + 1;
      if (liquid) {
        splodge(ink, x, y, r, color, 4);
        if (r > 14)
          splodge(
            ink,
            x - 4,
            y - r * 0.46,
            r * 0.19,
            color === "#888609ce" ? "#daca45a0" : "#cf8a4180",
            4,
          );
        continue;
      }
      ink.fillStyle = color;
      ink.beginPath();
      ink.ellipse(x, y, r, r * 0.79, 0, 0, 7);
      ink.fill();
      ink.fillRect(x, y, r * 0.16, r * Math.random() * 4);
    }
    clear();
    smear.animate(
      [
        { opacity: 0.93, transform: "translateY(0)" },
        { opacity: 0, transform: "translateY(12%)" },
      ],
      { duration: light ? 650 : 1400 },
    );
  }

  function clear() {
    smear.getAnimations().forEach((a) => a.cancel());
  }
  return { splat, clear };
}
