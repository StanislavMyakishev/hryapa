import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { motorcycle } from "../farm/barn/motorcycle";
import { group, box, cyl, orb, bake } from "../render/shapes";
import { grade } from "../render/retro";
import { smoking } from "../player/smoking/cigarette";
import { makeWreck, type Remount } from "./wreck";
import { makeClub } from "./club";
import type { Ride } from "./course";

const smooth = T.MathUtils.smoothstep;
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const scale = 0.56;

// Both segments keep their original length as the wrist leaves the grip.
// The swivel direction keeps the elbow outside the ribs during a draw.
function arm(body: T.Object3D, side: number) {
  const id = side < 0 ? "L" : "R";
  const upper = body.getObjectByName("Bicep" + id)!;
  const lower = body.getObjectByName("Bracer" + id)!;
  const hand = body.getObjectByName("Glove" + id)!;
  const a = upper.position.clone(),
    b = lower.position.clone(),
    c = hand.position.clone();
  const armAxis = b.clone().sub(a).normalize(),
    foreAxis = c.clone().sub(b).normalize();
  const r1 = a.distanceTo(b),
    r2 = b.distanceTo(c);
  const target = vec(),
    joint = vec(),
    axis = vec(),
    pole = vec(),
    delta = vec();
  const grip = c.clone();
  const out = vec(-0.25, 2.38, 1.36 * side),
    lips = vec(-0.05, 2.89, 0.23 * side);
  return (
    free: number,
    draw: number,
    flick: number,
    wind: number,
    custom?: T.Vector3,
  ) => {
    target.copy(out);
    target.y += wind + 0.31 * flick;
    target.x -= 0.33 * flick;
    target.z += 0.13 * side * flick;
    target.lerp(lips, draw);
    target.lerp(grip, 1 - free);
    if (custom) target.copy(custom);
    axis.subVectors(target, a);
    const dist = T.MathUtils.clamp(
      axis.length(),
      Math.abs(r1 - r2) + 0.01,
      r1 + r2 - 0.004,
    );
    axis.normalize();
    const length = (r1 * r1 - r2 * r2 + dist * dist) / (2 * dist);
    pole.subVectors(b, a).lerp(delta.set(-0.48, -0.64, side * 0.67), free);
    if (custom) pole.set(-0.66, -0.81, side * 0.47);
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    joint
      .copy(a)
      .addScaledVector(axis, length)
      .addScaledVector(pole, Math.sqrt(Math.max(0, r1 * r1 - length * length)));
    lower.position.copy(joint);
    hand.position.copy(a).addScaledVector(axis, dist);
    upper.quaternion.setFromUnitVectors(
      armAxis,
      delta.subVectors(joint, a).normalize(),
    );
    lower.quaternion.setFromUnitVectors(
      foreAxis,
      delta.subVectors(hand.position, joint).normalize(),
    );
    hand.rotation.set(-side * free * 0.55, side * free * 0.66, 0.45 * free);
    return hand.position;
  };
}

function smokeTrail(parent: T.Group) {
  const count = 38,
    points = new Float32Array(count * 3),
    life = new Float32Array(count);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(points, 3));
  geo.setAttribute("age", new T.BufferAttribute(life, 1));
  const puff = new T.Points(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { size: { value: 1 } },
      vertexShader: `attribute float age;varying float t;uniform float size;
      void main(){t=age;vec4 p=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*p; gl_PointSize=size*(.018+.12*t)/max(.2,-p.z);}`,
      fragmentShader: `varying float t;void main(){
      float a=1.-smoothstep(.07,.5,distance(gl_PointCoord,vec2(.5)));
      gl_FragColor=vec4(.85,.89,1.,a*.36*(1.-t));}`,
    }),
  );
  puff.frustumCulled = false;
  parent.add(puff);
  return (ride: Ride, tip: T.Vector3, height: number, hidden = false) => {
    const c = ride.cigarette;
    puff.visible = !hidden && !!c && c.elapsed >= smoking.light;
    if (!c || !puff.visible) return;
    puff.material.uniforms.size.value = height;
    for (let i = 0; i < count; i++) {
      const breath = i > 14;
      const t = breath
        ? c.exhale * 0.96 + (i - 15) * 0.018
        : (i / 15 + ride.time * 1.8) % 1;
      life[i] = Math.min(1, t);
      if (t >= 1) continue;
      points[i * 3] =
        (breath ? -0.11 : tip.x) - t * (0.45 + ride.throttle * 3.25);
      points[i * 3 + 1] =
        (breath ? 2.99 : tip.y) + t * (0.48 + 0.38 * Math.cos(i * 2.7));
      points[i * 3 + 2] =
        (breath ? -0.22 : tip.z) - t * (0.82 + 0.31 * Math.sin(i * 3.42));
    }
    geo.attributes.position.needsUpdate = geo.attributes.age.needsUpdate = true;
  };
}

export async function makeRider(scene: T.Scene) {
  const base = group(scene),
    lean = group(base),
    rig = group(lean);
  rig.scale.set(scale, scale, scale * 1.135);
  const bike = motorcycle(rig, true);
  const back = bike.getObjectByName("RearWheel")!,
    front = bike.getObjectByName("FrontWheel")!;
  const body = (
    await new GLTFLoader().loadAsync(
      new URL("../assets/models/road-rider.glb", import.meta.url).href,
    )
  ).scene;
  const hide = grade(
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.72,
      flatShading: true,
    }),
  );
  body.traverse((m) => {
    if (m instanceof T.Mesh) m.material = hide;
  });
  rig.add(body);
  const left = arm(body, -1),
    right = arm(body, 1);
  const club = makeClub(rig);
  const holdClub = (target: T.Vector3) => right(1, 0, 0, 0, target);
  const crest = body.getObjectByName("Crest")!;
  const fittings = group(rig);
  box(fittings, 0x211c23, -1.92, 1.174, 0, 0.142, 0.222, 0.51);
  box(fittings, 0xaaa3a8, -1.993, 1.184, 0, 0.026, 0.162, 0.46);
  for (const s of [-1, 1]) {
    orb(fittings, 0xf78828, -1.94, 1.13, s * 0.318, 0.062, 0.064, 0.073);
    cyl(fittings, 0x483a39, -1.88, 1.085, s * 0.26, 0.03, 0.164).rotation.x =
      Math.PI / 2;
    box(fittings, 0xcac0aa, -1.86, 0.94, s * 0.24, 0.06, 0.244, 0.056);
    box(fittings, 0x32232a, -1.902, 0.93, s * 0.24, 0.041, 0.09, 0.071);
  }
  bake(fittings);
  const lamp = new T.Mesh(
    new T.BoxGeometry(0.045, 0.126, 0.408),
    new T.MeshBasicMaterial({ color: 0xf1160c }),
  );
  lamp.position.set(-2.024, 1.191, 0);
  rig.add(lamp);
  const decal = group(rig);
  const plate = box(decal, 0xffdb94, -1.985, 0.986, 0, 0.022, 0.18, 0.342);
  plate.rotation.z = -0.12;
  for (let i = -2; i <= 2; i++)
    box(decal, 0x2a2336, -2.012, 0.975, i * 0.056, 0.015, 0.07, 0.022);
  bake(decal);
  const roll = group(rig),
    paper = group(roll);
  cyl(paper, 0xf9eac7, 0, 0.149, 0, 0.025, 0.298);
  cyl(paper, 0xe2924c, 0, 0.034, 0, 0.028, 0.064);
  bake(paper);
  const ember = new T.Mesh(
    new T.SphereGeometry(0.041, 8, 6),
    new T.MeshBasicMaterial({ color: 0xff4212 }),
  );
  roll.add(ember);
  ember.position.y = 0.3;
  const fire = new T.PointLight(0xff571a, 0, 1.2);
  roll.add(fire);
  fire.position.y = 0.32;
  const trail = smokeTrail(rig);
  const tip = vec();
  // Project the animated silhouette onto the road plane without a shadow map.
  const wreck = makeWreck(scene, base, lean, rig, body, left, right);
  const projected = group(base);
  const shadowMat = new T.ShaderMaterial({
    side: T.DoubleSide,
    // Render after the asphalt but before any road users. A projected
    // shadow must not sink through a curved strip of banked road.
    depthTest: false,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: {
      local: { value: new T.Matrix4() },
      surface: { value: new T.Matrix4() },
    },
    vertexShader: `uniform mat4 local,surface;
      void main(){vec3 p=(local*modelMatrix*vec4(position,1.)).xyz;
      p.x+=p.y*.22;p.z+=p.y*.45;p.y=.037;
      gl_Position=projectionMatrix*viewMatrix*surface*vec4(p,1.);}`,
    fragmentShader: `void main(){gl_FragColor=vec4(.067,.058,.094,1.);}`,
  });
  const bodyShadow = shadowMat.clone();
  const shadows: [T.Mesh, T.Mesh][] = [];
  rig.traverse((m) => {
    if (!(m instanceof T.Mesh) || m.parent === roll) return;
    const passenger = wreck.riderMeshes.includes(m);
    const cast = new T.Mesh(m.geometry, passenger ? bodyShadow : shadowMat);
    cast.renderOrder = -1;
    cast.matrixAutoUpdate = false;
    cast.frustumCulled = false;
    projected.add(cast);
    shadows.push([m, cast]);
  });
  const dir = vec();
  return (
    r: Ride,
    x: number,
    y: number,
    z: number,
    yaw: number,
    slope: number,
    camber: number,
    motion: number,
    height: number,
    remount?: Remount,
  ) => {
    const air = r.stunts;
    lean.position.y = air.height;
    rig.rotation.z = air.pitch;
    base.position.set(x, y + 0.008, z);
    base.rotation.set(-camber, Math.PI * 0.5 - yaw, slope, "YZX");
    lean.rotation.x =
      r.lean * (motion ? 0.95 : 0.53) +
      camber +
      0.27 * Math.sin(r.time * 16) * r.hazards.slip;
    const shake = motion * r.throttle * 0.014 * Math.sin(r.distance * 1.59);
    rig.position.y = shake + 0.16 * (1 - Math.cos(lean.rotation.x));
    back.rotation.z = -r.distance / (0.655 * scale);
    front.rotation.z = -r.distance / (0.62 * scale);
    lamp.material.color.setHex(r.braking ? 0xffab68 : 0xf51b0d);
    const c = remount ? undefined : r.cigarette;
    fire.intensity = 0;
    const lift = !c
      ? 0
      : c.phase === "toss"
        ? 1 - smooth(c.age, 0.62, 1.11)
        : smooth(c.elapsed, 0, 0.34);
    const draw = !c
      ? 0
      : c.phase === "lighting"
        ? 1 - smooth(c.age, 1.78, 2.6)
        : c.phase === "puff"
          ? smooth(c.age, 0, smoking.lift)
          : c.phase === "lower"
            ? 1 - smooth(c.age, 0, smoking.lower)
            : 0;
    const flick =
      c?.phase === "toss" ? Math.sin(Math.PI * smooth(c.age, 0, 0.58)) : 0;
    const hand = left(
      lift,
      draw,
      flick,
      0.046 * motion * Math.sin(rideWind(r)),
    );
    club(r.brawl.swing, lean.rotation.x, holdClub, motion);
    crest.rotation.set(
      -r.lean * 0.27,
      r.steering * -0.21 + lift * 0.19,
      draw * -0.12 + shake,
    );
    roll.visible = !!c && c.elapsed > 0.12;
    roll.position.copy(hand);
    dir.set(0.12 + 0.46 * draw, 0.68, -0.84).normalize();
    roll.quaternion.setFromUnitVectors(up, dir);
    if (c) {
      const u = c.released ? c.age - smoking.release : 0;
      roll.position.addScaledVector(toss, u);
      roll.position.y -= 8 * u * u;
      roll.rotateZ(-u * 12);
      roll.scale.y = 0.61 + 0.13 * c.left;
      ember.material.color.setHex(draw > 0.9 ? 0xffed86 : 0xff581a);
      const flash =
        c.phase === "lighting" &&
        c.age > smoking.strike &&
        c.age < smoking.close;
      fire.intensity = flash ? 0.31 : draw * 0.075;
      tip
        .copy(ember.position)
        .multiplyScalar(roll.scale.y)
        .applyQuaternion(roll.quaternion)
        .add(roll.position);
    }
    trail(r, tip, height, !!remount);
    const ground = wreck.update(r, remount) ?? base;
    base.updateMatrixWorld(true);
    if (ground !== base) ground.updateMatrixWorld(true);
    bodyShadow.uniforms.local.value.copy(ground.matrixWorld).invert();
    bodyShadow.uniforms.surface.value.copy(ground.matrixWorld);

    const { local, surface } = shadowMat.uniforms;
    local.value.copy(base.matrixWorld).invert();
    surface.value.copy(base.matrixWorld);
    for (const [m, cast] of shadows) {
      cast.matrix.multiplyMatrices(local.value, m.matrixWorld);
      cast.matrixWorldNeedsUpdate = true;
      cast.visible =
        m.visible &&
        (m.parent !== paper || roll.visible) &&
        (ground === base || m.parent?.name !== "Club");
    }
  };
}
const up = vec(0, 1, 0),
  toss = vec(-4.2, 2.1, -3.6);
const rideWind = (r: Ride) => r.time * 5.1;
