// Dimensions in the workbench plane. The camera looks along local -Z.
export const bench = { x: -0.31, y: 1.09, z: -4.55, fov: 34 };
export const eye = 0.5 / Math.tan((bench.fov * Math.PI) / 360);
export type Point = { x: number; y: number };
export const center = { x: -0.216, y: 0.006 };
export const deck = 0.17;
export const studX = 0.186,
  studY = 0.146;
export const armX = 0.106;
export const pivotY = 0.087;
export const tray = { x: 0.357, y: 0.056 };
export const springWell = { x: 0.188, y: -0.281 };
export const lockWell = { x: 0.351, y: -0.281 };
export const scrap = { x: 0.522, y: -0.278 };
export const spare = { x: -0.232, y: -0.348 };
export const clampHandle = { x: 0.079, y: -0.131 };

// Aim and render use the same projection, including the raised parts.
export const depthScale = (z: number) => 1 - z / eye;
export const project = (p: Point, z: number) => ({
  x: p.x / depthScale(z),
  y: p.y / depthScale(z),
});
export const cap = project(center, 0.28);
export const bridge = project({ x: center.x, y: center.y + pivotY }, 0.258);
export const retainer = project({ x: center.x + armX, y: center.y }, 0.221);
export const port = project({ x: center.x + armX, y: center.y }, 0.296);
export const handle = project(clampHandle, 0.289);
export const coverBolts = [
  [-1, 1],
  [1, -1],
  [1, 1],
  [-1, -1],
].map(([i, j]) =>
  project({ x: center.x + studX * i, y: center.y + studY * j }, 0.29),
);
export const rockerBolts = [-1, 1].map((side) =>
  project({ x: center.x + side * armX, y: center.y + pivotY }, 0.268),
);
export const turnGrip = { x: cap.x, y: -0.196 };
export const returnGrip = { x: cap.x, y: 0.196 };
export const seal = { x: -0.236, y: -0.354 };
export const workSeat = Array.from({ length: 16 }, (_, i) => {
  const a = (i * Math.PI) / 8;
  return { x: port.x + 0.099 * Math.cos(a), y: port.y + 0.099 * Math.sin(a) };
});
