import * as T from "three";
import { bake, box, cyl, group, tip } from "../../render/shapes";
import { supportHand } from "../classic-hands";
import { skyRules } from "../../farm/hog-spin/sky-spin";
import type { Game } from "../../farm/sim";

const iron = 0x242636,
  gunmetal = 0x45495b,
  black = 0x131221,
  steel = 0x8c94a3,
  gold = 0xffb521,
  copper = 0xb76127,
  red = 0xe43919;
const quarter = Math.PI / 2;

// Shared six-barrel assembly. In hand the bore points down camera -Z.
export function rotaryGun(parent: T.Group) {
  const receiver = group(parent);
  const barrel = group(parent);
  const tube = (
    g: T.Group,
    color: number,
    x: number,
    y: number,
    z: number,
    r: number,
    length: number,
  ) => (cyl(g, color, x, y, z, r, length).rotation.x = quarter);
  for (const [z, r, len, c] of [
    [0, 0.141, 0.335, iron],
    [0.161, 0.145, 0.04, gunmetal],
    [0.186, 0.128, 0.018, black],
    [0.2, 0.107, 0.013, steel],
    [0.21, 0.095, 0.015, iron],
    [-0.133, 0.156, 0.052, gold],
    [-0.173, 0.146, 0.036, black],
    [-0.2, 0.13, 0.03, steel],
  ])
    tube(receiver, c, 0, 0, z, r, len);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      x = Math.sin(a),
      y = Math.cos(a);
    box(
      receiver,
      i % 3 === 0 ? gold : gunmetal,
      x * 0.14,
      y * 0.14,
      0.029,
      0.037,
      0.023,
      0.232,
    ).rotation.z = -a;
    tube(receiver, black, x * 0.115, y * 0.115, 0.195, 0.009, 0.015);
  }
  for (const s of [-1, 1]) {
    box(receiver, gunmetal, 0.159 * s, -0.01, 0.05, 0.06, 0.108, 0.26);
    box(receiver, gold, 0.159 * s, 0.05, 0.05, 0.054, 0.019, 0.245);
    for (let i = 0; i < 5; i++)
      box(
        receiver,
        iron,
        s * 0.159,
        0.061,
        -0.046 + 0.045 * i,
        0.044,
        0.005,
        0.019,
      ).rotation.y = 0.36;
  }
  box(receiver, black, 0, 0.143, 0.053, 0.085, 0.026, 0.18);
  for (let i = 0; i < 7; i++)
    box(receiver, steel, 0, 0.162, -0.025 + 0.025 * i, 0.075, 0.012, 0.009);
  bake(receiver);
  tube(barrel, black, 0, 0, -0.524, 0.055, 0.66);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3,
      x = 0.081 * Math.cos(a),
      y = 0.081 * Math.sin(a);
    tube(barrel, gunmetal, x, y, -0.555, 0.032, 0.706);
    tube(barrel, steel, x, y, -0.89, 0.036, 0.08);
    tube(barrel, black, x, y, -0.931, 0.025, 0.005);
    for (let k = 0; k < 4; k++)
      tube(barrel, iron, x, y, -0.31 - k * 0.039, 0.036, 0.018);
  }
  for (const z of [-0.25, -0.55, -0.835]) {
    tube(barrel, iron, 0, 0, z, 0.127, 0.068);
    tube(barrel, z === -0.55 ? steel : gold, 0, 0, z, 0.128, 0.025);
  }
  bake(barrel);
  const flash = group(parent, 0, 0, -0.93);
  for (let i = 0; i < 7; i++) {
    const a = 2.4 * i;
    const flame = tip(
      flash,
      i === 0 ? 0xffffca : 0xff9726,
      0,
      0,
      -0.12,
      i === 0 ? 0.078 : 0.036,
      i === 0 ? 0.52 : 0.27,
    );
    flame.rotation.x = -quarter;
    if (i) flame.position.set(0.09 * Math.sin(a), 0.09 * Math.cos(a), -0.08);
  }
  bake(flash, new T.MeshBasicMaterial({ vertexColors: true }));
  return { barrel, flash };
}

export function handCannon(arm: T.Group, camera: T.Camera) {
  const root = group(arm, -0.2, -0.035, -0.062);
  root.name = "Hog minigun";
  const { barrel, flash } = rotaryGun(root);
  const grip = group(root);
  for (const s of [-1, 1]) {
    box(grip, black, 0.204 * s, -0.083, 0.139, 0.055, 0.178, 0.06).rotation.x =
      -0.25;
    box(grip, red, 0.204 * s, 0.018, 0.116, 0.081, 0.047, 0.117);
    box(grip, iron, 0.206 * s, -0.16, 0.159, 0.075, 0.032, 0.08);
  }
  // Belt of exposed brass rounds arcing down into the feed box.
  for (let i = 0; i < 14; i++) {
    const a = i * 0.114;
    const link = group(
      grip,
      -0.145 - 0.33 * Math.sin(a),
      0.004 - 0.33 * (1 - Math.cos(a)),
      -0.105,
    );
    link.rotation.z = a;
    cyl(link, gold, 0, 0, 0, 0.016, 0.108).rotation.x = quarter;
    cyl(link, copper, 0, 0, 0.054, 0.018, 0.014).rotation.x = quarter;
    box(link, iron, 0, -0.006, 0.004, 0.039, 0.034, 0.026);
    tip(link, copper, 0, 0, -0.077, 0.015, 0.051).rotation.x = -quarter;
  }
  bake(grip);
  const left = supportHand(root);
  // Fixed iron sights on a stationary collar clear the rotating barrels.
  const sight = group(root);
  const band = new T.Mesh(
    new T.TorusGeometry(0.141, 0.009, 6, 24),
    new T.MeshStandardMaterial({ color: gunmetal }),
  );
  band.position.z = -0.55;
  sight.add(band);
  const post = group(sight);
  box(post, iron, 0, 0.172, -0.55, 0.026, 0.067, 0.028);
  for (const s of [-1, 1]) {
    box(post, black, 0.046 * s, 0.19, 0.102, 0.018, 0.052, 0.041);
    box(post, steel, 0.046 * s, 0.216, 0.102, 0.018, 0.004, 0.041);
  }
  bake(post);
  const bead = new T.Mesh(
    new T.BoxGeometry(0.012, 0.012, 0.018),
    new T.MeshBasicMaterial({ color: 0xffcb54 }),
  );
  bead.position.set(0, 0.204, -0.542);
  bead.name = "Rotary sight";
  sight.add(bead);
  const heat = new T.Mesh(
    new T.BoxGeometry(0.094, 0.017, 0.006),
    new T.MeshBasicMaterial(),
  );
  heat.position.set(0, 0.039, 0.22);
  root.add(heat);
  const boom = group(camera, 0.06, -0.23, -0.65);
  const fragments = new T.InstancedMesh(
    new T.DodecahedronGeometry(1),
    new T.MeshBasicMaterial(),
    32,
  );
  const piece = new T.Object3D();
  for (let i = 0; i < fragments.count; i++)
    fragments.setColorAt(
      i,
      new T.Color([0xffc72b, 0xff6824, 0xffebad, iron, gunmetal][i % 5]),
    );
  boom.add(fragments);
  fragments.frustumCulled = false;
  return (g: Game, reduced: boolean) => {
    const q = g.slots;
    if (!q) {
      root.visible = boom.visible = false;
      return;
    }
    const mounted = g.hand.mount.active(g);
    if (q.burst > 0 && root.visible) {
      if (mounted)
        boom.position
          .copy(root.position)
          .applyQuaternion(arm.quaternion)
          .add(arm.position);
      else boom.position.set(0.06, -0.23, -0.65);
    }
    root.visible = q.prize === "minigun";
    sight.visible = mounted;
    if (left) left.visible = !mounted;
    boom.visible = q.burst > 0;
    if (root.visible) {
      if (!mounted) left?.pose(g.p.hp, 1);
      if (mounted)
        bead.material.color.setHex(g.shot(true) ? 0x64645b : 0xffcb54);
      const firing = g.p.cd > 0 && g.p.cd <= skyRules.shot;
      barrel.rotation.z = g.t * (reduced ? 1.5 : 6) + g.shotsFired * 0.79;
      flash.visible =
        !mounted && !reduced && firing && g.p.cd > skyRules.shot * 0.49;
      flash.rotation.z = g.shotsFired;
      heat.material.color.setHex(q.remaining > 2 ? 0x59fbff : 0xff3e05);
      heat.scale.x = q.remaining / skyRules.minigun;
    }
    if (!boom.visible) return;
    const f = 1 - q.burst / skyRules.burst;
    for (let i = 0; i < fragments.count; i++) {
      const a = i * 2.4,
        r = (0.45 + (i % 7) * 0.084) * f;
      piece.position.set(
        r * Math.cos(a),
        r * Math.sin(a) + 0.4 * f - f * f * 0.56,
        ((i % 3) - 1) * f * 0.21,
      );
      const scale =
        (i % 5 < 3 ? 0.105 : 0.045) * (1 - f) * (reduced ? 0.38 : 1);
      piece.scale.set(scale, scale * 0.8, scale * 1.6);
      piece.rotation.set(a, f * 9, a * 3.6);
      piece.updateMatrix();
      fragments.setMatrixAt(i, piece.matrix);
    }
    fragments.instanceMatrix.needsUpdate = true;
  };
}
