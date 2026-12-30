// The same division model drives the shader and the inverse HUD projection.
export const lensScale = 0.737;
export const lensCurve = 0.19;

export function projectLens(
  point: { x: number; y: number },
  aspect: number,
  cx: number,
  cy: number,
) {
  const x = point.x - cx * lensScale,
    y = point.y - cy * lensScale;
  const ratio = Math.max(0.5, Math.min(0.75, 1 / aspect));
  const r2 = x * x + (y * ratio) ** 2;
  const k =
    0.5 * (lensScale + Math.sqrt(lensScale * lensScale + 4 * lensCurve * r2));
  point.x = cx + x / k;
  point.y = cy + y / k;
}
