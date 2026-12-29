import * as T from "three";
export const dropTopTone = 1.48;
// An asymmetric stepped droplet with baked four-tone shading.
// All sizes and both liquids share one instanced geometry.
export function pixelDrop() {
  const g = new T.BufferGeometry(),
    positions: number[] = [],
    colors: number[] = [];
  const layers = [
    [-1, 0.44, 0.38, -0.16],
    [-0.68, 0.74, 0.71, -0.1],
    [-0.28, 1, 0.95, 0],
    [0.4, 0.74, 0.69, 0.1],
    [0.78, 0.44, 0.41, 0.13],
  ];
  for (let i = 0; i < layers.length; i++) {
    const [bottom, w, d, x] = layers[i],
      top = layers[i + 1]?.[0] ?? 1;
    const box = new T.BoxGeometry(w * 2, top - bottom, d * 2)
      .translate(x, (top + bottom) / 2, 0)
      .toNonIndexed();
    const { position, normal } = box.attributes;
    for (let j = 0; j < position.count; j++) {
      positions.push(position.getX(j), position.getY(j), position.getZ(j));
      const tone =
        normal.getY(j) > 0
          ? dropTopTone
          : normal.getY(j) < 0
            ? 0.39
            : normal.getX(j)
              ? 0.69
              : 1;
      colors.push(tone, tone, tone);
    }
  }
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  return g;
}
export function splodge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  step: number,
) {
  ctx.fillStyle = color;
  const n = Math.max(1, Math.round(r / step));
  x = Math.round(x / step) * step;
  y = Math.round(y / step) * step;
  for (let j = -n; j <= n; j++) {
    const span = Math.max(
      1,
      Math.round(
        Math.sqrt(n * n - j * j) * (0.91 + 0.14 * Math.sin(x + j * 4)),
      ),
    );
    ctx.fillRect(x - span * step, y + j * step, 2 * span * step, step);
  }
  ctx.fillRect(
    x,
    y,
    Math.ceil(n * 0.26) * step,
    Math.ceil(n * (1 + Math.random() * 2)) * step,
  );
}
