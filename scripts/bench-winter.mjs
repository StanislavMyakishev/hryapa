// Imported only by the temporary WINTER=1 build in bench-classic.mjs.
// Constructor arguments come from the checkout under test.

export function winterScene(name, Game, Departure) {
  const g = new Game(name === "switch" ? "classic" : "winter");
  const night = g.night;
  if (name === "tree" || name === "timber") {
    Object.assign(g.p, { x: -16, z: 3, pitch: 0.12 });
    night.props[0].broken = name === "timber";
    night.props[0].age = 0.7;
  }
  if (name === "near") g.p.z = 12;
  if (name === "away") g.p.yaw = Math.PI;
  if (name === "roll") g.bs[1].act = "Roll";
  if (name === "wave") g.bs[0].act = "Shockwave";
  if (name.startsWith("gun")) night.gun = Number(name.slice(3));
  if (name === "santa" || name === "quiet") {
    for (const b of g.bs) b.dead = 3;
    night.stage = name;
    night.timer = 3.36;
    if (name === "santa") {
      Object.assign(g.bs[1], { dead: 0, level: 2, hp: 320 });
      g.p.z = 12;
      night.shots.push({ kind: "gift", x: 2, y: 2.4, z: 6 });
    }
  }
  if (["barn", "road", "gate"].includes(name)) {
    for (const b of g.bs) b.dead = 4;
    g.barnTime = 6;
    g.outro = 3;
    g.phase = "explore";
    Object.assign(g.p, { x: 15.36, z: -4.87, pitch: -0.22, yaw: 0.31 });
    if (name !== "barn") {
      g.phase = "ride";
      g.ride = new Departure(g.p);
      g.ride.step(name === "gate" ? 6.8 : 8.2, g.p);
    }
  }
  return g;
}
