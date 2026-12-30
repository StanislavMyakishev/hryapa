import type { Effect } from "./effect";
import { rideTiming } from "../farm/barn/departure";
import { pressure } from "../farm/combat/spray";
import { blast, contacts } from "../farm/combat/roll";

export function farmCue({
  type,
  g,
  noise,
  now,
  pan,
  breath,
  cue,
  squeal,
}: Effect): boolean {
  if (type === "camera clip") {
    cue(noise, 0, 0.07, 0.24, 2850, 530);
    cue(noise, 0.07, 0.055, 0.16, 1950, 480);
    cue(null, 0.18, 0.11, 0.062, 1120, 1120);
  } else if (type === "wood hit") {
    cue(noise, 0.026, 0.095, 0.18, 1750, 620);
    cue(null, 0.03, 0.12, 0.14, 280, 112);
  } else if (type === "car horn") {
    // Two short blasts from a pair of detuned diaphragm horns.
    for (const [at, d] of [
      [0, 0.17],
      [0.32, 0.34],
    ]) {
      for (const hz of [388, 481]) {
        for (const n of [1, 2, 3])
          cue(
            null,
            at,
            d + 0.06,
            0.046 / n,
            n * (hz + 4),
            n * (hz - 6),
            0,
            1,
            0.012,
            d,
          );
      }
    }
  } else if (type === "car arrives" || type === "drive home") {
    const out = type === "drive home";
    for (let i = 0; i < 13; i++) {
      const hz = out ? 52 + i * 5 : 105 - i * 4;
      const gain = out ? 0.067 : 0.025 + 0.004 * i;
      cue(null, 0.26 * i, 0.63, gain, hz, hz * 0.92, 0, 1, 0.12);
      cue(noise, 0.26 * i, 0.72, gain, 560, 235, 0, 0.81, 0.11);
    }
    if (!out) cue(noise, 3.04, 0.47, 0.105, 2670, 378, 0, 0.7, 0.047);
  } else if (type === "car door") {
    cue(noise, 0, 0.14, 0.12, 3200, 620);
    cue(noise, 0.44, 0.28, 0.35, 730, 178);
    cue(null, 0.46, 0.39, 0.2, 119, 42);
    cue(noise, 0.51, 0.092, 0.13, 1350, 772);
  } else if (type === "broom") {
    cue(noise, 0, 0.29, 0.115, 3700, 530, 0.51, 0.96, 0.041);
    cue(noise, 0.04, 0.17, 0.083, 7300, 2400, 0.61, 1.08, 0.036);
  } else if (type === "dustpan" || type === "sweep done") {
    cue(noise, 0, 0.26, 0.11, 3400, 570, 0.42);
    cue(null, 0.03, 0.22, 0.046, 469, 332);
    cue(noise, 0.1, 0.3, 0.078, 7400, 1500, 0.7);
  } else if (type === "crank") {
    cue(noise, 0, 0.33, 0.1, 1710, 536);
    cue(null, 0, 0.31, 0.084, 205, 83);
    cue(noise, 0.17, 0.16, 0.065, 800, 208);
  } else if (type === "starter") {
    for (const t of [0, 0.12, 0.25]) {
      cue(noise, t, 0.064, 0.14, 1860, 450);
      cue(null, t, 0.1, 0.071, 111, 46);
    }
  } else if (type === "ratchet" || type === "unbolt") {
    cue(noise, 0, 0.036, 0.103, 7000, 1950);
    cue(null, 0, 0.032, 0.032, 840, 630);
    if (type === "unbolt") cue(null, 0.055, 0.21, 0.044, 1340, 1190);
  } else if (type === "brush" || type === "cloth") {
    const metal = type === "brush";
    cue(
      noise,
      0,
      0.155,
      metal ? 0.077 : 0.065,
      metal ? 5200 : 1850,
      1010,
      0.6,
      0.93,
      0.026,
    );
  } else if (type === "torque" || type === "part" || type === "head down") {
    const heavy = type === "head down";
    cue(noise, 0, 0.07, 0.16, heavy ? 890 : 4230, 512);
    cue(
      null,
      0.016,
      heavy ? 0.34 : 0.14,
      0.091,
      heavy ? 156 : 385,
      heavy ? 59 : 159,
    );
    if (type === "torque") cue(noise, 0.047, 0.049, 0.18, 3430, 1460);
  } else if (type === "ignition") {
    cue(noise, 0, 0.24, 0.27, 2010, 342);
    cue(null, 0.1, 0.32, 0.11, 119, 51);
    // Offset exhaust pulses catch, settle to idle, then cut out.
    for (let i = 0; i < 9; i++) {
      const t = 0.21 + i * 0.166 + 0.07 * Math.sin(i * 0.38);
      for (const beat of [0, 0.067]) {
        cue(null, t + beat, 0.18, 0.084, 108 + 16 * Math.sin(i * 0.48), 42);
        cue(noise, t + beat, 0.107, 0.047, 510, 163);
      }
    }
  } else if (type === "hiss") {
    cue(noise, 0, 0.54, 0.42, 10500, 1800);
    cue(noise, 0.055, 0.17, 0.22, 3500, 400);
  } else if (type === "lighter-open" || type === "lighter-close") {
    const open = type === "lighter-open";
    pan.pan.value = -0.24;
    cue(noise, 0, 0.053, 0.2, 8200, 1400);
    cue(null, 0, 0.07, 0.048, 860, 570);
    // The open lid rings longer than the latch snapping shut.
    cue(null, 0.005, open ? 0.24 : 0.08, 0.035, 2510, 2490);
    cue(null, 0.005, open ? 0.15 : 0.055, 0.016, 4130, 4100);
    cue(noise, open ? 0.061 : 0.018, 0.044, 0.13, 5600, 680, 0.38);
  } else if (type === "lighter-strike") {
    pan.pan.value = -0.22;
    for (const t of [0, 0.025, 0.044, 0.059, 0.07])
      cue(noise, t, 0.035, 0.14, 8900, 2100, 5 * t, 1, 0.002);
    cue(noise, 0.078, 0.33, 0.18, 2300, 320, 0.61, 1, 0.03);
  } else if (breath) {
    const offset = Math.random();
    if (type === "puff")
      cue(noise, 0, 1.85, 0.068, 1850, 3650, offset, 1, 0.13);
    else cue(noise, 0, 0.85, 0.095, 1270, 540, offset, 1, 0.09);
  } else if (type === "flick") {
    pan.pan.setValueAtTime(-0.15, now);
    pan.pan.linearRampToValueAtTime(-0.52, now + 0.16);
    cue(noise, 0, 0.048, 0.12, 6800, 1350, 1.2);
    cue(noise, 0.02, 0.2, 0.084, 3300, 620, 0.85, 1, 0.038);
  } else if (type === "photo") {
    // A thumb brushes the print, then the paper flexes and snaps flat.
    cue(noise, 0, 0.19, 0.15, 1600, 6200, 0, 1, 0.042);
    for (const t of [0.072, 0.099, 0.118, 0.168])
      cue(noise, t, 0.052, 0.12, 7900, 1300, t * 5);
    cue(noise, 0.142, 0.224, 0.23, 4100, 350, 1.1, 1, 0.027);
    cue(null, 0.165, 0.061, 0.054, 370, 122);
  } else if (type === "keep") {
    // Breath, a sleeve brushing the cheek, then paper against the pocket lining.
    cue(noise, 0.14, 0.96, 0.13, 420, 1630, 0.13, 0.74, 0.42);
    cue(noise, 1.07, 0.48, 0.19, 2150, 380, 0.5, 0.94, 0.11);
    cue(noise, 1.65, 0.71, 0.16, 1670, 260, 1.13, 0.7, 0.19);
    cue(noise, 2.39, 0.64, 0.19, 3900, 850, 0.06, 0.8, 0.2);
    cue(noise, 2.86, 0.37, 0.28, 1240, 150, 0.5, 1, 0.09);
    cue(null, 2.94, 0.18, 0.07, 105, 50);
  } else if (type === "mount") {
    const sit = rideTiming.seated;
    cue(noise, 0.02, 0.23, 0.35, 1830, 170);
    cue(noise, 0.19, 0.57, 0.26, 970, 3190, 1.21, 0.85, 0.21);
    cue(noise, sit - 0.078, 0.31, 0.48, 1450, 205);
    cue(null, sit - 0.067, 0.26, 0.21, 137, 41);
    if (g.edition === "classic") {
      cue(noise, sit + 0.064, 0.19, 0.28, 5900, 540, 0.68);
      cue(null, sit + 0.073, 0.116, 0.087, 817, 217);
      cue(noise, sit + 0.128, 0.43, 0.27, 1540, 470, 0.25, 1, 0.22);
    }
  } else if (type === "bells") {
    // Loose clappers bouncing against the inharmonic modes of a sleigh bell.
    pan.pan.value = Math.random() - 0.5;
    for (const t of [0, 0.041 + Math.random() * 0.038]) {
      const pitch = 0.945 + Math.random() * 0.11;
      const strength = t ? 0.019 : 0.032;
      cue(noise, t, 0.044, 0.066, 7400, 1620, 0.41);
      for (const hz of [1680, 2476, 3532, 5176]) {
        const f = pitch * hz;
        cue(
          null,
          t,
          555 / hz,
          (strength * 1800) / hz,
          f,
          f * 0.997,
          0,
          1,
          0.002,
        );
      }
    }
  } else if (type === "apples") {
    cue(noise, 0, 0.32, 0.28, 1800, 420);
    cue(null, 0.06, 0.14, 0.12, 340, 128);
    cue(null, 0.16, 0.09, 0.085, 510, 210);
  } else if (type === "trot") {
    cue(null, 0, 0.14, 0.14, 93, 34);
    cue(noise, 0.014, 0.13, 0.13, 970, 124);
    cue(noise, 0.086, 0.07, 0.095, 2300, 680, 0.3);
  } else if (type === "apple plop") {
    cue(null, 0, 0.12, 0.09, 220, 76);
    cue(noise, 0, 0.09, 0.18, 2400, 370);
    cue(null, 0.09, 0.08, 0.04, 360, 170);
  } else if (type === "crunch") {
    cue(noise, 0, 0.12, 0.24, 7700, 1350);
    cue(noise, 0.056, 0.16, 0.19, 3600, 410, 0.2);
    cue(null, 0.04, 0.15, 0.09, 158, 80);
    for (const t of [0.26, 0.52]) {
      cue(noise, t, 0.1, 0.11, 2800, 700, t);
      cue(null, t + 0.04, 0.09, 0.058, 240, 108);
    }
  } else if (type === "wake") {
    squeal(1.47, 1.05, 0.86, 0.78);
    cue(noise, 0.12, 0.64, 0.38, 720, 140);
    cue(null, 0.52, 0.34, 0.37, 135, 36);
  } else if (type === "exit-gate") {
    cue(noise, 0, 0.17, 0.28, 5240, 730);
    cue(null, 0.04, 0.26, 0.098, 488, 133);
    cue(noise, 0.088, 1.55, 0.37, 720, 245, 0, 1, 0.42);
    for (let j = 0; j < 11; j++) {
      const t = 0.094 + 0.131 * j;
      const hinge = 232 + Math.sin(j * 0.42) * 157;
      cue(noise, t, 0.24, 0.23, 1520, 274, t);
      cue(null, t, 0.227, 0.042, hinge, hinge * 0.82);
    }
  } else if (type === "gate-stop") {
    for (const t of [0, 0.074]) {
      cue(noise, t, 0.34, 0.47, 2370, 130);
      cue(null, t, 0.31, 0.22, 111, 32);
    }
  } else if (type === "barn") {
    // Latch, rolling door runners and the thud against the end stops.
    cue(noise, 0.27, 0.23, 0.38, 4900, 360);
    cue(null, 0.29, 0.28, 0.09, 610, 245);
    cue(noise, 0.4, 2.3, 0.44, 690, 145, 0, 1, 0.62);
    for (let i = 0; i < 13; i++) {
      const t = 0.47 + (2.08 * Math.acos(1 - i / 6)) / Math.PI;
      cue(noise, t, 0.21, 0.14, 1220, 230);
      cue(null, t, 0.15, 0.045, 110, 63);
    }
    cue(noise, 2.65, 0.34, 0.58, 1600, 120);
    cue(null, 2.65, 0.42, 0.22, 107, 34);
  } else return false;
  return true;
}

export function attackCue({
  noise,
  type,
  g,
  id,
  release,
  attack,
  boss,
  cue,
  squeal,
  distance,
}: Effect) {
  if (release && attack === "Rear blast") {
    for (let j = 0; j < 14; j++) {
      const t = j * 0.078,
        force = pressure(t);
      cue(noise, t, 0.205, 0.08 + 0.39 * force, 340 + 1800 * force, 165);
      cue(null, t, 0.12, 0.038 + 0.125 * force, 70 + 65 * force, 39);
    }
  } else if (type === "splash" || type === "drenched" || type === "soiled") {
    const vol = type !== "splash" ? 0.7 : 0.42 / (1 + 0.08 * distance);
    cue(noise, 0, 0.26, vol, 4300, 380);
    for (let j = 0; j < 4; j++)
      cue(
        null,
        0.017 * j,
        0.08,
        vol * 0.19,
        210 + Math.random() * 180,
        610 + Math.random() * 290,
      );
  } else if (release && (attack === "Spray" || attack === "Triple spray")) {
    const gain = (attack === "Spray" ? 0.68 : 0.38) / (1 + distance * 0.029);
    for (let i = 0; i < 3; i++) {
      const start = (i * 11) / 30;
      cue(noise, start, 0.41, gain, 1550, 270, 0, 1, 0.083);
      for (let j = 0; j < 6; j++) {
        const tone = 100 + Math.random() * 120;
        cue(
          null,
          start + j * 0.046,
          0.107,
          gain * 0.24,
          tone,
          tone * (1.1 + Math.random() * 1.7),
        );
      }
    }
  } else if (type === "hoof" || type === "launch") {
    const force = type === "hoof" ? 0.16 : 0.58;
    cue(noise, 0, 0.26, force, 980, 110);
    cue(null, 0, 0.21, force, 108, 38);
    if (type === "launch") squeal(1.47, 0.76, 1.18, 0.69);
  } else if (type === "wind up jets") {
    squeal([1.54, 0.06, 2.13][id], 0.7, 0.76, 0.76);
    cue(noise, 0.25, 0.68, 0.38, 120, 1100);
  } else if (type === "jet sweep") {
    cue(noise, 0, 0.68, 0.5, 1100, 270, 0, 1, 0.29);
    cue(null, 0.14, 0.12, 0.32, 250, 86);
    cue(noise, 0.35, 0.42, 0.55, 230, 2600);
  } else if (type === "launch apple") {
    cue(null, 0, 0.14, 0.34, 87, 398);
    cue(noise, 0, 0.16, 0.3, 420, 1300);
    cue(null, 0.06, 0.27, 0.08, 480, 940);
  } else if (type === "return apple") {
    cue(noise, 0, 0.19, 0.52, 2300, 260);
    cue(null, 0, 0.31, 0.41, 1250, 350);
  } else if (type === "apple burst" || type === "apple smack") {
    const gain = type === "apple burst" ? 0.54 : 1;
    cue(noise, 0, 0.4, 0.92 * gain, 1350, 90);
    cue(null, 0, 0.3, 0.79 * gain, 144, 42);
    if (type === "apple smack")
      squeal([1.54, 0.06, 2.13][id], 1.28, 0.45, 0.69);
  } else if (type === "Charge") {
    squeal([1.54, 0.06, 2.13][id], 0.75, 0.48, 0.65);
  } else if (type === "lock charge") {
    cue(noise, 0, 0.36, 0.52, 1600, 140);
    cue(null, 0, 0.22, 0.42, 168, 51);
    squeal([1.54, 0.06, 2.13][id], 1.28, 0.59, 0.78);
  } else if (type === "release Charge") {
    cue(noise, 0, 0.51, 0.64, 220, 1650, 0, 1, 0.12);
    cue(null, 0, 0.26, 0.52, 119, 38);
  } else if (type === "skid") {
    cue(noise, 0, 0.46, 0.45, 2400, 90);
  } else if (type === "clash") {
    cue(noise, 0, 0.55, 0.87, 1300, 95);
    cue(null, 0, 0.51, 0.72, 156, 32);
    cue(null, 0.07, 0.29, 0.39, 390, 116);
    squeal([1.54, 0.06, 2.13][id], 0.63, 0.92, 0.85);
  } else if (attack === "Spin" && !release) {
    squeal([1.54, 0.06, 2.13][id], 1.12, 0.64, 0.84);
    cue(noise, 0, 0.66, 0.52, 200, 1900, 0, 1, 0.53);
  } else if (attack === "Spin") {
    for (const at of [0, 0.25, 0.5, 0.75]) {
      cue(noise, at, 0.31, 0.42, 3200, 130, 0, 1, 0.075);
      cue(null, at, 0.21, 0.21, 148, 48);
    }
  } else if (attack === "spin land") {
    cue(noise, 0, 0.43, 0.48, 1200, 120);
    cue(null, 0, 0.39, 0.48, 114, 39);
  } else if (type === "Blast") {
    cue(noise, 0, blast.windup, 0.65, 310, 4600, 0, 1, 0.32);
    cue(null, 0, blast.windup, 0.31, 70, 260, 0, 1, 0.32);
  } else if (attack === "Blast") {
    // Crack, low pressure thump, then clods falling back onto the yard.
    cue(noise, 0, 0.34, 0.78, 9600, 620);
    cue(null, 0, 0.93, 0.88, 117, 26);
    cue(noise, 0.018, 1.65, 0.94, 2100, 68, 0, 0.76, 0.042);
    cue(null, 0.078, 0.67, 0.46, 67, 33);
    for (const t of [0.19, 0.27, 0.37, 0.46, 0.61, 0.75])
      cue(noise, t, 0.16, 0.18, 2900, 160);
  } else if (boss && !release) {
    squeal(
      [1.54, 0.06, 2.13][id],
      [0.66, 0.86, 1.12][id],
      1.45,
      attack === "Triple spray" ? 0.48 : 0.76,
    );
    if (attack === "Laser eyes") cue(null, 0, 1.25, 0.13, 250, 1340, 0, 1, 1.1);
    if (attack === "Roll") cue(noise, 0, 1.48, 0.65, 140, 2700, 0, 1, 1.15);
  } else if (boss && attack === "Roll") {
    cue(noise, 0, 0.45, 0.34, 800, 125);
    if (g.night) {
      for (const at of contacts) {
        cue(noise, at, 0.42, 0.4, 1100, 95);
        cue(null, at, 0.32, at > 1.5 ? 0.6 : 0.42, 106, 33);
      }
    } else {
      cue(
        noise,
        0,
        blast.pullTime,
        0.56,
        240,
        2600,
        0,
        0.76,
        blast.pullTime - 0.19,
      );
      cue(noise, 0.12, 2.85, 0.35, 430, 1350, 0, 0.88, 1.17);
      cue(noise, blast.pullTime - 0.05, 0.31, 0.53, 910, 110);
    }
  } else if (boss && attack === "Laser eyes") {
    cue(null, 0, 1.4, 0.15, 1440, 143);
    cue(noise, 0, 1.35, 0.24, 4500, 900);
  } else if (boss && ["Shockwave", "Slam"].includes(attack)) {
    cue(noise, 0, 1.15, 0.88, 1700, 60);
    cue(null, 0, 0.68, 0.78, 136, 36);
    cue(noise, 0.055, 0.55, 0.44, 2800, 160);
    for (const t of [0.09, 0.17, 0.27, 0.39])
      cue(noise, t, 0.14, 0.21, 1620, 200);
  } else {
    const count = boss ? 18 : type === "break" ? 10 : 3;
    for (let k = 0; k < count; k++) {
      const t = k * 0.053,
        s = type.includes("Rear") ? 83 : 170 + Math.random() * 190;
      cue(noise, t, 0.18, 0.17, 500 + Math.random() * 2000, 110);
      cue(null, t, 0.105, 0.117, s, s * 0.3);
    }
    if (["break", "lose", "finish"].includes(type)) squeal(0.05, 0.58, 2, 0.8);
    if (type === "ouch") squeal(3.55, 0.88, 0.53, 0.47);
  }
}
