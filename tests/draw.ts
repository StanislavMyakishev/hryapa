import { Raycaster, Vector3, type Mesh, type Scene } from "three";
import type { Game } from "../src/farm/sim";

// Measure the rendered tip against the live, morphed face and the frontal
// plate. Start behind the tip so a projectile already inside reads negative.
export function contact(scene: Scene) {
  const shot = scene.getObjectByName("Duel final round")!;
  const from = shot.localToWorld(new Vector3(0, 0, 1));
  const direction = shot.getWorldPosition(new Vector3()).sub(from).normalize();
  const ray = new Raycaster(from, direction);
  const faces: Mesh[] = [];
  scene.traverseVisible((o) => {
    const mesh = o as Mesh;
    if (mesh.morphTargetInfluences?.length === 3) faces.push(mesh);
  });
  const skull = scene.getObjectByName("Hog skull")!;
  return {
    skin: ray.intersectObjects(faces, false)[0].distance - 1,
    bone: ray.intersectObject(skull, false)[0].distance - 1,
  };
}

// Dodge until the pig fires its last round, then fire through its recovery.
export function finishDraw(g: Game, tick = () => g.step(1 / 60)) {
  for (let i = 0; i < 40 * 60 && g.duel; i++) {
    g.input.jump = incoming(g);
    g.input.fire = g.duel.pigAmmo === 0;
    tick();
  }
  g.input.fire = false;
}

export function incoming(g: Game) {
  return !!g.duel?.rounds.some(
    (r) => r.enemy && !r.missed && r.age >= 0.94 && r.age < 1.1,
  );
}
