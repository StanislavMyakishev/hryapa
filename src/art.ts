import { capGeometry, frost } from "./winter";
import { mount } from "./rig";
import { breadth, skull, grit, surface, grade } from "./retro";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { barn as shed, width, depth } from "./yard";
export const group = (parent: T.Object3D, x = 0, y = 0, z = 0) => {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};
export const V = T.Vector3;
let seed = 837;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const mat = grade(
  new T.MeshStandardMaterial({
    map: grit(),
    flatShading: true,
    vertexColors: true,
    roughness: 0.78,
    side: T.DoubleSide,
  }),
);
const ball = new T.SphereGeometry(1, 9, 7),
  cube = new T.BoxGeometry(),
  tube = new T.CylinderGeometry(1, 1, 1, 12),
  cone = new T.ConeGeometry(1, 1, 12);
function shape(
  g: T.Object3D,
  geo: T.BufferGeometry,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  m.userData.c = c;
  g.add(m);
  return m;
}
export const orb = (
  g: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h = w,
  d = w,
) => shape(g, ball, c, x, y, z, w, h, d);
export const box = (
  g: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) => shape(g, cube, c, x, y, z, w, h, d);
const cyl = (
  g: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d = w,
) => shape(g, tube, c, x, y, z, w, h, d);
const tip = (
  g: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d = w,
) => shape(g, cone, c, x, y, z, w, h, d);
function ring(
  g: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  r: number,
  t: number,
) {
  return shape(g, new T.TorusGeometry(r, t, 8, 36), c, x, y, z, 1, 1, 1);
}
export function bake(g: T.Group) {
  const arr: T.BufferGeometry[] = [];
  g.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.updateWorldMatrix(true, false);
      const geo = o.geometry
        .clone()
        .applyMatrix4(
          new T.Matrix4().copy(g.matrixWorld).invert().multiply(o.matrixWorld),
        );
      const color = new T.Color(o.userData.c),
        n = geo.attributes.position.count,
        raw = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) color.toArray(raw, i * 3);
      geo.setAttribute("color", new T.BufferAttribute(raw, 3));
      arr.push(geo);
    }
  });
  g.clear();
  const mesh = new T.Mesh(mergeGeometries(arr), mat);
  g.add(mesh);
  return mesh;
}
const ink = 0x221422,
  pink = 0xf38e78,
  brown = 0x59252b,
  ivory = 0xffefbc;
export function pig(parent: T.Object3D, i: number) {
  const root = group(parent),
    pivot = group(root, 0, 3.37),
    head = group(pivot),
    skin = [0xd68d7b, 0xd29680, 0xe29b81][i],
    hair = i === 0 ? 0x2a1816 : 0x86391b;
  const rig = mount(pivot, i),
    mesh = skull(i);
  head.scale.set(0.68, 0.76, 0.61);
  head.add(mesh);
  const features = group(head),
    tilt = [0.14, -0.07, -0.19][i];
  for (const side of [-1, 1]) {
    const ear = group(features, side * 2.14, 1.87, 0.69);
    ear.rotation.z = -side * 0.84;
    tip(ear, skin, 0, 0, 0, 0.77, 2.05, 0.41);
    tip(ear, 0x9b443d, 0, 0.04, 0.18, 0.54, 1.44, 0.35);
    if (i !== 1) {
      for (let j = 0; j < 125; j++) {
        const u = rnd(),
          a = 0.07 + u * (i ? 2.16 : 1.55),
          d = 0.13 + rnd() * 1.66,
          r = Math.sqrt(9.7 - d * d);
        const strand = group(
          features,
          side * (breadth(Math.cos(a), i) * Math.sqrt(1 - (d * d) / 10) + 0.11),
          2.68 * Math.cos(a) + 0.1,
          d,
        );
        // Tuck the hair under the inclined fur brim.
        strand.position.y = Math.min(
          strand.position.y,
          1.73 + strand.position.x * Math.tan(tilt),
        );
        strand.rotation.z = side * (1.15 - a * 0.74);
        const tint = j % 4 ? hair : i ? 0xb06238 : 0x442f25;
        tip(
          strand,
          tint,
          0,
          0,
          0,
          0.104 + rnd() * 0.16,
          0.67 + rnd() * 0.56,
          0.23,
        ).rotation.z = 3;
        if (i) ring(strand, tint, 0.08, -0.24, 0.14, 0.164, 0.061);
      }
    }
  }
  if (i === 0) ring(features, 0xf4eee2, 0, 0.425, 3.588, 0.16, 0.029);
  const side = i === 0 ? -1 : 1,
    cap = group(head, 0, i === 1 ? -0.22 : 0.02, 0);
  cap.rotation.z = tilt;
  shape(cap, capGeometry(side), 0xc20c18, 0, 0, 0, 1, 1, 1);
  const fur = 0xfff8ec;
  cyl(cap, fur, 0, 2.21, 0, 2.34, 0.49, 2.33);
  for (let n = 0; n < 28; n++) {
    const a = (2 * Math.PI * n) / 28;
    orb(
      cap,
      n % 3 ? fur : 0xe9e6df,
      2.18 * Math.cos(a),
      2.21 + 0.047 * Math.sin(5 * a),
      2.18 * Math.sin(a),
      0.345,
      0.327,
      0.35,
    );
  }
  orb(cap, fur, side * 2.42, 2.94, 0.5, 0.5, 0.51, 0.51);
  bake(cap);
  bake(features);
  const rear = group(pivot, 0, -0.25, -4.18);
  for (let k = 0; k < 6; k++)
    ring(
      rear,
      k % 2 ? 0x912a26 : 0xb54139,
      0,
      0,
      -k * 0.148,
      0.59 - 0.034 * k,
      0.129,
    );
  orb(rear, 0x270808, 0, 0, -0.77, 0.41, 0.42, 0.11);
  bake(rear);
  const wound = group(head, 0, -1.13, 3.2);
  for (let j = 0; j < 28; j++) {
    const a = j * 0.2244;
    orb(
      wound,
      j % 3 ? 0x7d0705 : 0xdf4841,
      0.69 * Math.cos(a),
      0.89 * Math.sin(a),
      rnd() * 0.18,
      0.09 + rnd() * 0.13,
      0.14,
      0.12,
    );
  }
  bake(wound);
  return { root, pivot, head, mesh, rig, rear, wound, cap, tilt };
}
export function farm(scene: T.Scene) {
  const g = group(scene),
    cover = group(scene);
  const sky = new T.Mesh(
    new T.SphereGeometry(120, 32, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}",
      fragmentShader: `varying vec3 v;
 void main(){vec3 n=normalize(v);float h=max(0.,n.y);
 vec2 p=n.xz/(h+.12);float f=0.;
 for(int j=0;j<5;j++){f+=sin(p.x+sin(p.y*1.5))*cos(p.y+sin(p.x*.8))/float(j+1);p=mat2(1.7,-1.1,1.1,1.7)*p;}
 vec3 c=mix(vec3(.72,.79,.84),vec3(.17,.24,.34),smoothstep(.0,.8,h))+f*.052;
 c+=vec3(.32,.27,.19)*exp(-distance(n,normalize(vec3(-.51,.32,-1.)))*5.);
 gl_FragColor=vec4(c,1.);}`,
    }),
  );
  // Direction only. Camera translation must never clip the sky at the fence.
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);
  scene.fog = new T.FogExp2(0xb6c4d2, 0.017);
  const loader = new T.TextureLoader();
  const tex = loader.load(
    new URL("./assets/textures/mud.jpg", import.meta.url).href,
  );
  const boards = loader.load(
    new URL("./assets/textures/planks.jpg", import.meta.url).href,
  );
  for (const image of [tex, boards]) {
    image.colorSpace = T.SRGBColorSpace;
    image.wrapS = image.wrapT = T.RepeatWrapping;
    image.anisotropy = 4;
  }
  tex.repeat.set(28, 28);
  boards.repeat.set(3, 1);
  const terrain = new T.PlaneGeometry(150, 150, 240, 240);
  const coords = terrain.attributes.position,
    tones = [];
  for (let n = 0; n < coords.count; n++) {
    const x = coords.getX(n),
      z = -coords.getY(n);
    const track = Math.abs(x - 17 + 0.42 * z + 1.4 * Math.sin(z * 0.26));
    const path =
      Math.abs(track - 1.24) < 0.43 ||
      Math.abs(Math.abs(z + 2 * Math.cos(x * 0.17)) - 1.3) < 0.45;
    const moss = Math.min(
      1,
      Math.max(
        0,
        0.26 +
          0.36 * Math.sin(x * 0.52 + z * 0.13) +
          0.29 * Math.sin(z * 0.66) +
          0.2 * rnd(),
      ),
    );
    const dirt = path ? 0.46 : 0.84 + rnd() * 0.23;
    tones.push(
      dirt * (1 - moss * 0.54),
      dirt * (1 - moss * 0.19),
      dirt * (1 - moss * 0.65),
    );
  }
  terrain.setAttribute("color", new T.Float32BufferAttribute(tones, 3));
  const ground = new T.Mesh(
    terrain,
    grade(
      new T.MeshStandardMaterial({
        map: tex,
        vertexColors: true,
        bumpMap: tex,
        bumpScale: 0.21,
        roughness: 0.72,
      }),
    ),
  );
  frost(ground.material);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  for (let j = 0; j < 4; j++) {
    const fence = group(j === 2 ? cover : g);
    fence.rotation.y = (j * Math.PI) / 2;
    const length = j % 2 ? depth : width,
      off = j % 2 ? width : depth;
    for (let x = -length; x <= length; x += 2)
      box(fence, 0x553229, x, 0.87, -off, 0.23, 1.74, 0.23);
    box(fence, 0xe0edf6, 0, 1.385, -off, length * 2, 0.081, 0.17);
    for (const y of [0.5, 1.24])
      box(fence, 0x87513a, 0, y, -off, length * 2, 0.22, 0.11);
  }
  for (let i = 0; i < 100; i++) {
    const a = i * 0.063,
      r = 58 + rnd() * 17,
      x = r * Math.sin(a),
      z = r * Math.cos(a);
    if (i % 4 === 0) orb(g, 0x374136, x, 0, z, 12, 4 + rnd() * 6, 9);
    cyl(g, brown, x, 2, z, 0.36, 5);
    tip(g, 0xb7ccd9, x, 8.29, z, 1.04, 3.36);
    for (let j = 0; j < 3; j++)
      tip(g, 0x283430, x, 3 + j * 1.86, z, 2.95 - j * 0.46, 6);
  }
  const tracks = group(g);
  for (let j = 0; j < 320; j++) {
    const z = rnd() * 60 - 30,
      x = 17 - 0.42 * z + 1.4 * Math.sin(z * 0.26) + (j % 2 ? 1 : -1) * 1.24;
    box(tracks, 0x362b20, x, 0.009, z, 0.39, 0.01, 0.063).rotation.y =
      j % 2 ? -0.4 : 0.4;
  }
  for (let j = 0; j < 240; j++) {
    const x = rnd() * 74 - 37,
      z = rnd() * 62 - 31;
    for (const d of [-1, 1])
      orb(g, 0x3f3324, x + 0.072 * d, 0.008, z, 0.062, 0.012, 0.12);
  }
  for (let j = 0; j < 1600; j++) {
    const x = rnd() * 72 - 36,
      z = rnd() * 62 - 31;
    if (Math.abs(x) < 10 && rnd() < 0.7) continue;
    tip(
      g,
      j % 3 ? 0x6b693b : 0x393e25,
      x,
      0.13,
      z,
      0.045,
      0.08 + rnd() * 0.39,
    ).rotation.z = rnd() - 0.5;
  }
  for (let n = 0; n < 27; n++) {
    const x = n * 3 - 40;
    cyl(g, 0x302c22, x, 2, -36, 0.22, 6);
    for (let k = 0; k < 14; k++)
      tip(
        g,
        k % 2 ? 0x2a3526 : 0x303821,
        x + rnd() * 3,
        2 + rnd() * 5,
        -36 + rnd() * 5,
        0.77 + rnd() * 1.7,
        2 + rnd() * 3,
      );
  }
  const barn = group(scene, shed.x, 0, shed.z);
  barn.rotation.y = shed.yaw;
  barn.scale.set(shed.w / 5.5, shed.eave / 6, shed.h / 4.5);
  const lumber = group(barn);
  box(lumber, 0xab8063, 0, 3, 0, 11, 6, 9);
  for (const d of [-1, 1]) {
    for (let j = 0; j < 21; j++)
      box(barn, 0x35281d, d * 5.52, 3, j * 0.44 - 4.4, 0.05, 6, 0.037);
    for (let j = 0; j < 4; j++) {
      const z = j * 2.15 - 3.28;
      box(barn, 0x161b1b, d * 5.56, 4.14, z, 0.09, 1.3, 1.39);
      box(barn, 0xb49f80, d * 5.63, 4.14, z, 0.1, 0.07, 1.42);
      box(barn, 0xb49f80, d * 5.63, 4.14, z, 0.1, 1.32, 0.08);
    }
    for (let j = 0; j < 31; j++)
      box(
        barn,
        0x4d4c46,
        d * 3,
        7.48,
        j * 0.32 - 4.8,
        7,
        0.065,
        0.044,
      ).rotation.z = -d * 0.46;
    box(barn, 0x302a20, d * 5.56, 0.26, 0, 0.2, 0.52, 9.12);
    box(lumber, 0x835038, 1.34 * d, 2.25, 4.72, 2.65, 4.5, 0.1);
    box(barn, 0x26211b, d * 0.19, 2.1, 4.91, 0.145, 0.42, 0.13);
  }
  box(barn, 0x241d19, 0, 6.27, 4.6, 1.62, 1.55, 0.17);
  for (let j = -3; j <= 3; j++)
    box(barn, 0x745d48, 0, 6.27 + j * 0.19, 4.72, 1.6, 0.09, 0.16);
  const wood = bake(lumber);
  wood.material = new T.MeshStandardMaterial({
    map: boards,
    vertexColors: true,
    bumpMap: boards,
    bumpScale: 0.1,
  });
  const shade = new T.Mesh(
    new T.PlaneGeometry(15.8, 13.3),
    new T.MeshBasicMaterial({
      color: 0x160f08,
      transparent: true,
      opacity: 0.48,
    }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.rotation.z = shed.yaw;
  shade.position.set(shed.x + 0.45, 0.015, shed.z - 0.5);
  scene.add(shade);

  for (let j = -5; j <= 5; j++) box(barn, 0x312c26, j, 3, 4.55, 0.09, 6, 0.1);
  box(barn, 0x48212a, 0, 2.3, 4.62, 5.6, 4.6, 0.2);
  for (let s of [-1, 1]) {
    box(barn, 0xdbe8ed, s * 3, 7.53, 0, 7.1, 0.19, 10.12).rotation.z =
      -s * 0.46;
    box(barn, 0x303636, s * 3, 7.23, 0, 7, 0.45, 10).rotation.z = -s * 0.46;
    box(barn, ivory, 0, 2.31, 4.77, 0.23, 7, 0.18).rotation.z = s * 0.87;
    box(barn, ivory, s * 2.83, 2.4, 4.79, 0.26, 4.8, 0.18);
  }
  box(barn, ivory, 0, 4.78, 4.78, 6, 0.25, 0.18);
  for (let j = 0; j < 9; j++)
    box(barn, 0x584536, 0, 6 + j * 0.29, 0, 10.8 - j * 1.15, 0.33, 9);
  const tower = group(g, -18, 0, -36);
  for (const s of [-1, 1])
    box(tower, brown, s * 1.18, 5, 0, 0.32, 10, 0.4).rotation.z = s * 0.122;
  for (let j = 0; j < 4; j++)
    box(tower, brown, 0, 2 * j, 0, 3.6 - j * 0.45, 0.18, 0.3);
  const rotor = group(scene, -18, 9, -35.5);
  for (let n = 0; n < 12; n++) {
    const blade = group(rotor);
    blade.rotation.z = (n * Math.PI) / 6;
    box(blade, 0x322d27, 0, 2, 0, 0.14, 4, 0.2);
    box(blade, n % 2 ? 0x782d2a : 0x44333b, 0, 3.43, 0, 1.09, 1.76, 0.2);
  }
  cyl(g, 0x746e60, 43, 5, 0, 3, 10);
  tip(g, ink, 43, 11, 0, 3.5, 2);
  for (let j = 1; j < 10; j++) cyl(g, 0x47483e, 43, j, 0, 3.08, 0.067);
  for (let j = 0; j < 120; j++)
    box(
      barn,
      j % 2 ? 0x665748 : 0x382e22,
      rnd() * 10 - 5,
      rnd() * 5 + 1,
      4.52,
      0.045,
      rnd() * 2,
      0.044,
    );
  barn.remove(lumber);
  bake(barn);
  barn.add(lumber);
  bake(g);
  bake(rotor);
  bake(cover);
  scene.add(new T.HemisphereLight(0xe3e6ee, 0x857663, 1.64));
  const sun = new T.DirectionalLight(0xfff0d7, 1.92);
  sun.position.set(-12, 16, 9);
  scene.add(sun);
  const rim = new T.DirectionalLight(0xffefde, 1.35);
  rim.position.set(6, 7, -12);
  scene.add(rim);
  return { rotor, cover, terrain };
}
export function revolver(cam: T.Camera) {
  const arm = group(cam),
    g = group(arm);
  const steel = 0x282725,
    light = 0x655f59;
  orb(g, 0xce7357, 0.025, -0.18, 0.19, 0.09, 0.115, 0.26).rotation.x = 0.48;
  box(g, 0x622c22, 0, -0.095, 0.045, 0.083, 0.19, 0.088).rotation.x = -0.37;
  box(g, steel, 0, 0.007, -0.14, 0.083, 0.087, 0.43);
  box(g, light, 0, 0.056, -0.12, 0.05, 0.01, 0.39);
  box(g, 0xff5023, 0, 0.072, -0.317, 0.014, 0.026, 0.032);
  const cylinder = group(arm, 0, -0.013, 0);
  for (let i = 0; i < 3; i++)
    cyl(
      cylinder,
      i === 1 ? light : steel,
      0,
      0,
      -0.106 + i * 0.073,
      0.08,
      i === 1 ? 0.118 : 0.041,
    ).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++)
    cyl(
      cylinder,
      0xffbc47,
      0.05 * Math.cos(i * 1.047),
      0 + 0.05 * Math.sin(i * 1.047),
      0.065,
      0.016,
      0.017,
    ).rotation.x = Math.PI / 2;
  box(g, steel, 0, 0.065, 0.044, 0.032, 0.057, 0.058).rotation.x = 0.5;
  for (let j = 0; j < 3; j++)
    orb(g, pink, -0.02, -0.082 - j * 0.032, 0.046, 0.069, 0.024, 0.056);
  for (let j = 0; j < 6; j++)
    cyl(
      cylinder,
      0x19181a,
      0.073 * Math.cos(j * 1.047),
      0 + 0.073 * Math.sin(j * 1.047),
      -0.032,
      0.016,
      0.045,
    ).rotation.x = Math.PI / 2;
  for (let j = 0; j < 58; j++)
    orb(
      g,
      0x740904,
      rnd() * 0.104 - 0.05,
      -0.08 - rnd() * 0.14,
      0.12 + rnd() * 0.035,
      0.001 + rnd() * 0.005,
    );
  const gun = bake(g);
  gun.material = mat.clone();
  gun.material.metalness = 0.45;
  gun.material.roughness = 0.38;
  bake(cylinder).material = gun.material;
  return { arm, cylinder };
}
