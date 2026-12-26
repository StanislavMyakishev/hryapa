import * as T from "three";
import { bake, baseMaterial, box, cyl, group, shape, tip } from "./shapes";
import { surface } from "./retro";

// The car travels along -X. We sit behind the front passenger looking out
// towards -Z, with the road crossing the bottom edge of the side window.
function cabin(parent: T.Group) {
  const shell = group(parent);
  const vinyl = 0x533527,
    seal = 0x191717,
    piping = 0xa27855;
  const door = group(shell, 0, 0, -0.55);
  box(door, vinyl, 0, 0.69, 0, 2.4, 0.72, 0.105);
  box(door, 0x331e18, 0, 0.963, 0.055, 2.4, 0.14, 0.019);
  for (let i = -23; i <= 23; i++) {
    box(door, 0x62402d, i * 0.044, 0.957, 0.067, 0.041, 0.12, 0.008);
  }
  for (const [y, w, c] of [
    [0.89, 0.012, piping],
    [1.028, 0.008, 0xb7a58d],
    [1.054, 0.052, 0x493227],
    [1.08, 0.009, 0x926749],
    [1.091, 0.017, seal],
    [1.1, 0.004, 0x998276],
    [1.542, 0.043, seal],
    [1.579, 0.036, vinyl],
    [1.61, 0.035, piping],
  ])
    box(door, c, 0, y, y < 1.04 ? 0.065 : 0, 2.4, w, y < 1.04 ? 0.017 : 0.11);
  box(shell, 0x483a31, 0, 1.67, -0.21, 2.5, 0.115, 1.45);
  const pillar = (x: number, angle: number, width: number) => {
    const post = group(door, x, 1.31, 0);
    post.rotation.z = angle;
    box(post, seal, 0, 0, 0, width + 0.048, 0.57, 0.094);
    box(post, 0x553f30, 0, 0, 0.045, width, 0.53, 0.045);
    for (const side of [-1, 1])
      box(post, piping, side * width * 0.48, 0, 0.069, 0.005, 0.51, 0.005);
  };
  pillar(-0.586, -0.055, 0.108);
  box(door, seal, -0.585, 1.43, 0.082, 0.068, 0.078, 0.032);
  box(door, 0x948e80, -0.585, 1.424, 0.104, 0.054, 0.012, 0.014);
  box(door, 0x261f20, -0.603, 1.196, 0.117, 0.044, 0.476, 0.006).rotation.z =
    -0.082;
  pillar(0.583, 0.27, 0.18);
  box(door, 0x493a30, 1, 1.31, 0, 0.8, 0.63, 0.12);
  // Quarter glass, lock pin, recessed chrome door release and window crank.
  box(door, seal, 0.335, 1.302, 0, 0.022, 0.456, 0.045).rotation.z = 0.07;
  box(door, 0x968679, 0.331, 1.303, 0.024, 0.005, 0.433, 0.005).rotation.z =
    0.07;
  cyl(door, seal, -0.378, 1.108, 0.033, 0.009, 0.05);
  cyl(door, 0x9a8f7e, -0.378, 1.119, 0.033, 0.004, 0.051);
  cyl(door, seal, -0.378, 1.144, 0.033, 0.011, 0.021);
  box(door, 0x9f8465, -0.259, 0.96, 0.076, 0.157, 0.061, 0.015);
  box(door, seal, -0.259, 0.96, 0.086, 0.145, 0.052, 0.016);
  box(door, 0x8c8275, -0.276, 0.957, 0.101, 0.096, 0.021, 0.016).rotation.y =
    -0.14;
  box(door, 0xd1c4a8, -0.276, 0.966, 0.111, 0.094, 0.006, 0.004).rotation.y =
    -0.14;
  for (const [x, y, z, r, color] of [
    [0.149, 0.948, 0.08, 0.034, seal],
    [0.149, 0.948, 0.093, 0.02, 0xb5a98e],
    [0.046, 0.994, 0.117, 0.022, seal],
  ]) {
    cyl(door, color, x, y, z, r, 0.026).rotation.x = Math.PI / 2;
  }
  box(door, 0x938776, 0.096, 0.971, 0.096, 0.115, 0.018, 0.012).rotation.z =
    -0.418;
  box(door, 0xcac1ab, 0.1, 0.98, 0.103, 0.101, 0.003, 0.004).rotation.z =
    -0.418;

  const seat = group(shell, -0.452, 0, -0.179);
  seat.rotation.y = 0.034;
  for (const d of [-1, 1])
    cyl(seat, 0x8e816b, 0, 1.245, d * 0.082, 0.009, 0.15);
  // Round the corners of the vinyl headrest and seat back, leaving their
  // broad faces flat like the low-poly dashboard trim.
  const cushion = new T.BoxGeometry(1, 1, 1, 6, 6, 8);
  const points = cushion.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const p = new T.Vector3().fromBufferAttribute(points, i);
    const core = p.clone().clampScalar(-0.32, 0.32);
    p.sub(core).setLength(0.18).add(core);
    points.setXYZ(i, p.x, p.y, p.z);
  }
  cushion.computeVertexNormals();
  for (const [y, w, h, d] of [
    [0.89, 0.171, 0.67, 0.556],
    [1.368, 0.15, 0.169, 0.39],
  ]) {
    shape(seat, cushion, 0x59372a, 0, y, 0, w, h, d);
    shape(seat, cushion, 0x86563d, -0.018, y, 0, 0.008, h + 0.006, d + 0.006);
    for (let i = -2; i <= 2; i++)
      box(seat, 0x2d1b14, w / 2, y, (i * d) / 7, 0.003, h * 0.7, 0.003);
  }
  const upholstery = baseMaterial.clone();
  bake(shell, upholstery);

  // A hint of green tint on the glass.
  const glass = new T.Mesh(
    new T.PlaneGeometry(1.15, 0.445),
    new T.MeshBasicMaterial({
      color: 0xb8c9a5,
      transparent: true,
      opacity: 0.043,
      depthWrite: false,
    }),
  );
  glass.position.set(0, 1.31, -0.577);
  parent.add(glass);
  return upholstery;
}

function farmhouse(parent: T.Group) {
  const barn = group(parent, 0, 0, -43);
  barn.rotation.y = -0.22;
  box(barn, 0x89533a, 0, 3.8, 0, 14, 7.6, 11.4);
  const ridge = group(barn, 0, 7.6, 0);
  for (let i = -14; i <= 14; i++) {
    const height = 11 - 0.246 * Math.abs(i);
    box(
      barn,
      i % 3 ? 0x9e6949 : 0x815439,
      i * 0.475,
      height / 2,
      5.75,
      0.449,
      height,
      0.12,
    );
  }
  for (const s of [-1, 1]) {
    box(ridge, 0x413731, 3.62 * s, 1.61, 0, 8.48, 0.26, 12.5).rotation.z =
      -s * 0.46;
    box(ridge, 0x725542, 3.62 * s, 1.61, 6.32, 8.48, 0.31, 0.19).rotation.z =
      -s * 0.46;
    box(barn, 0x39241c, s * 6.86, 3.8, 5.89, 0.3, 7.6, 0.23);
    box(barn, 0x211c1a, s * 5.25, 4, 5.94, 1.6, 1.9, 0.14);
    box(barn, 0xb49978, s * 5.25, 4, 6.1, 1.6, 0.096, 0.09);
    box(barn, 0xb49978, s * 5.25, 4, 6.1, 0.095, 1.9, 0.09);
  }
  box(barn, 0x261d1b, 0, 2.86, 5.88, 7, 5.72, 0.17);
  box(barn, 0x412d22, 0, 5.86, 6, 9, 0.27, 0.2);
  box(barn, 0x281e17, 0, 8.145, 5.92, 1.98, 1.65, 0.15);
  for (let i = 0; i < 5; i++)
    box(barn, 0x855536, 0, 7.6 + i * 0.29, 6.04, 1.95, 0.09, 0.1);
  const silo = group(parent, 12, 0, -48);
  cyl(silo, 0x818076, 0, 7, 0, 3.42, 14);
  for (let i = 0; i < 6; i++)
    cyl(silo, 0x463f33, 0, 1 + i * 2.35, 0, 3.47, 0.18);
  tip(silo, 0x583727, 0, 15.2, 0, 3.82, 2.59);
}

function countryside(scene: T.Scene) {
  let seed = 511;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const field = group(scene);
  farmhouse(field);
  const cone = new T.ConeGeometry(1, 1, 7);
  const crown = new T.SphereGeometry(1, 6, 4);
  function tree(x: number, z: number, h: number, pine: boolean) {
    box(field, 0x50351f, x, h * 0.33, z, 0.042 * h, 0.68 * h, 0.047 * h);
    for (let i = 0; i < 3; i++) {
      const d = h * (0.23 - i * 0.03);
      if (pine)
        shape(
          field,
          cone,
          [0x233326, 0x30452e, 0x445436][i],
          x,
          h * (0.41 + i * 0.188),
          z,
          d,
          h * 0.51,
          d,
        );
      else
        shape(
          field,
          crown,
          [0x4c572b, 0x65642d, 0x8a7332][i],
          x + d * (random() - 0.5),
          h * (0.57 + i * 0.13),
          z,
          d,
          h * 0.199,
          d,
        );
    }
  }
  for (let i = 0; i < 75; i++) {
    const x = random() * 288 - 85;
    shape(
      field,
      crown,
      0x485033,
      x,
      -1,
      -64 - random() * 15,
      14,
      4 + 12 * random(),
      12,
    );
    tree(x, -47 - random() * 14, 6 + random() * 11, true);
  }
  for (let x = -32; x < 152; x += 3.8 + random() * 6.8) {
    if (Math.abs(x) < 12) continue;
    tree(x, -5 - random() * 5, 5 + random() * 7, random() > 0.45);
    if (random() < 0.54)
      tree(x + 2, -12 - random() * 5, 4 + random() * 4, true);
  }
  for (let x = -26; x < 148; x += 2.9) {
    if (Math.abs(x) < 5.4) continue;
    box(field, 0x4c3424, x, 0.71, -11.2, 0.185, 1.5, 0.18).rotation.z =
      (random() - 0.5) * 0.13;
    for (const y of [0.5, 1.09])
      box(field, 0x885a37, x + 1.43, y, -11.34, 2.94, 0.16, 0.105);
  }
  for (let x = -17; x < 170; x += 28) {
    box(field, 0x412d22, x, 3.81, -7.2, 0.23, 7.62, 0.22);
    box(field, 0x523b29, x, 7.25, -7.2, 0.21, 0.18, 1.77);
    for (const side of [-1, 1])
      for (let n = 0; n < 6; n++) {
        const sag = (a: number) => 7.51 - 0.85 * Math.sin((a * Math.PI) / 6);
        const h1 = sag(n),
          h2 = sag(n + 1);
        box(
          field,
          0x2a2119,
          x + (28 * (n + 0.5)) / 6,
          (h1 + h2) / 2,
          -7.2 + side * 0.69,
          4.73,
          0.038,
          0.035,
        ).rotation.z = Math.atan(((h2 - h1) * 6) / 28);
      }
  }
  for (let i = 0; i < 21; i++) {
    const x = random() * 139 - 4;
    if (x < 12) continue;
    cyl(field, 0xb28949, x, 1, -17 - random() * 19, 1, 1.85).rotation.x =
      Math.PI / 2;
  }
  for (let i = 0; i < 230; i++) {
    const x = random() * 166 - 19;
    if (Math.abs(x) < 4.2) continue;
    shape(
      field,
      cone,
      i % 2 ? 0x69662c : 0x555832,
      x,
      0.17,
      -3 - random() * 2.5,
      0.19,
      random() * 0.74,
      0.16,
    );
  }
  bake(field);

  const soil = new T.MeshLambertMaterial({ color: 0x5c572b });
  const dirt = new T.TextureLoader().load(
    new URL("./assets/textures/mud.jpg", import.meta.url).href,
    (texture) => {
      soil.map = surface(texture);
      soil.color.setHex(0xb6b972);
      soil.needsUpdate = true;
    },
  );
  dirt.colorSpace = T.SRGBColorSpace;
  dirt.wrapS = dirt.wrapT = T.RepeatWrapping;
  dirt.repeat.set(38, 18);
  const floor = new T.Mesh(new T.PlaneGeometry(245, 110), soil);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(55, 0, -45);
  scene.add(floor);
  const lanes = group(scene);
  for (let i = 0; i < 22; i++)
    box(
      lanes,
      i % 2 ? 0x80622e : 0x9c813e,
      78,
      0.031,
      -13 - i * 1.22,
      123,
      0.124,
      1.21,
    );
  box(lanes, 0x8b6846, 0, 0, -20, 7.1, 0.05, 38);
  for (const x of [-1.17, 1.17])
    box(lanes, 0x60442e, x, 0.025, -20, 0.55, 0.02, 39);
  box(lanes, 0x7d6854, 55, 0, -0.1, 220, 0.044, 6.4);
  bake(lanes);
}

export function arrivalView() {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(64, 1, 0.018, 148);
  const car = group(scene);
  const sky = new T.Mesh(
    new T.SphereGeometry(128, 18, 14),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}",
      fragmentShader: `varying vec3 v;
    void main(){
      vec3 n=normalize(v);
      vec2 p=n.xz/(max(n.y,0.)+.12);
      float f=0.;
      for(int i=0;i<4;i++){f+=sin(p.x+sin(p.y*1.5))*cos(p.y+sin(p.x*.8))/float(i+1);p=mat2(1.7,-1.1,1.1,1.7)*p;}
      vec3 c=mix(vec3(.74,.725,.67),vec3(.21,.26,.29),smoothstep(.0,.8,n.y))+f*.052;
      c+=vec3(.39,.30,.18)*exp(-distance(n,normalize(vec3(-.51,.32,-1.)))*5.);
      gl_FragColor=vec4(c,1.);
    }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);
  scene.fog = new T.FogExp2(0xb6b4a7, 0.014);
  scene.add(new T.HemisphereLight(0xe3e6ee, 0x857663, 1.64));
  const sun = new T.DirectionalLight(0xffedc8, 2.74);
  sun.position.set(-5, 7, 2);
  scene.add(sun);
  countryside(scene);
  const upholstery = cabin(car);
  car.add(camera);
  return (
    renderer: T.WebGLRenderer,
    aspect: number,
    progress: number,
    reduced: boolean,
  ) => {
    const t = T.MathUtils.clamp(progress, 0, 1);
    // Cruise at a constant speed, then brake to a complete stop at the gate.
    const remaining = t < 0.7 ? 0.83 - t : Math.max(0, 0.96 - t) ** 2 / 0.52;
    car.position.x = remaining * (reduced ? 63 : 137);
    const motion = reduced ? 0 : Math.min(1, remaining * 32);
    const shade =
      Math.sin(car.position.x * 0.79) + Math.sin(car.position.x * 1.35);
    upholstery.color.setScalar(1 - motion * 0.19 * Math.max(0, shade));
    const jitter =
      motion * (Math.sin(t * 82) * 0.005 + Math.sin(t * 147) * 0.0026);
    camera.aspect = aspect;
    camera.position.set(0, 1.284 + jitter, 0.047 + 0.16 * (1.85 / aspect - 1));
    camera.rotation.set(
      -0.104 + jitter * 0.34,
      0.115 + motion * 0.03 * Math.sin(t * 8),
      jitter * 0.44,
      "YXZ",
    );
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };
}
