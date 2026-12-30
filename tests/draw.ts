import type { Game } from "../src/sim";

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
