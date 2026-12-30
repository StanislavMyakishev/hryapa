import { fogShader } from "./fair-light";
import { plantVisibility } from "./yard-visibility";
import * as T from "three";
import { plantFootprints } from "./classic-grove";
import { gateDistance, roadOffset } from "../barn/departure";
import { barn, depth, width, local, trough, world } from "../yard";

const smooth = T.MathUtils.smoothstep;

// The floor and the instanced clumps sample the same field in metres. The
// trampled yard opens into long grass to the north, including behind the barn.
export function grassCover(x: number, z: number) {
  const q = local({ x, z });
  const wall = Math.max(Math.abs(q.x) - barn.w, Math.abs(q.z) - barn.h);
  if (wall < 0) return 0;
  const lane = q.z >= barn.h ? Math.abs(q.x - roadOffset(q.z)) : Infinity;
  const road = smooth(lane, 2.45, 4.7);
  if (!road) return 0;
  const fence = Math.min(width - Math.abs(x), depth - Math.abs(z));
  const banks = 1 - smooth(fence, 0, 13);
  const patches =
    0.145 * Math.sin(0.43 * x + 1.7 * Math.cos(0.29 * z)) +
    0.105 * Math.sin(0.53 * z + 0.18 * x) +
    0.087 * Math.cos(0.37 * x - 0.7 * z) +
    0.046 * Math.sin(1.23 * x + 0.67 * z);
  const meadow = Math.max(
    banks,
    // Ragged strips running from the windmill towards the trough and
    // along the low ground beside the track towards the farm gate.
    0.62 *
      (1 - smooth(Math.abs(x + 11 + 0.33 * (z - 9)), 0.5, 6)) *
      smooth(z, 4, 12),
    0.55 *
      (1 - smooth(Math.abs(x + 1.8 * Math.cos(0.35 * z)), 0.5, 5)) *
      smooth(z, 8, 15),
    smooth(-z + 3 * Math.sin(0.21 * x), 5, 19),
    0.8 * smooth(Math.abs(x), 14, 30),
    0.77 * (1 - smooth(wall, 0.6, 3.8)),
  );
  const footpath = Math.abs(x + 0.52 * (z - 26) + 1.3 * Math.sin(z * 0.28));
  const wear = Math.max(
    (1 - smooth(footpath, 0.75, 2.45)) * smooth(z, 8, 15),
    1 - smooth(Math.hypot((x - trough.x) * 0.5, z - trough.z), 1.1, 2.8),
    1 - smooth(Math.hypot(0.64 * (x + 2), z), 5.2, 10.3),
  );
  return (
    road *
    (1 - 0.94 * wear) *
    T.MathUtils.clamp(0.285 + 0.65 * meadow + patches, 0, 1)
  );
}

// Attach the coverage only when Classic is first loaded. The Winter ground
// keeps its original vertex colours, seed and grid.
export function meadowFloor(terrain: T.PlaneGeometry) {
  const pos = terrain.attributes.position;
  const mask = new Uint8Array(pos.count * 2);
  // Only the ground directly below each plant receives contact shade.
  const footprints = plantFootprints();
  const stride = terrain.parameters.widthSegments + 1;
  let row: typeof footprints = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = -pos.getY(i);
    mask[i * 2] = Math.round(255 * grassCover(x, z));
    // Every vertex in a row shares z. Reject distant footprints once per row.
    if (i % stride === 0)
      row = footprints.filter((f) => Math.abs(z - f.z) <= f.rz);
    let dark = 0;
    for (const f of row) {
      if (Math.abs(x - f.x) > f.rx) continue;
      const d = ((x - f.x) / f.rx) ** 2 + ((z - f.z) / f.rz) ** 2;
      dark = Math.max(dark, 1 - smooth(d, 0, 1));
    }
    mask[i * 2 + 1] = Math.round(167 * dark);
  }
  terrain.setAttribute("growth", new T.BufferAttribute(mask, 2, true));
}

// A fan of blades with one oat spike. Colour and
// height vary per fan. The fixed seed keeps the verges stable on a retry.
export function meadow(
  parent: T.Group,
  weights: T.Vector3,
  mobile: boolean,
  twilight: T.Vector2,
) {
  let seed = 375;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const clump = new T.BufferGeometry();
  const vertices: number[] = [];
  for (let i = 0; i < 13; i++) {
    const theta = 2.4 * i;
    const dx = Math.sin(theta),
      dz = Math.cos(theta);
    const r = 0.12 + 0.52 * rand(),
      x = dx * r,
      z = dz * r;
    const w = 0.04 + 0.06 * rand(),
      h = 1.08 - r * 0.54 - 0.28 * rand();
    vertices.push(
      x - dz * w,
      0,
      z + dx * w,
      x + dz * w,
      0,
      z - dx * w,
      x + dx * 0.28,
      h,
      z + dz * 0.28,
    );
  }
  vertices.push(-0.02, 0, 0, 0.02, 0, 0, 0.18, 1.15, 0);
  vertices.push(0.095, 0.87, 0, 0.19, 0.98, 0, 0.205, 1.26, 0);
  clump.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  const wind = { value: 0 };
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      beats: { value: weights },
      twilight: { value: twilight },
      wind,
    },
    vertexShader: `
      uniform vec3 beats;
      uniform vec2 twilight;
      ${fogShader}
      uniform float wind;
      varying vec3 blade;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        float h=position.y;
        p.x+=.105*h*h*sin(.94*wind+.53*p.x+.61*p.z)*instanceMatrix[1].y;
        float ripe=smoothstep(.35,.68,instanceColor.r);
        vec3 tip=mix(instanceColor,vec3(.86,.64,.27),ripe*smoothstep(.85,1.12,h));
        vec3 light=vec3(1.,.98,.92)*beats.x+vec3(.75,.80,.86)*beats.y
          +vec3(.35,.52,.78)*beats.z+vec3(.98,.72,.68)*twilight.x+vec3(.57,.53,.78)*twilight.y;
        blade=tip*(.34+.87*h)*light;
        gl_Position=projectionMatrix*modelViewMatrix*p;
        float d=fogDistance(distance(cameraPosition,p.xyz),gl_Position.w,beats.y);
        vec3 mist=vec3(1.,.79,.52)*beats.x+bankColor*beats.y+vec3(.14,.26,.38)*beats.z
          +vec3(.92,.45,.28)*twilight.x+vec3(.53,.32,.56)*twilight.y;
        blade=mix(blade,mist,fogOpacity(d,.000117,beats.y));
      }`,
    fragmentShader: `
      varying vec3 blade;
      void main(){gl_FragColor=vec4(blade,1.);}
    `,
  });
  const budget = mobile ? 3400 : 5500;
  const border = mobile ? 144 : 224;
  const grass = new T.InstancedMesh(clump, mat, budget + 2 * border);
  const blade = new T.Object3D(),
    color = new T.Color();
  let n = 0;
  for (let i = 0; i < 3200 && n < budget; i++) {
    const x = (rand() - 0.5) * 2 * (width + 2);
    const z = (rand() - 0.5) * 2 * (depth + 2);
    const cover = grassCover(x, z);
    if (cover < 0.22 || rand() > cover) continue;
    const size = 0.12 + 0.54 * cover * (0.2 + rand());
    const straw = rand() * 0.6 + 0.4 * (1 - cover);
    const count = 2 + Math.floor(5 * rand());
    for (let j = 0; j < count && n < budget; j++) {
      const px = x + rand() * 1.8 - 0.9,
        pz = z + rand() * 1.8 - 0.9;
      const growth = grassCover(px, pz);
      if (growth < 0.23) continue;
      const h = size * (0.5 + 0.7 * rand());
      const radius = 0.18 + 0.54 * h;
      blade.position.set(px, -0.02, pz);
      blade.rotation.y = rand() * Math.PI * 2;
      blade.scale.set(radius, h, radius);
      blade.updateMatrix();
      grass.setMatrixAt(n, blade.matrix);
      const dry = straw + 0.18 * rand();
      color.setRGB(0.24 + 0.64 * dry, 0.41 + 0.26 * dry, 0.105 + 0.11 * dry);
      grass.setColorAt(n++, color.multiplyScalar(0.84 + 0.29 * rand()));
    }
  }
  // The passenger sees these stalks in profile. Use the existing 3D grass
  // fans for parallax in front of the distant rows without another draw.
  for (const sign of [-1, 1]) {
    for (let j = 0; j < border; j++) {
      const along = gateDistance + 7 + (56 * j) / border;
      const offset = 10.1 + 1.9 * rand();
      const p = world(roadOffset(along) + sign * offset, along);
      blade.position.set(p.x, -0.02, p.z);
      blade.rotation.y = rand() * Math.PI * 2;
      blade.scale.set(0.55, 0.25 + 0.32 * (offset - 10) + 0.37 * rand(), 0.55);
      blade.updateMatrix();
      grass.setMatrixAt(n, blade.matrix);
      color.setRGB(0.7 + 0.28 * rand(), 0.45 + 0.22 * rand(), 0.12);
      grass.setColorAt(n++, color);
    }
  }
  grass.count = n;
  parent.add(grass);
  return {
    cull: plantVisibility(grass, 0.25),
    sway(time: number) {
      wind.value = time;
    },
  };
}
