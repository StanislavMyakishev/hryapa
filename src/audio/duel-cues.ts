import type { Effect } from "./effect";
import {
  barStart,
  craneStart,
  hogInsert,
  noon,
  pickup,
  tumbleStart,
} from "../farm/duel/duel";

export function duelCue({
  hog,
  noise,
  type,
  g,
  id,
  pan,
  distance,
  cue,
  polish,
  squeal,
}: Effect): boolean {
  if (type === "run for gun") {
    squeal(1.47, 1.32, 0.77, 0.8);
    for (let i = 0; i < 17; i++) {
      const at = 0.69 + i * 0.181 + (i % 2) * 0.043;
      cue(noise, at, 0.19, 0.18, 1760, 250);
      cue(null, at, 0.16, 0.17, 136, 45);
    }
    cue(noise, 3.55, 0.55, 0.23, 2200, 270, 0, 0.7, 0.08);
    cue(noise, pickup, 0.21, 0.29, 4300, 470);
    cue(null, pickup, 0.38, 0.087, 1540, 1480);
    cue(noise, pickup + 0.14, 0.42, 0.15, 2650, 420);
  } else if (type === "draw revolver") {
    for (const at of [
      0,
      1.09,
      2.25,
      hogInsert,
      craneStart,
      craneStart + 0.98,
    ]) {
      cue(null, at, 0.54, 0.29, 86, 44);
      cue(null, at + 0.21, 0.44, 0.17, 72, 39);
      cue(noise, at, 1.57, 0.1, 760, 210, 0, 0.52, 0.61);
    }
    cue(
      noise,
      tumbleStart,
      barStart - tumbleStart,
      0.24,
      380,
      1850,
      0,
      0.66,
      1.07,
    );
    for (let i = 0; i < 4; i++) {
      const bounce = tumbleStart + (i * (barStart - tumbleStart)) / 4;
      cue(noise, bounce, 0.47, 0.12, 3200, 560);
      cue(noise, bounce + 0.065, 0.19, 0.09, 5200, 1100);
    }
    polish(barStart + 0.12);
    cue(null, barStart + 1.48, 0.61, 0.066, 2530, 2500);
    cue(null, barStart + 1.48, 0.24, 0.033, 4450, 4380);
    for (const at of [noon - 2, noon - 1, noon]) {
      cue(noise, at, 0.086, 0.36, 5200, 1100);
      cue(null, at, 0.094, 0.1, 1060, 640);
    }
    cue(null, noon, 2.4, 0.22, 493, 487);
    cue(null, noon, 1.5, 0.098, 1270, 1255);
    for (const at of [craneStart, craneStart + 0.06]) {
      cue(noise, at, 0.37, 0.21, 2100, 420);
      cue(null, at + 0.38, 0.13, 0.12, 1360, 460);
      cue(noise, at + 0.4, 0.11, 0.36, 5600, 1350);
    }
  } else if (type === "body fall") {
    cue(null, 0, 0.36, 0.51, 118, 32);
    cue(noise, 0, 0.48, 0.54, 970, 135);
  } else if (type === "fallen gun") {
    cue(noise, 0, 0.19, 0.42, 4700, 670);
    cue(null, 0, 0.39, 0.18, 1630, 1510);
    cue(null, 0.22, 0.13, 0.1, 1870, 1630);
  } else if (type === "approach") {
    for (let i = 0; i < 6; i++) {
      const t = i * 0.244;
      cue(noise, t, 0.21, 0.08 + 0.026 * i, 1450, 260);
      cue(null, t, 0.13, 0.08 + 0.025 * i, 140, 51);
    }
  } else if (type === "inspect") {
    squeal(1.47, 0.74, 0.89, 0.79);
  } else if (type === "six bullets") {
    pan.pan.value = 0.6;
    squeal(1.47, 0.64, 1.1, 0.64);
  } else if (type === "empty gun") {
    const click = g.duel?.panic ? 0.36 : 0;
    for (const at of [click, click + 0.11]) {
      cue(noise, at, 0.055, 0.27, 6800, 1500);
      cue(null, at, 0.095, 0.14, 1460, 910);
    }
  } else if (type === "flip gun" || type === "throw gun") {
    const flip = type === "flip gun";
    cue(noise, 0, flip ? 0.5 : 0.85, 0.3, 380, 2700, 0, 0.73, 0.24);
    if (flip) cue(null, 0.54, 0.2, 0.15, 1900, 1140);
    else
      for (const at of [0.21, 0.66, 1.1])
        cue(noise, at, 0.26, 0.17, 2700, 320, 0, 0.9, 0.06);
  } else if (type === "gasp") {
    const level = 1 / (1 + distance * 0.09);
    cue(noise, 0, 0.39, 0.61 * level, 480, 2500, 0, 1, 0.135);
    cue(noise, 0.25, 0.29, 0.26 * level, 1650, 420, 0, 1, 0.055);
    if (hog)
      cue(
        hog,
        0,
        0.51,
        0.51 * level,
        1300,
        3600,
        3.47,
        [0.58, 0.68, 0.78][id],
        0.09,
      );
  } else if (type === "gulp") {
    const level = 1 / (1 + distance * 0.12);
    const pitch = 0.88 + id * 0.1;
    cue(noise, 0, 0.13, 0.43 * level, 1200, 270, 0, 1, 0.026);
    cue(null, 0, 0.16, 0.28 * level, 178 * pitch, 86 * pitch, 0, 1, 0.036);
    cue(null, 0.082, 0.14, 0.19 * level, 92 * pitch, 226 * pitch, 0, 1, 0.046);
    cue(noise, 0.13, 0.16, 0.33 * level, 690, 170, 0, 1, 0.032);
  } else if (type === "angry snort") {
    squeal(1.47, 0.72, 0.62, 0.89);
    cue(noise, 0.07, 0.33, 0.21, 850, 150);
  } else if (type === "lean" || type === "whistle past") {
    const pass = type === "whistle past";
    cue(
      noise,
      0,
      0.43,
      pass ? 0.24 : 0.16,
      pass ? 3900 : 810,
      190,
      0,
      0.8,
      0.1,
    );
    if (pass) cue(null, 0, 0.23, 0.064, 1580, 260);
  } else if (type === "boot" || type === "land boot") {
    const land = type === "land boot";
    pan.pan.value = land ? 0 : id ? 0.13 : -0.13;
    const run = g.runner.drive;
    const r = 0.87 + Math.random() * 0.22;
    cue(
      noise,
      0,
      0.142,
      land ? 0.23 : 0.069 + 0.078 * run,
      810,
      89,
      0.06,
      r,
      0.008,
    );
    cue(null, 0, 0.085, land ? 0.16 : 0.034 + 0.052 * run, 112 * r, 44 * r);
    cue(noise, 0.025, 0.21, land ? 0.085 : 0.037, 2150, 265, 0.17, r, 0.032);
    cue(noise, 0.1, 0.133, 0.024, 5900, 900, 0.28, r, 0.025);
  } else return false;
  return true;
}
