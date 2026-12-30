import * as T from "three";
import { bake, box, cyl, group, uploadInstances } from "../../render/shapes";
import { discoPosition, skyRules } from "./sky-spin";
import type { HogSlots } from "./slots";
import type { makeGlow } from "./slot-art";

const palette = [0xff1789, 0x24eeff, 0xffac20, 0xa557ff, 0x28ffa5, 0xff4640];

// Each mirror has one quantised normal. Highlights sweep from tile to tile
// as the ball turns, with dark grout between the silver facets.
function mirrorBall(parent: T.Group) {
  const mat = new T.ShaderMaterial({
    vertexShader: `
    varying vec2 tile;
    void main() {
      tile=uv*vec2(36.,18.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader: `
    uniform mat4 modelMatrix;
    varying vec2 tile;
    void main() {
      vec2 uv=(floor(tile)+.5)*.174533;
      vec3 n=mat3(viewMatrix*modelMatrix)*vec3(-cos(uv.x)*sin(uv.y),-cos(uv.y),sin(uv.x)*sin(uv.y));
      float seed=fract(sin(dot(floor(tile),vec2(12.92,73.43)))*4714.);
      n=normalize(n+vec3(seed-.5,.5-seed,0.)*.2);
      vec3 c=mix(vec3(.008,.015,.07),vec3(.23,.36,.78),seed*.66+.29*n.y+.12);
      c+=vec3(.95,.11,.63)*pow(max(0.,dot(n,normalize(vec3(-.72,.25,.68)))),8.);
      c+=vec3(.15,.83,1.)*pow(max(0.,dot(n,normalize(vec3(.68,-.32,.76)))),7.);
      c+=vec3(1.,.72,.25)*pow(max(0.,dot(n,normalize(vec3(-.39,-.8,.4)))),12.);
      c+=pow(max(0.,dot(n,normalize(vec3(.28,.65,.82)))),21.)*2.;
      c+=smoothstep(.88,.97,seed)*.88;
      vec2 edge=abs(fract(tile)-.5);
      c*=1.-.94*smoothstep(.42,.49,max(edge.x,edge.y));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  });
  const ball = new T.Mesh(new T.SphereGeometry(1.38, 36, 18), mat);
  parent.add(ball);
  return ball;
}

export function disco(world: T.Group, haze: ReturnType<typeof makeGlow>) {
  const rig = group(world);
  rig.name = "Hog disco";
  const frame = group(rig);
  cyl(frame, 0x221f34, 0, 9, 0, 0.036, 15.4);
  cyl(frame, 0x7584a5, 0, 1.42, 0, 0.21, 0.24);
  for (const s of [-1, 1]) {
    cyl(frame, 0x242639, 0, 1.92 + 0.13 * s, 0, 0.042, 10).rotation.z =
      Math.PI / 2;
    cyl(frame, 0x28213b, 4.35 * s, 9.5, 0, 0.03, 15);
  }
  for (let i = 0; i < 24; i++)
    box(
      frame,
      0x483e5a,
      -4.8 + i * 0.417,
      1.92,
      0,
      0.045,
      0.49,
      0.045,
    ).rotation.z = i % 2 ? 1 : -1;
  bake(frame);
  const ball = mirrorBall(rig);
  const cone = new T.CylinderGeometry(0.135, 1.71, 1, 16, 1, true).translate(
    0,
    -0.5,
    0,
  );
  const down = new T.Vector3(0, -1, 0),
    dir = new T.Vector3();
  const lights = palette.map((color, i) => {
    const x = (i < 3 ? -1 : 1) * (2 + (i % 3) * 1.35);
    const head = group(rig, x, 1.77, 0);
    cyl(head, 0x141326, 0, -0.17, 0, 0.26, 0.48);
    cyl(head, 0x7d7797, 0, -0.4, 0, 0.28, 0.06);
    bake(head);
    const bulb = new T.Mesh(
      new T.CylinderGeometry(0.22, 0.22, 0.05, 16),
      new T.MeshBasicMaterial({ color }),
    );
    bulb.position.y = -0.45;
    head.add(bulb);
    const beam = new T.Mesh(
      cone,
      new T.ShaderMaterial({
        uniforms: {
          tint: { value: new T.Color(color) },
          strength: { value: 0 },
        },
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader: `
        varying float light;
        void main() {
          vec4 p=modelViewMatrix*vec4(position,1.);
          float facing=abs(dot(normalize(normalMatrix*normal),normalize(p.xyz)));
          light=(.23+.77*uv.y)*smoothstep(0.,.5,facing)*smoothstep(.2,2.,-p.z);
          gl_Position=projectionMatrix*p;
        }`,
        fragmentShader: `
        uniform vec3 tint;
        uniform float strength;
        varying float light;
        void main() {
          gl_FragColor=vec4(tint,light*strength);
          #include <colorspace_fragment>
        }`,
      }),
    );
    beam.position.y = -0.48;
    head.add(beam);
    const pool = new T.Mesh(new T.PlaneGeometry(6.6, 6.6), haze(color, 0.92));
    pool.rotation.x = -Math.PI / 2;
    rig.add(pool);
    const halo = new T.Sprite(
      new T.SpriteMaterial({
        map: pool.material.map,
        color,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.y = -0.47;
    head.add(halo);
    return { head, beam, pool, halo };
  });
  const flecks = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      opacity: 0.67,
      depthWrite: false,
    }),
    108,
  );
  const tile = new T.Object3D();
  for (let i = 0; i < flecks.count; i++)
    flecks.setColorAt(i, new T.Color(i % 4 ? palette[i % 6] : 0xffffff));
  flecks.frustumCulled = false;
  rig.add(flecks);
  return (q: HogSlots, reduced: boolean) => {
    rig.visible = q.prize === "disco";
    if (!rig.visible) return;
    if (q.drop) {
      const { x, z } = discoPosition(q.drop, q.drop.yaw);
      rig.rotation.y = q.drop.yaw;
      rig.position.set(x, 0, z);
    }
    const age = skyRules.disco - q.remaining;
    const enter = T.MathUtils.smootherstep(Math.min(age, q.remaining), 0, 0.81);
    const height = 7.1 + (1 - enter) * 12;
    rig.position.y = height;
    const t = age * (reduced ? 0.27 : 1);
    const pulse = reduced
      ? 0.5
      : Math.pow(0.5 + 0.5 * Math.cos(t * 4 * Math.PI), 3);
    ball.rotation.set(0.09, t * 1.78, 0.11);
    for (const [i, { head, beam, pool, halo }] of lights.entries()) {
      const a = i * 2.39 + t * 1.48;
      const x = 8.6 * Math.cos(a) + head.position.x * 0.48;
      const z = 4 + 7.5 * Math.sin(a);
      pool.position.set(x, 0.085 - height, z);
      dir.subVectors(pool.position, head.position);
      beam.scale.y = dir.length() - 0.47;
      head.quaternion.setFromUnitVectors(down, dir.normalize());
      beam.material.uniforms.strength.value = enter * (0.2 + 0.067 * pulse);
      pool.material.opacity = enter * (0.72 + 0.22 * pulse);
      halo.scale.setScalar(1.1 + pulse * 0.66);
    }
    for (let i = 0; i < flecks.count; i++) {
      const angle = i * 2.399 + t * 0.61,
        r = 2 + ((i * 17) % 53) * 0.25;
      tile.position.set(
        Math.sin(angle) * r,
        0.082 - height,
        Math.cos(angle) * r,
      );
      tile.rotation.set(-Math.PI / 2, 0, angle);
      tile.scale.set(0.13, 0.18 + 0.026 * r, 1);
      tile.updateMatrix();
      flecks.setMatrixAt(i, tile.matrix);
    }
    flecks.material.opacity = enter * (0.5 + 0.32 * pulse);
    uploadInstances(flecks);
  };
}
