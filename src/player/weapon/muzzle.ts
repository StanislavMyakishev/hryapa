import * as T from "three";
import type { Game } from "../../farm/sim";

// Shared by the foreground flame, lens and point light, in hand coordinates.
export function muzzlePoint(out: T.Vector3, g: Game, extra = 0) {
  if (g.night?.gun === 2)
    return out.set(g.night.barrels ? -0.045 : 0.045, 0.041, -0.75 - extra);
  if (g.night?.gun === 3) return out.set(0, 0.025, -0.595 - extra);
  return g.slots?.prize === "minigun"
    ? out.set(-0.2, 0.007, -0.995 - extra)
    : out.set(0, 0.011, -0.39 - extra);
}

// The flame sits just beyond the muzzle. Once released, the smoke drifts
// in world space so the hand can move and the player can walk through it.
export function muzzleFX(scene: T.Scene, arm: T.Group) {
  const age = { value: 0 },
    seed = { value: 0 };
  const vertexShader = `
    varying vec2 st;
    void main() {
      st=uv*2.-1.;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`;
  const noise = `
    varying vec2 st;
    uniform float t,seed;
    float hash(vec2 p){
      vec3 v=fract(p.xyx*vec3(.107,.137,.121));
      v+=dot(v,v.yzx+13.63+seed);
      return fract((v.x+v.z)*v.y);
    }
    float n(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                 mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
    }
    float plume(vec2 p){
      return .54*n(p)+.28*n(2.15*p+3.4)+.14*n(4.37*p+8.8)+.04*n(8.7*p);
    }
  `;
  const plane = new T.PlaneGeometry(1, 1);
  function card(fs: string, hot: boolean) {
    const material = new T.ShaderMaterial({
      vertexShader,
      fragmentShader: noise + fs,
      uniforms: { t: age, seed },
      depthWrite: false,
      transparent: true,
      blending: hot ? T.AdditiveBlending : T.NormalBlending,
    });
    const sprite = new T.Mesh(plane, material);
    sprite.visible = false;
    sprite.frustumCulled = false;
    return sprite;
  }
  const fire = card(
    `
    void main(){
      float r=length(st), h=plume(st*4.3+vec2(9.*t,34.*t));
      float shape=(.43+h*.81)*r;
      float core=(1.-smoothstep(.06,.32,shape))*1.6;
      float outer=(1.-smoothstep(.14,.66,shape))*smoothstep(.22,.6,h);
      float glare=exp(-6.*r*r);
      vec3 color=vec3(1.,.88,.63)*core+vec3(1.,.46,.095)*outer+vec3(.68,.32,.1)*glare;
      gl_FragColor=vec4(color,(1.-smoothstep(.014,.064,t))*(1.-smoothstep(.68,1.,r)));
    }`,
    true,
  );
  const smoke = card(
    `
    void main(){
      vec2 p=st*2.7;
      float swirl=plume(p+vec2(t*.3,-t));
      float v=plume(p+swirl*1.9+vec2(0.,-t*1.4));
      float a=smoothstep(.22,.86,v)*(1.-smoothstep(.09,.95,length(st)));
      float heat=exp(-t*28.);
      gl_FragColor=vec4(vec3(.64,.66,.69)+vec3(.58,.23,.09)*heat,
        a*.52*(1.-smoothstep(.065,.48,t)));
    }`,
    false,
  );
  arm.add(fire);
  scene.add(smoke);

  const origin = new T.Vector3(),
    forward = new T.Vector3(),
    rot = new T.Quaternion();
  let stamp = -10;
  return (g: Game, cam: T.Camera, enabled: boolean) => {
    fire.visible = smoke.visible = false;
    if (!enabled || g.slots?.burst) return;
    const heavy = g.slots?.prize === "minigun";
    const when = g.hand.mount.firedAt;
    const t = g.weaponTime - when;
    if (t < 0 || t >= 0.48) return;
    muzzlePoint(fire.position, g, 0.057);
    age.value = heavy ? 1.58 * t : t;
    seed.value = g.shotsFired % 19;
    if (stamp !== when) {
      stamp = when;
      arm.localToWorld(muzzlePoint(origin, g));
      forward.set(0, 0, -1).applyQuaternion(arm.getWorldQuaternion(rot));
    }
    fire.visible = t < 0.065;
    fire.scale.setScalar(
      (heavy ? 0.315 : 0.43) + 0.09 * Math.sin(seed.value * 8.4) + 0.84 * t,
    );
    arm.getWorldQuaternion(rot);
    fire.quaternion.copy(rot.invert()).multiply(cam.quaternion);
    smoke.visible = true;
    smoke.quaternion.copy(cam.quaternion);
    smoke.position
      .copy(origin)
      .addScaledVector(forward, 0.45 * (1 - Math.exp(-9 * t)));
    smoke.position.y += t * 0.5;
    smoke.position.x += t * 0.17;
    smoke.scale.setScalar(0.28 + 1.6 * t);
  };
}
