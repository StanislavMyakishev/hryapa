import * as T from "three";
import { Vector3 as V } from "three";
import type { Game } from "../sim";
import type { EffectPool } from "./effect-pool";

import type { pig } from "../art";
import type { teamRunoff } from "../../ui/team-runoff";
import { surface } from "../../render/retro";
import { width, depth } from "../yard";
import { nightEffects } from "../winter/night-effects";
import { splodge } from "../../render/pixels";
import { liquid } from "./liquid";
import { woundHit } from "./wound-hit";
import { uploadInstances } from "../../render/shapes";
import { blood, droplets, remains } from "./remains";

export function impactView(
  scene: T.Scene,
  cam: T.PerspectiveCamera,
  actors: ReturnType<typeof pig>[],
  pool: EffectPool,
  pose: T.Object3D,
) {
  const { sphere, obj, line, up } = pool;
  // Keep wounds on the skin through changes in pose, even when upside down.
  const original = actors.map((a) =>
    a.mesh.geometry.getAttribute("color").array.slice(),
  );
  // A small cutout with a dark cavity, torn rim and wet lower edge.
  const cut = document.createElement("canvas");
  cut.width = cut.height = 24;
  const brush = cut.getContext("2d")!;
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      const r =
        Math.hypot(x - 11.5, y - 11.5) + Math.sin(x * 27 + y * 17) * 1.48;
      if (r > 10.2) continue;
      brush.fillStyle =
        r < 5
          ? "#160305"
          : r < 7
            ? "#600008"
            : y > 13 && r < 8.5
              ? "#e0422e"
              : "#910e12";
      brush.fillRect(x, y, 1, 1);
    }
  const cutMap = surface(new T.CanvasTexture(cut));
  cutMap.colorSpace = T.SRGBColorSpace;
  const holes = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: cutMap,
      alphaTest: 0.4,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    64,
  );
  holes.name = "Bullet holes";
  holes.frustumCulled = false;
  holes.count = 0;
  scene.add(holes);
  const patch = new T.Object3D(),
    triangle = new T.Triangle();
  function sampleTriangle(skin: T.Mesh, indices: number[]) {
    skin.getVertexPosition(indices[0], triangle.a);
    skin.getVertexPosition(indices[1], triangle.b);
    skin.getVertexPosition(indices[2], triangle.c);
    return triangle;
  }
  const leaks: {
    id: number;
    skin: T.Mesh;
    vertex: number;
    indices: number[];
    weights: T.Vector3;
    size: number;
    age: number;
    next: number;
    duration: number;
    out: T.Vector3;
  }[] = [];
  const ray = new T.Raycaster();
  const woundStart = new V(),
    woundOut = new V(),
    tangent = new V(),
    bitangent = new V();
  const woundBasis = new T.Matrix4(),
    normalMatrix = new T.Matrix3();
  const forward = new V(0, 0, 1),
    mid = new V(),
    tip = new V(),
    neck = new V();
  function bleed(g: Game, dt: number) {
    let updated = 0;
    for (let j = leaks.length - 1; j >= 0; j--) {
      const w = leaks[j];
      w.age += dt;
      if (g.bs[w.id].dead) {
        leaks.splice(j, 1);
        continue;
      }
      // Sample all wounds on this pig from one update of its bone hierarchy.
      const mask = 1 << w.id;
      if (!(updated & mask)) {
        actors[w.id].root.updateMatrixWorld(true);
        updated |= mask;
      }
      const tri = sampleTriangle(w.skin, w.indices);
      const start = woundStart
        .set(0, 0, 0)
        .addScaledVector(tri.a, w.weights.x)
        .addScaledVector(tri.b, w.weights.y)
        .addScaledVector(tri.c, w.weights.z)
        .applyMatrix4(w.skin.matrixWorld);
      const out = tri.getNormal(woundOut);
      if (!out.lengthSq()) out.copy(w.out);
      out.applyNormalMatrix(normalMatrix.getNormalMatrix(w.skin.matrixWorld));
      patch.position.copy(start).addScaledVector(out, 0.016);
      tangent.subVectors(tri.b, tri.a).transformDirection(w.skin.matrixWorld);
      if (tangent.lengthSq())
        patch.quaternion.setFromRotationMatrix(
          woundBasis.makeBasis(
            tangent,
            bitangent.crossVectors(out, tangent),
            out,
          ),
        );
      else patch.quaternion.setFromUnitVectors(forward, out);
      patch.scale.setScalar(w.size);
      patch.updateMatrix();
      holes.setMatrixAt(holes.count++, patch.matrix);
      if (w.age >= w.duration) continue;
      const pressure = 1 - w.age / w.duration;
      const radius = 0.048 * Math.sqrt(pressure);
      mid.copy(start).addScaledVector(out, 0.045 + 0.066 * pressure);
      mid.y -= 0.03;
      tip.copy(mid).addScaledVector(out, 0.044 * pressure);
      tip.y -= 0.045 + 0.34 * pressure ** 2 + 0.04 * Math.sin(w.age * 28);
      line(start, mid, 0x640004, radius * 1.35);
      neck.copy(mid).lerp(tip, 0.64);
      neck.x += Math.sin(w.age * 12 + w.vertex) * 0.009;
      line(mid, neck, 0x740009, radius * 0.92);
      line(neck, tip, 0x91020a, radius * 0.67);
      obj(
        sphere,
        0x680006,
        tip.x,
        tip.y,
        tip.z,
        radius * (1.1 + Math.max(0, 1 - (w.next - w.age) * 8) * 0.6),
      ).scale.y *= 1.44;
      if (w.age >= w.next && debris.length < 256) {
        w.next = w.age + 0.092 + 0.86 * (1 - pressure) ** 2;
        debris.push({
          p: tip.clone(),
          v: new V(0, -1.15, 0).addScaledVector(out, 0.44 * pressure),
          c: 0x9b0307,
          life: 2,
          radius: radius * 1.2,
          chunk: false,
          landed: false,
        });
      }
    }
  }
  function mark(
    id: number,
    x: number,
    y: number,
    z: number,
    critical: boolean,
  ) {
    const { mesh, pivot } = actors[id];
    const target = new V(x, y, z),
      toward = target.clone().sub(cam.position).normalize();
    ray.set(cam.position, toward);
    const body = pivot.getObjectByName("hog") as T.SkinnedMesh;
    const targets: T.Mesh[] = [mesh, body];
    pivot.traverseVisible((o) => {
      if (
        o instanceof T.Mesh &&
        (o.name === "Santa cheek" || o.userData.winterOutfit)
      )
        targets.push(o);
    });
    const hit = woundHit(ray, targets);
    const skin = hit?.object ?? mesh;
    const point = hit?.point ?? target;
    const p = skin.worldToLocal(point.clone());
    const { position, color } = skin.geometry.attributes;
    let nearest = Infinity,
      idx = 0;
    const v = new V();
    const face = hit?.face;
    const candidates = face ? [face.a, face.b, face.c] : null;
    for (let n = 0; n < (candidates?.length ?? position.count); n++) {
      const j = candidates ? candidates[n] : n;
      const d = skin.getVertexPosition(j, v).distanceToSquared(p);
      if (d < nearest) {
        nearest = d;
        idx = j;
      }
    }
    // Store barycentric coordinates so the hole follows skinning and facial morphs.
    const indices = candidates ?? [idx, idx, idx];
    const weights =
      sampleTriangle(skin, indices).getBarycoord(p, new V()) ?? new V(1, 0, 0);
    if (leaks.length >= holes.instanceMatrix.count) leaks.shift();
    leaks.push({
      id,
      skin,
      vertex: idx,
      indices,
      weights,
      size: critical ? 0.43 : 0.34,
      age: 0,
      next: 0.086,
      duration: critical ? 12 : 8,
      out: toward
        .negate()
        .transformDirection(skin.matrixWorld.clone().invert()),
    });
    if (skin !== mesh) return point;
    p.fromBufferAttribute(position, idx);
    for (let j = 0; j < position.count; j++) {
      const d =
        (position.getX(j) - p.x) ** 2 +
        (position.getY(j) - p.y) ** 2 +
        (position.getZ(j) - p.z) ** 2;
      const run = p.y - position.getY(j);
      const streak =
        run > 0 &&
        run < (critical ? 1.18 : 0.72) &&
        d - run * run < 0.027 * (1 - run * 0.7);
      if (
        streak ||
        d < (critical ? 0.23 : 0.085) + Math.random() * 0.09 ||
        (d < 1.6 && Math.random() < 0.05)
      )
        color.setXYZ(
          j,
          d < 0.035 ? 0.035 : 0.14 + Math.random() * 0.34,
          0.002,
          0.001,
        );
    }
    color.needsUpdate = true;
    return point;
  }
  const debris: {
    p: T.Vector3;
    v: T.Vector3;
    c: number;
    life: number;
    radius: number;
    chunk: boolean;
    landed: boolean;
  }[] = [];
  const drops = droplets(256);
  drops.frustumCulled = false;
  scene.add(drops);
  const tint = new T.Color(),
    direction = new V();
  const stains = document.createElement("canvas");
  stains.width = stains.height = 1024;
  const paint = stains.getContext("2d")!,
    map = surface(new T.CanvasTexture(stains));
  map.colorSpace = T.SRGBColorSpace;
  const dirt = new T.Mesh(
    new T.PlaneGeometry(width * 2, depth * 2),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.y = 0.009;
  dirt.name = "Ground stains";
  scene.add(dirt);
  let marked = false,
    dirty = false;
  function stain(x: number, z: number, c: string, size: number) {
    paint.fillStyle = c;
    for (let k = 0; k < 15; k++) {
      paint.beginPath();
      paint.arc(
        512 + (x * 512) / width + (Math.random() - 0.5) * size * 2,
        512 + (z * 512) / depth + (Math.random() - 0.5) * size * 2,
        Math.random() * size * (k ? 0.32 : 1),
        0,
        7,
      );
      paint.fill();
    }
    dirty = marked = true;
  }
  const meat = remains(scene, stain);
  const drawLiquid = liquid(scene, (x, z, c, size) => {
    const u = 512 + (x * 512) / width,
      v = 512 + (z * 512) / depth;
    splodge(paint, u, v, size * 0.82, c, 2);
    for (let j = 0; j < 10; j++)
      splodge(
        paint,
        u + size * Math.sin(j * 4) * 1.3,
        v + size * Math.cos(j * 7) * 1.1,
        Math.random() * size * 0.34,
        c,
        2,
      );
    dirty = marked = true;
  });
  const exploded = new Set<number>();
  function burst(
    x: number,
    y: number,
    z: number,
    kind: "dust" | "hit" | "far" | "crit" | "gib" | "ricochet",
    eye: { x: number; y: number; z: number },
  ) {
    const dust = kind === "dust",
      gib = kind === "gib",
      critical = kind === "crit";
    const small = dust || kind === "ricochet";
    const count = gib ? 144 : critical ? 62 : small ? 13 : 32;
    const back = new V(eye.x - x, eye.y + 1.85 - y, eye.z - z).normalize();
    if (debris.length + count > 256)
      debris.splice(0, debris.length + count - 256);
    for (let j = 0; j < count; j++) {
      if (kind === "ricochet") {
        const v = new V(
          (Math.random() - 0.5) * 9,
          Math.random() * 7,
          (Math.random() - 0.5) * 9,
        ).addScaledVector(back, 4 + Math.random() * 5);
        debris.push({
          p: new V(x, y, z).addScaledVector(back, 0.42),
          v,
          c: j % 2 ? 0xffbe47 : 0xfff6cf,
          life: 0.16 + Math.random() * 0.1,
          radius: 0.045,
          chunk: false,
          landed: true,
        });
        continue;
      }
      const chunk = !dust && kind !== "far" && j % (gib ? 3 : 8) === 0;
      const spread = gib ? 12 : dust ? 3 : j % 3 === 0 ? 6 : 2.5;
      const v = new V(
        (Math.random() * 2 - 1) * spread,
        Math.random() * spread * 1.35,
        (Math.random() * 2 - 1) * spread,
      );
      if (!gib)
        v.addScaledVector(
          back,
          (dust ? 1 : 3) + Math.random() * (critical ? 10 : 6),
        );
      debris.push({
        p: new V(x, y, z),
        v,
        c: dust
          ? 0x95693c
          : kind === "far"
            ? 0x190f0c
            : chunk
              ? j % 5
                ? 0x520306
                : 0xdb9578
              : blood[j % blood.length],
        life: dust ? 0.39 : 2.3,
        radius:
          (chunk ? 0.105 : 0.024) *
          (1 + Math.random() * 1.34) *
          (gib ? 1.45 : 1),
        chunk,
        landed: false,
      });
    }
  }

  const night = nightEffects(pool, paint, stain, () => {
    dirty = marked = true;
  });

  function reset(snowy: boolean) {
    actors.forEach(({ mesh }, id) => {
      const attr = mesh.geometry.attributes.color;
      attr.array.set(original[id]);
      attr.needsUpdate = true;
    });
    night.reset();
    paint.clearRect(0, 0, 1024, 1024);
    marked = false;
    dirty = snowy;
    debris.length = 0;
    meat.reset();
    exploded.clear();
    leaks.length = 0;
  }

  function updateGround(
    g: Game,
    menu: boolean,
    snowy: boolean,
    t: number,
    dt: number,
  ) {
    if (
      dirty &&
      (!dirt.visible ||
        g.phase === "won" ||
        Math.floor(t * 12) !== Math.floor((t - dt) * 12))
    ) {
      map.needsUpdate = true;
      dirty = false;
    }
    // Delay drawing the transparent yard-sized plane until the first stain.
    dirt.visible = !menu && (snowy || marked);
  }
  function draw(
    g: Game,
    dt: number,
    menu: boolean,
    duel: boolean,
    defeat: boolean,
    low: boolean,
    runoff?: ReturnType<typeof teamRunoff>["draw"],
  ) {
    if (g.night && !menu && g.canMove) night.draw(g);
    holes.count = 0;
    if (!menu && !defeat && leaks.length) {
      bleed(g, dt);
      uploadInstances(holes);
    }
    drawLiquid(g, low, !menu && !defeat, runoff);
    meat.draw(dt, !duel && !defeat);
    if (g.afterFight || duel || defeat) debris.length = 0;
    drops.count = 0;
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.life -= dt;
      if (d.life <= 0 || menu) {
        debris.splice(i, 1);
        continue;
      }
      d.p.addScaledVector(d.v, dt);
      d.v.y -= 19 * dt;
      if (d.p.y < 0.035) {
        if (!d.landed && d.c !== 0x95693c)
          stain(
            d.p.x,
            d.p.z,
            d.c === 0x190f0c ? "#20120dcc" : "#5a0000de",
            d.chunk ? 10 : 1 + Math.random() * 2.9,
          );
        if (!d.chunk) {
          debris.splice(i, 1);
          continue;
        }
        d.landed = true;
        d.p.y = 0.04;
        d.v.y = Math.abs(d.v.y) * 0.21;
        d.v.x *= 0.54;
        d.v.z *= 0.54;
      }
      const size = d.radius * Math.min(1, d.life * 6);
      pose.position.copy(d.p);
      if (d.chunk) pose.rotation.set(d.life * 9, i, d.life * 5);
      else
        pose.quaternion.setFromUnitVectors(up, direction.copy(d.v).normalize());
      pose.scale.set(
        size,
        d.chunk ? size * 1.5 : size * (1 + d.v.length() * 0.34),
        size * 0.78,
      );
      pose.updateMatrix();
      drops.setMatrixAt(drops.count, pose.matrix);
      drops.setColorAt(drops.count++, tint.setHex(d.c));
    }
    uploadInstances(drops);
  }
  return { mark, burst, meat, exploded, reset, updateGround, draw };
}
