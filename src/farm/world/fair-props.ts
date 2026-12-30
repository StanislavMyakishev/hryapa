import { fogShader } from "./fair-light";
import * as T from "three";
import { group, bake, box, orb, cyl, shape, ring } from "../../render/shapes";
import { barn, hayStack, world } from "../yard";
import { bale } from "../barn/barn-props";
import { classicFinish } from "./classic-barn";
import { bakeSections, plantVisibility } from "./yard-visibility";
const V = T.Vector3;
const iron = 0x43332b,
  oak = 0xaa6634,
  rust = 0xb84220,
  cream = 0xffdb94;
const up = new V(0, 1, 0);

function beam(
  root: T.Group,
  a: T.Vector3,
  b: T.Vector3,
  r: number,
  color: number,
) {
  const center = a.clone().lerp(b, 0.5),
    direction = b.clone().sub(a);
  const stick = box(
    root,
    color,
    center.x,
    center.y,
    center.z,
    r,
    direction.length() + 0.01,
    r,
  );
  stick.quaternion.setFromUnitVectors(up, direction.normalize());
}

// The houses sit beyond the last windbreak. Keep the silhouettes legible
// from the fence and let the existing prop batch handle fog and culling.
function hamlet(
  root: T.Group,
  x: number,
  z: number,
  yaw: number,
  count: number,
) {
  const lane = group(root, x, 0, z);
  lane.rotation.y = yaw;
  const cottages = [
    [-10, -3, 4.4, 0xe5bb83, 0x54362d],
    [0, 0, 4.6, 0xf5ddb6, 0xa0391e],
    [12, -5, 3.8, 0xbd6541, 0x393436],
  ];
  for (const [offset, setback, height, paint, roof] of cottages.slice(
    0,
    count,
  )) {
    const house = group(lane, offset, 0, setback);
    house.rotation.y = offset * 0.028;
    house.scale.setScalar(count === 3 ? 0.85 : 0.74);
    const halfDepth = 2.5,
      rise = 1.5,
      overhang = 0.4;
    const pitch = Math.atan2(rise, halfDepth);
    const run = halfDepth + overhang;
    const outline = new T.Shape();
    outline.moveTo(-halfDepth, 0);
    outline.lineTo(halfDepth, 0);
    outline.lineTo(0, rise);
    outline.closePath();
    const gable = new T.ShapeGeometry(outline);
    box(house, roof, 0, height + rise, 0, 7.8, 0.22, 0.28);
    box(house, 0x603a2b, -1.08, 1.21, 2.53, 1, 2.42, 0.12);
    box(house, paint, 0, height / 2, 0, 7, height, 5);
    for (const side of [-1, 1]) {
      shape(house, gable, paint, side * 3.5, height, 0, 1, 1, 1).rotation.y =
        (side * Math.PI) / 2;
      box(
        house,
        roof,
        0,
        height + rise - run * 0.5 * Math.tan(pitch),
        side * run * 0.5,
        7.8,
        0.22,
        run / Math.cos(pitch),
      ).rotation.x = side * pitch;
      box(house, 0x51331f, side * 3.51, height + 0.42, 0, 0.06, 0.47, 0.54);
      for (const wx of [-2.2, 0, 2.2])
        box(house, 0x3c3028, wx, height - 1.25, side * 2.52, 0.83, 1.22, 0.1);
    }
    box(house, 0x654138, 2, height + 1.35, -0.65, 0.78, 2.7, 0.76);
  }
}

// A dark silhouette at the headland, baked into the existing prop batch.
function scarecrow(root: T.Group) {
  const post = group(root, -5, 0, -35);
  post.rotation.y = 0.12;
  post.rotation.z = -0.09;
  box(post, oak, 0, 1.72, 0, 0.16, 3.44, 0.16);
  box(post, oak, 0, 3.07, 0, 3.65, 0.11, 0.14);
  const shirt = 0xa53520;
  for (const side of [-1, 1]) {
    const sleeve = group(post, side * 0.9, 3.01);
    sleeve.rotation.z = -side * 0.11;
    box(sleeve, shirt, 0, 0, 0, 1.03, 0.39, 0.45);
    box(sleeve, 0x692513, side * 0.44, 0, 0, 0.15, 0.45, 0.5);
    for (let j = 0; j < 3; j++)
      box(
        sleeve,
        0xe7ac44,
        side * 0.67,
        -0.14 + j * 0.12,
        0.05,
        0.45,
        0.065,
        0.09,
      ).rotation.z = side * (j - 1) * 0.32;
  }
  box(post, shirt, 0, 2.63, 0, 1.02, 1.18, 0.65);
  box(post, 0x33404a, 0, 2.42, 0.34, 0.69, 0.76, 0.08);
  for (const side of [-1, 1]) {
    box(post, 0x33404a, side * 0.29, 2.99, 0.34, 0.13, 0.45, 0.08);
    box(post, 0x33404a, side * 0.32, 1.97, 0, 0.48, 0.67, 0.71).rotation.z =
      side * 0.19;
  }
  const head = group(post, 0, 3.69);
  head.rotation.z = 0.2;
  box(head, 0xe5ae63, 0, 0, 0, 0.81, 0.83, 0.76);
  for (const side of [-1, 1])
    box(head, 0x281713, side * 0.21, 0.03, 0.4, 0.12, 0.14, 0.06);
  box(head, 0x46201c, 0, -0.18, 0.39, 0.47, 0.047, 0.04);
  for (const x of [-0.15, 0, 0.15])
    box(head, 0x46201c, x, -0.18, 0.39, 0.04, 0.14, 0.04).rotation.z = 0.26;
  cyl(head, 0xd19235, 0, 0.34, 0, 0.87, 0.12);
  cyl(head, 0xe5a945, 0, 0.58, 0, 0.48, 0.44);
  cyl(head, 0x5e2e1b, 0, 0.46, 0, 0.5, 0.13);
}

// The structure is batched with the fence dressing. Only the vanes turn.
function windmill(root: T.Group, parent: T.Group) {
  const mast = group(root, -40, 0, -23.9);
  mast.rotation.y = 0.065;
  const point = (y: number, x: number, z: number) => {
    const w = 2.15 - y * 0.108;
    return new V(w * x, y, w * z);
  };
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      beam(mast, point(0, x, z), point(17, x, z), 0.19, iron);
      for (let j = 0; j < 5; j++) {
        const a = point(j * 3.4, x, z);
        const b = (y: number) => (x === z ? point(y, -x, z) : point(y, x, -z));
        beam(mast, a, b(j * 3.4), 0.15, iron);
        beam(mast, a, b(j * 3.4 + 3.4), 0.102, iron);
        beam(mast, b(j * 3.4), point(j * 3.4 + 3.4, x, z), 0.102, iron);
      }
    }
  box(mast, oak, 0, 14.4, 0, 2.38, 0.22, 2.38);
  box(mast, iron, 0, 17, 0, 0.7, 1.1, 2.5);
  const vane = group(mast, -3.3, 16.3, -0.4);
  vane.rotation.z = 0.19;
  box(vane, iron, 0, 0, 0, 6.6, 0.15, 0.13);
  box(vane, rust, -2.36, 0, 0, 3.8, 2, 0.15);
  box(vane, cream, -2.36, 0, 0, 3.83, 0.34, 0.18);
  const pivot = group(parent, mast.position.x, 17, mast.position.z);
  pivot.rotation.y = mast.rotation.y;
  const rotor = group(pivot, 0, 0, 1.46);
  for (let i = 0; i < 16; i++) {
    const sail = group(rotor);
    sail.rotation.z = (i * Math.PI) / 8;
    if (i % 2 === 0) box(sail, iron, 0, 2.58, 0, 0.105, 5.1, 0.09);
    box(sail, rust, 0, 3.77, 0, 1.16, 2.77, 0.13).rotation.y = 0.43;
    box(sail, cream, 0, 3.85, 0.018, 1.17, 0.54, 0.144).rotation.y = 0.43;
  }
  for (const r of [2.41, 4.96]) ring(rotor, iron, 0, 0, -0.17, r, 0.067);
  cyl(rotor, iron, 0, 0, 0, 0.68, 0.92).rotation.x = Math.PI / 2;
  orb(rotor, oak, 0, 0, 0.47, 0.39);
  rotor.scale.setScalar(0.862);
  bake(rotor);
  return rotor;
}

// All flags use a folded triangular sail, hung from the local cord tangent.
function pennant() {
  const geo = new T.PlaneGeometry(1, 1, 3, 1),
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < 0) p.setXYZ(i, -0.09, -0.5, 0.15);
    else p.setZ(i, i % 2 ? 0.05 : -0.046);
  }
  geo.computeVertexNormals();
  return geo;
}
function lights(parent: T.Group, root: T.Group, weights: T.Vector3) {
  const geo = pennant();
  const bulbs: number[] = [];
  const fabric = [0xbd3c15, 0xffdb86, 0xc44222, 0xe68c20];
  function line(a: T.Vector3, b: T.Vector3, sag: number, segments: number) {
    const point = (u: number) => {
      const p = a.clone().lerp(b, u);
      p.y -= sag * 4 * u * (1 - u);
      return p;
    };
    for (let i = 0; i < segments; i++) {
      const start = point(i / segments),
        end = point((i + 1) / segments);
      beam(root, start, end, 0.074, 0x382222);
      const mid = point((i + 0.5) / segments);
      const angle = Math.atan2(end.z - start.z, end.x - start.x);
      const h = group(root, mid.x, mid.y, mid.z);
      h.rotation.y = -angle;
      const slope = Math.asin((end.y - start.y) / start.distanceTo(end));
      const flag = shape(
        h,
        geo,
        fabric[i % 4],
        0.668 * Math.sin(slope),
        -0.669 * Math.cos(slope),
        0,
        1.33,
        1.4,
        1,
      );
      flag.rotation.z = slope;
      if (i === 0) continue;
      cyl(root, iron, start.x, start.y - 0.17, start.z, 0.092, 0.35);
      bulbs.push(start.x, start.y - 0.395, start.z);
    }
  }
  function pole(x: number, z: number, height: number) {
    cyl(root, 0x754836, x, height * 0.5, z, 0.18, height);
    cyl(root, iron, x, height, z, 0.215, 0.41);
    return new V(x, height, z);
  }
  const anchor = world(-2.51, 6.25);
  const a = pole(-39, -4, 24.75),
    b = pole(-37, 33, 12),
    c = pole(37, 33, 14);
  line(a, new V(anchor.x, 10.18, anchor.z), 4.63, 20);
  line(b, c, 5.7, 30);
  line(c, pole(39, -29, 19), 3.65, 26);
  const points = new T.BufferGeometry();
  points.setAttribute("position", new T.Float32BufferAttribute(bulbs, 3));
  // One draw for circular glass, hot filament and soft halo at every depth.
  const material = new T.ShaderMaterial({
    uniforms: { beats: { value: weights } },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
     void main(){
       vec4 p=modelViewMatrix*vec4(position,1.);
       gl_Position=projectionMatrix*p;
       gl_PointSize=clamp(455./max(1.,-p.z),3.,100.);
     }`,
    fragmentShader: `
     uniform vec3 beats;
     ${fogShader}
     void main(){
       float d=length(gl_PointCoord-.5)*2.;
       float glass=1.-smoothstep(.2,.3,d);
       float glow=(.71+.44*(1.-beats.x))*pow(max(0.,1.-d),2.65);
       vec3 c=vec3(1.,.51,.094)*glow+vec3(1.,.83,.44)*glass;
       float fade=1.-.84*beats.y*fogOpacity(1./gl_FragCoord.w,0.,beats.y);
       gl_FragColor=vec4(c*fade,1.);
     }`,
  });
  parent.add(new T.Points(points, material));
}
function cupola(root: T.Group) {
  const top = group(root, 0, 10.96, 2.96);
  top.scale.y = 1.24;
  box(top, iron, 0, 0.36, 0, 2.38, 1.76, 2.38);
  for (let i = 0; i < 4; i++) {
    const vent = group(top);
    vent.rotation.y = (i * Math.PI) / 2;
    box(vent, oak, 1.14, 0.42, 1.17, 0.19, 1.89, 0.19);
    for (let j = 0; j < 6; j++)
      box(
        vent,
        0x89613f,
        0,
        0.03 + j * 0.212,
        1.18,
        2.1,
        0.109,
        0.18,
      ).rotation.x = 0.29;
    box(vent, 0x4b3225, 0, 1.37, 1.43, 2.95, 0.15, 0.13);
  }
  shape(
    top,
    new T.CylinderGeometry(0.032, 2.11, 1.08, 4),
    0xa54222,
    0,
    1.94,
    0,
    1,
    1,
    1,
  ).rotation.y = Math.PI / 4;
  const vane = group(top, 0, 2.99, 0);
  vane.rotation.y = -0.28;
  cyl(vane, iron, 0, 0.05, 0, 0.071, 1.5);
  orb(vane, 0xd18d37, 0, -0.35, 0, 0.18);
  box(vane, iron, 0, 0.12, 0, 2.55, 0.085, 0.097);
  shape(
    vane,
    new T.ConeGeometry(0.21, 0.41, 4),
    iron,
    -1.23,
    0.12,
    0,
    1,
    1,
    1,
  ).rotation.z = Math.PI / 2;
  for (const d of [-1, 1])
    box(vane, iron, 1.17, 0.12 + d * 0.116, 0, 0.49, 0.088, 0.08).rotation.z =
      d * 0.51;
  // Silhouette of the small copper rooster.
  orb(vane, iron, 0, 0.94, 0, 0.51, 0.31, 0.12);
  orb(vane, iron, 0.34, 1.13, 0, 0.2, 0.37, 0.11).rotation.z = -0.42;
  orb(vane, iron, 0.5, 1.39, 0, 0.18);
  box(vane, iron, 0.695, 1.38, 0, 0.27, 0.078, 0.073);
  for (let i = 0; i < 3; i++) {
    box(vane, iron, 0.36 + i * 0.1, 1.55, 0, 0.06, 0.17, 0.061);
    orb(vane, iron, -0.51, 1.11 + i * 0.09, 0, 0.45, 0.109, 0.07).rotation.z =
      -0.35 * i;
  }
}
function wagonWheel(root: T.Group) {
  const wheel = group(root, 5.25, 1.17, barn.h + 0.62);
  wheel.rotation.x = -0.19;
  ring(wheel, iron, 0, 0, 0, 1.15, 0.122);
  ring(wheel, oak, 0, 0, 0.025, 1.06, 0.104);
  for (let i = 0; i < 6; i++)
    box(wheel, oak, 0, 0, 0, 0.099, 2.15, 0.11).rotation.z = (Math.PI * i) / 6;
  cyl(wheel, oak, 0, 0, 0, 0.24, 0.47).rotation.x = Math.PI / 2;
  cyl(wheel, iron, 0, 0, 0, 0.125, 0.51).rotation.x = Math.PI / 2;
}
function gourds(root: T.Group) {
  const skin = new T.SphereGeometry(1, 32, 9);
  const p = skin.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      k = 0.965 + 0.078 * Math.cos(8 * Math.atan2(z, x));
    p.setXYZ(i, x * k, p.getY(i) * (0.91 + 0.24 * Math.hypot(x, z)), z * k);
  }
  skin.computeVertexNormals();
  function pumpkin(x: number, z: number, r: number, c: number) {
    const f = group(root, x, r * 0.78, z);
    shape(f, skin, c, 0, 0, 0, r, 0.876 * r, r).rotation.y = x;
    cyl(f, 0x66522a, 0, 1.02 * r, 0, r * 0.139, r * 0.39).rotation.z = -0.38;
  }
  pumpkin(-10.44, 7.77, 0.57, 0xea5913);
  pumpkin(-9.57, 7.95, 0.39, 0xff842a);
  pumpkin(-11.25, 7.14, 0.48, 0xb64c17);
  pumpkin(-10.98, 7.94, 0.27, 0xd99947);
}
function litter(parent: T.Group, rand: () => number) {
  const material = new T.MeshLambertMaterial({ side: T.DoubleSide });
  const outline = new T.Shape();
  const points = [
    [0, 0.67],
    [0.13, 0.37],
    [0.26, 0.45],
    [0.22, 0.21],
    [0.53, 0.32],
    [0.41, 0.03],
    [0.65, -0.04],
    [0.23, -0.27],
    [0.39, -0.45],
    [0.03, -0.39],
    [0, -0.62],
    [-0.04, -0.42],
    [-0.37, -0.43],
    [-0.28, -0.24],
    [-0.64, 0],
    [-0.43, 0.04],
    [-0.54, 0.34],
    [-0.21, 0.17],
    [-0.26, 0.47],
    [-0.12, 0.34],
  ];
  for (const [x, y] of points) outline.lineTo(x, y);
  const leaf = new T.InstancedMesh(new T.ShapeGeometry(outline), material, 860);
  const o = new T.Object3D(),
    color = new T.Color();
  const tints = [0xc84a1a, 0xe29b37, 0x9f4f28, 0xffbd4a];
  let leaves = 0;
  for (let i = 0; i < 690; i++) {
    const x = rand() * 74 - 37,
      z = rand() * 62 - 31;
    if (
      (x > 7 && x < 26 && z < -0.5 && z > -20) ||
      Math.abs(0.952 * (x - 17) + 0.305 * (z + 10)) < 3.6
    )
      continue;
    for (
      let j = 0;
      j < (i % 3 ? 1 : 3) && leaves < leaf.instanceMatrix.count;
      j++
    ) {
      o.position.set(x + rand() * 1.08, 0.015, z + rand() * 1.2);
      o.rotation.set(-1.57, 0, rand() * 6.28, "XYZ");
      o.scale.setScalar(0.156 + rand() * 0.24);
      o.updateMatrix();
      leaf.setMatrixAt(leaves, o.matrix);
      leaf.setColorAt(leaves++, color.setHex(tints[leaves % 4]));
    }
  }
  leaf.count = leaves;
  parent.add(leaf);
  return plantVisibility(leaf, 0.01);
}
export function fairProps(parent: T.Group, weights: T.Vector3) {
  let seed = 782;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const root = group(parent),
    front = group(root, barn.x, 0, barn.z);
  front.rotation.y = barn.yaw;
  cupola(front);
  // Long fascia boards mask the exposed ends of the sheet-metal roof.
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      box(
        front,
        0x6a371c,
        3.8 * side,
        9.16,
        6.36 * end,
        8.94,
        0.578,
        0.132,
      ).rotation.z = -side * 0.46;
      box(
        front,
        0xb36a37,
        3.8 * side,
        9.42,
        6.39 * end,
        9.16,
        0.102,
        0.164,
      ).rotation.z = -side * 0.46;
    }
  }
  box(front, 0xa34b26, 0, 11.31, 0, 0.49, 0.18, 12.85);
  wagonWheel(front);
  gourds(root);
  // The far silo picks up the roof colours and iron bands of the mill.
  const silo = group(root, 43, 0, 0);
  shape(
    silo,
    new T.ConeGeometry(3.58, 2.1, 12),
    0x973b1d,
    0,
    11.02,
    0,
    1,
    1,
    1,
  );
  cyl(silo, 0x44332f, 0, 10, 0, 3.55, 0.14);
  cyl(silo, 0x9a4222, 0, 8.5, 0, 3.03, 0.86);
  cyl(silo, 0xffd286, 0, 7.88, 0, 3.025, 0.23);
  for (const z of [-0.48, 0.48]) box(silo, iron, -3.11, 5, z, 0.1, 10.36, 0.1);
  for (let i = 0; i < 22; i++)
    box(silo, iron, -3.14, 0.24 + 0.46 * i, 0, 0.088, 0.084, 1.04);
  const mill = windmill(root, parent);
  lights(parent, root, weights);
  scarecrow(root);
  hamlet(root, 12, -68, -0.25, 3);
  hamlet(root, 68, 20, -1.72, 1);
  hamlet(root, 29, 82, 2.78, 2);
  const props = bakeSections(root);
  const leaves = litter(parent, rand);
  const hay = group(parent);
  // Face the bound side toward the yard, as it is in the hayloft.
  for (const { origin, angle, layers } of [
    {
      origin: world(hayStack.x, hayStack.z),
      angle: barn.yaw,
      layers: hayStack.layers,
    },
    { origin: { x: -13, z: -33.15 }, angle: 0, layers: 2 },
    { origin: { x: -29, z: 33.15 }, angle: Math.PI, layers: 2 },
    { origin: { x: 39.1, z: -22 }, angle: -Math.PI / 2, layers: 2 },
  ]) {
    const stack = group(hay, origin.x, 0, origin.z);
    stack.rotation.y = angle;
    for (let i = 0; i < layers; i++) {
      bale(stack, 0, 0.462 + i * 0.92, 0, rand, 0);
      if (i + 1 < layers)
        bale(
          stack,
          hayStack.spacing,
          0.462 + i * 0.92,
          hayStack.stagger,
          rand,
          0,
        );
    }
  }
  const stacks = bakeSections(hay, classicFinish("props"));
  return {
    cull(view: T.Frustum, eye: T.Vector3, range: number) {
      props(view);
      stacks(view);
      leaves(view, eye, range);
    },
    turn(time: number) {
      mill.rotation.z = time * 0.203;
    },
  };
}
