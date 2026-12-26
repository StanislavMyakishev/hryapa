import * as T from "three";
import { group, bake, box, orb, tip, cyl, ring } from "./shapes";
import { yard } from "./night";
import type { Game } from "./sim";
import type { pig } from "./art";
import { barn } from "./yard";
import { roadSide } from "./departure";
const bone = 0xefd5a1,
  gore = 0x700912,
  snow = 0xd6e0e6,
  gold = 0xf6b432,
  steel = 0x403635,
  red = 0xb41b19;
function parcel(g: T.Group) {
  box(g, red, 0, 0, 0, 1.3, 1.28, 1.3);
  box(g, 0x263e27, 0, 0.49, 0, 1.41, 0.32, 1.41);
  box(g, gold, 0, 0, 0, 0.21, 1.34, 1.43);
  box(g, gold, 0, 0, 0, 1.43, 1.34, 0.21);
  for (const s of [-1, 1])
    ring(g, gold, s * 0.17, 0.79, 0, 0.16, 0.045).scale.x = 1.3;
}
function turkey(g: T.Group) {
  orb(g, 0xa86d57, 0, 0, 0, 0.15, 0.12, 0.19);
  for (const s of [-1, 1]) {
    orb(g, 0x924737, s * 0.11, 0.03, 0.095, 0.065, 0.06, 0.12);
    orb(g, bone, s * 0.12, 0.04, 0.21, 0.03, 0.03, 0.085);
    orb(g, snow, s * 0.12, 0.04, 0.28, 0.04);
  }
  for (let j = 0; j < 7; j++)
    box(
      g,
      snow,
      Math.sin(j) * 0.08,
      0.115,
      Math.cos(j) * 0.1,
      0.048,
      0.016,
      0.06,
    );
}
export function armory(arm: T.Group) {
  const set = Array.from({ length: 5 }, (_, i) => {
    const g = group(arm, 0, 0.025, -0.09);
    if (i === 0) {
      for (let j = 0; j < 16; j++)
        cyl(
          g,
          j < 3 ? gore : j % 2 ? red : bone,
          0,
          j * 0.04 - 0.12,
          0,
          0.028,
          0.041,
        );
      for (let j = 0; j < 9; j++)
        orb(
          g,
          j > 6 ? gore : j % 2 ? bone : red,
          0,
          0.48 + 0.082 * Math.sin(j * 0.39),
          -0.08 + 0.08 * Math.cos(j * 0.39),
          0.032,
        );
      g.rotation.x = -0.44;
    } else if (i === 1) {
      box(g, 0x603322, 0, -0.045, -0.17, 0.142, 0.094, 0.36);
      for (const s of [-1, 1]) {
        cyl(g, 0x34363b, s * 0.045, 0.016, -0.3, 0.047, 0.72).rotation.x =
          Math.PI / 2;
        ring(g, gold, s * 0.045, 0.016, 0.048, 0.037, 0.006);
      }
      box(g, steel, 0, 0, 0, 0.19, 0.12, 0.11);
      box(g, red, 0, 0.067, -0.62, 0.01, 0.017, 0.02);
    } else if (i === 2) {
      cyl(g, steel, 0, 0, -0.18, 0.106, 0.65).rotation.x = Math.PI / 2;
      for (let j = 0; j < 5; j++)
        ring(g, 0xad8060, 0, 0, -j * 0.105, 0.11, 0.012);
      cyl(g, steel, 0, 0.115, -0.24, 0.088, 0.14);
      for (let j = 0; j < 9; j++)
        orb(
          g,
          j % 2 ? gore : 0xa95247,
          0.049 * Math.sin(j * 3),
          0.19 + 0.017 * Math.cos(j),
          -0.24 + 0.05 * Math.cos(j * 2),
          0.034,
        );
    } else if (i === 3) {
      orb(g, red, 0, 0.067, 0, 0.112);
      ring(g, gold, 0, 0.206, 0, 0.03, 0.01);
      box(g, gold, 0, 0.08, 0.113, 0.021, 0.12, 0.011);
      box(g, gold, 0, 0.098, 0.113, 0.078, 0.018, 0.011);
    } else turkey(g);
    bake(g);
    g.visible = false;
    return g;
  });
  return (id: number) => set.forEach((g, i) => (g.visible = i === id - 1));
}
export function holiday(scene: T.Scene, actors: ReturnType<typeof pig>[]) {
  const root = group(scene),
    decor = group(root),
    lights = group(root);
  const fixtures = yard().map((o) => {
    const g = group(root, o.x, 0, o.z),
      r = o.r;
    if (o.kind === "gift") {
      g.position.y = 0.66;
      parcel(g);
    }
    if (o.kind === "tank") {
      cyl(g, red, 0, 1, 0, 0.59, 1.6);
      orb(g, red, 0, 1.76, 0, 0.59, 0.31, 0.59);
      cyl(g, steel, 0, 2.1, 0, 0.13, 0.33);
      for (const y of [0.35, 1.43]) cyl(g, bone, 0, y, 0, 0.603, 0.15);
      box(g, steel, 0, 1, 0.6, 0.51, 0.51, 0.04).rotation.z = 0.785;
    }
    if (o.kind === "snowman") {
      orb(g, snow, 0, 0.85, 0, 1.04);
      orb(g, snow, 0, 1.95, 0, 0.79);
      orb(g, 0xc58172, 0, 2.92, 0, 0.71, 0.65, 0.68);
      orb(g, 0xba6b65, 0, 2.85, 0.61, 0.41, 0.22, 0.21);
      for (const s of [-1, 1]) {
        tip(g, 0xaa6456, 0.45 * s, 3.46, 0, 0.21, 0.47);
        orb(g, 0x150909, s * 0.17, 2.87, 0.8, 0.076);
        orb(g, 0x220303, s * 0.32, 3.13, 0.53, 0.105);
        box(g, steel, 1.13 * s, 2, 0, 1.33, 0.08, 0.1).rotation.z = s * 0.36;
      }
      for (let j = 0; j < 8; j++)
        box(g, bone, (j - 3.5) * 0.064, 2.56, 0.54, 0.055, 0.12, 0.08);
      for (let j = 0; j < 13; j++)
        orb(
          g,
          gore,
          0.66 * Math.sin(j * 0.49),
          2.39,
          0.66 * Math.cos(j * 0.49),
          0.2,
          0.12,
          0.19,
        );
    }
    if (o.kind === "tree") {
      cyl(g, 0x522a17, 0, 1.3, 0, 0.55, 2.6);
      for (let j = 0; j < 5; j++)
        tip(g, 0x183f29 + j * 0x030403, 0, 3 + j * 1.14, 0, 3 - j * 0.43, 3.2);
      for (let j = 0; j < 86; j++) {
        const a = j * 0.34,
          r = 2.91 - j * 0.026,
          x = Math.sin(a) * r,
          z = Math.cos(a) * r,
          y = 1.75 + j * 0.076;
        orb(g, 0x96222b, x, y, z, 0.19, 0.16, 0.19).scale.x += 0.26;
        const link = orb(g, 0x852120, x, y, z, 0.15, 0.13, r * 0.2);
        link.rotation.y = a + Math.PI / 2;
        if (j % 4 === 0) {
          orb(g, bone, x, y - 0.34, z, 0.26);
          orb(g, 0x230c02, x * 1.1, y - 0.34, z * 1.1, 0.126);
        }
      }
      for (let j = 0; j < 5; j++)
        box(g, gold, 0, 9.12, 0, 0.17, 1.55, 0.18).rotation.z = j * 0.628;
    }
    if (o.kind === "grinder") {
      box(g, steel, 0, 1, 0, 3.8, 2, 2.9);
      for (const s of [-1, 1])
        box(g, 0x874737, s * 1.84, 2.38, 0, 0.18, 1.16, 3).rotation.z =
          -s * 0.37;
      for (let j = 0; j < 12; j++) {
        box(
          g,
          j % 2 ? bone : gore,
          j * 0.29 - 1.6,
          2,
          0,
          0.25,
          0.5,
          2.64,
        ).rotation.x = 0.31;
        box(
          g,
          j % 2 ? 0x171313 : gold,
          j * 0.294 - 1.64,
          1,
          1.46,
          0.3,
          0.49,
          0.05,
        ).rotation.z = 0.32;
      }
    }
    if (o.kind === "ice" || o.kind === "fuel") {
      cyl(g, o.kind === "ice" ? 0x81b3c9 : 0x382317, 0, 0.012, 0, r, 0.028);
      for (let j = 0; j < 10; j++)
        box(
          g,
          o.kind === "ice" ? 0xd4e8f1 : 0x996323,
          Math.sin(j * 4) * r * 0.58,
          0.034,
          Math.cos(j * 5) * r * 0.53,
          r * 0.45,
          0.01,
          0.05,
        ).rotation.y = j * 1.6;
    }
    if (o.kind === "wire") {
      for (let j = 0; j < 20; j++) {
        const x = j * 0.25 - 2.4,
          z = Math.sin(j * 0.5) * 0.35;
        box(g, steel, x, 0.09, z, 0.34, 0.1, 0.13);
        orb(g, j % 2 ? red : gold, x, 0.19, z, 0.115);
      }
    }
    bake(g);
    return g;
  });
  const garland = group(fixtures[0]);
  for (let i = 0; i < 34; i++) {
    const a = i * 0.89,
      r = 3.12 - 0.07 * i;
    orb(
      garland,
      [0xff2010, 0x39e08c, 0xffd76b][i % 3],
      Math.sin(a) * r,
      1.8 + i * 0.19,
      Math.cos(a) * r,
      0.115,
    );
  }
  const glow = bake(garland, new T.MeshBasicMaterial({ vertexColors: true }));
  const facade = group(decor, barn.x, 0, barn.z);
  facade.rotation.y = barn.yaw;
  const cable = group(lights, barn.x, 0, barn.z);
  cable.rotation.y = barn.yaw;
  for (let j = 0; j <= 36; j++) {
    const x = (j - 18) * 0.39,
      y = 7.49 - 0.55 * Math.abs(Math.sin((j * Math.PI) / 12));
    box(facade, steel, x, y, 6.3, 0.43, 0.06, 0.07);
    orb(
      cable,
      [0xff1506, 0xffd24b, 0x39e07a][j % 3],
      x,
      y - 0.16,
      6.31,
      0.119,
      0.19,
      0.119,
    );
  }
  for (const s of [-1, 1]) {
    cyl(facade, steel, s * 4.2, 6.82, 6.38, 0.05, 1.55);
    ring(facade, steel, s * 4.2, 6.06, 6.38, 0.28, 0.068);
    orb(facade, gore, s * 4.2, 5.1, 6.38, 0.56, 1.15, 0.42);
    for (let j = 0; j < 6; j++)
      box(
        facade,
        bone,
        s * 4.2,
        5.6 - j * 0.18,
        6.78,
        0.76,
        0.072,
        0.076,
      ).rotation.z = 0.3 * s;
  }
  cyl(facade, steel, 0, 8.48, 6.55, 0.53, 0.66).rotation.x = 1.57;
  cyl(facade, 0x170a08, 0, 8.48, 6.9, 0.45, 0.04).rotation.x = 1.57;
  for (let j = 0; j < 10; j++) {
    const ox = (j % 2 ? 1 : -1) * 34,
      oz = -25 + 12 * Math.floor(j / 2);
    orb(decor, 0x62544b, ox, 0.21, oz, 1.12, 0.93, 2.31);
    orb(decor, 0xd1dde4, ox, 0.65, oz, 1.04, 0.71, 2.11);
    orb(decor, 0x453531, ox, 0.49, oz + 2, 0.65, 0.63, 0.94);
    for (const s of [-1, 1])
      tip(decor, bone, ox + s * 0.63, 0.86, oz + 2, 0.16, 1.2).rotation.z =
        -s * 0.78;
  }
  bake(decor);
  bake(lights, new T.MeshBasicMaterial({ vertexColors: true }));
  const bulbs = lights.children[0] as T.Mesh;
  const lamp = new T.PointLight(0xff1704, 62, 15);
  root.add(lamp);
  lamp.position.set(15, 6, -1);
  const costumes = actors.map(({ head, pivot }, i) => {
    const intact = group(pivot),
      torn = group(pivot),
      hat = group(head);
    if (i === 0) {
      ring(hat, gold, 0, 4.81, 0, 1.47, 0.1).rotation.set(1.34, 0, 0.25);
      for (const s of [-1, 1])
        for (let j = 0; j < 10; j++) {
          const wing = j < 6 ? intact : torn;
          orb(
            wing,
            j % 3 ? 0xddcdb3 : gore,
            s * (2.08 + j * 0.29),
            0.18 + j * 0.24,
            -0.67,
            0.37,
            1.24 - j * 0.045,
            0.22,
          ).rotation.z = -s * 0.54;
        }
    } else if (i === 1) {
      for (let j = 0; j < 31; j++) {
        const a = (j * Math.PI) / 30;
        tip(
          hat,
          j % 4 ? 0xc9ae7f : 0x996037,
          2.17 * Math.cos(a),
          -0.87 - 1.37 * Math.sin(a),
          1.46 + Math.sin(a),
          0.28,
          0.97 + 0.72 * Math.sin(a) + 0.21 * Math.sin(j * 34),
        ).rotation.z = 3.14 + 0.27 * Math.cos(a);
      }
      for (let j = 0; j < 4; j++)
        box(
          hat,
          0xeee0bf,
          0.94 + j * 0.14,
          1.12 + j * 0.077,
          2.26,
          0.035,
          0.28,
          0.04,
        ).rotation.z = 0.55;
      for (let j = 0; j < 12; j++) {
        const a = j * 0.524;
        orb(
          j % 3 ? torn : intact,
          j % 4 ? 0x991221 : 0x600915,
          Math.sin(a) * 2.02,
          Math.cos(a) * 1.78,
          -0.95,
          0.66,
          0.72,
          1.65,
        );
      }
    } else {
      for (const s of [-1, 1]) {
        cyl(hat, 0x613124, s * 2.85, 3.35, 0, 0.18, 3.46).rotation.z =
          -s * 0.45;
        for (let j = 0; j < 4; j++) {
          tip(
            hat,
            bone,
            s * (2.74 + j * 0.38),
            3.36 + j * 0.59,
            0,
            0.22,
            1.58,
          ).rotation.z = 0.21 * s;
          orb(
            hat,
            j % 2 ? gore : gold,
            s * (2.74 + j * 0.38),
            2.62 + j * 0.59,
            0.1,
            0.28,
            0.45,
            0.19,
          );
        }
        for (let j = 0; j < 7; j++)
          orb(
            j % 2 ? torn : intact,
            j % 2 ? red : gold,
            s * 2.28,
            0.6,
            -3 + j * 0.62,
            0.22,
          );
      }
    }
    bake(intact);
    bake(torn);
    bake(hat);
    return { intact, torn, hat };
  });
  const beast = group(actors[1].pivot),
    ribs = group(beast);
  for (const s of [-1, 1]) {
    const source = actors[s + 1],
      h = source.head.clone();
    h.children[source.head.children.indexOf(source.cap)].visible = false;
    h.children[source.head.children.indexOf(source.wound)].visible = false;
    h.children[0].name = "Santa cheek";
    (h.children[0] as T.Mesh).geometry = source.mesh.geometry.clone();
    h.position.set(2.54 * s, 0.4, 1.28);
    h.rotation.y = 0.48 * s;
    h.scale.multiplyScalar(0.87);
    beast.add(h);
    if (s === 1)
      for (let j = 0; j < 8; j++) {
        const rib = ring(
          ribs,
          j % 3 ? bone : gore,
          0,
          -0.15,
          -3.3 + j * 0.47,
          2.8,
          0.14,
        );
        rib.scale.y = 0.84;
      }
    cyl(ribs, s === 1 ? gore : 0x835338, s * 2.15, -1.89, -1.24, 0.53, 2.9);
    orb(ribs, steel, s * 2.15, -3.06, -1.24, 0.59, 0.32, 0.78);
  }
  bake(ribs);
  const presents = Array.from({ length: 3 }, () => {
    const a = group(root);
    parcel(a);
    bake(a);
    return a;
  });
  return (g: Game, winter: boolean, t: number, reduced: boolean) => {
    const n = g.night,
      santa = n?.stage === "santa",
      quiet = n?.stage === "quiet";
    root.visible = winter;
    beast.visible = !!santa;
    actors.forEach(({ cap, pivot }, i) => {
      const gear = costumes[i],
        b = g.bs[i];
      gear.hat.visible = winter && !santa;
      gear.intact.visible = winter && b.hp > 52 && !santa;
      gear.torn.visible = winter && b.hp > 103 && !santa;
      cap.scale.x = cap.scale.z = santa ? 0.43 : 1;
      cap.position.y = santa ? 1.86 : i === 1 ? -0.22 : 0.02;
      if (santa) cap.scale.y = 0.43;
      const swell =
        n?.caster === i && n.turn % 3 === 2 && n.wind > 0
          ? 1 + 0.24 * (1 - n.wind / 1.25)
          : 1;
      pivot.scale.set(swell, swell, 1);
    });
    if (!winter) return;
    // Let the storm lift during the victory pause so the gate is visible
    // from the barn when its doors open.
    const rage =
      (santa ? 1 : g.bs.filter((b) => b.dead).length / 3) *
      (1 - T.MathUtils.smoothstep(g.outro, 0, 2.8));
    (scene.fog as T.FogExp2).density = 0.017 + rage * 0.017;
    lamp.intensity =
      (quiet ? 0 : 68) *
      (reduced ? 1 : 0.86 + 0.12 * Math.sin(t * 7) + 0.09 * Math.sin(t * 14));
    glow.visible = !quiet || n.timer > 3.1;
    (glow.material as T.MeshBasicMaterial).color.setScalar(
      reduced ? 1 : 0.76 + 0.22 * Math.sin(t * 5),
    );
    const total = bulbs.geometry.index!.count;
    bulbs.geometry.setDrawRange(
      0,
      quiet
        ? (Math.floor((Math.max(0, n.timer - 2.6) / 1.6) * 37) * total) / 37
        : total,
    );
    fixtures.forEach((a, i) => {
      const o = n?.props[i];
      a.visible =
        !o ||
        ((!o.broken || o.kind === "tree") &&
          (!g.afterFight || roadSide(o) > o.r + 1));
      a.rotation.z =
        o?.broken && o.kind === "tree"
          ? -Math.min(1.54, o.age * o.age * 2.3)
          : 0;
    });
    let k = 0;
    for (const s of g.phase === "fight" ? (n?.shots ?? []) : [])
      if (s.kind === "gift" && k < 3) {
        const a = presents[k++];
        a.position.set(s.x, s.y, s.z);
        a.rotation.set(t * 3, t * 2, 0);
      }
    presents.forEach((g, i) => (g.visible = i < k));
  };
}
