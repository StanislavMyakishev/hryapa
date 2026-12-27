import * as T from "three";
import { pigment } from "./assets/textures/skin";
// Keep the original Winter raster and the same colour grade in both editions.
export const profile = { height: 414, maxWidth: 960, levels: 32 };
const classic = { height: 1080, maxWidth: 1920 };
const touch = { height: 640, maxWidth: 1280 };

// Average half a second at a time. One long frame (e.g. compiling a shader)
// shouldn't lower the resolution for the rest of the fight.
export class Resolution {
  private level = 10;
  private frames = 0;
  private elapsed = 0;
  private stable = 0;

  sample(dt: number, menu: boolean) {
    this.elapsed += dt;
    this.frames++;
    if (menu || this.elapsed >= 0.5) {
      const mean = this.elapsed / this.frames;
      if (menu) this.level = 10;
      else if (mean > 0.04) this.level = Math.max(7, this.level - 1);
      this.stable = !menu && mean < 0.035 ? this.stable + 1 : 0;
      if (this.stable === 4) {
        this.level = Math.min(10, this.level + 1);
        this.stable = 0;
      }
      this.elapsed = this.frames = 0;
    }
    return this.level / 10;
  }
}

export function rasterSize(
  w: number,
  h: number,
  dpr: number,
  scale: number,
  winter: boolean,
  mobile: boolean,
  software = false,
) {
  const limit = winter || software ? profile : mobile ? touch : classic;
  const ratio = Math.min(limit.height / h, limit.maxWidth / w, dpr) * scale;
  return {
    width: Math.max(1, Math.round(w * ratio)),
    height: Math.max(1, Math.round(h * ratio)),
  };
}

export function raster(
  renderer: T.WebGLRenderer,
  w: number,
  h: number,
  scale: number,
  winter: boolean,
  mobile: boolean,
  software: boolean,
) {
  const { width, height } = rasterSize(
    w,
    h,
    devicePixelRatio,
    scale,
    winter,
    mobile,
    software,
  );
  if (
    renderer.domElement.width !== width ||
    renderer.domElement.height !== height
  )
    renderer.setSize(width, height, false);
}
export function surface(map: T.Texture) {
  map.magFilter = T.NearestFilter;
  map.minFilter = T.NearestMipmapLinearFilter;
  map.anisotropy = 1;
  return map;
}
export function grit() {
  const arr = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < arr.length; i += 4) {
    const n = 191 + Math.floor(Math.random() * 65);
    arr.set([n, n, n, 255], i);
  }
  const tex = surface(new T.DataTexture(arr, 64, 64));
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}
export function grade(mat: T.MeshStandardMaterial) {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <colorspace_fragment>",
      `#include <colorspace_fragment>
 float dither=fract(dot(mod(floor(gl_FragCoord.xy),2.),vec2(.5,.75)));
 vec3 rgb=gl_FragColor.rgb;
 rgb=mix(vec3(dot(rgb,vec3(.3,.59,.11))),rgb,.91);
 gl_FragColor.rgb=floor(clamp((rgb-.44)*1.12+.44,0.,1.)*${profile.levels}.+dither)/${profile.levels}.;`,
    );
  };
  return mat;
}
// The front and rear share a closed mesh. Sculpt the eye sockets, nose,
// cheeks and throat in object space. Jaw and eyelids use separate morphs.
// Vertical rib stations from the belly crease up to the crown.
// Widths are half-breadths in world space. Keep the three profiles distinct.
const ribs = [
  [-1, 0, 0, 0],
  [-0.91, 1.46, 1.38, 1.06],
  [-0.72, 2.7, 2.48, 2.37],
  [-0.53, 3.14, 3.32, 3.21],
  [-0.31, 3.34, 3.45, 3.46],
  [-0.16, 3.27, 3.33, 3.35],
  [0.04, 3.2, 3.22, 3.06],
  [0.32, 2.64, 2.72, 2.46],
  [0.55, 2.33, 2.31, 2.13],
  [0.78, 1.98, 2.05, 1.86],
  [0.93, 1.3, 1.48, 1.08],
  [1, 0, 0, 0],
];
export function breadth(y: number, id: number) {
  const n = ribs.findIndex((r) => r[0] >= y);
  if (n <= 0) return 0;
  const a = ribs[n - 1],
    b = ribs[n],
    t = (y - a[0]) / (b[0] - a[0]);
  return a[id + 1] * (1 - t) + b[id + 1] * t;
}
// Use the very same vertices, normals and morph targets at both distances.
// Wounds stay attached to their original triangle when the detail changes.
function skullIndex(step: number) {
  const tris = [];
  const row = 193 * step;
  for (let j = step; j <= 96; j += step)
    for (let k = step; k <= 192; k += step) {
      const i = j * 193 + k;
      tris.push(i - row - step, i - row, i, i - row - step, i, i - step);
    }
  return new T.Uint16BufferAttribute(tris, 1);
}
const full = skullIndex(1);
let distant: T.BufferAttribute | undefined;
export function headDetail(geo: T.BufferGeometry, distanceSquared: number) {
  // Keep the entire firing range detailed. Leave a gap between thresholds
  // so walking back and forth at the boundary doesn't flicker.
  if (distanceSquared > 19 ** 2) geo.setIndex((distant ??= skullIndex(2)));
  else if (distanceSquared < 17 ** 2) geo.setIndex(full);
}
export function skull(id: number) {
  const geo = new T.BufferGeometry(),
    v: number[] = [],
    colors: number[] = [],
    blink: number[] = [],
    jaw: number[] = [],
    puff: number[] = [];
  const color = new T.Color();
  for (let j = 0; j <= 96; j++)
    for (let k = 0; k <= 192; k++) {
      const a =
          k <= 128
            ? (k / 128 - 0.5) * Math.PI
            : (0.5 + (k - 128) / 64) * Math.PI,
        b = (j / 96 - 0.5) * Math.PI;
      const x = Math.sin(a) * Math.cos(b),
        y = Math.sin(b),
        z = Math.cos(a) * Math.cos(b);
      const u = Math.abs(x);
      const gauss = (cx: number, cy: number, sx: number, sy: number) =>
        Math.exp(-(((u - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));
      const radius = Math.hypot(
        x / 0.226,
        (y + (id === 1 ? 0.44 : 0.34)) / 0.323,
      );
      const mouth = z > 0 ? Math.max(0, 1 - radius ** 3) : 0;
      const eye = gauss(0.296, id === 1 ? 0.326 : 0.36, 0.196, 0.083);
      const cheek = gauss(0.46, -0.13, 0.31, 0.36);
      const lateral = Math.sin(a),
        weight = Math.abs(lateral) ** 2;
      const X =
          lateral *
          breadth(y, id) *
          (1 + 0.065 * Math.abs(Math.cos(a)) * weight),
        Y =
          y * (y > 0 ? 2.74 : 2.26) -
          0.12 * weight * Math.max(0, -y) +
          0.07 * x,
        Z =
          z * (z < 0 ? 3.96 : 3.12) +
          Math.max(z, 0) *
            (0.33 * cheek +
              0.48 * gauss(0, 0.204, 0.126, 0.159) +
              0.17 * gauss(0, 0.31, 0.067, 0.228) -
              0.13 * eye +
              0.105 * Math.exp(-(((radius - 1) * 10) ** 2)) -
              mouth * 1.11);
      v.push(X, Y, Z);
      blink.push(
        X,
        Y - (y - (id === 1 ? 0.326 : 0.36)) * 3 * eye * Math.max(0, z),
        Z,
      );
      jaw.push(
        X,
        Y +
          (z > 0
            ? 0.59 * Math.exp(-((x / 0.29) ** 2 + ((y + 0.59) / 0.32) ** 2))
            : 0),
        Z,
      );
      puff.push(X + x * cheek * 0.26, Y, Z + Math.max(0, z) * cheek * 0.31);
      const n = (id * 129 * 97 + j * 129 + Math.min(k, 128)) * 3;
      if (k <= 128)
        color.setRGB(
          pigment.charCodeAt(n) / 255,
          pigment.charCodeAt(n + 1) / 255,
          pigment.charCodeAt(n + 2) / 255,
          T.SRGBColorSpace,
        );
      else
        color.setHex(
          id !== 1 && y > 0.09 ? (id ? 0x603322 : 0x281e17) : 0xb2745e,
        );
      color
        .multiplyScalar(0.94 + Math.random() * 0.1)
        .toArray(colors, colors.length);
    }
  geo.setIndex(full);
  geo.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.morphAttributes.position = [blink, jaw, puff].map(
    (a) => new T.Float32BufferAttribute(a, 3),
  );
  geo.computeVertexNormals();
  return new T.Mesh(
    geo,
    grade(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 })),
  );
}
