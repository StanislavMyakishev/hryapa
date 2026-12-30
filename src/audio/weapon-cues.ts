import type { Effect } from "./effect";

export function weaponCue({
  noise,
  report,
  hog,
  active,
  type,
  g,
  id,
  height,
  c,
  pan,
  impact,
  distance,
  cue,
}: Effect): boolean {
  if (type === "shot" || type === "duel shot") {
    if (g.duel) pan.pan.value = type === "duel shot" ? 0.6 : -0.6;
    if (g.slots?.prize === "minigun") {
      cue(noise, 0, 0.102, 0.55, 5700, 230);
      cue(null, 0, 0.095, 0.54, 155, 43);
      cue(noise, 0.035, 0.044, 0.17, 8500, 1800);
      return true;
    }
    if (report) {
      const shot = c.createBufferSource(),
        gain = c.createGain();
      shot.buffer = report;
      shot.playbackRate.value = g.duel
        ? type === "duel shot"
          ? 0.48
          : 0.62
        : 0.965 + Math.random() * 0.07;
      gain.gain.value = 0.91;
      shot.connect(gain).connect(pan);
      active.add(shot);
      shot.onended = () => active.delete(shot);
      shot.start();
    } else cue(noise, 0, 0.49, 0.87, 11000, 260);
    if (g.hand.mount.active(g)) {
      cue(noise, 0.042, 0.32, 0.124, 2950, 250, 0.1, 0.74, 0.003);
      cue(noise, 0.117, 0.53, 0.065, 1660, 240, 0.12, 0.97, 0.014);
    }
    cue(null, 0, 0.23, 0.49, 142, 36);
    cue(noise, 0.16, 0.069, 0.17, 7800, 1200);
    cue(null, 0.17, 0.047, 0.061, 1610, 1080);
  } else if (impact) {
    const delay = 0.028 + distance / 340,
      gain = 1 / (1 + distance * 0.062);
    if (type === "ricochet") {
      cue(noise, delay, 0.055, 0.45 * gain, 9200, 2200);
      cue(null, delay, 0.19, 0.22 * gain, 2200, 1500);
      cue(null, delay, 0.12, 0.09 * gain, 4200, 3600);
      return true;
    }
    if (type === "dust") {
      if (distance < 37)
        cue(noise, delay, 0.21, 0.38 * gain, height > 0.05 ? 4600 : 2100, 380);
      return true;
    }
    const critical = type === "crit";
    const strength = gain * (critical ? 1.32 : type === "far" ? 0.37 : 1);
    for (let k = 0; k < (critical ? 7 : 3); k++) {
      const t = delay + k * 0.047,
        s = 170 + Math.random() * 190;
      cue(noise, t, 0.18, 0.39 * strength, 500 + Math.random() * 2000, 110);
      cue(null, t, 0.105, 0.21 * strength, s, s * 0.3);
    }
    if (type !== "far" && hog) {
      const rate = [0.7, 0.84, 1.04][id] ?? 0.78;
      cue(
        hog,
        delay + 0.04,
        critical ? 1.16 : 0.54,
        critical ? 0.83 : 0.44,
        7400,
        3300,
        (critical ? 1.48 : 3.47) + Math.random() * 0.16,
        rate * (0.96 + Math.random() * 0.09),
        0.056,
      );
    }
  } else if (type === "load" && g.loading) {
    // The latch, then the spent brass. Only schedule sounds for this stage.
    cue(noise, 0, 0.12, 0.37, 7600, 720);
    cue(null, 0.04, 0.1, 0.17, 510, 146);
    for (let i = 0; i < 6 - g.p.ammo; i++) {
      const at = 0.29 + i * 0.031;
      cue(noise, at, 0.065, 0.16, 8400, 1350);
      cue(null, at, 0.08, 0.045, 2400 + 137 * i, 1530);
    }
  } else if (type === "seat round") {
    cue(noise, 0, 0.074, 0.38, 7800, 680);
    cue(null, 0, 0.073, 0.105, 1650 + 45 * g.p.ammo, 780);
    cue(noise, 0.051, 0.067, 0.18, 3600, 380);
  } else if (type === "lock cylinder") {
    cue(noise, 0, 0.13, 0.5, 7200, 300);
    cue(null, 0, 0.1, 0.24, 450, 104);
  } else if (type === "load") {
    for (const t of [
      0, 0.061, 0.28, 0.315, 0.37, 0.45, 0.68, 0.735, 0.824, 1.095, 1.134,
    ]) {
      const snap = t === 0 || t === 1.095;
      cue(noise, t, snap ? 0.19 : 0.076, snap ? 0.48 : 0.23, 8700, 520);
      cue(
        null,
        t,
        snap ? 0.1 : 0.065,
        snap ? 0.19 : 0.065,
        snap ? 540 : 1720 + Math.random() * 1300,
        snap ? 138 : 1350,
      );
    }
  } else return false;
  return true;
}
