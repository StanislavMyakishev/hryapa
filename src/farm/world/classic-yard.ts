import { plantVisibility } from "./yard-visibility";
import { classicTexture } from "./classic-textures";
import { fogShader } from "./fair-light";
import * as T from "three";
import { barn, width, depth, world, type Pt } from "../yard";
import { farmExit, gateDistance, roadOffset } from "../barn/departure";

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

export function fairYard(
  weights: T.Vector3,
  orbit: T.Vector4,
  twilight: T.Vector2,
) {
  const vista = classicTexture("sky");
  const earthMap = classicTexture("soil");
  const turf = classicTexture("turf");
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
    twilight: { value: twilight },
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
    uniform vec3 beats;
    uniform vec2 twilight;
    uniform vec4 orbit;
    ${fogShader}
    // At the horizon the panorama lies beyond the fogged trees. Only the
    // upper sky may contribute texture to the overcast cloud layer.
    vec3 clouds(vec3 n,vec3 panorama) {
      float h=max(0.,n.y);
      vec2 uv=n.xz*(.23/(h+.25))+.18;
      vec3 a=texture2D(weather,uv).rgb;
      vec3 b=texture2D(weather,mat2(.82,-.57,.57,.82)*uv*2.35+.074*a.rb).rgb;
      vec3 wisps=texture2D(weather,uv*8.15+.095*b.rg).rgb;
      float v=dot(a,vec3(.11,.38,.23))+dot(b,vec3(.044,.144,.092));
      v+=dot(wisps-.5,vec3(.039,.077,.055));
      float light=mix(.6,dot(panorama,vec3(.3,.55,.15)),smoothstep(.15,.26,h));
      float cover=smoothstep(.15,.83,v+.26*(.56-light));
      vec3 overhead=mix(vec3(.71,.74,.77),vec3(.27,.31,.36),cover);
      overhead+=vec3(.13,.12,.10)*smoothstep(.42,1.,dot(n,normalize(vec3(-.6,.59,-1.))));
      overhead+=.15*(light-.6);
      return mix(bankColor,overhead,smoothstep(.085,.51,h));
    }
    void main(){
      vec3 n=normalize(ray);
      vec2 uv=vec2(.474+atan(n.x,-n.z)/3.141593,.007+n.y*1.41);
      // Fold the panorama before texture lookup. Across the rear meridian
      // adjacent pixels then select the same mip level instead of a bright seam.
      uv.x=1.-abs(1.-abs(uv.x));
      uv.y+=.078*(1.-smoothstep(-.07,.095,n.y));
      // Below the skyline, fade to the distant crop colour before the
      // sampler reaches the last texel. Clamping there creates vertical streaks.
      vec3 a=texture2D(vista,uv).rgb;
      a=mix(vec3(.94,.74,.43),a,smoothstep(.002,.031,uv.y));
      a=mix(a,vec3(.11,.47,.59),smoothstep(.88,1.3,uv.y));
      vec3 sky=vec3(0.);
      if(beats.y>0.) sky+=beats.y*clouds(n,a);
      // The discs and stars stay completely behind the cloud deck in combat.
      if(beats.y<1.){
        // Clouds cover either day or night. Dividing the clear weight by
        // itself can round below one on the GPU and flash the sun at night.
        // Cutscenes use the full twilight mix without clouds.
        vec4 cycle=vec4(beats.x,twilight,beats.z);
        if(beats.y>0.) cycle=beats.x>0. ? vec4(1.,0.,0.,0.) : vec4(0.,0.,0.,1.);
        vec3 clear=a;
        // Retain sunset and blue hour for future cutscenes.
        if(cycle.x<1.){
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
          clear=a*cycle.x+evening*cycle.y+dusk*cycle.z+night*cycle.w;
        }
        // In the horizon strip the green channel separates the bright sky
        // from the treetops. Clip the glow and both discs to that silhouette.
        float clearSky=mix(smoothstep(.51,.73,a.g),1.,smoothstep(.2,.25,uv.y))
          *smoothstep(.1,.14,uv.y);
        vec2 uvEye=projected(n);
        if(orbit.y>-.05 && cycle.w<1.){
          float sun=length(uvEye-projected(vec3(orbit.xy,-1.)));
          float low=1.-smoothstep(.1,.39,orbit.y);
          float sunlight=clearSky*smoothstep(-.05,.14,orbit.y);
          clear+=sunlight*vec3(1.,.51,.10)*(.48*exp(-sun*8.));
          clear=mix(clear,vec3(1.,.64,.18),sunlight*.74*(1.-smoothstep(.043,.056,sun)));
          clear=mix(clear,mix(vec3(1.,1.,.85),vec3(1.,.86,.46),low),
            sunlight*(1.-smoothstep(.039,.043,sun)));
        }
        // Uniform branches keep texture derivatives valid across the sky.
        if(orbit.w>.025 || cycle.z>0. || cycle.w>0.){
          vec2 moonDelta=uvEye-projected(vec3(orbit.zw,-1.));
          float moon=length(moonDelta);
          float moonlight=clearSky*smoothstep(.025,.11,orbit.w);
          float maria=dot(texture2D(weather,moonDelta*4.).rgb,vec3(.27,.53,.2));
          clear+=moonlight*vec3(.66,.84,1.)*.39*exp(-moon*6.5);
          clear=mix(clear,vec3(.9,.96,1.)*(.75+.39*maria),
            moonlight*(1.-smoothstep(.054,.059,moon)));
          if(cycle.z>0. || cycle.w>0.){
            vec2 cell=n.xz/(1.+max(0.,n.y))*240.;
            float star=texture2D(weather,(floor(cell)+.5)/128.).a;
            clear+=smoothstep(.059,.064,moon)*step(.987,star)*(1.-smoothstep(.08,.31,length(fract(cell)-.5)))*smoothstep(.15,.44,n.y)*(.63*cycle.w+.18*cycle.z);
          }
        }
        sky+=clear*(1.-beats.y);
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
      ${fogShader}
      uniform vec2 barnSize;
      uniform vec4 fence;
      uniform vec3 beats;
      uniform vec2 twilight;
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
        // Cultivated land starts beyond the verge. Use the existing noise
        // samples and filter the furrows as they recede below a pixel.
        float field=smoothstep(4.,7.,edge)*smoothstep(9.,12.,x+step(road.y,0.)*12.);
        float row=outside.x>outside.y?soil.x:soil.y;
        float furrow=abs(fract(row/1.6)-.5);
        float ridges=(1.-smoothstep(.05,.21,furrow))*(1.-smoothstep(.18,1.,fwidth(row)));
        vec3 straw=vec3(.78,.535,.19)*(.84+.29*drift.b+.22*(grit.a-.5)-.23*ridges);
        clay=mix(clay,straw,field);
        float gate=soil.y>0.?max(0.,fence.w-abs(soil.x-fence.z)):0.;
        float shade=1.-.33*(1.-smoothstep(.05,.92,length(vec2(edge,gate))));
        shade*=1.-verge.y*(.69+.22*grit.b);
        vec2 wall=abs(road+vec2(0.,barnSize.y))-barnSize;
        shade*=.52+.48*smoothstep(-.25,1.7,max(wall.x,wall.y)+.4*(grit.b-.5));
        shade*=1.-.41*(1.-smoothstep(.52,1.5,length((soil-vec2(-10.8,7.63))*vec2(.87,1.6))));
        vec3 light=vec3(1.09,1.06,1.03)*beats.x+vec3(.74,.82,.93)*beats.y
          +vec3(.36,.6,.95)*beats.z+vec3(1.01,.79,.78)*twilight.x+vec3(.52,.54,.87)*twilight.y;
        vec3 floorColor=(clay+.24*slope)*light*shade;
        floorColor+=vec3(.036,.054,.084)*(beats.z+twilight.y);
        float rim=1.-smoothstep(.4,2.4,abs(road.y)+.65*max(0.,abs(road.x)-7.2));
        floorColor*=1.-rim*.48*smoothstep(3.2,4.6,abs(road.x));
        float d=fogDistance(distance(cameraPosition.xz,soil),1./gl_FragCoord.w,beats.y);
        vec3 mist=vec3(1.,.79,.52)*beats.x+bankColor*beats.y+vec3(.14,.26,.38)*beats.z
          +vec3(.92,.45,.28)*twilight.x+vec3(.53,.32,.56)*twilight.y;
        gl_FragColor=vec4(floor(mix(floorColor,mist,fogOpacity(d,.000117,beats.y))*63.+.5)/63.,1.);
      }`,
  });
  return { earth, sky };
}

// A six-metre strip, repeated at a fixed scale. Draw stalks across the
// seam so the same texture also works on the short rows along the track.
function ryeTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  let seed = 919;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const straw = ["#996022", "#ca892e", "#d9a13e", "#efbd55", "#ffd77e"];
  for (let layer = 0; layer < 3; layer++) {
    for (let x = 0; x < 512; x += 2) {
      const y =
        16 + 17 * layer + 22 * rand() + 5 * Math.sin((x * Math.PI) / 64);
      const lean = 9 + 12 * rand();
      const tone = Math.floor(rand() * 3);
      for (const start of [x, x - 512]) {
        ctx.strokeStyle = straw[tone];
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(start, 192);
        ctx.lineTo(start + lean, y + 9);
        ctx.stroke();
        // Short diagonal leaves break up the vertical stems at eye level.
        for (const sign of [-1, 1]) {
          const base = y + 60 + 19 * sign;
          const sx = start + (lean * (192 - base)) / (192 - y);
          ctx.fillStyle = straw[tone + (sign > 0 ? 1 : 0)];
          ctx.beginPath();
          ctx.moveTo(sx, base);
          ctx.lineTo(sx + sign * 12, base - 21);
          ctx.lineTo(sx + sign * 4, base - 4);
          ctx.fill();
        }
        ctx.strokeStyle = straw[tone + 2];
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(start + lean, y + 13);
        ctx.lineTo(start + lean + 4, y);
        ctx.stroke();
        ctx.fillStyle = straw[tone + 1];
        ctx.fillRect(start + lean + 4, y - 6, 1, 7);
      }
    }
  }
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = T.RepeatWrapping;
  return texture;
}

// Parallel rows with access lanes between plots.
const plots = [
  // Start x, start z, direction along the row, number of six-metre tiles.
  [-68, -38, 0, 10],
  [-5, -38, 0, 7],
  [40, -38, 0, 5],
  [49, 37, Math.PI / 2, 12],
  [-45, -35, -Math.PI / 2, 12],
] as const;
const rows = [0, 1.6, 4.8, 11.2, 22.4, 33.6];

// Follow the bend instead of chopping straight rows off at the road.
// Each outside edge joins its neighbour at both ends of the parcel.
function roadsideGrain(strip: (a: Pt, b: Pt, h: number) => void) {
  for (const sign of [-1, 1]) {
    const offsets = [12, 13.2, 15, 18, 22, 28, 36, 44];
    function point(d: number, offset: number) {
      const along = gateDistance + d;
      return world(roadOffset(along) + sign * offset, along);
    }
    // The road runs diagonally across the south fence. Starting every row at
    // the same road distance put the west end of the field inside the yard.
    // Leave the same grassy verge as the ground shader, measured in world Z.
    const start = offsets.map((offset) => {
      const edge = depth + 5.2 + 0.65 * Math.sin(offset * 0.86);
      let d = 7;
      while (d < 79 && point(d, offset).z < edge) d += 0.5;
      return d;
    });
    for (let j = 0; j < offsets.length; j++) {
      const offset = offsets[j];
      const h = 1.08 + Math.min(j, 4) * 0.17 + 0.06 * Math.sin(j * 3.7);
      for (let d = start[j]; d < 79; d += 6) {
        const a = point(d, offset),
          b = point(Math.min(79, d + 6), offset);
        if (Math.abs(a.x) < 78 && Math.abs(b.x) < 78)
          strip(a, b, d === start[j] ? h * 0.83 : h);
      }
      if (j > 0) {
        strip(
          point(start[j - 1], offsets[j - 1]),
          point(start[j], offset),
          h * 0.68,
        );
        strip(point(79, offsets[j - 1]), point(79, offset), h);
      }
    }
  }
}

export function grainField(
  parent: T.Group,
  weights: T.Vector3,
  twilight: T.Vector2,
) {
  const rye = ryeTexture();
  const wind = { value: 0 };
  const segments: { a: Pt; b: Pt; h: number }[] = [];
  roadsideGrain((a, b, h) => segments.push({ a, b, h }));
  const field = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      alphaToCoverage: true,
      uniforms: {
        rye: { value: rye },
        wind,
        beats: { value: weights },
        twilight: { value: twilight },
      },
      vertexShader: `
     uniform float wind;
     uniform vec3 beats;
     uniform vec2 twilight;
     ${fogShader}
     varying vec2 v;
     varying vec3 light, haze;
     void main(){
       v=uv;
       v.x*=length(instanceMatrix[0].xyz)/6.;
       vec4 p=instanceMatrix*vec4(position,1.);
       v.x+=.173*dot(p.xz,instanceMatrix[2].xz);
       p.x+=.1*v.y*sin(wind*1.25+p.x*.72+p.z*.42);
       vec4 eye=modelViewMatrix*p;
       gl_Position=projectionMatrix*eye;
       float d=fogDistance(length(eye.xyz),gl_Position.w,beats.y);
       float mist=fogOpacity(d,.000114,beats.y);
      vec3 tint=beats.x*vec3(1.,1.,.95)+beats.y*vec3(.76,.80,.85)+beats.z*vec3(.2,.32,.56)
        +twilight.x*vec3(.97,.72,.68)+twilight.y*vec3(.49,.43,.61);
      vec3 fog=beats.x*vec3(.97,.76,.53)+beats.y*bankColor+beats.z*vec3(.12,.22,.33)
        +twilight.x*vec3(.98,.56,.27)+twilight.y*vec3(.5,.32,.55);
      light=tint*vec3(1.08,1.04,1.)*(.46+.64*v.y)*(1.-mist);
      haze=fog*mist;
     }`,
      fragmentShader: `
     uniform sampler2D rye;
     varying vec2 v;
     varying vec3 light, haze;
     void main(){
      vec4 c=texture2D(rye,v);
      float coverage=clamp(.5+(c.a-.4)/max(fwidth(c.a),.001),0.,1.);
      if(c.a<.4)discard;
      gl_FragColor=vec4(c.rgb*light+haze,coverage);
     }`,
    }),
    plots.reduce((sum, plot) => sum + rows.length * plot[3], segments.length),
  );
  const o = new T.Object3D();
  let i = 0;
  for (const [cx, cz, angle, strips] of plots) {
    const ux = Math.cos(angle),
      uz = -Math.sin(angle);
    for (const offset of rows) {
      for (let j = 0; j < strips; j++) {
        const along = (j + 0.5) * 6;
        const x = cx + ux * along + Math.sign(cx) * Math.abs(uz) * offset;
        const z = cz + uz * along + Math.sign(cz) * Math.abs(ux) * offset;
        if (Math.abs(x) > 74) continue;
        const h = 2.08 + 0.08 * Math.cos(offset * 1.5);
        o.scale.set(6.01, h, 1);
        o.position.set(x, h * 0.5 - 0.04, z);
        o.rotation.y = angle;
        o.updateMatrix();
        field.setMatrixAt(i++, o.matrix);
      }
    }
  }
  for (const { a, b, h } of segments) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    o.scale.set(Math.hypot(dx, dz) + 0.06, h, 1);
    o.position.set((a.x + b.x) / 2, h * 0.5 - 0.04, (a.z + b.z) / 2);
    o.rotation.y = Math.atan2(-dz, dx);
    o.updateMatrix();
    field.setMatrixAt(i++, o.matrix);
  }
  field.count = i;
  parent.add(field);
  return {
    cull: plantVisibility(field, 0.1),
    sway(time: number) {
      wind.value = time;
    },
  };
}
