export const clamp = (value: number, low = 0, high = 1) =>
  Math.max(low, Math.min(high, value));

export const wrapAngle = (radians: number) =>
  Math.atan2(Math.sin(radians), Math.cos(radians));

export function smoothStep(value: number) {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}
