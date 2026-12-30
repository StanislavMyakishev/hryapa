import type { teamRunoff } from "../../ui/team-runoff";
import { dropTopTone, pixelDrop } from "../../render/pixels";
import { runTime } from "../duel/duel";
import { finale } from "./finale";
import { depth, width } from "../yard";
import { uploadInstances } from "../../render/shapes";
import * as T from "three";
import {
  type Contact,
  outlet,
  splashLife,
  spraying,
  sprayTime,
  sweeping,
} from "./spray";
import type { Game } from "../sim";

const mouth = {
  olive: 0x999418,
  foam: 0xd3c741,
  sludge: 0x68600c,
  highlight: 0xab9f18,
};
const winter = { olive: 0xd4b259, foam: 0xffefb8, sludge: 0x853411 };
const rearJet = { olive: 0x784018, foam: 0xc68538, sludge: 0x411d0b };
const up = new T.Vector3(0, 1, 0);

// A single sheet covers the playable yard, including corners behind the barn.
function toxicFlood(scene: T.Scene) {
  const paint = (c: number) => new T.Color(c).multiplyScalar(dropTopTone);
  const material = new T.MeshBasicMaterial({
    color: paint(mouth.olive),
    transparent: true,
    depthWrite: false,
  });
  const center = new T.Vector2(),
    wave = new T.Vector4();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.centerXZ = { value: center };
    shader.uniforms.wave = { value: wave };
    shader.uniforms.yardSize = { value: new T.Vector2(width, depth) };
    shader.uniforms.reach = { value: finale.reach };
    shader.uniforms.foam = { value: paint(mouth.foam) };
    shader.uniforms.sludge = { value: paint(mouth.sludge) };
    shader.vertexShader =
      "varying vec2 yard;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nyard = vec2(position.x, -position.y);",
      );
    shader.fragmentShader =
      `
      varying vec2 yard;
      uniform vec2 centerXZ;
      uniform vec2 yardSize;
      uniform vec4 wave; // Flood extent, ripple clock, drying progress, patch offset.
      uniform float reach;
      uniform vec3 foam, sludge;

      // Interpolate neighboring random values so dry spots grow in clusters.
      float patchNoise(vec2 p) {
        vec2 f = smoothstep(0.,1.,fract(p));
        float n = dot(floor(p),vec2(1.,57.));
        vec4 values = fract(sin(n + vec4(0.,1.,57.,58.))*4375.41);
        vec2 rows = mix(values.xz,values.yw,f.x);
        return mix(rows.x,rows.y,f.y);
      }
    ` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      vec2 delta = yard - centerXZ;
      float radius = length(delta);
      vec2 fence = yardSize - abs(yard);
      float edge = mix(-min(fence.x, fence.y), radius - reach, wave.x);
      if (radius <= reach || edge < 0.) discard;

      // Pixel-sized ripples, a foamy leading edge and scattered popping bubbles.
      vec2 p = floor(yard * 9.) / 9.;
      if (wave.z > 0.) {
        // Anchor the delays to the yard. Only the threshold changes over time.
        vec2 q = p * .29 + wave.w;
        mat2 turn = mat2(.8,.6,-.6,.8);
        float field = .65*patchNoise(q) + .25*patchNoise(turn*q*2.7)
                    + .10*patchNoise(q*6.9);
        float delay = .73*smoothstep(.15,.85,field);
        diffuseColor.a = 1.-smoothstep(delay,delay+.27,wave.z);
        if (diffuseColor.a <= 0.) discard;
      }
      float t = wave.y + .7*wave.z;
      float ripples = sin(p.x*1.9+t+sin(p.y*3.)) + cos(p.y*2.7-t*.7+p.x);
      vec3 wet = mix(diffuseColor.rgb, sludge, .12 + .28*step(1.22,ripples));
      vec2 tile = floor(p*.86);
      float seed = fract(sin(dot(tile,vec2(43.1,17.7)))*4271.);
      vec2 offset = fract(p*.86)-.25-.5*fract(seed*vec2(6.1,2.4));
      float bubble = length(offset);
      float size = (.04+.15*seed)*sin(3.14159*fract(seed*4.+t*.9));
      float froth = 1.-smoothstep(0.,.2,wave.z);
      if (bubble < size) wet = mix(wet,foam,froth*(offset.y > 0. ? .76 : .32));
      if (edge < .26+.095*ripples) wet = mix(wet,foam,froth);
      diffuseColor.rgb = mix(wet,sludge,.36*smoothstep(0.,.35,wave.z));
    `,
      );
  };
  const surface = new T.Mesh(
    new T.PlaneGeometry(2 * width, 2 * depth),
    material,
  );
  surface.name = "Toxic flood";
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = 0.036;
  surface.visible = false;
  scene.add(surface);
  // Keep the last footprint after damage stops, even if the pig walks away.
  const dryTime = 1.6;
  let owner: Game | undefined;
  let lastWet = 0;
  return (g?: Game) => {
    const attack = g?.finale;
    // The score clock pauses while the pig runs to the barn.
    const age = g
      ? g.t - lastWet + (g.duel ? runTime + g.duel.time : g.outro)
      : Infinity;
    if (g && attack && attack.floodProgress > 0) {
      if (owner !== g) wave.w = Math.random() * 64;
      owner = g;
      lastWet = g.t;
      center.set(attack.boss.x, attack.boss.z);
      wave.set(attack.floodProgress, attack.boss.time, 0, wave.w);
      surface.visible = true;
    } else if (
      g &&
      g === owner &&
      (g.phase === "fight" || g.phase === "won") &&
      age < dryTime
    ) {
      wave.z = age / dryTime;
    } else {
      owner = undefined;
      surface.visible = false;
    }
  };
}

// Overlapping lobes make one wet footprint. Keep its full radius while it burns.
function toxicPuddles(scene: T.Scene) {
  const mesh = new T.InstancedMesh(
    new T.SphereGeometry(1, 12, 6),
    // Match the upward-facing pixels of the splash on the ground.
    new T.MeshBasicMaterial({ color: new T.Color().setScalar(dropTopTone) }),
    1024,
  );
  mesh.name = "Toxic puddles";
  mesh.count = 0;
  mesh.frustumCulled = false;
  scene.add(mesh);
  const pose = new T.Object3D(),
    tint = new T.Color(),
    dry = new T.Color(mouth.sludge);
  function blob(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    color: number,
    fade: number,
  ) {
    pose.position.set(x, y, z);
    pose.scale.set(r, h, r);
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count, pose.matrix);
    mesh.setColorAt(mesh.count++, tint.setHex(color).lerp(dry, fade));
  }
  return (g: Game, low: boolean) => {
    mesh.count = 0;
    for (const q of g.pools) {
      if (q.kind !== "vomit") continue;
      const fade = Math.max(0, 1 - q.life / 0.8);
      blob(q.x, 0.023, q.z, q.radius, 0.018, mouth.foam, fade * 0.55);
      blob(q.x, 0.045, q.z, q.radius * 0.89, 0.018, mouth.olive, fade);
    }
    // Reserve room for every patch before adding bubbles.
    const bubbles = Math.min(
      low ? 3 : 6,
      Math.floor(
        (mesh.instanceMatrix.count - mesh.count) / Math.max(1, mesh.count),
      ),
    );
    for (const q of g.pools) {
      if (q.kind !== "vomit") continue;
      const fade = Math.max(0, 1 - q.life / 0.8);
      for (let i = 0; i < bubbles; i++) {
        const seed = q.x * 2.4 + q.z + i * 2.4;
        const age = (g.t * 1.65 + Math.abs(seed)) % 1;
        const r =
          (0.055 + 0.07 * (i % 2)) * Math.sin(age * Math.PI) * (1 - fade);
        const d = q.radius * (0.29 + (i % 3) * 0.21);
        const x = q.x + d * Math.cos(seed),
          z = q.z + d * Math.sin(seed);
        blob(x, 0.054, z, r, r, mouth.highlight, fade);
        blob(
          x - r * 0.3,
          0.054 + r * 0.79,
          z + r * 0.24,
          r * 0.38,
          r * 0.18,
          mouth.foam,
          fade,
        );
      }
    }
    uploadInstances(mesh);
  };
}

// The rotating rear jet hits the ground every 1.2 m at full reach. Spread each
// impact along the tangent so the wet edges meet as the jet sweeps past.
function rearRunoff(scene: T.Scene) {
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: new T.Color(rearJet.olive).multiplyScalar(dropTopTone),
    }),
    1024,
  );
  mesh.name = "Rear runoff";
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  const pose = new T.Object3D();
  const stamp = new T.Matrix4();
  function patch(side: number, inward: number, width: number, depth: number) {
    stamp.makeScale(width, 1, depth).setPosition(side, 0, -inward);
    mesh.setMatrixAt(mesh.count++, stamp.premultiply(pose.matrix));
  }
  function spread(q: Contact, r: number) {
    if (mesh.count + 3 > mesh.instanceMatrix.count) return;
    // Keep the entire footprint below the advancing toxic surface.
    pose.position.set(q.x, 0.029, q.z);
    pose.rotation.y = q.angle;
    pose.scale.setScalar(r);
    pose.updateMatrix();
    const side = Math.sin(q.seed * 3.8);
    const reach = 0.9 + 0.55 * Math.cos(q.seed * 2.7);
    patch(0, 0.25, 2.1, 1 + 0.18 * side);
    patch(side, reach, 0.7, 0.7);
    patch(-side, reach + 1.16, 0.24, 0.24);
  }
  return { mesh, spread };
}

export function liquid(
  scene: T.Scene,
  stain: (x: number, z: number, color: string, size: number) => void,
) {
  const mesh = new T.InstancedMesh(
    pixelDrop(),
    new T.MeshBasicMaterial({ vertexColors: true }),
    1450,
  );
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.name = "Vomit";
  scene.add(mesh);
  const drawPuddles = toxicPuddles(scene);
  const drawFlood = toxicFlood(scene);
  const trail = rearRunoff(scene);
  const pose = new T.Object3D(),
    color = new T.Color(),
    direction = new T.Vector3();
  const painted = new WeakSet<object>();
  function drop(
    x: number,
    y: number,
    z: number,
    r: number,
    c: number,
    length = r,
    dx = 0,
    dy = 1,
    dz = 0,
  ) {
    if (r <= 0 || mesh.count >= mesh.instanceMatrix.count) return;
    pose.position.set(x, y, z);
    pose.scale.set(r, length, r * 0.86);
    pose.quaternion.setFromUnitVectors(
      up,
      direction.set(dx, dy, dz).normalize(),
    );
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count, pose.matrix);
    mesh.setColorAt(mesh.count++, color.setHex(c));
  }
  return (
    g: Game,
    low: boolean,
    paintGround = true,
    runoff?: ReturnType<typeof teamRunoff>["draw"],
  ) => {
    drawFlood(paintGround ? g : undefined);
    drawPuddles(g, low);
    trail.mesh.count = 0;
    mesh.count = 0;
    for (const b of g.bs) {
      const both = sweeping(b);
      if (b.dead || !(both || spraying(b))) continue;
      const t = sprayTime(b);
      if (t >= 0 || t <= -1.05) continue;
      for (const rear of both ? [false, true] : [b.act === "Rear blast"]) {
        const m = outlet(b, rear);
        const olive = rear ? rearJet.olive : mouth.olive;
        const u = Math.min(1, -t),
          drip = (g.t * 2 + b.i * 0.28) % 1;
        drop(m.x, m.y, m.z, 0.14 + 0.23 * (1 - u), olive);
        drop(m.x, m.y - drip * 0.35, m.z, 0.046, mouth.foam, 0.35 * drip);
        drop(m.x, m.y - 0.72 * drip, m.z, 0.09, olive, 0.135);
      }
    }
    const spray = g.night ? winter : mouth;
    const last: ((typeof g.spray.packets)[number] | undefined)[] = [];
    for (const q of g.spray.packets) {
      const { olive, foam, sludge } = q.rear ? rearJet : spray;
      const age = g.t - q.born,
        k = q.seed,
        r = q.r * (1 - 0.23 * age);
      const nozzle = 2 * q.owner + Number(q.rear);
      const prev = last[nozzle];
      last[nozzle] = q;
      // Short necks between neighbors stretch and break. Never bridge two heaves.
      if (prev && q.born - prev.born < (q.rear ? 0.026 : 0.058)) {
        const dx = q.x - prev.x,
          dy = q.y - prev.y,
          dz = q.z - prev.z,
          d = Math.hypot(dx, dy, dz);
        if (d < 1.56)
          drop(
            q.x - dx * 0.5,
            q.y - dy * 0.5,
            q.z - dz * 0.5,
            Math.min(r, prev.r) * (1.13 - 0.29 * d),
            olive,
            d * 0.81,
            dx,
            dy,
            dz,
          );
      }
      drop(
        q.x,
        q.y,
        q.z,
        r,
        k % 4 === 0 ? (q.rear ? 0x904719 : mouth.highlight) : olive,
        r * (1.62 + 0.42 * Math.sin(k * 7.7)),
        q.vx,
        q.vy,
        q.vz,
      );
      for (let i = 0; i < (low ? 3 : 6); i++) {
        const n = k * 39.4 + i * 12.97,
          a = n * 4.21,
          u = age * (0.5 + 0.49 * Math.sin(n * 5)),
          w = r * 0.72 + u * (q.rear ? 2.45 : 1.6);
        const x = q.x + Math.sin(a) * w,
          y = q.y + Math.cos(a) * w - u * u * (q.rear ? 5 : 2.7),
          z = q.z + Math.sin(n * 2) * w;
        if (y < 0.03) continue;
        const s = (0.034 + 0.047 * (1 + Math.cos(n * 4))) * (1 - 0.45 * age);
        drop(
          x,
          y,
          z,
          s,
          i === 0 ? foam : i === 1 ? sludge : olive,
          s * (1.3 + Math.abs(Math.sin(k + i)) * 1.6),
          q.vx,
          q.vy - 8 * u,
          q.vz,
        );
      }
    }
    for (const q of last) {
      if (!q || g.t - q.born > (q.rear ? 0.019 : 0.042)) continue;
      const b = g.bs[q.owner];
      if (!(spraying(b) || sweeping(b)) || b.dead) continue;
      const m = outlet(b, q.rear),
        dx = q.x - m.x,
        dy = q.y - m.y,
        dz = q.z - m.z;
      drop(
        m.x + dx * 0.5,
        m.y + dy * 0.5,
        m.z + dz * 0.5,
        q.r * 0.88,
        q.rear ? rearJet.olive : mouth.olive,
        Math.hypot(dx, dy, dz) * 0.62,
        dx,
        dy,
        dz,
      );
    }
    for (const q of g.spray.contacts) {
      // Only the inward flood paints the green edge. The spinning mouth jet
      // would otherwise trace the final circle ahead of the moving front.
      if (q.kind === "ground" && q.sweep && !q.rear) continue;
      const { olive, foam, sludge } = q.rear ? rearJet : spray;
      const age = g.t - q.time;
      if (q.kind === "player") continue;
      const wall = q.kind === "barn",
        base = q.angle + (wall ? Math.PI : 0);
      const rearSweep = q.rear && q.sweep;
      if (paintGround && !painted.has(q) && !wall) {
        stain(
          q.x,
          q.z,
          q.rear ? "#522606df" : g.night ? "#807306cd" : "#73602694",
          rearSweep ? 9 + 2 * Math.sin(q.seed * 2.5) : 6 + q.r * 16,
        );
        painted.add(q);
      }
      if (wall) {
        const h = Math.min(q.y, age * (1.1 + q.r * 3));
        drop(
          q.x,
          q.y - h * 0.5,
          q.z,
          q.r * 0.48 * (1 - age / q.life),
          sludge,
          h * 0.5 + 0.09,
        );
      } else {
        // Hold the original splash at its widest until the last 0.9 seconds.
        const spread = Math.min(0.4, age);
        const fade = Math.min(splashLife - spread, q.life - age) / splashLife;
        const r = q.r * (1 + spread * 3) * fade;
        if (rearSweep) trail.spread(q, r);
        else {
          // Let the brown drops settle below the toxic surface as the splash ends.
          const h =
            q.life > splashLife ? Math.max(0.016, 0.038 - age * 0.04) : 0.038;
          drop(q.x, Math.min(0.034, h), q.z, r, olive, h);
        }
      }
      if (age > 0.62) continue;
      for (let i = 0; i < (low ? 4 : 9); i++) {
        const n = q.seed * 17 + i * 3.76,
          a = base + Math.sin(n) * (wall ? 1.12 : 2.86);
        const speed = 1.6 + 4 * Math.abs(Math.sin(n * 8)),
          vy = 1 + 4 * Math.abs(Math.cos(n * 3));
        const x = q.x + Math.sin(a) * age * speed,
          z = q.z + Math.cos(a) * age * speed;
        const height = q.y + age * (vy - 11 * age);
        const y = height < 0 ? -0.19 * height : height;
        if (height < -1.15) continue;
        const r = (0.04 + 0.095 * Math.abs(Math.cos(n))) * (1 - age / 0.62);
        drop(
          x,
          y,
          z,
          r,
          i % 4 ? olive : foam,
          r * 1.88,
          Math.sin(a) * speed,
          vy - 22 * age,
          Math.cos(a) * speed,
        );
      }
    }
    runoff?.(g.t, drop);
    uploadInstances(trail.mesh);
    uploadInstances(mesh);
  };
}
