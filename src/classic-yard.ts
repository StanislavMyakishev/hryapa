import * as T from "three";
import { barn, width, depth } from "./yard";
import { farmExit, roadSide } from "./departure";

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
  const map = new T.DataTexture(pixels, size, size);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export function fairYard(weights: T.Vector4, orbit: T.Vector4) {
  const loader = new T.TextureLoader();
  const vista = loader.load(
    new URL("./assets/textures/fair-vista.webp", import.meta.url).href,
  );
  vista.wrapS = T.MirroredRepeatWrapping;
  const earthMap = loader.load(
    new URL("./assets/textures/fair-soil.webp", import.meta.url).href,
  );
  earthMap.wrapS = earthMap.wrapT = T.RepeatWrapping;
  earthMap.anisotropy = 4;
  const turf = loader.load(
    new URL("./assets/textures/fair-grass.webp", import.meta.url).href,
  );
  turf.wrapS = turf.wrapT = T.MirroredRepeatWrapping;
  turf.anisotropy = 4;
  const uniforms = {
    fence: {
      value: new T.Vector4(width, depth, farmExit.x, farmExit.halfWidth),
    },
    barnSize: { value: new T.Vector2(barn.w, barn.h) },
    turf: { value: turf },
    weather: { value: weatherMap() },
    vista: { value: vista },
    earthMap: { value: earthMap },
    beats: { value: weights },
    orbit: { value: orbit },
  };
  // The panorama stays on the horizon when walking. Its ends are reflected
  // about the east and west poles so turning a full circle has no seam.
  const sky = new T.ShaderMaterial({
    uniforms,
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `
    varying vec3 ray;
    void main(){
      ray=position;
      gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
    }`,
    fragmentShader: `
    varying vec3 ray;
    uniform sampler2D vista,weather;
    // Keep both discs circular at the edges of the wide combat camera.
    vec2 projected(vec3 dir){
      vec3 v=mat3(viewMatrix)*dir;
      return v.z >= -.01 ? vec2(200.) : v.xy/-v.z;
    }
    uniform vec4 beats,orbit;
    void main(){
      vec3 n=normalize(ray);
      vec2 uv=vec2(.474+atan(n.x,-n.z)/3.141593,.007+n.y*1.41);
      // Fold the panorama before texture lookup. Across the rear meridian
      // adjacent pixels then select the same mip level instead of a bright seam.
      uv.x=1.-abs(1.-abs(uv.x));
      uv.y+=.078*(1.-smoothstep(-.07,.095,n.y));
      vec3 a=texture2D(vista,uv).rgb;
      a=mix(a,vec3(.11,.47,.59),smoothstep(.88,1.3,uv.y));
      vec3 sky=a;
      // The sky stays at full daylight during the drive and feeding.
      if(beats.x<1.){
        float l=dot(a,vec3(.36,.52,.12));
        float upper=smoothstep(.13,.5,n.y);
        float bank=smoothstep(.135,.175,uv.y+.21*(l-.55));
        vec3 evening=mix(vec3(.48,.21,.19)*l*1.55,
          mix(vec3(1.,.51,.21),vec3(.17,.24,.35),upper)*(.66+.39*l)
          +max(0.,a.r-.36)*vec3(.54,.32,.19)*(1.-upper*.3),bank);
        vec3 dusk=mix(vec3(.26,.21,.34)*l*1.72,
          mix(vec3(.78,.28,.36),vec3(.13,.19,.49),smoothstep(.09,.34,n.y))*(.62+.43*l)
          +max(0.,a.r-.43)*vec3(.78,.32,.13),bank);
        vec3 night=mix(vec3(.094,.16,.22)*l*1.73,
          mix(vec3(.16,.29,.43),vec3(.019,.085,.149),upper)*(.46+.62*l)
          +max(0.,a.r-.54)*vec3(.13,.24,.34),bank);
        sky=a*beats.x+evening*beats.y+dusk*beats.z+night*beats.w;
      }
      // In the horizon strip the green channel separates the bright sky
      // from the treetops. Clip the glow and both discs to that silhouette.
      float clearSky=mix(smoothstep(.51,.73,a.g),1.,smoothstep(.2,.25,uv.y))
        *smoothstep(.1,.14,uv.y);
      vec2 uvEye=projected(n);
      if(orbit.y>-.05){
        float sun=length(uvEye-projected(vec3(orbit.xy,-1.)));
        float low=1.-smoothstep(.1,.39,orbit.y);
        float sunlight=clearSky*smoothstep(-.05,.14,orbit.y);
        sky+=sunlight*vec3(1.,.51,.10)*(.48*exp(-sun*8.));
        sky=mix(sky,vec3(1.,.64,.18),sunlight*.74*(1.-smoothstep(.043,.056,sun)));
        sky=mix(sky,mix(vec3(1.,1.,.85),vec3(1.,.86,.46),low),
          sunlight*(1.-smoothstep(.039,.043,sun)));
      }
      // Uniform branches keep texture derivatives valid across the sky.
      if(orbit.w>.025 || beats.z>0. || beats.w>0.){
        vec2 moonDelta=uvEye-projected(vec3(orbit.zw,-1.));
        float moon=length(moonDelta);
        float moonlight=clearSky*smoothstep(.025,.11,orbit.w);
        float maria=dot(texture2D(weather,moonDelta*4.).rgb,vec3(.27,.53,.2));
        sky+=moonlight*vec3(.66,.84,1.)*.39*exp(-moon*6.5);
        sky=mix(sky,vec3(.9,.96,1.)*(.75+.39*maria),
          moonlight*(1.-smoothstep(.054,.059,moon)));
        if(beats.z>0. || beats.w>0.){
          vec2 cell=n.xz/(1.+max(0.,n.y))*240.;
          float star=texture2D(weather,(floor(cell)+.5)/128.).a;
          sky+=smoothstep(.059,.064,moon)*step(.987,star)*(1.-smoothstep(.08,.31,length(fract(cell)-.5)))*smoothstep(.15,.44,n.y)*(.63*beats.w+.18*beats.z);
        }
      }
      gl_FragColor=vec4(floor(sky*83.+.5)/83.,1.);
    }`,
  });
  // Coordinates in metres keep tread, contact shade and straw in place
  // when the terrain moves during the wave attack.
  const earth = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute vec2 lane;
      attribute vec2 growth;
      varying vec2 soil, road;
      varying vec2 verge;
      varying float slope;
      void main() {
        road=lane;
        soil=vec2(position.x,-position.y);
        verge=growth;
        slope=dot(normal,vec3(-.46,-.38,.8))-.8;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D weather,earthMap,turf;
      uniform vec2 barnSize;
      uniform vec4 fence;
      uniform vec4 beats;
      varying vec2 soil, road;
      varying vec2 verge;
      varying float slope;
      void main(){
        float cover=verge.x;
        vec4 grit=texture2D(weather,soil/9.);
        vec4 drift=texture2D(weather,soil.yx/24.);
        vec3 clay=texture2D(earthMap,soil/7.6).rgb;
        // Break up the soil boundary down to the scale of clover and blades.
        vec3 sod=texture2D(turf,soil/5.6+.038*(drift.gb-.5)).rgb;
        float growthMask=cover+.38*(drift.b-.5)+.37*(grit.r-.5)
          +.28*(grit.b-.5)+.2*(grit.a-.5)+.48*(sod.g-.38);
        float grass=smoothstep(.29,.64,growthMask)*smoothstep(.03,.24,cover);
        float dry=clamp(.56*(1.-cover)+.62*(drift.g-.13)+.27*(grit.b-.45),0.,1.);
        sod=mix(sod*vec3(.92,.82,.96)+vec3(.078,.06,.085),
          sod.g*vec3(1.36,1.09,.5)+vec3(.052,.01,.01),dry);
        sod*=.83+.28*grass+.2*(drift.b-.5);
        float x=abs(road.x+.13*(drift.b-.5)+.075*sin(road.y*.74));
        float laneMask=(1.-smoothstep(2.12,3.35,x+.5*(grit.g-.5)))*step(-.2,road.y);
        float rut=abs(x-1.18)+.21*(grit.r-.5);
        float track=1.-smoothstep(.25,.42,rut);
        float cleat=smoothstep(.35,.61,fract(road.y*2.7+.79*x+.17*grit.r))*(.5+grit.g);
        clay=mix(clay,sod,grass*(1.-laneMask));
        clay*=1.+laneMask*(.11-track*(.28+.17*cleat))+.32*(drift.g-.5)+.13*(grit.a-.5);
        // A short contact falloff under the rails, including the gate opening.
        vec2 outside=abs(soil)-fence.xy;
        float edge=length(max(outside,0.))+min(0.,max(outside.x,outside.y));
        float gate=soil.y>0.?max(0.,fence.w-abs(soil.x-fence.z)):0.;
        float shade=1.-.33*(1.-smoothstep(.05,.92,length(vec2(edge,gate))));
        shade*=1.-verge.y*(.69+.22*grit.b);
        vec2 wall=abs(road+vec2(0.,barnSize.y))-barnSize;
        shade*=.52+.48*smoothstep(-.25,1.7,max(wall.x,wall.y)+.4*(grit.b-.5));
        shade*=1.-.41*(1.-smoothstep(.52,1.5,length((soil-vec2(-10.8,7.63))*vec2(.87,1.6))));
        vec3 light=vec3(1.09,1.06,1.03)*beats.x+vec3(1.01,.79,.78)*beats.y
          +vec3(.52,.54,.87)*beats.z+vec3(.36,.6,.95)*beats.w;
        vec3 floorColor=(clay+.24*slope)*light*shade;
        floorColor+=vec3(.036,.054,.084)*(beats.z+beats.w);
        float rim=1.-smoothstep(.4,2.4,abs(road.y)+.65*max(0.,abs(road.x)-7.2));
        floorColor*=1.-rim*.48*smoothstep(3.2,4.6,abs(road.x));
        float d=distance(cameraPosition.xz,soil);
        vec3 mist=vec3(1.,.79,.52)*beats.x+vec3(.92,.45,.28)*beats.y+vec3(.53,.32,.56)*beats.z+vec3(.14,.26,.38)*beats.w;
        gl_FragColor=vec4(floor(mix(floorColor,mist,1.-exp(-.000117*d*d))*63.+.5)/63.,1.);
      }`,
  });
  return { earth, sky };
}

// Field strips are outside the playable fence. Leave a corridor along
// the entire curved exit route, including the drive after the final gate.
export function cornField(weights: T.Vector4) {
  const corn = new T.TextureLoader().load(
    new URL("./assets/textures/fair-corn.webp", import.meta.url).href,
  );
  const field = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      alphaToCoverage: true,
      uniforms: { corn: { value: corn }, beats: { value: weights } },
      vertexShader: `
     varying vec2 v;
     varying float d;
     void main(){
       v=uv;
       vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
       d=length(p.xyz);
       gl_Position=projectionMatrix*p;
     }`,
      fragmentShader: `
     uniform sampler2D corn;
     uniform vec4 beats;
     varying vec2 v;
     varying float d;
     void main(){
      vec3 c=texture2D(corn,v).rgb;
      float coverage=clamp(.5+(c.r-.29)/max(fwidth(c.r),.001),0.,1.);
      if(c.r<.29)discard;
      vec3 tint=beats.x*vec3(1.,1.,.95)+beats.y*vec3(.97,.72,.68)+beats.z*vec3(.49,.43,.61)+beats.w*vec3(.2,.32,.56);
      vec3 fog=beats.x*vec3(.97,.76,.53)+beats.y*vec3(.98,.56,.27)+beats.z*vec3(.5,.32,.55)+beats.w*vec3(.12,.22,.33);
      c*=tint*(.48+.65*v.y);
      gl_FragColor=vec4(mix(c,fog,1.-exp(-.000114*d*d)),coverage);
     }`,
    }),
    32,
  );
  const o = new T.Object3D();
  let i = 0,
    seed = 919;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Three small plots. Stagger the outer rows and taper both ends.
  for (const [cx, cz, angle, strips] of [
    [14, -41, 0.13, 4],
    [-47, 9, 1.42, 3],
    [24, 42, -0.15, 3],
  ]) {
    for (let row = -1; row <= 1; row++) {
      const n = strips - Math.abs(row);
      for (let j = 0; j < n; j++) {
        const along = (j - (n - 1) * 0.5) * 5.1 + rand() - 0.5;
        const across = row * 2.85 + 0.75 * (rand() - 0.5);
        const x = cx + Math.cos(angle) * along + Math.sin(angle) * across;
        const z = cz - Math.sin(angle) * along + Math.cos(angle) * across;
        if (roadSide({ x, z }) < 8) continue;
        const h = 2.65 + rand() * 1.28 - 0.085 * Math.abs(along);
        o.scale.set(6.7 + rand() * 0.65, h, 1);
        o.position.set(x, h * 0.5 - 0.045, z);
        o.rotation.y = angle + 0.42 * (rand() - 0.5) + (i % 2) * Math.PI;
        o.updateMatrix();
        field.setMatrixAt(i++, o.matrix);
      }
    }
  }
  field.count = i;
  return field;
}
