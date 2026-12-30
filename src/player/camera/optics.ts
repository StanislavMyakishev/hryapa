import * as T from "three";
import { lensCurve, lensScale } from "./lens";
import { muzzlePoint } from "../weapon/muzzle";
import type { Game } from "../../farm/sim";
class DisplayBuffer extends T.WebGLRenderTarget {
  readonly isXRRenderTarget = true;
}

const vertexShader = `
  varying vec2 coord;
  void main(){
    coord=uv;
    gl_Position=vec4(position.xy,0.,1.);
  }`;

const opticsShader = `
  uniform sampler2D frame,depth;
  uniform vec2 size, principal;
  uniform vec3 drift;
  uniform vec3 flare;
  uniform float tick, strength;
  uniform float still;
  uniform bool fisheye;
  varying vec2 coord;
  float noise(vec2 p){
    vec3 u=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
    u+=dot(u,u.yzx+19.19);
    return fract((u.x+u.y)*u.z);
  }
  float luma(vec3 x){return dot(x,vec3(.24,.68,.08));}
  void main(){
    vec2 p=coord*2.-1.;
    float aspect=size.x/size.y;
    // Lens circle is cropped by the sensor at top and bottom.
    vec2 ratio=vec2(1.,clamp(1./aspect,.5,.75));
    vec2 radial=p-principal;
    float rr=dot(radial*ratio,radial*ratio);
    float r=sqrt(rr);
    // A displaced image circle leaves more room along the sides. The
    // field curvature and colour fringes follow the same optical centre.
    float boundary=fisheye ? length(radial*vec2(1.,clamp(ratio.y,.515,.66))) : 0.;
    float iris=1.-smoothstep(.995,1.078,boundary);
    if(iris<.001 && strength==1.){gl_FragColor=vec4(.008,.009,.012,1.);return;}
    vec2 q=fisheye ? ${lensScale}*(principal+radial/(1.-${lensCurve}*rr)) : p;
    q=mix(p,q,strength);
    vec2 sweep=drift.xy+vec2(q.y/ aspect,-q.x*aspect)*drift.z;
    vec2 center=vec2(.5)+q*.5+.32*p.y*sweep;
    // Reconstruct foreground distance after clearing the world depth.
    float z=texture2D(depth,center).x;
    float near=1.-smoothstep(.61,.96,.028/max(.0001,1.-z));
    float edge=fisheye ? smoothstep(.65,1.07,r) : smoothstep(.57,1.055,r);
    float soften=1.77*edge+1.01*near;
    float blurLevel=clamp(soften+log2(max(size.y/620.,.7)),0.,2.55);
    vec2 d=vec2(1.)/size;
    vec2 lateral=fisheye ? radial*(.0004+.0057*rr*rr) : q*(.00032+.00385*rr*rr);
    vec2 sm=sweep*(1.0-near*.6);
    vec2 radius=(.28+soften*.77)*d;
    vec3 c=textureLod(frame,center,blurLevel).rgb;
    vec3 c1=textureLod(frame,center+sm*.47+radius,blurLevel).rgb;
    vec3 c2=textureLod(frame,center-sm*.47-radius,blurLevel).rgb;
    vec3 c3=textureLod(frame,center+sm*.23+radius*vec2(1.,-1.),blurLevel).rgb;
    vec3 c4=textureLod(frame,center-sm*.23-radius*vec2(1.,-1.),blurLevel).rgb;
    c=.32*c+.17*(c1+c2+c3+c4);
    vec3 outer=textureLod(frame,center+lateral,blurLevel).rgb;
    vec3 inner=textureLod(frame,center-lateral,blurLevel).rgb;
    c.rb=mix(c.rb,vec2(outer.r,inner.b),.76);
    // Approximate block compression on the luminance residual only.
    // Leave the game's RGB response, saturation and white balance untouched.
    float l=luma(c);
    float motion=smoothstep(.001,.021,length(sweep));
    vec2 block=(floor(center*size/8.)+.5)*8./size;
    float base=luma(textureLod(frame,block,3.).rgb);
    float stepSize=(2.+6.*motion)/255.;
    float detail=l-base;
    float error=stepSize*floor(detail/stepSize+.5)-detail;
    c+=error*(.21+.53*motion)*(1.-smoothstep(.055,.22,abs(detail)));
    // Very short warm reflex and veiling glare. Do not mask the front sight.
    vec2 pupil=(center-flare.xy)*vec2(aspect,1.);
    float halo=dot(pupil,pupil);
    c+=vec3(1.,.51,.18)*flare.z*(.24*exp(-8.*halo)+.32*exp(-94.*halo));
    float ring=1.-smoothstep(.987,1.073,boundary);
    vec3 v=vec3(1.-smoothstep(1.002,1.083,boundary),iris,ring);
    v*=1.-.065*smoothstep(.75,1.055,boundary);
    c=c*v+vec3(.008,.009,.012)*(1.-v);
    float seed=floor(tick*38.)*(1.-still);
    float grain=noise(gl_FragCoord.xy+vec2(seed,seed*.194))-.5;
    c+=grain*(.018+.016*(1.-l))*iris;
    if(strength<1.) c=mix(textureLod(frame,center,0.).rgb,c,strength);
    gl_FragColor=vec4(max(c,vec3(.008)),1.);
  }`;

const delta = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));

export function chestOptics() {
  const target = new DisplayBuffer(1, 1, {
    colorSpace: T.SRGBColorSpace,
    internalFormat: "RGBA8",
    depthTexture: new T.DepthTexture(1, 1),
    minFilter: T.LinearMipMapLinearFilter,
    magFilter: T.LinearFilter,
    generateMipmaps: true,
  });
  const plane = new T.PlaneGeometry(2, 2);
  const lens = {
    frame: { value: target.texture },
    depth: { value: target.depthTexture },
    strength: { value: 1 },
    tick: { value: 0 },
    still: { value: 0 },
    fisheye: { value: true },
    size: { value: new T.Vector2() },
    principal: { value: new T.Vector2() },
    drift: { value: new T.Vector3() },
    flare: { value: new T.Vector3() },
  };
  const finalPass = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader: opticsShader,
      uniforms: lens,
      depthTest: false,
      depthWrite: false,
    }),
  );
  // The lens is a clip-space quad, independent of the farm's world frustum.
  finalPass.frustumCulled = false;
  let prevTime = -1;
  const angles = new T.Euler();
  const muzzle = new T.Vector3();
  return {
    reset() {
      prevTime = -1;
    },
    begin(r: T.WebGLRenderer) {
      const { width, height } = r.domElement;
      target.setSize(width, height);
      lens.size.value.set(width, height);
      r.setRenderTarget(target);
    },
    finish(
      r: T.WebGLRenderer,
      cam: T.PerspectiveCamera,
      g: Game,
      arm: T.Group,
    ) {
      const h = g.hand,
        t = g.weaponTime,
        dt = t - prevTime;
      const snap = prevTime < 0 || dt < 0 || dt > 0.14;
      // A 120 Hz display can render the same physics sample twice. Keep
      // its exposure until the camera moves instead of flickering blur on/off.
      const shutter =
        snap || h.reduced ? 0 : Math.min(0.67, 0.009 / Math.max(0.001, dt));
      if (dt !== 0 || snap || h.reduced) {
        lens.drift.value
          .set(
            (-delta(cam.rotation.y - angles.y) *
              Math.cos(cam.rotation.x) *
              shutter) /
              (2 * cam.aspect),
            delta(cam.rotation.x - angles.x) * shutter * 0.5,
            delta(cam.rotation.z - angles.z) * shutter * 0.5,
          )
          .clampLength(0, 0.026);
        angles.copy(cam.rotation);
      }
      prevTime = t;
      lens.strength.value = 1 - (g.practice?.fade ?? 0);
      lens.tick.value = t;
      lens.still.value = +h.reduced;
      lens.fisheye.value = h.mount.fisheye;
      if (h.mount.fisheye && !h.reduced)
        lens.principal.value.set(h.mount.lensX, h.mount.lensY);
      else lens.principal.value.set(0, 0);
      const heavy = g.slots?.prize === "minigun";
      arm.localToWorld(muzzlePoint(muzzle, g, 0.027)).project(cam);
      const age = t - h.mount.firedAt;
      lens.flare.value.set(
        muzzle.x * 0.5 + 0.5,
        muzzle.y * 0.5 + 0.5,
        h.reduced || g.slots?.burst
          ? 0
          : (heavy ? 0.35 : 1) * Math.exp(-age * 41),
      );
      r.setRenderTarget(null);
      r.render(finalPass, cam);
    },
  };
}
