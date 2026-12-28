import { classicTexture } from "./classic-textures";
import { fogShader } from "./fair-light";
import { plantVisibility } from "./yard-visibility";
import * as T from "three";
import { gateDistance, roadOffset } from "./departure";
import { world, width } from "./yard";
import { baseMaterial } from "./shapes";

// Height in metres and the autumn palette for each crown. Keep gaps at the
// windmill and east of the barn for the sun and moon seen from the yard.
const tones = [
  [1.12, 0.81, 0.29],
  [1.04, 0.42, 0.16],
  [0.7, 0.77, 0.25],
  [0.43, 0.63, 0.28],
  [0.77, 0.27, 0.14],
];
type Plant = [x: number, z: number, height: number, tone: number];

export const trees: Plant[] = [
  [-28, -41, 15, 1],
  [-31.5, -47, 8, 2],
  [-23, -52, 11, 0],
  [-19, -39, 8, 2],
  [-13, -49, 12, 0],
  [-2, -56, 8, 3],
  [3, -54, 10, 2],
  [24, -48, 13, 1],
  [32, -42, 9, 0],
  [-47, -16, 12, 0],
  [-54, -22, 7, 3],
  [-61, -28, 9, 1],
  [-45, -8, 15, 1],
  [-52, -3, 9, 3],
  [-55, 12, 12, 2],
  [-59, 9, 8, 0],
  [-65, 16, 7, 3],
  [-44, 24, 8, 3],
  [-48, 31, 15, 0],
  [-39, 39, 10, 4],
  [-27, 50, 8, 2],
  [-22, 40, 12, 1],
  [-18, 51, 13, 3],
  [-14, 44, 8, 2],
  [16, 39, 10, 0],
  [32, 46, 13, 3],
  [42, 29, 12, 2],
  [45, 22, 15, 4],
  [54, 18, 8, 0],
  [52, 4, 10, 3],
  [48, -11, 8.4, 1],
  [55, -16, 6.6, 2],
  [44, -30, 10, 1],
  [48, -39, 15, 0],
];
for (const sign of [-1, 1]) {
  for (let i = 0; i < 7; i++) {
    const d = gateDistance + 10 + i * 7.7 + sign * 2;
    const p = world(roadOffset(d) + sign * (10 + 3 * Math.sin(i * 2.7)), d);
    trees.push([
      p.x,
      p.z,
      8 + 3 * Math.cos(i * 1.35),
      (i + (sign > 0 ? 1 : 3)) % 5,
    ]);
  }
}
export const thickets: Plant[] = [
  [-33, -36, 1.3, 2],
  [-25, -35.4, 2.4, 3],
  [-21, -36, 1.65, 4],
  [-6, -37, 1.7, 2],
  [-2, -36, 2.3, 3],
  [8, -35.3, 1.4, 4],
  [15, -36, 1.2, 2],
  [22, -35.2, 2.25, 3],
  [26, -36, 1.65, 1],
  [35, -37, 2.7, 2],
  [42, -27, 1.6, 4],
  [42, -15, 2.25, 2],
  [42, -10, 1.5, 3],
  [42, 6, 2.35, 1],
  [44, 10, 1.6, 3],
  [42, 21, 2.35, 2],
  [42, 26, 1.65, 4],
  [32, 36, 2.1, 3],
  [25, 36, 1.4, 2],
  [13, 36, 1.9, 1],
  [-8, 37, 2.3, 3],
  [-18, 36, 1.6, 0],
  [-23, 36, 2.1, 3],
  [-32, 37, 2.6, 2],
  [-43, 28, 2.4, 1],
  [-42, 17, 1.6, 3],
  [-42, 3, 1.85, 2],
  [-42, -3, 2.4, 4],
  [-42, -14, 2.3, 3],
  [-42, -28, 1.6, 0],
  // Taller scrub in the second row, with gaps through to the hills.
  [-42, -52, 3.8, 3],
  [-27, -55, 4, 2],
  [-7, -61, 4.1, 3],
  [32, -56, 3, 4],
  [-58, -8, 3.6, 2],
  [-61, 29, 4.2, 3],
  [-40, 51, 3.8, 2],
  [60, -27, 4.2, 2],
  [60, 7, 3.7, 3],
  [59, 20, 3.5, 4],
  [35, 53, 4.2, 3],
  [24, 56, 2.7, 1],
  // Stagger the hedge around the silo, leaving breaks at the ladder and lane.
  [43, -32, 2.3, 3],
  [45, -23, 3.4, 3],
  [42, -19, 1.8, 0],
  [47, -13, 3.6, 2],
  [45, -6, 2.8, 3],
  [41, -4.7, 1.45, 4],
  [48, 7, 3.4, 3],
  [42, 14, 2.5, 2],
  [46, 18, 3.1, 3],
  [43, 31, 2.3, 0],
  [36, 36, 2.6, 3],
  [19, 37, 2.25, 2],
  [-13, 36, 1.75, 4],
  [-36, 35, 2.45, 3],
  [-42, 22, 1.65, 2],
  [-43, -9, 2.25, 3],
  [-41, -34, 2.2, 4],
];

function alongZ(x: number, z: number) {
  return Math.abs(x) > width && Math.abs(x) > Math.abs(z);
}

// Match the shade footprint to the direction of each thicket along the fence.
export function plantFootprints() {
  return [
    ...trees.map(([x, z, h]) => ({ x, z, rx: h * 0.31, rz: h * 0.31 })),
    ...thickets.map(([x, z, h]) => {
      const long = h * 2.27,
        short = h * 0.76;
      return alongZ(x, z)
        ? { x, z, rx: short, rz: long }
        : { x, z, rx: long, rz: short };
    }),
  ];
}

export function grove(
  parent: T.Group,
  weights: T.Vector3,
  twilight: T.Vector2,
) {
  let seed = 127;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const time = { value: 0 };
  const map = classicTexture("foliage");
  // Opaque leaf cutouts with depth testing. Each cluster has intersecting
  // layers so the tree keeps its volume when seen sideways or from the road.
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    alphaToCoverage: true,
    uniforms: {
      foliage: { value: map },
      beats: { value: weights },
      twilight: { value: twilight },
      time,
    },
    vertexShader: `
      uniform vec3 beats;
      uniform vec2 twilight;
      ${fogShader}
      uniform float time;
      varying vec2 tex;
      varying vec3 tint;
      varying vec3 haze;
      void main(){
        tex=uv;
        if(gl_InstanceID%2==1) tex.x=1.-tex.x;
        vec4 p=instanceMatrix*vec4(position,1.);
        p.x+=.048*sin(1.25*time+p.x*.72+p.z*.42)*uv.y;
        vec4 eye=modelViewMatrix*p;
        gl_Position=projectionMatrix*eye;
        vec3 sun=vec3(1.,.98,.97)*beats.x+vec3(.76,.80,.85)*beats.y
          +vec3(.19,.34,.59)*beats.z+vec3(.94,.69,.65)*twilight.x+vec3(.58,.50,.75)*twilight.y;
        vec3 mist=vec3(.99,.78,.56)*beats.x+bankColor*beats.y+vec3(.12,.22,.33)*beats.z
          +vec3(.96,.50,.28)*twilight.x+vec3(.5,.32,.56)*twilight.y;
        float d=fogDistance(length(eye.xyz),gl_Position.w,beats.y);
        float f=fogOpacity(d,.000105,beats.y);
        tint=instanceColor*sun*(.68+.54*tex.y)*(1.-f);
        haze=mist*f;
      }`,
    fragmentShader: `
      uniform sampler2D foliage;
      varying vec2 tex;
      varying vec3 tint;
      varying vec3 haze;
      void main(){
        vec4 leaf=texture2D(foliage,tex);
        float coverage=clamp(.5+(leaf.a-.43)/max(fwidth(leaf.a),.001),0.,1.);
        if(leaf.a<.43) discard;
        float value=dot(leaf.rgb,vec3(.62,.34,.04));
        vec3 c=tint*mix(vec3(value),leaf.rgb*vec3(.92,1.42,2.8),.29);
        gl_FragColor=vec4(c+haze,coverage);
      }`,
  });
  const foliage = new T.InstancedMesh(
    new T.PlaneGeometry(),
    material,
    trees.length * 22 + thickets.length * 10,
  );
  const wood = new T.InstancedMesh(
    new T.CylinderGeometry(0.52, 1, 1, 7),
    baseMaterial,
    trees.length * 22,
  );
  const place = new T.Object3D(),
    color = new T.Color(),
    up = new T.Vector3(0, 1, 0);
  let trunks = 0,
    leaves = 0;
  function branch(a: T.Vector3, b: T.Vector3, r: number) {
    place.position.lerpVectors(a, b, 0.5);
    place.scale.set(r, a.distanceTo(b) + 0.06, r);
    place.quaternion.setFromUnitVectors(
      up,
      new T.Vector3().subVectors(b, a).normalize(),
    );
    place.updateMatrix();
    wood.setMatrixAt(trunks, place.matrix);
    wood.setColorAt(
      trunks++,
      color.setHex(0x5c3624).multiplyScalar(0.82 + 0.6 * rand()),
    );
  }
  function spray(
    p: T.Vector3,
    w: number,
    h: number,
    tone: number,
    brightness: number,
  ) {
    place.position.copy(p);
    place.scale.set(w, h, 1);
    const start = rand() * Math.PI;
    for (let i = 0; i < 2; i++) {
      place.rotation.set(
        (rand() - 0.5) * 0.49,
        start + (i * Math.PI) / 2,
        (rand() - 0.5) * 0.64,
        "YXZ",
      );
      place.updateMatrix();
      foliage.setMatrixAt(leaves, place.matrix);
      foliage.setColorAt(
        leaves++,
        color.fromArray(tones[tone]).multiplyScalar(brightness),
      );
    }
  }
  for (const [x, z, h, tone] of trees) {
    // Slender golden poplars, spreading orchard trees and round maples.
    const slender = tone === 0 && h >= 11;
    const spread = slender ? 0.52 : h < 9 ? 1.23 : 0.96;
    const base = new T.Vector3(x, -0.1, z);
    const fork = new T.Vector3(
      x + h * 0.145 * (rand() - 0.5),
      h * (slender ? 0.24 : h < 9 ? 0.22 : 0.3),
      z + h * 0.155 * (rand() - 0.5),
    );
    const top = new T.Vector3(
      x + 0.14 * h * (rand() - 0.5),
      h * 0.8,
      z + 0.14 * h * (rand() - 0.5),
    );
    branch(base, fork, h * 0.037);
    branch(fork, top, h * 0.024);
    const reach = spread * (0.23 + 0.16 * rand()),
      turn = rand() * 6.28;
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4 + turn,
        level = i / 10;
      const root = fork.clone().lerp(top, 0.62 * level);
      const radial = new T.Vector3(Math.cos(a), 0, Math.sin(a));
      const end = root
        .clone()
        .addScaledVector(
          radial,
          h * reach * (0.64 + 0.29 * rand()) * (1 - level * 0.52),
        );
      end.y =
        h *
        ((slender || h < 9 ? 0.39 : 0.48) +
          (slender ? 0.52 : 0.33) * level +
          0.12 * rand());
      const elbow = root.clone().lerp(end, 0.58);
      elbow.y -= h * 0.055;
      branch(root, elbow, h * (0.016 - 0.008 * level));
      branch(elbow, end, h * 0.009);
      spray(
        end,
        spread * h * (0.4 + rand() * 0.16),
        h * (0.28 + rand() * 0.13),
        tone,
        0.76 + 0.34 * level,
      );
    }
    spray(top, h * 0.49 * spread, h * (slender ? 0.56 : 0.43), tone, 1.14);
  }
  for (const [x, z, h, tone] of thickets) {
    const axis = alongZ(x, z) ? Math.PI / 2 : 0;
    for (let j = -2; j <= 2; j++) {
      const y = h * (0.89 - 0.18 * Math.abs(j) + 0.31 * rand());
      const p = new T.Vector3(
        x + j * h * 0.74 * Math.cos(axis) + rand() - 0.5,
        y * 0.36,
        z + j * h * 0.74 * Math.sin(axis) + rand() - 0.5,
      );
      spray(p, y * 1.67, y * 1.26, tone, 0.87 + 0.2 * rand());
    }
  }
  wood.count = trunks;
  foliage.count = leaves;
  parent.add(wood, foliage);
  const branches = plantVisibility(wood, 0.01);
  const canopy = plantVisibility(foliage, 0.06);
  return {
    cull(view: T.Frustum) {
      branches(view);
      canopy(view);
    },
    sway(t: number) {
      time.value = t;
    },
  };
}
