import * as T from "three";
import { period } from "./course";

// The farm textures are authored in display colour. Keep the sky and all
// distance blends in the same space as the original yard shaders.
export async function landscape(
  renderer: T.WebGLRenderer,
  shadow: HTMLCanvasElement,
  circuit = false,
) {
  const loader = new T.TextureLoader();
  const [vista, leaf, sod, dirt] = await Promise.all([
    loader.loadAsync(
      new URL("../assets/textures/classic/fair-vista.webp", import.meta.url)
        .href,
    ),
    loader.loadAsync(
      new URL("../assets/textures/classic/fair-foliage.webp", import.meta.url)
        .href,
    ),
    loader.loadAsync(
      new URL("../assets/textures/classic/fair-grass.webp", import.meta.url)
        .href,
    ),
    loader.loadAsync(
      new URL("../assets/textures/classic/fair-soil.webp", import.meta.url)
        .href,
    ),
  ]);
  const shade = new T.CanvasTexture(shadow);
  shade.flipY = false;
  shade.wrapT = T.RepeatWrapping;
  for (const t of [sod, dirt]) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(790, 40, 22),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { vista: { value: vista } },
      vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 ray;
      uniform sampler2D vista;
      void main(){
        vec3 n=normalize(ray);
        float h=max(n.y,-.35);
        float a=atan(n.x,-n.z);
        vec2 uv=vec2(.594+a*.31,.18+h*1.35);
        uv.x=1.-abs(1.-abs(uv.x));
        vec3 ref=texture2D(vista,uv).rgb;
        float high=smoothstep(.03,.46,h);
        float l=dot(ref,vec3(.62,.27,.11));
        float clouds=smoothstep(.53,.87,ref.r+.53*h);
        vec3 bank=mix(vec3(.24,.25,.385),vec3(.78,.765,.871),smoothstep(.65,.97,l));
        bank=mix(bank,vec3(.30,.321,.48),.43*smoothstep(.14,.55,h));
        vec3 air=mix(vec3(.67,.74,.79),vec3(.283,.291,.72),smoothstep(.004,.19,h));
        air=mix(air,vec3(.103,.203,.65),high);
        vec3 sky=mix(air,bank,clouds*smoothstep(.015,.142,h));
        float ridge=.006+.036*sin(a*8.)+.022*sin(23.*a+.31)+.009*cos(a*51.)+.007*sin(a*99.);
        float snow=1.-smoothstep(.001,.019,ridge-h);
        vec3 rock=mix(vec3(.358,.362,.525),vec3(.78,.765,.79),snow*.64);
        sky=mix(sky,rock,1.-smoothstep(ridge-.002,ridge+.002,h));
        sky=mix(vec3(.64,.62,.71),sky,smoothstep(-.2,.03,h));
        sky=floor(sky*42.+.5)/42.;
        gl_FragColor=vec4(sky,1.);
      }`,
    }),
  );
  sky.renderOrder = 5;
  const uniforms = {
    leaf: { value: leaf },
    sod: { value: sod },
    dirt: { value: dirt },
    shade: { value: shade },
    period: { value: period },
  };
  const make = (mode: string) =>
    new T.ShaderMaterial({
      transparent: mode === "WIRE",
      depthWrite: mode !== "WIRE",
      uniforms,
      defines: { [mode]: 1, CIRCUIT: Number(circuit) },
      side: T.DoubleSide,
      vertexColors: true,
      vertexShader: `
      varying vec3 tint,world;
      varying vec2 tex;
      void main(){
        tint=color; tex=uv;
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
      fragmentShader: `
      uniform sampler2D dirt,sod,leaf,shade;
      uniform float period;
      varying vec3 world,tint;
      varying vec2 tex;
      float line(float d,float w){
        float aa=max(.001,fwidth(d)*.55);
        return (1.-smoothstep(w-aa,w+aa,abs(d)))*min(1.,w*1.6/aa);
      }
      void main(){
        vec3 eye=world-cameraPosition;
        float range=length(eye);
        vec3 c=tint;
        float opacity=1.;
        #ifdef LEAVES
          vec4 l=texture2D(leaf,tex);
          if(l.a<.43) discard;
          float v=dot(l.rgb,vec3(.62,.34,.04));
          c*=mix(vec3(v),l.rgb*vec3(.92,1.42,2.8),.25);
          c=mix(c,vec3(.44,.559,.254)*v,.58+.28*cos(tex.x*3.1));
          c*=.81;
          c+=vec3(.038,.025,.048)*(1.-v);
        #endif
        #ifdef GROUND
          float d=abs(tex.x);
          vec2 uv=vec2(tex.x,tex.y);
          vec3 grain=texture2D(dirt,uv/6.).rgb;
          float g=dot(grain,vec3(.55,.35,.1));
          float m=texture2D(dirt,uv/30.).r;
          vec3 turf=texture2D(sod,world.xz/12.).rgb;
          float edge=g-.405;
          vec3 verge=grain*vec3(.55,.65,.73)+vec3(.117,.116,.135);
          float gold=tex.x*.43+tex.y*.05609987;
          float field=smoothstep(12.,37.,d)*smoothstep(.2,.8,sin(tex.y*.039269908+tex.x*.01));
          float biome=smoothstep(-.42,.54,cos(tex.y*.009817477));
          float yard=tint.b;
          vec3 grass=vec3(tint.rg,tint.r*.468)*(.43+turf.g*1.09+.44*(m-.4));
          grass*=mix(vec3(1.12,.84,.83),vec3(.64,1.01,.70),biome);
          grass=mix(grass,mix(vec3(.51,.32,.184),vec3(.36,.443,.175),biome)*(.56+turf.g*.97+.036*sin(gold*7.)),field*.84);
          c=mix(verge,grass,smoothstep(4.44,5.55,d+edge*2.+.45*(m-.5)));
          vec3 apron=vec3(.417,.378,.359)+.43*edge+.225*(m-.5);
          c=mix(c,apron,yard*(1.-smoothstep(24.,62.,d)));
          if(d<4.4){
            float streak=texture2D(dirt,uv/vec2(1.55,24.)).r;
            float wear=(g-.405)*.143+(m-.48)*.08+(streak-.50)*.135;
            float tread=exp(-pow(abs(abs(d-1.89)-.84)*2.5,2.));
            vec3 tar=mix(vec3(.237,.234,.268),vec3(.247,.209,.229),yard)+wear*.73-.032*tread;
            tar+=.044*smoothstep(3.2,4.1,d);
            float light=max(0.,dot(normalize(eye.xz),normalize(vec2(-.235,-1.))));
            tar+=vec3(.062,.048,.068)*pow(light,7.)*smoothstep(3.,35.,range);
            float paint=clamp(.93+1.18*edge,.29,1.);
            float dash=1.-smoothstep(1.97,2.03,abs(mod(tex.y,8.)-4.));
            float passing=smoothstep(.70,.77,-cos(tex.y*.02945243))*(1.-yard);
            float center=mix(line(d-.122,.059),line(tex.x,.084)*dash,passing);
            #if CIRCUIT == 0
            tar=mix(tar,vec3(.984,.754,.293)+wear,center*paint*(1.-.24*yard));
            #endif
            tar=mix(tar,vec3(.825,.808,.747)+wear,mix(line(d-3.77,.075),line(d-2.04,.061)*dash,yard)*paint*.82);
            c=mix(tar,c,smoothstep(4.02,4.16,d+edge*.49));
          }
          float shadow=texture2D(shade,vec2(.5+tex.x/64.,tex.y/period)).r;
          c*=mix(vec3(1.),vec3(.59,.63,.74),shadow);
        #endif
        #ifdef WIRE
          vec2 pos=tex*vec2(16.,10.);
          vec2 uv=vec2(pos.x+pos.y,pos.x-pos.y);
          vec2 diamond=abs(fract(uv)-.5);
          float dist=min(diamond.x,diamond.y);
          float aa=clamp(.45*max(fwidth(uv.x),fwidth(uv.y)),.014,.5);
          float strands=(1.-smoothstep(.064-aa,.064+aa,dist))*min(1.,.125/aa);
          opacity=mix(strands,.19,smoothstep(.14,.46,aa))*(1.-smoothstep(28.,67.,range));
        #endif
        #ifdef SOLID
          c=mix(c,vec3(.17,.155,.235),.13);
          c*=vec3(.85,.89,1.);
          vec2 coords=vec2(world.x+world.z,world.y);
          c*=.81+.42*texture2D(dirt,coords/8.).r;
        #endif
        float haze=1.-exp(-range*.00253);
        haze=mix(haze,1.,smoothstep(246.,432.,range));
        vec3 fog=mix(vec3(.61,.616,.739),vec3(.757,.698,.758),max(0.,-eye.x/range));
        gl_FragColor=vec4(floor(mix(c,fog,haze)*41.+.5)/41.,opacity);
      }`,
    });
  return {
    sky,
    ground: make("GROUND"),
    wire: make("WIRE"),
    foliage: make("LEAVES"),
    solid: make("SOLID"),
  };
}
