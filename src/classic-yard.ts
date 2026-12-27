import * as T from "three";
import { roadSide } from "./departure";
import { surface } from "./retro";

// A single wrapping tile holds three different patch sizes and a fine grain.
// Its seed is independent of the farm layout and the character generators.
function weatherMap() {
  let seed = 539;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  for (const [channel, step] of [4, 16, 8, 1].entries()) {
    const n = size / step;
    const field = Array.from({ length: n * n }, rand);
    const at = (u: number, v: number) => field[(v % n) * n + (u % n)];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = Math.floor(x / step),
          v = Math.floor(y / step);
        const a = (x % step) / step,
          b = (y % step) / step;
        const lo = T.MathUtils.lerp(at(u, v), at(u + 1, v), a);
        const hi = T.MathUtils.lerp(at(u, v + 1), at(u + 1, v + 1), a);
        pixels[(y * size + x) * 4 + channel] = Math.round(
          255 * T.MathUtils.lerp(lo, hi, b),
        );
      }
    }
  }
  const map = surface(new T.DataTexture(pixels, size, size));
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export function afterRain() {
  const uniforms = { weather: { value: weatherMap() } };
  const sky = new T.ShaderMaterial({
    uniforms,
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
    fragmentShader: `
      uniform sampler2D weather;
      varying vec3 ray;
      void main() {
        vec3 n=normalize(ray);
        float h=max(0.,n.y);
        vec2 p=floor(n.xz/(h+.5)*112.)/112.;
        vec4 a=texture2D(weather,p*1.1);
        vec4 b=texture2D(weather,p*.38);
        float veil=dot(a.rgb-.5,vec3(.042,.092,.043))+(b.g-.5)*.14;
        vec3 cloud=mix(vec3(.718,.719,.685),vec3(.154,.208,.261),smoothstep(.01,.56,h));
        cloud+=veil*smoothstep(.0,.21,h);
        float d=distance(n,normalize(vec3(-.595,.354,-1.)));
        cloud+=vec3(.353,.286,.203)*exp(-d*4.4);
        cloud+=vec3(.155,.147,.117)*(1.-smoothstep(.026,.032,d));
        gl_FragColor=vec4(floor(cloud*58.+.5)/58.,1.);
      }`,
  });
  // Sample the painted surface in metres, so the relief follows the original
  // animated wave and the tread follows the curved route all the way out.
  const earth = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute vec2 lane;
      attribute vec3 color;
      varying vec2 soil, road;
      varying vec3 tint;
      varying float slope;
      void main() {
        road=lane;
        soil=vec2(position.x,-position.y);
        tint=color;
        slope=dot(normal,vec3(-.46,-.38,.8))-.8;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D weather;
      varying vec2 soil, road;
      varying vec3 tint;
      varying float slope;
      void main() {
        vec4 patchwork=texture2D(weather,soil/8.75);
        vec4 drift=texture2D(weather,soil.yx/22.4);
        float grain=dot(patchwork-.5,vec4(.087,.081,.043,.059))+(drift.r-.5)*.062;
        float moss=smoothstep(.32,.68,1.25*(tint.g-tint.r)+.45*drift.g+.29*(patchwork.b-.5));
        vec3 mud=mix(vec3(.268,.224,.202),vec3(.212,.221,.143),moss);
        float x=abs(road.x+.13*(drift.b-.5)+.07*sin(road.y*.74));
        float laneMask=(1.-smoothstep(2.12,3.35,x+.5*(patchwork.g-.5)))*step(-.2,road.y);
        float rut=abs(x-1.18)+.21*(patchwork.r-.5);
        float track=1.-smoothstep(.25,.42,rut);
        float cleat=smoothstep(.35,.61,fract(road.y*2.7+.79*x+.17*patchwork.r))*(.5+patchwork.g);
        vec3 clay=vec3(.298,.251,.223)-.069*track-.045*track*cleat;
        vec3 soilColor=mix(mud,clay,laneMask)+grain;
        // A broken reflection, concentrated in compressed mud between the lugs.
        float basin=dot(patchwork.rgb,vec3(.25,.5,.25))+.28*(drift.g-.5);
        float water=smoothstep(.691,.753,basin+.21*laneMask*(1.-smoothstep(.10,.29,rut))-.089*moss);
        float distanceToEye=length(cameraPosition.xz-soil);
        float sheen=water*(1.-smoothstep(22.,48.,distanceToEye));
        vec3 wet=vec3(.36,.394,.422)+.19*(patchwork.r-.5)+.07*cleat*laneMask;
        vec3 ground=mix(soilColor,wet,sheen*.75)+.28*slope;
        ground*=.86+.14*smoothstep(-.4,.28,rut);
        float haze=1.-exp(-.00016*distanceToEye*distanceToEye);
        ground=mix(ground,vec3(.53,.56,.54),haze);
        gl_FragColor=vec4(floor(ground*49.+.5)/49.,1.);
      }`,
  });
  return { earth, sky };
}

// Crossed, alpha-tested boughs keep the canopy irregular without paying for
// thousands of small triangles on the horizon. Both planes share one draw.
export function pineStand() {
  let seed = 1209;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tile = document.createElement("canvas");
  tile.width = 64;
  tile.height = 128;
  const brush = tile.getContext("2d")!;
  brush.fillStyle = "#aaa";
  brush.fillRect(30, 18, 4, 110);
  for (let y = 107; y > 0; y -= 3) {
    for (const sign of [-1, 1]) {
      const span = Math.round(
        1.7 + Math.pow(y / 107, 0.72) * 28 * (0.66 + 0.34 * rand()),
      );
      for (let x = 0; x < span; x++) {
        const c = Math.floor(191 + rand() * 31 + (14 * x) / span);
        brush.fillStyle = "rgb(" + c + "," + c + "," + c + ")";
        brush.fillRect(
          31 + sign * x,
          Math.floor(y + x * 0.39 + rand() * 3),
          2,
          Math.floor(4 + rand() * 6),
        );
      }
    }
  }
  const map = surface(new T.CanvasTexture(tile));
  const trees = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map,
      alphaTest: 0.59,
      side: T.DoubleSide,
      fog: false,
    }),
    820,
  );
  const pose = new T.Object3D();
  let index = 0;
  for (let i = 0; i < 410; i++) {
    const near = i < 190;
    const angle = i * 2.4,
      r = (near ? 49 : 66) + rand() * 12;
    const x = r * Math.sin(angle),
      z = r * Math.cos(angle);
    if (roadSide({ x, z }) < 6) continue;
    const size = rand();
    const h = (near ? 5.8 : 9.1) + size * 5.5;
    const tint = new T.Color(near ? 0x495551 : 0x687573).multiplyScalar(
      0.85 + rand() * 0.26,
    );
    pose.position.set(x, h * 0.5 - 0.25, z);
    pose.scale.set(6.7 + 3.1 * rand(), h, 1);
    for (const offset of [0, Math.PI / 2]) {
      pose.rotation.y = angle + 0.35 + offset;
      pose.updateMatrix();
      trees.setMatrixAt(index, pose.matrix);
      trees.setColorAt(index++, tint);
    }
  }
  trees.count = index;
  return trees;
}
