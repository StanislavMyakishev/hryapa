import * as T from "three";
import { group, box, bake } from "../../../render/shapes";
import { panel, type Repair } from "./repair";

const brass = 0xedb34b,
  ink = 0x17181c,
  cream = 0xffe6a5;
function rating(parent: T.Group, n: number, z: number) {
  const text = n + "A";
  const strokes: Record<string, string> = {
    "1": "bc",
    "5": "afgcd",
    "0": "abcdef",
    A: "abcefg",
  };
  const bars = [
    [0, 2],
    [1, 1],
    [1, -1],
    [0, -2],
    [-1, -1],
    [-1, 1],
    [0, 0],
  ];
  for (let i = 0; i < text.length; i++) {
    for (const segment of strokes[text[i]]) {
      const [x, y] = bars[segment.charCodeAt(0) - 97];
      box(
        parent,
        cream,
        (i - (text.length - 1) / 2) * 0.031 + x * 0.01,
        y * 0.01,
        z,
        x ? 0.005 : 0.024,
        x ? 0.021 : 0.005,
        0.002,
      );
    }
  }
}

function cartridge(parent: T.Group, color: number, amps?: number) {
  const part = group(parent);
  for (const s of [-1, 1]) {
    box(part, brass, s * 0.036, -0.052, 0, 0.022, 0.055, 0.014);
    box(part, 0xcca478, s * 0.036, -0.055, 0.009, 0.006, 0.042, 0.003);
  }
  box(part, color, 0, 0, 0, 0.125, 0.082, 0.043);
  box(part, color, 0, 0.046, 0, 0.142, 0.017, 0.05);
  box(part, ink, 0, 0, 0.022, 0.108, 0.056, 0.003);
  if (amps) rating(part, amps, 0.025);
  else {
    for (const side of [-1, 1]) {
      box(
        part,
        0x8c694d,
        side * 0.031,
        0,
        0.027,
        0.039,
        0.009,
        0.004,
      ).rotation.z = side * 0.51;
      box(part, 0xff6617, side * 0.014, -0.011, 0.027, 0.012, 0.012, 0.004);
    }
  }
  bake(part);
  return part;
}

export function fuseTray(parent: T.Group) {
  const tray = group(parent, 0, 0, 0.062);
  const plate = group(tray);
  box(plate, 0x273835, 0, 0, 0, 0.671, 0.44, 0.037);
  box(plate, 0x9a7849, 0, -0.013, 0.018, 0.64, 0.009, 0.009);
  for (const p of [panel.holder, ...panel.fuses]) {
    box(plate, ink, p.x, p.y, 0.018, 0.155, 0.145, 0.024);
    for (const s of [-1, 1])
      box(
        plate,
        brass,
        p.x + 0.036 * s,
        p.y - 0.04,
        0.033,
        0.027,
        0.045,
        0.009,
      );
  }
  for (const s of [-1, 1]) {
    const x = 0.19 * s;
    for (let i = 0; i < 4; i++)
      box(plate, 0x101715, x, 0.05 + i * 0.032, 0.02, 0.112, 0.014, 0.006);
    box(plate, 0xb87c39, s * 0.088, 0.088, 0.024, 0.014, 0.145, 0.018);
  }
  bake(plate);
  const burnt = cartridge(tray, 0x5c4235);
  const options = panel.fuses.map((f, i) => {
    const part = cartridge(tray, [0xe4a234, 0xda3120, 0x2989e3][i], f.amps);
    const tag = group(tray, 0, 0.179, 0.023);
    rating(tag, f.amps, 0.004);
    bake(tag);
    return { f, part, tag };
  });
  return (b: Repair) => {
    tray.visible = b.inserted < 0.54;
    if (!tray.visible) return;
    const slide = T.MathUtils.smoothstep(b.inserted, 0.18, 0.54);
    tray.position.y = -0.23 * slide;
    tray.scale.y = 1 - slide;
    const pose = (
      part: T.Group,
      held: boolean,
      p: { x: number; y: number },
    ) => {
      part.position.set(
        held ? b.cursorX : p.x,
        held ? b.cursorY : p.y,
        held ? 0.111 : 0.057,
      );
      part.rotation.z = held ? -0.14 : 0;
    };
    burnt.visible = !b.removed;
    pose(burnt, b.grabbed === 0 && b.stage === "fuse", panel.holder);
    for (const [i, { f, part, tag }] of options.entries()) {
      tag.visible = f.amps === b.rating;
      pose(
        part,
        b.removed && b.grabbed === i,
        tag.visible && b.inserted ? panel.holder : f,
      );
    }
  };
}
