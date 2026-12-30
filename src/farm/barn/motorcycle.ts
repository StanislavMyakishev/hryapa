import * as T from "three";
import { bake, box, cyl, group, orb, shape } from "../../render/shapes";
import { grade } from "../../render/retro";

type Point = T.Vector3Tuple;
const tau = Math.PI * 2;
const sides = [-1, 1];
const red = 0xe2231a,
  wine = 0x7d1114,
  cream = 0xffe6a1;
const ink = 0x17151c,
  iron = 0x42404a,
  silver = 0xe8f5fb,
  brass = 0xffaf49;
const rear = -1.31,
  front = 1.36;
const up = new T.Vector3(0, 1, 0);
const tube = new T.CylinderGeometry(1, 1, 1, 8);
const disc = new T.CylinderGeometry(1, 1, 1, 24);

function rod(
  parent: T.Group,
  color: number,
  radius: number,
  a: Point,
  b: Point,
) {
  const d = new T.Vector3(...b).sub(new T.Vector3(...a));
  const [x, y, z] = new T.Vector3(...a).addScaledVector(d, 0.5).toArray();
  shape(
    parent,
    tube,
    color,
    x,
    y,
    z,
    radius,
    d.length(),
    radius,
  ).quaternion.setFromUnitVectors(up, d.normalize());
}

function bend(parent: T.Group, color: number, radius: number, path: Point[]) {
  const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
  const geo = new T.TubeGeometry(curve, path.length * 3, radius, 8);
  shape(parent, geo, color, 0, 0, 0, 1, 1, 1);
}

function plate(
  parent: T.Group,
  color: number,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
) {
  shape(parent, r < 0.07 ? tube : disc, color, x, y, z, r, h, r).rotation.x =
    Math.PI / 2;
}

function wheel(
  rubber: T.Group,
  metal: T.Group,
  paint: T.Group,
  x: number,
  radius: number,
  width: number,
  rotating?: T.Group,
) {
  const fixed = [rubber, metal, paint] as const;
  if (rotating) {
    // Hub-relative geometry keeps the mudguard and forks fixed while riding.
    rubber = metal = paint = group(rotating, -x, -radius);
  }
  const frontWheel = x === front;
  const rim = radius - (frontWheel ? 0.19 : 0.225);
  const arc = (
    parent: T.Group,
    color: number,
    r: number,
    thickness: number,
    z: number,
    depth = thickness,
    from = 0,
    to = tau,
  ) => {
    const segments = Math.ceil((32 * (to - from)) / tau);
    const geo = new T.TorusGeometry(
      r,
      thickness,
      thickness < 0.04 ? 4 : 8,
      segments,
      to - from,
    );
    shape(
      parent,
      geo,
      color,
      x,
      radius,
      z,
      1,
      1,
      depth / thickness,
    ).rotation.z = from;
  };
  const wall = (radius - rim) / 2,
    middle = radius - wall;
  arc(rubber, 0x201e24, middle, wall, 0, width);
  for (let i = 0; i < 36; i++) {
    const a = (tau * i) / 36;
    const tread = box(
      rubber,
      0x353239,
      x + (radius - 0.017) * Math.cos(a),
      radius + (radius - 0.017) * Math.sin(a),
      0,
      0.031,
      0.053,
      width * 1.58,
    );
    tread.rotation.set(i % 2 ? 0.18 : -0.18, 0, a, "ZXY");
  }
  arc(metal, 0x858591, rim, 0.03, 0, width * 0.67);
  for (const s of sides) {
    arc(paint, cream, middle, 0.026, s * (width - 0.008), 0.013);
    arc(metal, silver, rim, 0.022, s * width * 0.65);
    arc(rubber, ink, rim + 0.032, 0.014, s * width * 0.75);
    for (let i = 0; i < 14; i++) {
      const a = (tau * i) / 14 + (s > 0 ? 0 : Math.PI / 14),
        b = a + s * 0.48;
      rod(
        metal,
        s > 0 ? silver : 0x9ca5ba,
        0.008,
        [x + 0.11 * Math.cos(b), radius + 0.11 * Math.sin(b), s * 0.098],
        [x + rim * Math.cos(a), radius + rim * Math.sin(a), s * width * 0.47],
      );
    }
    plate(metal, silver, x, radius, s * 0.106, 0.146, 0.039);
    plate(rubber, iron, x, radius, s * 0.132, 0.105, 0.02);
    plate(metal, brass, x, radius, s * 0.147, 0.062, 0.025);
  }
  plate(rubber, iron, x, radius, 0, 0.135, 0.21);
  plate(metal, silver, x, radius, 0, 0.039, 0.49);

  if (rotating) {
    bake(rotating);
    [rubber, metal, paint] = fixed;
  }
  const start = frontWheel ? 0.56 : 0.41,
    end = frontWheel ? 2.71 : 2.96;
  arc(paint, red, radius + 0.078, 0.045, 0, width + 0.046, start, end);
  for (const s of sides) {
    const z = s * (width + 0.04);
    arc(paint, cream, radius + 0.075, 0.012, z, 0.012, start, end);
    const a = frontWheel ? 2.52 : 2.44;
    rod(
      metal,
      silver,
      0.017,
      [x, radius, s * 0.183],
      [
        x + (radius + 0.075) * Math.cos(a),
        radius + (radius + 0.075) * Math.sin(a),
        z,
      ],
    );
  }
}

// Sculpt the tank and leather saddle from matching latitude bands. Separate
// strips keep the pinstripes sharp even when the tank is only a few pixels high.
function body(paint: T.Group, leather: T.Group, metal: T.Group) {
  const tank = (x: number, y: number, z: number): Point => [
    0.25 + 0.59 * x,
    1.494 + 0.12 * x + (0.292 + 0.073 * x) * y,
    (0.313 + 0.088 * x) * z,
  ];
  const seat = (x: number, y: number, z: number): Point => [
    -0.797 + 0.553 * x,
    1.363 + 0.098 * y + 0.107 * x * x - 0.06 * x,
    (0.307 - 0.103 * x) * z,
  ];
  function bands(parent: T.Group, surface: typeof tank, colors: number[][]) {
    let start = 0;
    for (const [end, color] of colors) {
      const geo = new T.SphereGeometry(
        1,
        24,
        Math.ceil((end - start) * 6),
        0,
        tau,
        start,
        end - start,
      );
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++)
        p.setXYZ(i, ...surface(p.getX(i), p.getY(i), p.getZ(i)));
      geo.computeVertexNormals();
      shape(parent, geo, color, 0, 0, 0, 1, 1, 1);
      start = end;
    }
  }
  bands(paint, tank, [
    [1.31, red],
    [1.365, brass],
    [1.735, cream],
    [1.79, brass],
    [2.45, red],
    [Math.PI, wine],
  ]);
  bands(leather, seat, [
    [1.41, 0x733e29],
    [1.55, 0xd18c52],
    [2, 0x41231d],
    [Math.PI, ink],
  ]);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.213,
      r = Math.sqrt(1 - x * x);
    const seam = Array.from({ length: 7 }, (_, j) => {
      const a = (j - 3) * 0.463;
      return seat(x, r * Math.cos(a), r * Math.sin(a));
    });
    bend(leather, 0x381c17, 0.008, seam);
  }
  cyl(metal, iron, 0.52, 1.843, 0, 0.083, 0.024);
  cyl(metal, silver, 0.52, 1.864, 0, 0.07, 0.023);
  // Raised enamel pig badge with a pair of brass speed lines.
  for (const s of sides) {
    const badge = group(paint, 0.39, 1.527, 0.327 * s);
    badge.rotation.z = 0.19;
    plate(badge, wine, 0, 0, 0, 0.092, 0.012);
    plate(badge, brass, 0, 0, s * 0.01, 0.078, 0.013);
    orb(badge, 0xfa7051, 0, 0, s * 0.016, 0.066, 0.048, 0.012);
    for (const side of sides) {
      orb(badge, ink, side * 0.025, 0, s * 0.028, 0.011, 0.021, 0.005);
      box(
        badge,
        brass,
        -0.129,
        side * 0.019,
        -s * 0.011,
        0.095,
        0.013,
        0.012,
      ).rotation.y = -s * 0.18;
    }
  }
}

function chassis(matte: T.Group, paint: T.Group, metal: T.Group) {
  for (const s of sides) {
    const z = 0.176 * s;
    bend(paint, wine, 0.049, [
      [-1.42, 0.65, z],
      [-0.71, 0.55, z],
      [-0.45, 0.34, z],
      [0.36, 0.34, z],
      [0.61, 0.48, z],
      [0.76, 1.24, z],
      [0.89, 1.55, 0],
    ]);
    rod(matte, ink, 0.055, [-0.12, 0.36, z], [-0.68, 1.29, z]);
    rod(paint, red, 0.048, [-1.23, 1.383, z], [0.78, 1.232, z]);
    rod(matte, iron, 0.049, [rear, 0.655, 0.22 * s], [-0.39, 0.648, 0.22 * s]);
    // Rear shock with a wound spring.
    const shock = group(metal, rear, 0.655, 0.237 * s);
    shock.rotation.z = -0.49;
    cyl(shock, silver, 0, 0.397, 0, 0.036, 0.794);
    cyl(shock, iron, 0, 0.14, 0, 0.061, 0.274);
    for (const y of [0.256, 0.715]) cyl(shock, brass, 0, y, 0, 0.083, 0.053);
    const coils = Array.from(
      { length: 64 },
      (_, i) =>
        new T.Vector3(
          0.071 * Math.cos(i * 0.7),
          0.26 + i * 0.0071,
          0.071 * Math.sin(i * 0.7),
        ),
    );
    shape(
      shock,
      new T.TubeGeometry(new T.CatmullRomCurve3(coils), 64, 0.015, 4),
      silver,
      0,
      0,
      0,
      1,
      1,
      1,
    );
    plate(metal, brass, rear, 0.655, 0.28 * s, 0.041, 0.039);
    box(paint, red, -0.64, 1.041, z, 0.432, 0.298, 0.099).rotation.z = 0.15;
    for (let i = 0; i < 3; i++)
      box(
        metal,
        silver,
        -0.66,
        1.112 - 0.056 * i,
        0.23 * s,
        0.274 - 0.048 * i,
        0.022,
        0.012,
      ).rotation.z = 0.15;
    rod(metal, silver, 0.035, [-0.22, 0.458, z], [-0.22, 0.458, 0.41 * s]);
    plate(matte, ink, -0.22, 0.458, 0.476 * s, 0.047, 0.18);
  }
  // Chain runs behind the crankcase. The near side carries both exhausts.
  plate(matte, iron, rear, 0.655, -0.153, 0.221, 0.039);
  for (const s of sides)
    rod(
      matte,
      ink,
      0.022,
      [rear, 0.655 + s * 0.211, -0.157],
      [-0.375, 0.657 + s * 0.103, -0.157],
    );
  rod(metal, silver, 0.029, [-0.47, 0.422, 0.197], [-0.685, 0.025, 0.52]);
  box(matte, iron, -0.684, 0.015, 0.52, 0.163, 0.03, 0.095);
  box(matte, ink, -1.944, 0.965, 0, 0.108, 0.146, 0.224).rotation.z = 0.35;
  orb(paint, 0xef2616, -1.996, 0.98, 0, 0.061, 0.054, 0.099);
}

function engine(matte: T.Group, metal: T.Group, removable?: T.Group) {
  for (const s of sides) {
    const head = group(metal, 0.041, 0.674, 0);
    head.rotation.z = s * 0.48;
    const front = s === -1 ? removable : undefined;
    const top = front ? group(front, 0.041, 0.674, 0) : head;
    top.rotation.z = head.rotation.z;
    if (front) {
      box(head, 0x252730, 0, 0.26, 0, 0.235, 0.268, 0.346);
      box(top, 0x252730, 0, 0.467, 0, 0.235, 0.146, 0.346);
      cyl(head, iron, 0, 0.397, 0, 0.109, 0.009);
      cyl(head, ink, 0, 0.403, 0, 0.091, 0.007);
      for (const d of sides)
        for (const e of sides)
          cyl(head, silver, 0.102 * d, 0.432, 0.153 * e, 0.009, 0.088);
    } else box(head, 0x252730, 0, 0.333, 0, 0.235, 0.414, 0.346);
    for (let i = 0; i < 7; i++)
      box(
        i > 3 ? top : head,
        i === 6 ? silver : 0xbac7d2,
        0,
        0.225 + i * 0.047,
        0,
        0.304,
        0.019,
        0.423,
      );
    box(top, iron, 0, 0.562, 0, 0.306, 0.066, 0.417);
    box(top, silver, 0, 0.611, 0, 0.33, 0.041, 0.45);
    for (const d of sides) {
      cyl(top, brass, s * 0.092, 0.363, d * 0.212, 0.015, 0.369);
      cyl(top, silver, s * 0.052, 0.362, d * 0.212, 0.012, 0.37);
    }
    bend(front ?? matte, ink, 0.023, [
      [0.04, 1.17, 0.132],
      [0.089 - 0.258 * s, 1.211, 0.2],
      [-0.31 * s, 1.106, 0.227],
    ]);
  }
  plate(matte, iron, -0.247, 0.622, 0, 0.218, 0.526);
  plate(matte, ink, 0.027, 0.638, 0, 0.301, 0.558);
  for (const s of sides) {
    plate(metal, silver, -0.286, 0.616, s * 0.275, 0.184, 0.049);
    plate(metal, 0x97a4ad, 0.027, 0.638, s * 0.288, 0.277, 0.057);
    plate(matte, ink, 0.027, 0.638, s * 0.321, 0.205, 0.019);
    plate(metal, silver, 0.027, 0.638, s * 0.342, 0.177, 0.054);
    plate(metal, brass, 0.027, 0.638, s * 0.373, 0.103, 0.015);
    for (let j = 0; j < 8; j++) {
      const a = (tau * j) / 8;
      plate(
        matte,
        iron,
        0.027 + 0.238 * Math.cos(a),
        0.638 + 0.238 * Math.sin(a),
        s * 0.32,
        0.017,
        0.024,
      );
    }
    for (let j = -1; j <= 1; j++)
      box(
        matte,
        iron,
        0.027,
        0.638 + j * 0.038,
        0.386 * s,
        0.134,
        0.016,
        0.011,
      );
  }
  // Two swept headers terminate in different length, upswept silencers.
  for (const level of [0, 1]) {
    const y = 0.32 + 0.188 * level,
      end = -1.689 + 0.285 * level;
    const start: Point[] = level
      ? [
          [-0.34, 1.054, 0.165],
          [-0.475, 1, 0.352],
          [-0.46, 0.63, 0.413],
          [-0.587, y, 0.411],
        ]
      : [
          [0.401, 1.076, 0.151],
          [0.585, 0.997, 0.351],
          [0.61, 0.53, 0.406],
          [0.438, 0.337, 0.418],
          [0.097, y, 0.418],
        ];
    bend(!level && removable ? removable : metal, silver, 0.058, [
      ...start,
      [-0.756, y, 0.41],
    ]);
    const muffler = group(metal, -0.681, y, 0.41);
    muffler.rotation.z = -0.106;
    const len = -end - 0.681;
    rod(muffler, silver, 0.084, [0.049, 0, 0], [-len, 0, 0]);
    for (const x of [-0.013, -len + 0.026])
      rod(muffler, brass, 0.09, [x, 0, 0], [x - 0.034, 0, 0]);
    // Narrow dark reflection under each polished heat shield.
    box(muffler, 0x646374, -len / 2, -0.032, 0.073, len - 0.085, 0.027, 0.014);
    for (let i = 0; i < 5; i++)
      box(
        muffler,
        iron,
        -0.129 - i * 0.069,
        0.013,
        0.082,
        0.026,
        0.057,
        0.007,
      ).rotation.z = -0.42;
    rod(muffler, ink, 0.064, [-len, 0, 0], [-len - 0.012, 0, 0]);
  }
}

function steering(
  matte: T.Group,
  metal: T.Group,
  paint: T.Group,
  glass: T.Group,
) {
  for (const s of sides) {
    const z = 0.18 * s;
    const fork = group(metal, front, 0.62, z);
    fork.rotation.z = 0.419;
    cyl(fork, silver, 0, 0.656, 0, 0.044, 1.312);
    cyl(fork, 0x8e9ca9, 0, 0.233, 0, 0.064, 0.466);
    for (let j = 0; j < 8; j++)
      cyl(fork, 0x36333b, 0, 0.5 + j * 0.034, 0, 0.071, 0.026);
    cyl(fork, brass, 0, 0.462, 0, 0.078, 0.041);
    cyl(fork, red, 0, 1.024, 0, 0.063, 0.331);
    plate(metal, silver, front, 0.62, s * 0.217, 0.075, 0.045);
    plate(matte, ink, front, 0.62, s * 0.244, 0.036, 0.023);
    bend(metal, silver, 0.029, [
      [0.85, 1.807, 0],
      [0.85, 1.888, z],
      [0.722, 1.998, 0.295 * s],
      [0.596, 1.996, 0.453 * s],
    ]);
    rod(
      matte,
      ink,
      0.042,
      [0.638, 1.996, 0.393 * s],
      [0.512, 1.995, 0.565 * s],
    );
    rod(
      metal,
      brass,
      0.048,
      [0.638, 1.996, 0.393 * s],
      [0.625, 1.996, 0.415 * s],
    );
    rod(
      metal,
      silver,
      0.016,
      [0.663, 1.996, 0.393 * s],
      [0.673, 1.98, 0.574 * s],
    );
    bend(matte, ink, 0.012, [
      [0.661, 1.993, 0.371 * s],
      [0.979, 1.873, 0.292 * s],
      [0.94, 1.448, z],
    ]);
    plate(metal, iron, 1.001, 1.492, 0.257 * s, 0.067, 0.095);
    orb(glass, 0xff8423, 1.042, 1.492, 0.302 * s, 0.054, 0.052, 0.04);
  }
  rod(metal, silver, 0.016, [0.669, 1.98, 0.37], [0.713, 2.1, 0.469]);
  const mirror = group(metal, 0.713, 2.1, 0.469);
  mirror.rotation.y = -0.84;
  plate(mirror, iron, 0, 0, 0, 0.088, 0.042);
  plate(mirror, silver, 0, 0, 0.022, 0.073, 0.008);
  for (const y of [1.42, 1.749])
    box(metal, 0xa7b0b9, front - (y - 0.62) * 0.445, y, 0, 0.152, 0.073, 0.48);
  cyl(matte, ink, 0.758, 1.866, 0, 0.1, 0.141).rotation.z = 0.3;
  cyl(metal, silver, 0.737, 1.936, 0, 0.111, 0.022).rotation.z = 0.3;
  orb(paint, red, 1.099, 1.653, 0, 0.23, 0.211, 0.211);
  for (const [x, r, w, color] of [
    [1.216, 0.223, 0.097, ink],
    [1.268, 0.228, 0.057, silver],
    [1.297, 0.195, 0.026, iron],
  ])
    shape(metal, disc, color, x, 1.653, 0, r, w, r).rotation.z = Math.PI / 2;
  orb(glass, 0xffdda0, 1.298, 1.653, 0, 0.072, 0.191, 0.191);
  orb(glass, 0xfffadc, 1.34, 1.688, 0, 0.036, 0.102, 0.127);
  for (const y of [1.569, 1.737])
    bend(metal, brass, 0.009, [
      [1.283, y, -0.178],
      [1.366, y, 0],
      [1.283, y, 0.178],
    ]);
}

export function motorcycle(parent: T.Object3D, rolling = false): T.Group {
  const root = group(parent);
  root.name = "Motorcycle";
  const matte = group(root),
    metal = group(root),
    paint = group(root),
    glass = group(root);
  for (const [x, r, w] of [
    [rear, 0.655, 0.149],
    [front, 0.62, 0.114],
  ]) {
    const hub = rolling ? group(root, x, r) : undefined;
    if (hub) {
      hub.name = x === rear ? "RearWheel" : "FrontWheel";
      hub.scale.z = x === rear ? 2.12 : 1;
    }
    wheel(matte, metal, paint, x, r, w, hub);
  }
  chassis(matte, paint, metal);
  body(paint, matte, metal);
  const cylinder = rolling ? undefined : group(root);
  engine(matte, metal, cylinder);
  steering(matte, metal, paint, glass);

  // The unlit lenses, enamel, metal and worn surfaces each cost one draw.
  const enamel = grade(
    new T.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.31,
      metalness: 0.08,
    }),
  );
  const chrome = grade(
    new T.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.26,
      metalness: 0.28,
    }),
  );
  bake(matte);
  bake(paint, enamel);
  bake(metal, chrome);
  if (cylinder) {
    cylinder.name = "Front cylinder head";
    bake(cylinder, chrome);
  }
  bake(glass, new T.MeshBasicMaterial({ vertexColors: true }));
  return root;
}
