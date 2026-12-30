import * as T from "three";
import { gunCut, impactTime, splitTime } from "./duel";
import { blastView } from "./blast-view";
import { group } from "./shapes";

const { smoothstep, lerp } = T.MathUtils;
const V = T.Vector3;
// In the head's frame, +Z points out through the snout. The skin is at
// z=.78 here, with the skull just behind it.
const brow = new V(0, 0.49, 0.78);
const center = new V(0, 0.13, -0.1);
const radii = new V(0.78, 0.71, 0.94);

function radiograph(parent: T.Group) {
  const film = group(parent);
  film.name = "Duel X-ray";
  film.renderOrder = 60;
  const strength = { value: 0 };
  const shade = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { strength },
      vertexShader: `varying vec2 p;
      void main() {
        p = position.xy;
        gl_Position = vec4(p,0.,1.);
      }`,
      fragmentShader: `varying vec2 p;
      uniform float strength;
      void main() {
        float glow = max(0.,1.-dot(p,p));
        gl_FragColor = vec4(vec3(.002,.009,.024) * glow, strength * .96);
        #include <colorspace_fragment>
      }`,
      depthTest: false,
      depthWrite: false,
      transparent: true,
    }),
  );
  shade.frustumCulled = false;
  film.add(shade);

  // Bone edges collect more light at glancing angles. Leave the orbits
  // open so the viewer can see the projectile behind the near cheek.
  const bone = new T.ShaderMaterial({
    uniforms: { strength },
    vertexShader: `varying vec3 n, v, p;
      void main() {
        n = normalMatrix * normal;
        v = (modelViewMatrix * vec4(position,1.)).xyz;
        p = position;
        gl_Position = projectionMatrix * vec4(v,1.);
      }`,
    fragmentShader: `varying vec3 n, v, p;
      uniform float strength;
      void main() {
        #ifdef CRANIUM
          vec3 q = (vec3(abs(p.x),p.y,p.z)-vec3(.55,.13,.8))/vec3(.32,.33,.41);
          if(length(q)<1.) discard;
        #endif
        float rim = pow(1. - abs(dot(normalize(n),normalize(v))), 2.);
        float scan = .95 + .05*sin(gl_FragCoord.y * 2.1);
        gl_FragColor = vec4(mix(vec3(.05,.46,.99),vec3(.8,1.,1.),rim),
          (.061 + .72 * rim) * scan * strength);
        #include <colorspace_fragment>
      }`,
    side: T.DoubleSide,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: T.AdditiveBlending,
    forceSinglePass: true,
  });
  const shell = bone.clone();
  shell.uniforms.strength = strength;
  shell.defines = { CRANIUM: 1 };
  const ball = new T.SphereGeometry(1, 36, 24);
  function piece(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    material = bone,
  ) {
    const part = new T.Mesh(ball, material);
    part.position.set(x, y, z);
    part.scale.set(w, h, d);
    part.renderOrder = 1;
    film.add(part);
    return part;
  }
  const skull = piece(0, 0, 0, 1, 1, 1, shell);
  skull.position.copy(center);
  skull.scale.copy(radii);
  piece(0, -0.08, 0.62, 0.22, 0.16, 0.34).rotation.x = 0.55;
  piece(0, -0.24, 0.71, 0.37, 0.11, 0.21);
  piece(0, -0.56, 0.55, 0.39, 0.087, 0.17);
  for (const s of [-1, 1]) {
    piece(0.51 * s, -0.067, 0.32, 0.11, 0.11, 0.39).rotation.y = -s * 0.32;
    piece(s * 0.47, -0.28, 0.03, 0.13, 0.28, 0.13).rotation.x = -0.37;
    piece(s * 0.38, -0.49, 0.31, 0.095, 0.086, 0.37).rotation.y = -s * 0.28;
    for (let i = 0; i < 5; i++) {
      const angle = 0.18 + 0.32 * i;
      piece(
        s * 0.34 * Math.sin(angle),
        -0.342,
        0.54 + 0.27 * Math.cos(angle),
        0.057,
        0.097,
        0.064,
      );
      piece(
        s * 0.32 * Math.sin(angle),
        -0.48,
        0.45 + 0.235 * Math.cos(angle),
        0.057,
        0.083,
        0.061,
      );
    }
    const tusk = new T.Mesh(new T.ConeGeometry(0.066, 0.36, 9), bone);
    tusk.position.set(s * 0.405, -0.366, 0.64);
    tusk.rotation.z = -s * 0.44;
    tusk.renderOrder = 1;
    film.add(tusk);
  }

  // Grow jagged fractures over the curved surface, all from one entry point.
  const lines: number[] = [];
  const pole = brow.clone().sub(center).divide(radii).normalize();
  const north = new V(0, pole.z, -pole.y);
  const surface = (a: number, r: number) =>
    pole
      .clone()
      .multiplyScalar(Math.cos(r))
      .addScaledVector(north, Math.sin(r) * Math.sin(a))
      .addScaledVector(new V(1, 0, 0), Math.sin(r) * Math.cos(a))
      .multiply(radii)
      .add(center);
  const tips = Array.from({ length: 11 }, () => surface(0, 0));
  for (let i = 1; i <= 16; i++)
    tips.forEach((last, j) => {
      const a =
        (j * 2 * Math.PI) / tips.length + 0.14 * Math.sin(i * 12 + j * 4);
      const p = surface(a, i * (0.052 + 0.028 * Math.sin(13 * j)));
      lines.push(...last.toArray(), ...p.toArray());
      if (i === 5 || i === 10)
        lines.push(...p.toArray(), ...surface(a + 0.22, i * 0.068).toArray());
      last.copy(p);
    });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(lines, 3));
  const cracks = new T.LineSegments(
    geometry,
    new T.LineBasicMaterial({
      color: 0xbfffff,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  cracks.renderOrder = 2;
  film.add(cracks);
  return (time: number) => {
    const opacity =
      smoothstep(time, impactTime - 0.04, impactTime + 0.17) *
      (1 - smoothstep(time, splitTime - 0.17, splitTime));
    film.visible = opacity > 0;
    strength.value = cracks.material.opacity = opacity;
    geometry.setDrawRange(
      0,
      2 *
        Math.floor(
          (lines.length / 6) *
            smoothstep(time, impactTime + 0.22, splitTime - 0.08),
        ),
    );
  };
}

// A slice has two red faces, a thin pale edge and a striped outer skin.
function wedge() {
  const points: number[] = [],
    colors: number[] = [];
  function tri(a: T.Vector3, b: T.Vector3, c: T.Vector3, color: number) {
    points.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    const tint = new T.Color(color);
    for (let i = 0; i < 3; i++) tint.toArray(colors, colors.length);
  }
  const at = (n: number, r: number, s: number) =>
    new V(
      r * Math.sin((n - 3) * 0.22),
      r * Math.cos((n - 3) * 0.22) - 0.72,
      s * 0.36,
    );
  for (let i = 0; i < 6; i++) {
    for (const s of [-1, 1]) {
      const a = at(i, 1.34, s),
        b = at(i + 1, 1.34, s);
      tri(at(i, 0, s), a, b, 0xff2648);
      tri(a, b, at(i, 1.5, s), 0xffecb5);
      tri(at(i, 1.5, s), at(i + 1, 1.5, s), b, 0xffecb5);
    }
    const rind = i % 2 ? 0x96c745 : 0x397833;
    tri(at(i, 1.5, 1), at(i + 1, 1.5, 1), at(i, 1.5, -1), rind);
    tri(at(i, 1.5, -1), at(i + 1, 1.5, -1), at(i + 1, 1.5, 1), rind);
  }
  for (const i of [0, 6]) {
    tri(at(i, 0, 1), at(i, 0, -1), at(i, 1.5, -1), 0xdf163b);
    tri(at(i, 0, 1), at(i, 1.5, 1), at(i, 1.5, -1), 0xdf163b);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// A single, deterministic ballistic burst. The same paths are sampled at
// any display rate. The heavy wedges rotate more slowly than the juice.
function burst(parent: T.Group) {
  const splash = group(parent);
  splash.name = "Duel slow burst";
  let seed = 427;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const batches = [
    {
      count: 32,
      geo: new T.DodecahedronGeometry(1),
      colors: [0xda133e, 0xff4961, 0xf68576, 0xdc2a40],
      radius: 0.29,
    },
    {
      count: 310,
      geo: new T.IcosahedronGeometry(1, 1),
      colors: [0xff2245, 0xfb3d53, 0xab0c23, 0xff9390],
      radius: 0.052,
    },
    {
      count: 80,
      geo: new T.OctahedronGeometry(1),
      colors: [0x301320, 0x15151e],
      radius: 0.041,
    },
    { count: 10, geo: wedge(), colors: [0xffffff], radius: 0.34 },
  ].map(({ count, geo, colors, radius }, type) => {
    const heavy = radius > 0.2;
    const mesh = new T.InstancedMesh(
      geo,
      new T.MeshStandardMaterial({
        flatShading: true,
        roughness: 0.36,
        emissive: type === 2 ? 0x000000 : 0x38070b,
        vertexColors: geo.hasAttribute("color"),
        side: T.DoubleSide,
      }),
      count,
    );
    mesh.frustumCulled = false;
    splash.add(mesh);
    const particles = Array.from({ length: count }, (_, i) => {
      const a = rand() * Math.PI * 2;
      const axis = rand() * 2 - 1;
      const r = Math.sqrt(1 - axis * axis);
      const dir = new V(Math.cos(a) * r, Math.sin(a) * r, axis);
      const origin = dir.clone().multiplyScalar(rand() * 0.7);
      if (i % 4 === 0) origin.y -= rand() * 2.9;
      const speed = (heavy ? 3.9 : 7.8) * (0.44 + 0.9 * rand());
      const velocity = dir.multiplyScalar(speed).add(new V(0.22, 1.42, -1.9));
      const size = radius * (0.37 + rand());
      const scale = new V(
        0.86,
        heavy ? 0.87 : 0.57,
        type === 1 ? 2.15 : 1.55,
      ).multiplyScalar(size);
      mesh.setColorAt(i, new T.Color(colors[i % colors.length]));
      return {
        origin,
        velocity,
        scale,
        spin: (0.4 + rand()) * (heavy ? 4 : 10),
      };
    });
    const point = new T.Object3D();
    const forward = new V(0, 0, 1);
    const tangent = new V();
    return (t: number) => {
      particles.forEach(({ origin, velocity, scale, spin }, i) => {
        point.position.copy(origin).addScaledVector(velocity, t);
        point.position.y -= 4.9 * t * t;
        point.scale.copy(scale);
        if (type === 1)
          point.quaternion.setFromUnitVectors(
            forward,
            tangent.copy(velocity).normalize(),
          );
        else
          point.rotation.set(
            i + t * spin,
            2 * i - t * spin * 0.6,
            i * 8 + t * spin * 0.7,
          );
        point.updateMatrix();
        mesh.setMatrixAt(i, point.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
  });
  return (age: number) => {
    splash.visible = age >= 0;
    if (!splash.visible) return;
    const t = 0.12 * age + 0.022 * age ** 3;
    for (const animate of batches) animate(t);
  };
}

export function duelImpact(stage: T.Group, gun: T.Group) {
  const space = group(stage);
  space.name = "Duel impact";
  const xray = radiograph(space);
  const splatter = burst(space);
  const fire = group(space);
  fire.name = "Duel explosion";
  const halo = document.createElement("canvas");
  halo.width = halo.height = 96;
  const paint = halo.getContext("2d")!;
  const glow = paint.createRadialGradient(48, 48, 0, 48, 48, 48);
  glow.addColorStop(0, "#fff9b7");
  glow.addColorStop(0.24, "#ffab2cc0");
  glow.addColorStop(1, "#e32c0000");
  paint.fillStyle = glow;
  paint.fillRect(0, 0, 96, 96);
  const light = new T.CanvasTexture(halo);
  light.colorSpace = T.SRGBColorSpace;
  const flame = blastView(fire, false);
  const heat = new T.Sprite(
    new T.SpriteMaterial({
      map: light,
      blending: T.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    }),
  );
  fire.add(heat);
  const hammer = gun.clone();
  hammer.name = "Final thrown revolver";
  space.add(hammer);
  const slug = group(space);
  slug.name = "Duel final round";
  slug.renderOrder = 61;
  // A continuous lathed surface keeps the groove on the near side of the
  // round, even when depth testing is off for the radiograph.
  const profile = [
    [0, -0.236],
    [0.035, -0.229],
    [0.063, -0.203],
    [0.076, -0.154],
    [0.076, 0.053],
    [0.068, 0.056],
    [0.068, 0.075],
    [0.076, 0.079],
    [0.076, 0.11],
    [0.066, 0.122],
    [0, 0.122],
  ].map(([r, z]) => new T.Vector2(r, z));
  const body = new T.Mesh(
    new T.LatheGeometry(profile, 32),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      vertexShader: `varying vec3 n;
    varying float z;
    void main() {
      n=normalMatrix*normal;
      z=position.y;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
      fragmentShader: `varying vec3 n;
    varying float z;
    void main() {
      vec3 normal=normalize(n);
      float band=dot(normal,normalize(vec3(-.25,.84,.29)));
      vec3 metal=mix(vec3(.23,.044,.008),vec3(1.,.51,.07),.45+.53*band);
      metal+=vec3(1.,.93,.62)*pow(max(0.,band),24.);
      metal+=vec3(.39,.21,.03)*pow(1.-abs(normal.z),2.);
      if(z>.054 && z<.077) metal*=.08;
      gl_FragColor=vec4(metal,1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
  body.rotation.x = Math.PI / 2;
  body.renderOrder = 2;
  slug.add(body);
  const rings = Array.from({ length: 5 }, (_, i) => {
    const ring = new T.Mesh(
      new T.TorusGeometry(1, 0.018, 6, 40),
      new T.MeshBasicMaterial({
        color: 0x92efff,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      }),
    );
    ring.position.z = 0.28 + 0.38 * i;
    slug.add(ring);
    return ring;
  });
  return (
    head: T.Group,
    cam: T.PerspectiveCamera,
    time: number,
    reduced: boolean,
    thrown = false,
  ) => {
    space.visible = time > 0 && time < gunCut;
    if (!space.visible) return;
    head.getWorldPosition(space.position);
    space.position.sub(stage.position);
    head.getWorldQuaternion(space.quaternion);
    space.updateWorldMatrix(true, false);
    const age = time - splitTime;
    splatter(age);
    xray(thrown ? 0 : time);
    slug.visible = !thrown && age < 0;
    hammer.visible = thrown && age < 0;
    const fly = Math.min(1, time / impactTime);
    const pierce = smoothstep(time, impactTime + 0.06, splitTime - 0.14);
    slug.position.copy(brow);
    slug.position.z += 0.236 + 2.85 * (1 - fly) - 0.85 * pierce;
    if (thrown) {
      // The wooden grip hits the brow. Keep the gun outside the skull.
      slug.position.z += 0.85 * pierce;
      hammer.position.copy(slug.position);
      hammer.position.z += 0.28;
      hammer.rotation.set(
        0.7 - 2 * Math.PI * fly + 0.3 * pierce,
        Math.PI,
        0.24,
        "YXZ",
      );
    }
    // A single ignition at the point of contact.
    fire.visible = age >= 0 && age < 2.3;
    if (fire.visible) {
      fire.position.copy(slug.position);
      fire.position.z -= 0.236;
      fire.scale.setScalar(0.54 * smoothstep(age, -0.03, 0.4));
      flame({ time: age * 0.51, x: 0, z: 0 }, reduced);
      heat.visible = !reduced && age < 0.9;
      heat.scale.setScalar(12 + 4 * smoothstep(age, 0, 0.9));
      heat.material.opacity = 1 - smoothstep(age, 0, 0.9);
    }
    rings.forEach((ring, i) => {
      ring.scale.setScalar(0.102 + 0.047 * i + 0.014 * Math.sin(16 * time - i));
      ring.material.opacity = (0.62 - 0.095 * i) * (1 - pierce);
    });
    if (reduced) {
      cam.position.copy(space.localToWorld(new V(3.55, 0.48, 1.65)));
      cam.lookAt(space.localToWorld(new V(0, 0, 0.4)));
      cam.fov = 52;
      return;
    }
    const turn = smoothstep(time, impactTime - 0.33, splitTime - 0.08);
    const pull = smoothstep(age, 0, 2.8);
    const distance = lerp(2.4, 3.36, turn) + pull * 5.7;
    const angle = 0.23 + fly * 0.33 + turn * 0.89 - pull * 0.89;
    const target = new V(
      0,
      0.45 - turn * 0.4 - pull * 0.92,
      lerp(slug.position.z, 0.32, fly * 0.77 + turn * 0.23) -
        0.27 * turn -
        pull * 0.35,
    );
    const camera = target
      .clone()
      .add(
        new V(
          Math.sin(angle) * distance,
          0.14 + 0.55 * pull,
          Math.cos(angle) * distance,
        ),
      );
    cam.position.copy(space.localToWorld(camera));
    cam.lookAt(space.localToWorld(target));
    cam.fov = lerp(32, 43, turn) + pull * 5;
  };
}
