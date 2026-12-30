import { test, expect } from "@playwright/test";
import {
  Ride,
  period,
  section,
  step,
  type Controls,
} from "../../src/ride/course";

const neutral: Controls = {
  left: false,
  right: false,
  gas: false,
  brake: false,
  smoke: false,
};
function advance(
  r: Ride,
  seconds: number,
  keys: Partial<Controls> = {},
  events: string[] = [],
) {
  const input = { ...neutral, ...keys };
  for (let i = 0; i < Math.round(seconds / step); i++)
    r.tick(input, (name) => events.push(name));
}
test("the road and camera meet seamlessly after the downhill and climbs", () => {
  for (const s of [-7, 0, 1.3, 17]) {
    const a = section(s),
      b = section(s + period);
    for (const k of Object.keys(a) as (keyof typeof a)[])
      expect(a[k]).toBeCloseTo(b[k], 8);
  }
  const ride = new Ride(100);
  // A full lap solely for continuity, without traffic or roadside hazards.
  ride.brawl.rivals = [];
  ride.hazards.site.at = Infinity;
  let climb = 0,
    drop = 0;
  let crossed = false;
  while (ride.time < 120 && !crossed && !ride.crash) {
    const before = ride.s;
    advance(ride, step, { gas: true });
    crossed = ride.s < before;
    const { dy } = section(ride.s);
    climb = Math.max(dy, climb);
    drop = Math.min(dy, drop);
  }
  expect(ride.crash).toBeUndefined();
  expect(ride.distance).toBeGreaterThan(period);
  expect(crossed).toBe(true);
  expect(ride.s).toBeLessThan(1);
  expect(climb).toBeGreaterThan(0.13);
  expect(drop).toBeLessThan(-0.13);
});

test("steering and throttle remain independent during lighting, draws and toss", () => {
  const bare = new Ride(100),
    smoker = new Ride(100),
    cues: string[] = [];
  // Isolate the control comparison from the first two traffic encounters.
  for (const ride of [bare, smoker])
    for (const rival of ride.brawl.rivals) {
      rival.car = undefined;
      rival.chase = false;
      rival.assessed = true;
    }
  function compare(t: number, keys: Partial<Controls>) {
    advance(bare, t, { ...keys, smoke: false, attack: false });
    advance(smoker, t, keys, cues);
    for (const key of ["s", "speed", "side", "lean"] as const)
      expect(smoker[key]).toBe(bare[key]);
  }

  compare(0.75, { attack: true, smoke: true, gas: true, left: true });
  expect(smoker.side).toBeLessThan(0);
  expect(cues).toContain("swing");
  compare(2.25, { gas: true });
  expect(smoker.cigarette?.phase).toBe("hold");
  for (let i = 0; i < 3; i++) {
    compare(0.84, { smoke: true, right: true });
    compare(0.8, { left: true });
  }

  compare(2, {});

  expect(smoker.cigarette).toBeUndefined();
  expect(cues.filter((v) => v === "exhale")).toHaveLength(4);
  expect(cues.at(-1)).toBe("flick");
});

test("braking stops the rider, including through a smoke, until throttle resumes", () => {
  const r = new Ride(100);
  advance(r, 5, { brake: true, right: true });
  expect(r.speed).toBe(0);
  const x = r.s;
  advance(r, 4, { smoke: true });
  expect(r.s).toBe(x);
  advance(r, 4, { gas: true, left: true });
  expect(r.speed).toBeGreaterThan(10);
  expect(r.side).toBeGreaterThanOrEqual(-4.85);
});

test("the first aligned tap connects once while smoking, including at top speed", () => {
  for (const gas of [true, false]) {
    const r = new Ride(100),
      cues: string[] = [];
    const b = r.brawl;
    let frames = 0;
    while (!b.available(r.side) && frames++ < 420)
      advance(r, step, { gas }, cues);
    expect(b.available(r.side)).toBe(true);
    advance(r, 0.3, { gas }, cues);
    advance(r, step, { gas, smoke: true, attack: true }, cues);
    advance(r, 1.3, { gas }, cues);
    expect(b.hits).toBe(1);
    expect(b.struck?.id).toBe(0);
    expect(r.cigarette).toBeDefined();
    expect(cues.filter((v) => v === "swing")).toHaveLength(1);
    expect(cues.filter((v) => v === "crack")).toHaveLength(1);
    expect(r.distance).toBeGreaterThan(30);
  }
});
test("a swing misses on the left or beyond reach, and holding does not auto-fire", () => {
  for (const dx of [-1.4, 3.8, 1.7]) {
    const r = new Ride(100),
      b = r.brawl,
      cues: string[] = [];
    r.side = 0;
    b.rivals[0].line = b.rivals[0].lane = dx;
    b.rivals[0].gap = dx === 1.7 ? 48 : 6;
    advance(r, 4, { attack: true }, cues);
    expect(b.hits).toBe(0);
    expect(cues.filter((v) => v === "swing")).toHaveLength(1);
    expect(cues).not.toContain("crack");
  }
});
test("opponents keep approaching through a lap wrap and while stopped", () => {
  const r = new Ride(100),
    b = r.brawl;
  r.s = period - 2;
  b.rivals[0].gap = 9;
  advance(r, 1.8, { attack: true });
  expect(r.s).toBeLessThan(80);
  expect(b.hits).toBe(1);
  advance(r, 5, { brake: true });
  const stopped = r.s;
  for (let i = 0; i < 80; i++) {
    advance(r, 0.4);
    expect(new Set(b.rivals.map((p) => p.id)).size).toBe(3);
    expect(b.rivals.every((p) => p.gap >= -40 && p.gap < 410)).toBe(true);
  }
  expect(r.s).toBe(stopped);
  expect(b.hits).toBe(1);
});

test("the first car passes, the second is lethal, and restart restores the opening", () => {
  const r = new Ride(100),
    cues: string[] = [];
  // Isolate ground traffic from the counterattack and launch scenarios below.
  r.brawl.rivals[0].chase = false;
  r.brawl.rivals[1].assessed = true;
  r.stunts.ramp.lane = -2;
  advance(r, 11, { gas: true, smoke: true, attack: true }, cues);
  expect(cues.filter((v) => v === "pass")).toHaveLength(1);
  expect(cues.filter((v) => v === "horn")).toHaveLength(1);
  expect(cues.filter((v) => v === "collision")).toHaveLength(1);
  expect(cues.filter((v) => v === "asphalt")).toHaveLength(1);
  expect(r.crash?.over).toBe(true);
  expect(r.speed).toBe(0);
  expect(r.cigarette).toBeUndefined();
  const final = JSON.stringify(r);
  advance(r, 2, { left: true, smoke: true, attack: true, gas: true }, cues);
  expect(JSON.stringify(r)).toBe(final);
  r.restart(100);
  expect(r).toEqual(new Ride(100));
  advance(r, 1, { gas: true });
  expect(r.distance).toBeGreaterThan(15);
});
test("a pass on either side is safe, but a fender or side swipe kills even under braking", () => {
  for (const offset of [-1.4, -1.0, 0, 1.0, 1.4]) {
    for (const speed of [0, 114 / 3.6]) {
      const r = new Ride(100),
        p = r.brawl.rivals[1];
      r.side = p.car!.lane + offset;
      r.speed = speed;
      p.gap = p.car!.lead + 4;
      r.s = period - 0.1;
      advance(r, 1, { brake: speed === 0, gas: speed > 0 });
      expect(!!r.crash).toBe(Math.abs(offset) < 1.4);
      if (r.crash) {
        expect(r.crash.rise).toBeGreaterThan(1.2);
        expect(r.crash.over).toBe(false);
        advance(r, 3);
        expect(r.crash.rise).toBe(0);
        expect(r.crash.over).toBe(true);
      }
    }
  }
  const r = new Ride(100),
    p = r.brawl.rivals[1];
  p.gap = p.car!.lead - 1;
  r.side = p.car!.lane + 1.16;
  advance(r, step);
  expect(r.crash).toBeDefined();
});
test("cars stay between bikes and the player has time to dodge after a hit", () => {
  const r = new Ride(100),
    cues: string[] = [];
  // Exercise the original car spacing with the new independent events off.
  r.hazards.site.at = Infinity;
  for (let frame = 0; frame < 60 * 90; frame++) {
    for (const rider of r.brawl.rivals) rider.assessed = true;
    const car = r.brawl.rivals.find(
      (p) => p.car && p.gap - p.car.lead < 47 && p.gap - p.car.lead > 0,
    )?.car;
    const move = !!car && Math.abs(car.lane - r.side) < 1.6;
    advance(
      r,
      step,
      {
        gas: true,
        attack: r.brawl.available(r.side) && frame % 2 === 0,
        left: move ? car.lane > 0 : r.side > 2.65,
        right: move ? car.lane < 0 : r.side < -2.65,
      },
      cues,
    );
    if (r.crash) break;
    for (const p of r.brawl.rivals) {
      if (!p.car) continue;
      const gap = p.gap - p.car.lead;
      if (gap < 0 || gap > 48) continue;
      if (
        r.brawl.rivals.some(
          (bike) => bike.age < 0 && Math.abs(bike.gap - gap) < 50,
        )
      )
        throw new Error("Bike and car overlap");
    }
  }
  expect(r.crash).toBeUndefined();
  expect(r.brawl.hits).toBeGreaterThan(0);
  expect(cues.filter((v) => v === "pass").length).toBeGreaterThan(10);
});

test("club warning gives time to counter, steer, brake or jump before a lethal blow", () => {
  for (const action of ["ignore", "counter", "brake", "steer", "jump"]) {
    const r = new Ride(100),
      b = r.brawl,
      h = b.pursuer,
      cues: string[] = [];
    for (let i = 0; i < 420 && h.wind < 0; i++)
      advance(r, step, { gas: true }, cues);
    expect(h.active).toBe(true);
    expect(cues).toContain("threat");
    expect(h.deadline).toBeGreaterThan(1.15);
    expect(h.ready(r.side)).toBe(true);
    if (action === "jump") {
      r.stunts.ramp.lane = r.side;
      r.stunts.ramp.at = r.distance + 24;
    }
    advance(r, 0.47, { gas: true }, cues);
    advance(
      r,
      1.26,
      {
        attack: action === "counter",
        gas: action !== "brake",
        brake: action === "brake",
        left: action === "steer",
      },
      cues,
    );
    expect(!!r.crash).toBe(action === "ignore");
    expect(b.hits).toBe(action === "counter" ? 1 : 0);
    if (r.crash) {
      expect(r.crash.club).toBe(true);
      advance(r, 3, {}, cues);
      expect(r.crash.over).toBe(true);
      expect(cues.filter((v) => v === "club-hit")).toHaveLength(1);
    }
  }
});
test("a counter opens a clean flight through the hoop over the oncoming pickup", () => {
  const r = new Ride(100),
    cues: string[] = [];
  for (let i = 0; i < 660; i++) {
    const strike = r.brawl.available(r.side) && i % 2 === 0;
    advance(r, step, { gas: true, attack: strike }, cues);
  }
  expect(r.crash).toBeUndefined();
  expect(r.stunts.jumps).toBe(1);
  expect(r.stunts.rings).toBe(1);
  expect(r.stunts.clears).toBe(1);
  expect(r.stunts.height).toBe(0);
  expect(r.stunts.metres).toBeGreaterThan(44);
  expect(r.brawl.hits).toBe(2);
  expect(
    cues.filter((v) => ["launch", "ring", "vault", "land"].includes(v)),
  ).toEqual(["launch", "ring", "vault", "land"]);
});
test("encounters vary between runs and reproduce independently of frame rendering", () => {
  const layouts = new Set<string>(),
    faces = new Set<number>(),
    positions = new Set<string>();
  let starts = 0;
  for (let i = 1; i <= 128; i++) {
    const seed = (i * 2654435761) >>> 0;
    const r = new Ride(seed);
    expect(r).toEqual(new Ride(seed));
    if (r.brawl.pursuer.active) {
      starts++;
      const cues: string[] = [];
      advance(r, 1.16, { gas: true }, cues);
      expect(cues).toContain("threat");
      expect(r.brawl.pursuer.active).toBe(true);
    }
    const opponents = r.brawl.rivals;
    layouts.add(
      opponents.map((v) => [v.face, v.car?.style, v.chase].join("-")).join("/"),
    );
    positions.add(r.stunts.ramp.at.toFixed(2));
    faces.add(opponents[0].face);
    for (const p of opponents) {
      if (p.car) expect(p.car.lead).toBeGreaterThan(50);
    }
    expect(opponents[0].face).not.toBe(opponents[1].face);
  }
  expect(layouts.size).toBeGreaterThan(100);
  expect(positions.size).toBeGreaterThan(100);
  expect(faces.size).toBe(3);
  expect(starts).toBeGreaterThan(15);
  expect(starts).toBeLessThan(60);
});
test("short, single and double jumps have separate trajectories and a bypass", () => {
  const flights: number[] = [];
  for (const kind of [1, 0, 2]) {
    for (const miss of [false, true]) {
      const r = new Ride(100),
        events: string[] = [];
      r.brawl.rivals = [];
      r.speed = 114 / 3.6;
      r.stunts.ramp = { kind, at: 26, lane: miss ? -2 : r.side };
      advance(r, 5, { gas: true }, events);
      expect(r.stunts.airborne).toBe(false);
      expect(r.stunts.height).toBe(0);
      expect(r.stunts.jumps).toBe(miss ? 0 : 1);
      expect(r.stunts.rings).toBe(miss ? 0 : [1, 0, 2][kind]);
      expect(events.filter((v) => v === "land")).toHaveLength(miss ? 0 : 1);
      if (!miss) flights.push(r.stunts.metres);
    }
  }
  expect(flights[0]).toBeLessThan(flights[1]);
  expect(flights[1]).toBeLessThan(flights[2]);
});
test("a fresh layout clears the previous flight and can open with a pursuer", () => {
  const r = new Ride(100);
  advance(r, 11, { gas: true, attack: false });
  expect(r.crash?.over).toBe(true);
  r.restart(1);
  expect(r).toEqual(new Ride(1));
  expect(r.brawl.pursuer.active).toBe(true);
  const cues: string[] = [];
  advance(r, 1, { gas: true }, cues);
  advance(r, 1.8, { gas: true, attack: true }, cues);
  expect(cues.filter((v) => v === "threat" || v === "crack")).toEqual([
    "threat",
    "crack",
  ]);
  expect(r.brawl.hits).toBe(1);
  expect(r.crash).toBeUndefined();
});
test("either shoulder ejects a fast rider, but a brief scrape or a slow stop is survivable", () => {
  for (const sign of [-1, 1]) {
    const r = new Ride(100),
      cues: string[] = [];
    r.side = sign * 4.6;
    advance(r, 0.6, { gas: true }, cues);
    expect(r.hazards.shoulderRisk).toBeGreaterThan(0.2);
    expect(cues).toContain("gravel");
    advance(r, 0.55, { gas: true, left: sign > 0, right: sign < 0 }, cues);
    expect(r.hazards.shoulderRisk).toBe(0);
    expect(r.crash).toBeUndefined();
    r.restart(100);
    advance(r, 3, { gas: true, left: sign < 0, right: sign > 0 });
    expect(r.crash?.kind).toBe("shoulder");
    advance(r, 3, {});
    expect(r.crash?.over).toBe(true);
    r.restart(100);
    r.side = sign * 4.6;
    advance(r, 3, { brake: true });
    expect(r.hazards.risk).toBe(0);
    expect(r.crash).toBeUndefined();
  }
});
test("a spill punishes steering, braking or power at speed but coasting recovers control", () => {
  for (const input of [
    {},
    { left: true },
    { gas: true },
    { brake: true },
    { right: true },
  ]) {
    const r = new Ride(100),
      cues: string[] = [];
    r.brawl.rivals = [];
    r.side = 0;
    r.speed = 31;
    r.hazards.site = { at: 13, kind: "oil", lane: 0, jump: false };
    advance(r, 0.31, { gas: true }, cues);
    expect(r.hazards.slip).toBeGreaterThan(0);
    advance(r, 0.7, input, cues);
    expect(r.crash?.kind).toBe(Object.keys(input).length ? "oil" : undefined);
    if (!r.crash) expect(r.hazards.slip).toBe(0);
    expect(cues.slice(0, 2)).toEqual(["slick", "slide"]);
    r.restart(100);
    r.brawl.rivals = [];
    r.hazards.site = { at: 10, kind: "oil", lane: r.side, jump: false };
    r.speed = 12;
    advance(r, 0.8, { brake: true });
    expect(r.hazards.slip).toBe(0);
  }
});
test("a gate can be cleared by its open lane or by jumping over a closed panel", () => {
  for (const action of ["fly", "opening", "crash"]) {
    const r = new Ride(100),
      cues: string[] = [];
    r.brawl.rivals = [];
    r.stunts.ramp = { kind: 0, at: 35, lane: 2.43 };
    r.hazards.site = { at: 58, kind: "gate", lane: -2.52, jump: true };
    if (action === "opening") r.side = -2.52;
    if (action === "crash") r.side = 0;
    advance(r, 5, { gas: true }, cues);
    expect(cues.filter((v) => v === "barricade")).toHaveLength(1);
    expect(cues.includes("clear-gate")).toBe(action === "fly");
    expect(r.crash?.kind).toBe(action === "crash" ? "gate" : undefined);
    if (r.crash) expect(r.crash.over).toBe(true);
    r.restart(1);
    expect(r).toEqual(new Ride(1));
  }
});
test("the ram commits to its lane and can be dodged or countered", () => {
  for (const response of ["hit", "left", "ignore"]) {
    const r = new Ride(2950288811),
      cues: string[] = [];
    for (let i = 0; i < 400 && !r.brawl.charging; i++)
      advance(r, step, { gas: true }, cues);
    const p = r.brawl.charging!;
    expect(p.gap).toBeGreaterThan(68);
    expect(cues).toContain("charge");
    const line = p.line;
    for (let i = 0; i < 165 && !r.crash && p.gap > -1; i++)
      advance(
        r,
        step,
        {
          gas: true,
          left: response === "left" && i < 21,
          attack: response === "hit" && r.brawl.available(r.side),
        },
        cues,
      );
    expect(p.line).toBe(line);
    expect(r.crash?.kind).toBe(response === "ignore" ? "ram" : undefined);
    expect(r.brawl.hits).toBe(response === "hit" ? 1 : 0);
  }
});
test("no new ram locks onto a bike in flight or an active work zone", () => {
  for (const mode of ["flying", "blocked", "takeoff"]) {
    const r = new Ride(100);
    const p = r.brawl.rivals[1];
    p.pass = 8;
    p.car = undefined;
    p.gap = 69;
    if (mode === "flying") r.stunts.airborne = true;
    if (mode === "blocked") r.hazards.gap = 59;
    if (mode === "takeoff") r.stunts.ramp = { at: 42, lane: r.side, kind: 0 };
    r.hazards.traffic(r, () => {});
    expect(p.assessed).toBe(true);
    expect(p.ram).toBe(false);
  }
});
