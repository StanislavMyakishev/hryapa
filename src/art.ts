import { terrainVisibility } from "./yard-visibility";
import { grove } from "./classic-grove";
import { meadow, meadowFloor } from "./meadow";
import { barnFinishes, classicFinish } from "./classic-barn";
import { cornField, fairYard } from "./classic-yard";
import { fairLights } from "./fair-light";
import { fairProps } from "./fair-props";
import { capGeometry, frost } from "./winter";
import { mount } from "./rig";
import { breadth, skull, grade } from "./retro";
import * as T from "three";
import { bake, box, cyl, group, orb, ring, shape, tip } from "./shapes";
import { barn as shed, width, depth, local } from "./yard";
import { roadOffset, roadSide } from "./departure";
import { exitFence, roadside } from "./road";
import { farmGate } from "./farm-gate";
let seed = 837;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ink = 0x221422,
  brown = 0x59252b,
  ivory = 0xffefbc;
// These details span only a few pixels. Reuse the lightweight meshes from Hryapa-2.
const curl = new T.TorusGeometry(0.164, 0.061, 5, 12);
const pebble = new T.SphereGeometry(1, 5, 3);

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
    loose = group(head),
    tucked = group(head),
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
          d = 0.13 + rnd() * 1.66;
        const strand = group(
          features,
          side * (breadth(Math.cos(a), i) * Math.sqrt(1 - (d * d) / 10) + 0.11),
          2.68 * Math.cos(a) + 0.1,
          d,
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
        if (i) shape(strand, curl, tint, 0.08, -0.24, 0.14, 1, 1, 1);
        // Only strands above the brim have two poses. Keep the same random
        // colors and curls when switching editions.
        const brim = 1.73 + strand.position.x * Math.tan(tilt);
        if (strand.position.y > brim) {
          loose.add(strand);
          const underCap = strand.clone();
          underCap.position.y = brim;
          tucked.add(underCap);
        }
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
  if (loose.children.length) {
    bake(loose);
    bake(tucked);
  }
  function setWinter(enabled: boolean) {
    cap.visible = tucked.visible = enabled;
    loose.visible = !enabled;
  }
  // Seasonal accessories are attached to the live head separately, and
  // their visibility can still reflect the previous edition during setup.
  function classicPortrait() {
    const portrait = new T.Group();
    const face = mesh.clone();
    const hair = loose.clone();
    hair.visible = true;
    portrait.add(face, features.clone(), hair);
    return { head: portrait, face };
  }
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
  return {
    root,
    pivot,
    head,
    mesh,
    rig,
    rear,
    wound,
    cap,
    tilt,
    setWinter,
    classicPortrait,
  };
}

function mudPlane(mobile: boolean) {
  // Keep the original grid in the yard. South of z=40 the ground stretches
  // towards the horizon, so z=50 on this grid covers the whole ride to z=68.
  const axis = Array.from({ length: 241 }, (_, i) => (i - 120) * 0.625);
  const samples = (min: number, max: number) =>
    new Set(
      axis.filter((v, i) => !mobile || i % 8 === 0 || (v >= min && v <= max)),
    );
  const columns = samples(-width - 2, width + 2);
  const rows = samples(-depth - 2, 50);
  const terrain = new T.PlaneGeometry(
    150,
    150,
    columns.size - 1,
    rows.size - 1,
  );
  const { position, uv } = terrain.attributes;
  const lane = new T.BufferAttribute(new Float32Array(position.count * 2), 2);
  const color = new T.BufferAttribute(new Float32Array(position.count * 3), 3);
  terrain.setAttribute("lane", lane);
  terrain.setAttribute("color", color);
  let n = 0;
  for (const row of axis) {
    const z = row > 40 ? row + (row - 40) * 1.8 : row;
    for (const x of axis) {
      // Advance the seed even for omitted samples so the yard and all
      // subsequent scenery are identical on desktop and mobile.
      const path = Math.abs(Math.abs(z + 2 * Math.cos(x * 0.17)) - 1.3) < 0.45;
      const noise = rnd();
      const dirt = path ? 0.46 : 0.84 + rnd() * 0.23;
      if (!rows.has(row) || !columns.has(x)) continue;
      position.setXY(n, x, -z);
      uv.setXY(n, 0.5 + x / 150, 0.5 - z / 150);
      const q = local({ x, z });
      lane.setXY(n, q.x - roadOffset(q.z), q.z - shed.h);
      const moss = T.MathUtils.clamp(
        0.26 +
          0.36 * Math.sin(x * 0.52 + z * 0.13) +
          0.29 * Math.sin(z * 0.66) +
          0.2 * noise,
        0,
        1,
      );
      color.setXYZ(
        n++,
        dirt * (1 - moss * 0.54),
        dirt * (1 - moss * 0.19),
        dirt * (1 - moss * 0.65),
      );
    }
  }
  return terrain;
}

function indexCount(root: T.Group) {
  let count = 0;
  root.traverse((part) => {
    if (part instanceof T.Mesh) count += part.geometry.index.count;
  });
  return count;
}

// Keep the original merged buffers and triangle order. When the drive is
// behind the camera, draw only the ranges on either side of the roadside.
function bakeLandscape(
  root: T.Group,
  start: number,
  end: number,
  bounds: T.Box3,
  pines?: [number, number, number],
) {
  const mesh: T.Mesh = bake(root);
  const { geometry, material } = mesh;
  const index = geometry.index!;
  const vertex = new T.Vector3();
  for (let i = start; i < end; i++) {
    vertex.fromBufferAttribute(geometry.attributes.position, index.getX(i));
    bounds.expandByPoint(vertex);
  }
  // Three draws the whole buffer with a single material and respects
  // geometry groups with a material array. Both paths use the same shader.
  geometry.addGroup(0, start);
  geometry.addGroup(end, index.count - end);
  const clipped = Array.isArray(material) ? material : [material];
  // Classic uses separate maize rows and a lattice windmill.
  // Keep the original buffers and seeds intact across edition switches.
  const winterGroups = geometry.groups;
  const span = (start: number, end: number, materialIndex = 0) => ({
    start,
    count: end - start,
    materialIndex,
  });
  let classicMats: T.Material[] | undefined;
  const classicGroups =
    pines &&
    [end, start].map((from) => [
      span(0, pines[0], 1),
      span(from, pines[1]),
      span(pines[2], index.count),
    ]);
  return (visible: boolean, classic = false) => {
    if (classic && classicGroups) {
      geometry.groups = classicGroups[Number(visible)];
      mesh.material = classicMats ??= [clipped[0], classicFinish("rails")];
    } else {
      geometry.groups = winterGroups;
      mesh.material = visible ? material : clipped;
    }
  };
}

export function farm(scene: T.Scene, mobile = false) {
  const g = group(scene),
    cover = group(scene),
    snowCover = group(scene),
    snowFence = group(scene);
  const winter = { value: 1 };
  const sky = new T.Mesh(
    new T.SphereGeometry(120, 32, 24),
    new T.ShaderMaterial({
      uniforms: { winter },
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}",
      fragmentShader: `varying vec3 v;
 uniform float winter;
 void main(){vec3 n=normalize(v);float h=max(0.,n.y);
 vec2 p=n.xz/(h+.12);float f=0.;
 for(int j=0;j<5;j++){f+=sin(p.x+sin(p.y*1.5))*cos(p.y+sin(p.x*.8))/float(j+1);p=mat2(1.7,-1.1,1.1,1.7)*p;}
 vec3 horizon=mix(vec3(.74,.725,.67),vec3(.47,.52,.62),winter);
 vec3 zenith=mix(vec3(.21,.26,.29),vec3(.04,.07,.17),winter);
 vec3 c=mix(horizon,zenith,smoothstep(.0,.8,h))+f*.052;
 c+=vec3(.32,.27,.19)*exp(-distance(n,normalize(vec3(-.51,.32,-1.)))*5.);
 gl_FragColor=vec4(c,1.);}`,
    }),
  );
  // Direction only. Camera translation must never clip the sky at the fence.
  sky.frustumCulled = false;
  // At far depth the sky only needs to shade pixels left by opaque meshes.
  sky.renderOrder = 100;
  scene.add(sky);
  const fog = (scene.fog = new T.FogExp2(0xb6c4d2, 0.017));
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
  const terrain = mudPlane(mobile);
  const winterGround = grade(
    new T.MeshStandardMaterial({
      map: tex,
      vertexColors: true,
      bumpMap: tex,
      bumpScale: 0.21,
      roughness: 0.72,
    }),
  );
  frost(winterGround, winter);
  const ground = new T.Mesh<T.PlaneGeometry, T.Material | T.Material[]>(
    terrain,
    winterGround,
  );
  const winterSky = sky.material;
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  exitFence(cover, snowFence);
  for (let j = 0; j < 4; j++) {
    if (j === 2) continue;
    const fence = group(g);
    fence.rotation.y = (j * Math.PI) / 2;
    const length = j % 2 ? depth : width,
      off = j % 2 ? width : depth;
    for (let x = -length; x <= length; x += 2)
      box(fence, 0x553229, x, 0.87, -off, 0.23, 1.74, 0.23);
    const snow = group(snowCover);
    snow.rotation.y = fence.rotation.y;
    box(snow, 0xe0edf6, 0, 1.385, -off, length * 2, 0.081, 0.17);
    for (const y of [0.5, 1.24])
      box(fence, 0x87513a, 0, y, -off, length * 2, 0.22, 0.11);
  }
  const farPines = indexCount(g);
  for (let i = 0; i < 100; i++) {
    const a = i * 0.063,
      r = 58 + rnd() * 17,
      x = r * Math.sin(a),
      z = r * Math.cos(a);
    const edge = roadSide({ x, z });
    if (i % 4 === 0 && edge > 15)
      orb(g, 0x374136, x, 0, z, 12, 4 + rnd() * 6, 9);
    if (edge < 5.5) continue;
    cyl(g, brown, x, 2, z, 0.36, 5);
    tip(snowCover, 0xb7ccd9, x, 8.29, z, 1.04, 3.36);
    for (let j = 0; j < 3; j++)
      tip(g, 0x283430, x, 3 + j * 1.86, z, 2.95 - j * 0.46, 6);
  }
  const roadStart = indexCount(g),
    snowStart = indexCount(snowCover);
  roadside(g, snowCover);
  const roadEnd = indexCount(g),
    snowEnd = indexCount(snowCover);
  for (let j = 0; j < 240; j++) {
    const x = rnd() * 74 - 37,
      z = rnd() * 62 - 31;
    for (const d of [-1, 1])
      shape(g, pebble, 0x3f3324, x + 0.072 * d, 0.008, z, 0.062, 0.012, 0.12);
  }
  const nearPines = indexCount(g);
  for (let j = 0; j < 1600; j++) {
    const x = rnd() * 72 - 36,
      z = rnd() * 62 - 31;
    if (Math.abs(x) < 10 && rnd() < 0.7) continue;
    const height = 0.08 + rnd() * 0.39,
      lean = rnd() - 0.5;
    const q = local({ x, z });
    if (
      (Math.abs(q.x) < shed.w && Math.abs(q.z) < shed.h) ||
      roadSide({ x, z }) < 3.2
    )
      continue;
    tip(g, j % 3 ? 0x6b693b : 0x393e25, x, 0.13, z, 0.045, height).rotation.z =
      lean;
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
  const finishes = barnFinishes();
  const barn = group(scene, shed.x, 0, shed.z);
  barn.rotation.y = shed.yaw;
  barn.scale.set(shed.w / 5.5, shed.eave / 6, shed.h / 4.5);
  const roof = group(snowCover);
  roof.position.copy(barn.position);
  roof.rotation.copy(barn.rotation);
  roof.scale.copy(barn.scale);
  const lumber = group(barn);
  const gate = shed.gate / barn.scale.x;
  const wing = 5.5 - gate;
  box(lumber, 0xab8063, 0, 3, -4.4, 11, 6, 0.2);
  box(lumber, 0xab8063, 0, 5.25, 4.4, gate * 2, 1.5, 0.2);
  for (const d of [-1, 1]) {
    box(lumber, 0xab8063, 5.4 * d, 3, 0, 0.2, 6, 9);
    box(lumber, 0xab8063, (gate + wing / 2) * d, 3, 4.4, wing, 6, 0.2);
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
  finishes.add(wood, "siding");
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

  for (let j = -5; j <= 5; j++) {
    const h = Math.abs(j) < gate ? 1.5 : 6;
    box(barn, 0x312c26, j, 6 - h / 2, 4.54, 0.09, h, 0.1);
  }
  for (let s of [-1, 1]) {
    box(roof, 0xdbe8ed, s * 3, 7.53, 0, 7.1, 0.19, 10.12).rotation.z =
      -s * 0.46;
    box(barn, 0x303636, s * 3, 7.23, 0, 7, 0.45, 10).rotation.z = -s * 0.46;
    box(barn, ivory, s * 2.83, 2.4, 4.83, 0.26, 4.8, 0.18);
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
  const treesEnd = indexCount(g);
  cyl(g, 0x746e60, 43, 5, 0, 3, 10);
  tip(g, ink, 43, 11, 0, 3.5, 2);
  for (let j = 1; j < 10; j++) cyl(g, 0x47483e, 43, j, 0, 3.08, 0.067);
  for (let j = 0; j < 120; j++) {
    const x = rnd() * 10 - 5,
      y = rnd() * 5 + 1,
      h = rnd() * 2;
    if (Math.abs(x) < gate && y - h / 2 < 4.5) continue;
    box(barn, j % 2 ? 0x665748 : 0x382e22, x, y, 4.52, 0.045, h, 0.044);
  }
  barn.remove(lumber);
  finishes.add(bake(barn), "frame");
  barn.add(lumber);
  // Only the two leaves move. Each carries its own half of the white X.
  const doors = [-1, 1].map((side) => {
    const leaf = group(barn, 0, 0, 4.56);
    const center = (side * gate) / 2;
    for (let j = 0; j < 7; j++) {
      const x = (side * gate * (j + 0.5)) / 7;
      box(leaf, j % 2 ? 0x98482c : 0x803827, x, 2.27, 0, gate / 7, 4.54, 0.13);
      box(leaf, 0x48212a, x - gate / 14, 2.27, 0.066, 0.025, 4.54, 0.01);
    }
    for (const dir of [-1, 1]) {
      box(
        leaf,
        ivory,
        center,
        2.26 + dir * 1.1,
        0.098,
        0.17,
        3.45,
        0.065,
      ).rotation.z = -side * dir * 0.88;
      box(leaf, ivory, center, 2.26 + dir * 2.18, 0.092, gate, 0.16, 0.054);
    }
    box(leaf, 0x422c21, side * 0.036, 2.27, 0.07, 0.072, 4.54, 0.06);
    box(leaf, 0x26211b, side * 0.19, 1.68, 0.14, 0.105, 0.42, 0.13);
    finishes.add(bake(leaf), "doors");
    return (open: number) => {
      leaf.position.x = side * gate * open;
    };
  });
  const setGate = (opening: number) => {
    for (const slide of doors) slide(opening);
  };
  const bounds = new T.Box3();
  const road = bakeLandscape(g, roadStart, roadEnd, bounds, [
    farPines,
    nearPines,
    treesEnd,
  ]);
  bake(rotor);
  finishes.add(bake(cover), "rails");
  const snow = bakeLandscape(snowCover, snowStart, snowEnd, bounds);
  bounds.expandByScalar(0.01);
  const frustum = new T.Frustum();
  const clip = new T.Matrix4();
  function updateVisibility(camera: T.PerspectiveCamera) {
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const visible = frustum.setFromProjectionMatrix(clip).intersectsBox(bounds);
    road(visible, !snowCover.visible);
    snow(visible);
    if (fair?.stand.visible) {
      fair.floor(frustum);
      fair.props.cull(frustum);
      fair.grass.cull(frustum);
      fair.trees.cull(frustum);
    }
    return frustum;
  }
  bake(snowFence);
  cover.add(snowFence);
  const gatePose = farmGate(cover);
  const setExit = (opening: number) => gatePose(opening, snowCover.visible);
  const fill = new T.HemisphereLight(0xe3e6ee, 0x857663, 1.64);
  scene.add(fill);
  const sun = new T.DirectionalLight(0xfff0d7, 1.92);
  sun.position.set(-12, 16, 9);
  scene.add(sun);
  const rim = new T.DirectionalLight(0xffefde, 1.35);
  rim.position.set(6, 7, -12);
  scene.add(rim);
  const weights = new T.Vector3(1, 0, 0);
  const twilight = new T.Vector2();
  const orbit = new T.Vector4();
  const light = fairLights(sun, fill, rim, fog, weights, orbit, twilight);
  function classicYard() {
    meadowFloor(terrain);
    const stand = group(scene);
    stand.add(cornField(weights, twilight));
    const trees = grove(stand, weights, twilight);
    const props = fairProps(stand, weights);
    const grass = meadow(stand, weights, mobile, twilight);
    return {
      ...fairYard(weights, orbit, twilight),
      floor: terrainVisibility(terrain),
      trees,
      stand,
      props,
      grass,
    };
  }
  let fair: ReturnType<typeof classicYard> | undefined,
    current = -1;
  let currentCutsceneDay: number | undefined;
  function setFairPhase(stage: number, time: number, cutsceneDay?: number) {
    fair?.props.turn(time);
    fair?.grass.sway(time);
    fair?.trees.sway(time);
    if (stage === current && cutsceneDay === currentCutsceneDay) return false;
    current = stage;
    currentCutsceneDay = cutsceneDay;
    light(stage, cutsceneDay);
    return true;
  }
  function setWinter(enabled: boolean) {
    if (!enabled) fair ??= classicYard();
    if (fair) {
      sky.material = enabled ? winterSky : fair.sky;
      ground.material = enabled ? winterGround : [fair.earth];
      fair.stand.visible = !enabled;
      finishes.classic(!enabled);
    }
    shade.visible = enabled;
    winter.value = Number(enabled);
    rotor.visible = snowCover.visible = snowFence.visible = enabled;
    if (enabled) {
      current = -1;
      sun.color.setHex(0xdbcac6);
      sun.intensity = 1.17;
      fill.color.setHex(0xe3e6ee);
      fill.groundColor.setHex(0x857663);
      fill.intensity = 1.64;
      rim.color.setHex(0xffefde);
      rim.intensity = 1.35;
      rim.position.set(6, 7, -12);
      fog.color.setHex(0xb6c4d2);
      fog.density = 0.017;
    } else setFairPhase(0, 0);
  }
  return {
    rotor,
    cover,
    terrain,
    snowCover,
    updateVisibility,
    setWinter,
    setFairPhase,
    setGate,
    setExit,
    boards,
  };
}
