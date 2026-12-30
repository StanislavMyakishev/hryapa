import * as T from "three";
import { group } from "../../render/shapes";
import { barrelY, farmerX, type Round } from "./duel";

const V = T.Vector3;
const forward = new V(0, 0, -1);

// The tip reaches this point in the wide shot. The close-up continues
// from the very same point, in the moving head's coordinate system.
export const shotCut = new V(3.35, 3.94, 0.26);
const face = new V(farmerX + 0.31, barrelY, 0);

function origin(r: Round) {
  return new V(r.x - r.age * r.speed, barrelY, r.enemy ? 0.96 : 0.49);
}

function point(r: Round, age: number) {
  return origin(r).lerp(r.enemy ? face : shotCut, age / r.flight);
}

export function clashPoint(incoming: Round, x: number) {
  return point(incoming, incoming.age + (x - incoming.x) / incoming.speed);
}

// Radius vs distance from the nose. Keep the jacket, crimp and recessed
// lead base on a single surface even when the radiograph hides the skin.
const profile = [
  [0, 0],
  [0.026, 0.004],
  [0.049, 0.016],
  [0.066, 0.035],
  [0.078, 0.06],
  [0.085, 0.092],
  [0.088, 0.128],
  [0.088, 0.245],
  [0.087, 0.248],
  [0.082, 0.251],
  [0.082, 0.266],
  [0.088, 0.27],
  [0.088, 0.315],
  [0.085, 0.32],
  [0.078, 0.324],
  [0.069, 0.324],
  [0.066, 0.322],
  [0.064, 0.317],
  [0, 0.317],
].map(([r, z]) => new T.Vector2(r, z));
const jacket = new T.LatheGeometry(profile, 48).rotateX(Math.PI / 2);
const metal = new T.ShaderMaterial({
  uniforms: { embedded: { value: 0 } },
  vertexShader: `varying vec3 n,v,p;
    void main() {
      n=normalMatrix*normal;
      v=(modelViewMatrix*vec4(position,1.)).xyz;
      p=position;
      gl_Position=projectionMatrix*vec4(v,1.);
    }`,
  fragmentShader: `varying vec3 n,v,p;
    uniform float embedded;
    void main() {
      vec3 N=normalize(n), V=normalize(v), R=reflect(-V,N);
      float z=p.z;
      // Sky, dark barn wall and low sun reflected in the spun copper.
      float sky=smoothstep(-.05,.24,R.y);
      float sun=pow(max(0.,dot(R,normalize(vec3(-.5,.7,.5)))),12.);
      float stripe=exp(-abs(R.y-.46)*16.);
      vec3 copper=vec3(.95,.35,.095);
      vec3 light=mix(vec3(.12,.06,.035),vec3(1.,.96,.97),sky);
      light+=.43*exp(-abs(R.y+.58)*5.)+1.6*stripe;
      vec3 c=copper*light+vec3(1.,.78,.53)*(2.2*sun+.44*stripe);
      if(z>.248 && z<.269) c*=.14+.09*cos(64.*atan(p.x,p.y));
      if(z>.314 && length(p.xy)<.066) {
        float grain=sin(780.*length(p.xy));
        c=vec3(.24,.23,.21)*(.82+.22*grain+.5*R.y);
      }
      c+=vec3(.56,.36,.19)*pow(1.-abs(dot(N,V)),3.);
      // Tint the leading end as it sinks beneath the X-ray layer.
      float inside=embedded*(1.-smoothstep(.08,.31,z));
      c=mix(c,c*vec3(.53,.86,1.)+vec3(.016,.09,.19),inside);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
});

// Camera-facing wisps in a single draw. Sample turbulence at the point
// where each wisp was emitted so the smoke hangs in the air as the tip moves.
const plume = new T.PlaneGeometry(1, 1);
const smoke = new T.ShaderMaterial({
  uniforms: {
    travel: { value: 0 },
    density: { value: 1 },
    tint: { value: new T.Color() },
  },
  vertexShader: `uniform float travel;
    varying vec2 coord;
    varying float alpha;
    void main(){
      float t=(float(gl_InstanceID)+.5)/32.;
      float d=.32+2.55*t;
      float at=travel-d;
      float r=.16+.72*t;
      vec3 drift=vec3(.09*t*sin(11.*at),t*(.2*t+.13*sin(6.*at)+.065*cos(15.*at)),d);
      vec4 view=modelViewMatrix*vec4(drift,1.);
      view.xy+=r*position.xy;
      gl_Position=projectionMatrix*view;
      coord=uv-.5;
      float a=4.*at+5.*t;
      coord=mat2(cos(a),-sin(a),sin(a),cos(a))*coord;
      alpha=smoothstep(-.12,.06,at)*pow(1.-t,1.35);
    }`,
  fragmentShader: `varying vec2 coord;
    varying float alpha;
    uniform vec3 tint;
    uniform float density;
    void main(){
      vec2 p=coord;
      p+=.045*sin(p.yx*18.+sin(24.*p))+.022*sin(45.*p.yx);
      float fog=1.-smoothstep(.03,.46,length(p));
      gl_FragColor=vec4(tint,alpha*fog*density);
      #include <colorspace_fragment>
    }`,
  transparent: true,
  depthWrite: false,
});

export function duelRound(parent: T.Group, close = false) {
  const root = group(parent);
  root.name = close ? "Duel final round" : "Duel round";
  const body = new T.Mesh(jacket, close ? metal.clone() : metal);
  body.name = "Copper jacket";
  if (close) {
    root.renderOrder = 61;
    body.material.transparent = true;
    body.material.depthWrite = false;
    body.renderOrder = 2;
  }
  const trail = new T.InstancedMesh(plume, smoke.clone(), 32);
  trail.name = "Powder smoke";
  trail.frustumCulled = false;
  root.add(body, trail);
  function pose(
    tip: T.Vector3,
    direction: T.Vector3,
    travel: number,
    reduced: boolean,
    enemy = false,
    pierce = 0,
  ) {
    root.position.copy(tip);
    root.quaternion.setFromUnitVectors(forward, direction);
    if (close) {
      body.material.depthTest = pierce === 0;
      body.material.uniforms.embedded.value = pierce;
    }
    const u = trail.material.uniforms;
    u.travel.value = travel;
    u.density.value =
      (close ? 0.24 : 0.55) * (reduced ? 0.5 : 1) * (1 - pierce);
    u.tint.value.setHex(enemy ? 0xffdbb5 : 0xebeefa);
    trail.visible = travel > 0.26 && pierce < 1;
  }
  return { root, pose };
}

// The simulation orders rounds by arrival. Pair the nearest opponents
// first so the second shot of a double never chases an occupied target.
export function pairRounds(rounds: Round[]) {
  const pairs = new Map<Round, Round>();
  for (const ours of rounds) {
    if (ours.enemy || ours.missed) continue;
    const theirs = rounds.find((r) => {
      if (!r.enemy || r.missed || r.x < ours.x || pairs.has(r)) return false;
      const dt = (r.x - ours.x) / (ours.speed - r.speed);
      return dt <= Math.min(r.flight - r.age, ours.flight - ours.age) + 1e-8;
    });
    if (!theirs) continue;
    pairs.set(ours, theirs);
    pairs.set(theirs, ours);
  }
  return pairs;
}

export function flight(
  r: Round,
  incoming: Round | undefined,
  round: ReturnType<typeof duelRound>,
  reduced: boolean,
) {
  const start = origin(r);
  const tip = point(r, r.age);
  // A countershot flies straight to the incoming round's predicted position.
  // Leave the older round on course, even when firing from a backbend.
  if (
    incoming &&
    (incoming.age > r.age || (incoming.age === r.age && incoming.enemy))
  ) {
    const dt = (incoming.x - r.x) / (r.speed - incoming.speed);
    const meeting = point(incoming, incoming.age + dt);
    tip.lerpVectors(start, meeting, r.age / (r.age + dt));
  }
  const delta = tip.clone().sub(start);
  const travel = delta.length();
  round.pose(tip, delta.normalize(), travel, reduced, r.enemy);
}
