// Heights are fractions of the base-to-rim distance. Radii and bends are
// in world units. The inner channel always clears the pouring stream.
type Section = [height: number, radius: number, bend?: number];
// Each rim keeps the same opening so the nozzle and the pastry foot fit.
const profiles: Section[][] = [
  // Tumbler
  [
    [0, 0.59],
    [1, 0.59],
  ],
  // Hourglass
  [
    [0, 0.59],
    [0.15, 0.62],
    [0.43, 0.32],
    [0.84, 0.63],
    [1, 0.59],
  ],
  // Tulip
  [
    [0, 0.59],
    [0.1, 0.4],
    [0.23, 0.32],
    [0.52, 0.65],
    [0.88, 0.5],
    [1, 0.59],
  ],
  // Serpentine
  [
    [0, 0.59],
    [0.26, 0.44, 0.17],
    [0.5, 0.55],
    [0.76, 0.35, -0.18],
    [1, 0.59],
  ],
  // Pear
  [
    [0, 0.59],
    [0.24, 0.69],
    [0.43, 0.61],
    [0.77, 0.27],
    [0.92, 0.32],
    [1, 0.59],
  ],
  // Double twist
  [
    [0, 0.59],
    [0.14, 0.53, -0.08],
    [0.32, 0.32, 0.12],
    [0.52, 0.62],
    [0.71, 0.3, -0.13],
    [0.9, 0.5, 0.08],
    [1, 0.59],
  ],
  // Champagne coupe
  [
    [0, 0.59],
    [0.1, 0.31],
    [0.28, 0.24],
    [0.48, 0.28],
    [0.72, 0.67],
    [0.9, 0.68],
    [1, 0.59],
  ],
  // Asymmetric pitcher
  [
    [0, 0.59],
    [0.24, 0.35, -0.18],
    [0.54, 0.55, 0.18],
    [0.77, 0.36, 0.15],
    [1, 0.59],
  ],
  // Lantern
  [
    [0, 0.59],
    [0.12, 0.39],
    [0.27, 0.53],
    [0.5, 0.68],
    [0.73, 0.53],
    [0.88, 0.39],
    [1, 0.59],
  ],
  // Fluted decanter
  [
    [0, 0.59],
    [0.17, 0.65],
    [0.38, 0.35],
    [0.5, 0.43],
    [0.69, 0.25],
    [0.84, 0.26],
    [1, 0.59],
  ],
  // Helix
  [
    [0, 0.59],
    [0.16, 0.41, 0.19],
    [0.42, 0.37, -0.21],
    [0.64, 0.42, 0.18],
    [0.84, 0.35, -0.15],
    [1, 0.59],
  ],
];

// Monotone cubic interpolation rounds shoulders without overshooting a neck.
function slope(shape: Section[], i: number, axis: 1 | 2) {
  if (i === 0 || i === shape.length - 1) return 0;
  const a = shape[i - 1],
    b = shape[i],
    c = shape[i + 1];
  const l = ((b[axis] ?? 0) - (a[axis] ?? 0)) / (b[0] - a[0]);
  const r = ((c[axis] ?? 0) - (b[axis] ?? 0)) / (c[0] - b[0]);
  return l * r <= 0 ? 0 : (2 * l * r) / (l + r);
}

export function section(profile: number, height: number) {
  const shape = profiles[profile];
  let i = 1;
  while (i < shape.length - 1 && height > shape[i][0]) i++;
  const a = shape[i - 1],
    b = shape[i];
  const span = b[0] - a[0];
  const t = (height - a[0]) / span;
  const u = t * t * (3 - 2 * t);
  function sample(axis: 1 | 2) {
    return (
      (a[axis] ?? 0) * (1 - u) +
      (b[axis] ?? 0) * u +
      span *
        t *
        (1 - t) *
        ((1 - t) * slope(shape, i - 1, axis) - t * slope(shape, i, axis))
    );
  }
  return { radius: sample(1), center: sample(2) };
}

// Integrate the cross sections once. The same volume of cream rises faster
// at a waist, including the last drops that fall after release.
const slices = 128;
const volumes = profiles.map((_, profile) => {
  const table = new Float64Array(slices + 1);
  for (let i = 1; i <= slices; i++) {
    const { radius } = section(profile, (i - 0.5) / slices);
    table[i] = table[i - 1] + ((radius - 0.025) / 0.565) ** 2 / slices;
  }
  return table;
});

export function heightForVolume(profile: number, volume: number) {
  const table = volumes[profile];
  if (volume >= table[slices]) return 1;
  let lo = 0,
    hi = slices;
  while (hi - lo > 1) {
    const mid = (hi + lo) >> 1;
    if (table[mid] < volume) lo = mid;
    else hi = mid;
  }
  return (lo + (volume - table[lo]) / (table[hi] - table[lo])) / slices;
}

export function glassForOrder(order: number) {
  return order === 0 ? 0 : 1 + ((order - 1) % (profiles.length - 1));
}
