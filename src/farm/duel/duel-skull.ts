import * as T from "three";
import { MarchingCubes } from "three/examples/jsm/objects/MarchingCubes.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { impactTime, splitTime } from "./duel";
import { group } from "../../render/shapes";

const { smoothstep } = T.MathUtils;

// Sculpt a single continuous surface. A negative blend cuts a cavity through
// all the underlying bones. Work on one side and mirror across the midline.
function skullGeometry(material: T.Material) {
  const size = 72,
    half = size / 2,
    scale = 1.22,
    step = scale / half;
  const volume = new MarchingCubes(size, material, false, false, 48000);
  volume.isolation = 0;
  volume.field.fill(-1);
  function sculpt(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    blend = 0.05,
    slope = 0,
  ) {
    const sign = Math.sign(blend),
      k = Math.abs(blend);
    const radius = Math.min(w, h, d);
    const pad = 2 * step + k;
    const index = (v: number) =>
      Math.max(1, Math.min(size - 1, Math.round(half + v / step)));
    const lo = index(z - d - pad),
      hi = index(z + d + pad);
    const left = Math.max(half, index(x - w - pad)),
      right = index(x + w + pad);
    for (let i = lo; i <= hi; i++) {
      const dz = (i - half) * step - z;
      const cy = y + slope * dz;
      const top = index(cy + h + pad);
      for (let j = index(cy - h - pad); j <= top; j++) {
        const yz = (dz / d) ** 2 + (((j - half) * step - cy) / h) ** 2;
        const row = (i * size + j) * size;
        for (let l = left; l <= right; l++) {
          const dx = ((l - half) * step - x) / w;
          const a = sign * volume.field[row + l];
          const b = radius * (1 - Math.sqrt(dx * dx + yz));
          const u = Math.max(0, k - Math.abs(a - b));
          const v = sign * (Math.max(a, b) + (u * u) / (4 * k));
          volume.field[row + l] = volume.field[row + size - l] = v;
        }
      }
    }
  }

  // Vault, occipital crest, frontal bone and the sloped bridge of the nose.
  sculpt(0, 0.27, -0.23, 0.66, 0.55, 0.72, 0.14);
  sculpt(0.21, 0.32, -0.64, 0.32, 0.49, 0.32, 0.12, -0.12);
  sculpt(0, 0.41, 0.19, 0.59, 0.395, 0.52, 0.12, -0.09);
  sculpt(0.31, 0.344, 0.43, 0.306, 0.16, 0.265, 0.08);
  sculpt(0, 0.103, 0.696, 0.222, 0.236, 0.34, 0.085, -0.74);
  sculpt(0, -0.176, 0.758, 0.338, 0.142, 0.27, 0.078);
  sculpt(0.258, -0.144, 0.535, 0.158, 0.162, 0.304, 0.062, 0.015);
  // Jaw sockets, zygomatic arches and temporal fossae.
  sculpt(0.45, -0.04, -0.22, 0.19, 0.145, 0.255, 0.08);
  sculpt(0.563, -0.021, 0.151, 0.117, 0.086, 0.461, 0.065, -0.145);
  sculpt(0.445, -0.028, 0.432, 0.154, 0.132, 0.215, 0.072, -0.36);
  sculpt(0.528, 0.139, 0.31, 0.069, 0.238, 0.116, 0.06, 0.12);
  sculpt(0.59, 0.12, -0.077, 0.2, 0.27, 0.375, -0.052);
  sculpt(0.608, -0.046, -0.359, 0.166, 0.081, 0.078, -0.021);
  // Orbits and paired nasal passages are hollow even in profile.
  sculpt(0.38, 0.151, 0.598, 0.233, 0.21, 0.286, -0.042, 0.05);
  sculpt(0.567, 0.164, 0.561, 0.249, 0.174, 0.262, -0.026);
  sculpt(0.09, -0.027, 0.963, 0.069, 0.143, 0.206, -0.024, -0.165);
  sculpt(0.361, -0.152, 0.627, 0.067, 0.036, 0.056, -0.015);
  // Mandible, high ascending rami, hinge and chin.
  sculpt(0.436, -0.338, -0.127, 0.106, 0.287, 0.174, 0.04, 0.45);
  sculpt(0.413, -0.429, 0.04, 0.102, 0.164, 0.317, 0.055, -0.29);
  sculpt(0.345, -0.545, 0.32, 0.1, 0.098, 0.296, 0.055, -0.15);
  sculpt(0.248, -0.6, 0.588, 0.12, 0.099, 0.206, 0.04, -0.16);
  sculpt(0, -0.631, 0.72, 0.304, 0.095, 0.134, 0.043, -0.19);
  sculpt(0.432, -0.178, -0.24, 0.105, 0.087, 0.116, 0.039);
  sculpt(0.406, -0.222, 0.057, 0.055, 0.188, 0.081, 0.05, -0.3);

  volume.update();
  // Retain only the occupied part of the scratch buffers.
  const geometry = new T.BufferGeometry();
  for (const key of ["position", "normal"]) {
    const data = volume.geometry
      .getAttribute(key)
      .array.slice(0, volume.count * 3);
    geometry.setAttribute(key, new T.BufferAttribute(data, 3));
  }
  geometry.scale(scale, scale, scale);
  geometry.normalizeNormals();
  return geometry;
}

function dentition() {
  const parts: T.BufferGeometry[] = [];
  const profile = [
    [0, -0.99],
    [0.54, -0.95],
    [0.94, -0.77],
    [1, -0.38],
    [0.81, 0.12],
    [0.36, 0.96],
    [0, 1],
  ];
  const crown = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    10,
  );
  for (const s of [-1, 1]) {
    for (const row of [-1, 1]) {
      const lower = row < 0;
      for (let i = 0; i < 8; i++) {
        const front = i < 3;
        const x = front ? 0.046 + i * 0.088 : 0.306 + 0.012 * (i - 3);
        const z = front ? 0.949 - 0.021 * i * i : 0.724 - 0.114 * (i - 3);
        const y = lower ? -0.559 + 0.02 * i : -0.274 + 0.009 * i;
        const r = front ? 0.046 : 0.056;
        parts.push(
          crown
            .clone()
            .scale(r, row * (front ? 0.122 : 0.101), front ? 0.052 : 0.063)
            .rotateX(row * (front ? -0.245 : 0.03))
            .rotateY(s * (front ? 0.32 * i : 0.07))
            .translate(
              s * (x - (lower ? 0.024 : 0)),
              y,
              z - (lower ? 0.102 : 0),
            ),
        );
      }
    }
    // A flared lower canine curves up past the cheek.
    const fang = new T.LatheGeometry(
      [
        [0, 0],
        [0.073, 0.04],
        [0.069, 0.14],
        [0.05, 0.26],
        [0.031, 0.355],
        [0.014, 0.425],
        [0, 0.466],
      ].map(([r, y]) => new T.Vector2(r, y)),
      14,
    );
    const p = fang.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      p.setXYZ(
        i,
        p.getX(i) + s * (0.3 + 0.68 * y - 0.56 * y * y),
        y - 0.608,
        p.getZ(i) + 0.666 + 0.7 * y - 0.85 * y * y,
      );
    }
    fang.computeVertexNormals();
    parts.push(fang);
  }
  return mergeGeometries(parts);
}

export function radiograph(parent: T.Group) {
  const film = group(parent);
  film.name = "Duel X-ray";
  film.renderOrder = 60;
  const strength = { value: 0 },
    fracture = { value: 0 },
    entry = { value: new T.Vector3() };
  const shade = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { strength },
      vertexShader: `varying vec2 p;
    void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}`,
      fragmentShader: `varying vec2 p;
    uniform float strength;
    void main(){
      float glow=max(0.,1.-dot(p,p));
      gl_FragColor=vec4(vec3(.002,.009,.024)*glow,strength*.985);
      #include <colorspace_fragment>
    }`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  shade.frustumCulled = false;
  film.add(shade);

  const bone = new T.ShaderMaterial({
    uniforms: { strength, fracture, entry },
    vertexShader: `varying vec3 n,v,p;
    void main(){
      n=normalMatrix*normal;
      v=(modelViewMatrix*vec4(position,1.)).xyz;
      p=position;
      gl_Position=projectionMatrix*vec4(v,1.);
    }`,
    fragmentShader: `varying vec3 n,v,p;
    uniform float strength,fracture;
    uniform vec3 entry;
    float fissure(vec2 q){
      float d=length(q);
      float a=atan(q.y,q.x);
      float offset=sin(44.*d+3.*a)+.43*sin(92.*d+6.*a)+.28*sin(165.*d);
      float rays=sin(4.5*a+.19*offset);
      float branches=sin(7.*a+14.*d+.29*offset);
      float split=abs(rays)*d/4.5;
      if(d>.14 && abs(rays)<.56)split=min(split,abs(branches)*d/6.+.002);
      float end=fracture*(.53+.12*cos(5.*a)+.05*sin(3.*a));
      float edge=(1.-smoothstep(.001,.008,split))*(1.-smoothstep(end-.05,end,d));
      float hole=.064*smoothstep(0.,.11,fracture)+.006*offset;
      if(d<hole)discard;
      return max(edge,1.-smoothstep(hole,hole+.018,d));
    }
    void main(){
      vec3 N=normalize(n),V=normalize(-v);
      float facing=dot(N,V);
      float rim=1.-abs(facing);
      float tissue=.9+.07*sin(p.y*99.+sin(p.x*86.)+sin(54.*p.z))+.045*cos(3.*gl_FragCoord.y);
      float thick=.057+.18*rim*rim+.44*pow(rim,5.);
      thick*=facing>0.?1.:.42;
      vec3 ink=mix(vec3(.056,.39,.86),vec3(.75,1.,1.),rim*rim);
      float crack=0.;
      if(fracture>0. && p.z>.22 && p.y>.08){
        vec2 q=vec2(p.x-entry.x,p.y-entry.y-.56*(p.z-entry.z));
        crack=fissure(q)*smoothstep(.22,.38,p.z)*smoothstep(.18,.31,p.y);
      }
      gl_FragColor=vec4(mix(ink,vec3(.86,1.,1.),crack),
        strength*(thick*tissue+.9*crack));
      #include <colorspace_fragment>
    }`,
    side: T.DoubleSide,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: T.AdditiveBlending,
    forceSinglePass: true,
  });
  const skull = new T.Mesh(skullGeometry(bone), bone);
  skull.name = "Hog skull";
  const teeth = new T.Mesh(dentition(), bone);
  teeth.name = "Hog teeth";
  teeth.renderOrder = skull.renderOrder = 1;
  film.add(skull, teeth);
  return (time: number, brow: T.Vector3, direction: T.Vector3) => {
    // The frontal plate sits just under the skin in the head frame.
    entry.value.copy(brow).addScaledVector(direction, 0.092);
    strength.value =
      smoothstep(time, impactTime + 0.04, impactTime + 0.31) *
      (1 - smoothstep(time, splitTime - 0.17, splitTime));
    film.visible = strength.value > 0;
    fracture.value = smoothstep(time, impactTime + 0.25, splitTime - 0.28);
  };
}
