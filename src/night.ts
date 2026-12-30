import {
  type Game,
  type Boss,
  boss,
  dist,
  beam,
  move,
  offset,
  clamp,
} from "./sim";
import { nutcrackerReload } from "./reload";
import { type Pt, world, blocked, inside, wall } from "./yard";
type Aim = Pick<Game["p"], "x" | "y" | "z" | "yaw" | "pitch">;
export const guns = [
  "Revolver",
  "Candy crowbar",
  "Nutcracker",
  "Meat launcher",
  "Holy grenade",
  "Frozen turkey",
];
type Kind =
  | "gift"
  | "snowman"
  | "tank"
  | "tree"
  | "grinder"
  | "fuel"
  | "wire"
  | "ice";
function prop(kind: Kind, x: number, z: number, r: number, y: number) {
  return { kind, x, z, r, y, broken: false, age: 0, fire: 0 };
}
export const yard = () => [
  prop("tree", -16, -9, 1.3, 1.55),
  prop("grinder", 23, 9, 2, 1.4),
  ...[
    [-12, 14],
    [11, 12],
    [24, -22],
    [-28, -5],
    [-5, -20],
    [28, 22],
  ].map(([x, z]) => prop("gift", x, z, 0.88, 0.66)),
  ...[
    [-19, 7],
    [18, 18],
    [1, -19],
    [-31, -23],
    [32, -4],
  ].map(([x, z]) => prop("snowman", x, z, 1.18, 1.5)),
  ...[
    [-9, 6],
    [9, -4],
    [20, 12],
    [-19, -12],
  ].map(([x, z]) => prop("tank", x, z, 0.76, 1)),
  prop("ice", -20, 17, 5, 0),
  prop("ice", 1, -12, 4, 0),
  prop("fuel", 4, 10, 3, 0),
  prop("fuel", -15, -4, 3, 0),
  prop("wire", -6, 10, 2.4, 0.15),
  prop("wire", 13, 5, 2.4, 0.15),
];
export type Prop = ReturnType<typeof prop>;
type Shot =
  | "gift"
  | "hail"
  | "ice"
  | "snow"
  | "meat"
  | "bomb"
  | "turkey"
  | "ember"
  | "guts"
  | "shard";
type Missile = Pt & {
  kind: Shot;
  y: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  friendly: boolean;
};
export const icy = (o: Prop, p: Pt) => o.kind === "ice" && dist(o, p) < o.r;
export class Night {
  props = yard();
  shots: Missile[] = [];
  drops: Pt[] = [];
  fx: (Pt & { age: number; color: number; r: number })[] = [];
  stage: "trio" | "quiet" | "santa" = "trio";
  timer = 0;
  gun = 0;
  meat = 0;
  barrels = 2;
  freeze = 0;
  step = 0;
  next = 6;
  turn = 0;
  caster = 0;
  wind = 0;
  lastGun = 0;
  pull = 0;
  call = 12;
  honk = false;

  velocity = new Map<Pt, Pt>();
  lastRoll = -10;

  cycle(g: Game, i = (this.gun + 1) % guns.length) {
    if (
      g.phase !== "fight" ||
      g.p.reload > 0 ||
      g.bs.some((b) => !b.dead && b.act === "Finish")
    )
      return;
    if (i !== this.gun) g.hand.mount.firedAt = -10;
    this.gun = i;
    g.powerShot = null;
    g.event("equip");
  }
  flick(g: Game) {
    if (this.stage === "quiet") return;
    this.launch("ember", g.p, 1.7, g.p.yaw, 9, 1, true);
  }
  motion(p: Pt, dx: number, dz: number, dt: number, r: number) {
    const ice = this.props.some((o) => icy(o, p));
    const v = this.velocity.get(p) ?? { x: 0, z: 0 };
    const k = ice ? 1 - Math.exp(-dt * 2.7) : 1;
    v.x += (dx / dt - v.x) * k;
    v.z += (dz / dt - v.z) * k;
    this.velocity.set(p, v);
    move(p, v.x * dt, v.z * dt, r);
    if (r < 1)
      for (const o of this.props) {
        if (o.broken || ["fuel", "ice", "wire"].includes(o.kind)) continue;
        const d = dist(o, p),
          reach = r + o.r;
        if (d < reach && d > 0)
          move(
            p,
            ((p.x - o.x) * (reach - d)) / d,
            ((p.z - o.z) * (reach - d)) / d,
            r,
          );
      }
  }
  launch(
    kind: Shot,
    p: Pt,
    y: number,
    a: number,
    s: number,
    vy: number,
    friendly = false,
  ) {
    this.shots.push({
      kind,
      x: p.x,
      z: p.z,
      y,
      vx: s * Math.sin(a),
      vz: -s * Math.cos(a),
      vy,
      life: 4,
      friendly,
    });
  }
  explode(
    g: Game,
    p: Pt,
    r: number,
    n: number,
    color = 0x9e130b,
    harm = false,
    source: "direct" | "indirect" = "indirect",
  ) {
    this.fx.push({ x: p.x, z: p.z, age: 0, r, color });
    g.event("blast", p.x, 0, p.z);
    if (harm && dist(g.p, p) < r && !blocked(g.p, p)) g.hurt(12);
    for (const b of g.bs)
      if (n && !b.dead && dist(p, b) < r + 2 && b.lift < 4 && !blocked(b, p))
        g.damage(b, n, false, source);
  }
  break(g: Game, o: Prop) {
    if (o.broken) return;
    const i = this.props.indexOf(o);
    switch (o.kind) {
      case "gift":
        if (i % 3 === 0) {
          g.p.hp = Math.min(100, g.p.hp + 25);
          g.event("+25 HP");
        } else if (i % 3 === 2) {
          // A gift can detonate during a reload. Stop the old cylinder
          // from writing its partial count over the newly filled chambers.
          g.loading = undefined;
          g.p.reload = 0;
          g.p.ammo = 6;
          this.barrels = 2;
          this.meat += 3;
          g.event("AMMO + MEAT");
        } else this.explode(g, o, 5, 24, 0xab1620, true);
        break;
      case "snowman":
        this.explode(g, o, 2, 0, 0xeee7d3);
        this.drops.push(o);
        break;
      case "tank":
        this.explode(g, o, 7, 78, 0xff6217, true);
        break;
      case "tree":
        g.event("Timber!");
        break;
      default:
        return;
    }
    o.broken = true;
  }
  target(p: Aim, limit: number) {
    const dx = Math.sin(p.yaw),
      dz = -Math.cos(p.yaw),
      dy = Math.tan(p.pitch);
    let obj: Prop | undefined;
    for (const o of this.props) {
      if (o.broken || !["snowman", "gift", "tree", "tank"].includes(o.kind))
        continue;
      const x = o.x - p.x,
        z = o.z - p.z,
        t = x * dx + z * dz;
      if (
        t <= 0 ||
        t >= limit ||
        Math.abs(x * dz - z * dx) > o.r ||
        Math.abs(p.y + 1.85 + dy * t - o.y) > o.y + 0.23
      )
        continue;
      limit = t;
      obj = o;
    }
    return obj;
  }
  fire(g: Game, p: Aim) {
    const i = this.gun;
    if (!i) return false;
    if (i === 2 && !this.barrels) {
      g.p.reload = nutcrackerReload;
      g.event("load");
      return true;
    }
    if (i === 3 && !this.meat) {
      g.event("Collect meat from kills");
      g.p.cd = 0.35;
      return true;
    }
    if (g.hand.active(g)) g.hand.fired(g);
    if (i === 2 || i === 3) g.shotsFired++;
    this.lastGun = i;
    g.p.cd = [0, 0.47, 0.54, 0.42, 1.23, 0.86][i];
    g.event(i === 2 ? "shot" : "throw");
    if (i <= 2) {
      const range = i === 1 ? 6.5 : 12;
      if (i === 2) this.barrels--;
      const obj = this.target(
        p,
        Math.min(range, wall(p, Math.sin(p.yaw), -Math.cos(p.yaw))),
      );
      if (obj) {
        this.break(g, obj);
        if (i === 1) return true;
      }
      for (const b of g.bs) {
        const d = dist(p, b),
          a = Math.atan2(b.x - p.x, p.z - b.z) - p.yaw;
        if (
          b.dead ||
          blocked(p, b) ||
          d > range ||
          Math.cos(a) < 0.52 ||
          Math.abs(Math.sin(a) * d) > 2.7 + d * 0.14 ||
          Math.abs(1.85 + p.y + d * Math.tan(p.pitch) - b.lift - 3) > 3.4
        )
          continue;
        const x = p.x + Math.sin(p.yaw) * d,
          z = p.z - Math.cos(p.yaw) * d;
        g.event("hit", x, 1.85 + p.y + Math.tan(p.pitch) * d, z, b.i);
        g.damage(b, (i === 1 ? 35 : d < 8 ? 52 : 26) * (g.slots.power ? 2 : 1));
      }
    } else {
      if (i === 3) this.meat--;
      const speed = i === 3 ? 27 : 17;
      this.launch(
        i === 3 ? "meat" : i === 4 ? "bomb" : "turkey",
        p,
        p.y + 1.72,
        p.yaw,
        speed * Math.cos(p.pitch),
        speed * Math.sin(p.pitch) + (i === 3 ? 1 : 5),
        true,
      );
    }
    return true;
  }
  release(g: Game, b: Boss) {
    const a = Math.atan2(g.p.x - b.x, b.z - g.p.z),
      d = dist(g.p, b);
    const lob = (kind: Shot, t: number, spread: number) =>
      this.launch(kind, b, 3, a + spread, d / t, 8 * t - 2 / t);
    if (b.act === "Acid rain")
      for (const i of [-1, 0, 1]) lob("gift", 1.58, i * 0.23);
    if (b.act === "Rear blast") lob("ice", 1.16, 0);
    if (b.act === "Shockwave")
      for (let i = -5; i <= 5; i++)
        this.launch("snow", b, 1, a + i * 0.115, 15, 4);
    if (b.act === "Slam" || b.act === "Shockwave")
      for (let j = 0; j < 9; j++) {
        const at = offset(g.p, j * 2.4, j * 0.95);
        if (!inside(at)) this.launch("hail", at, 13 + j, 0, 0, -1);
      }
  }
  finale(g: Game) {
    const last = g.bs.find((o) => o.act === "Finish");
    if (last) this.drops.push({ x: last.x, z: last.z });
    this.stage = "quiet";
    this.timer = 4.2;
    this.shots = [];
    this.wind = this.pull = 0;
    this.velocity.clear();
    g.event("blackout");
  }
  tick(g: Game, dt: number) {
    const p = g.p;
    this.fx = this.fx.filter((f) => (f.age += dt) < 0.65);
    this.freeze = Math.max(0, this.freeze - dt);
    if (this.stage === "quiet") {
      this.timer -= dt;
      if (!this.honk && this.timer < 2.4) {
        this.honk = true;
        g.event("HO… HO… HONK!");
      }
      if (this.timer <= 0) {
        this.stage = "santa";
        const q = world(2, 14.5);
        g.bs[1] = {
          ...boss(1, "winter"),
          ...q,
          level: 2,
          hp: 320,
          wait: 1.6,
          face: Math.atan2(p.x - q.x, p.z - q.z),
        };
        this.next = g.t + 5;
        g.nextJump = g.t + 7;
        g.nextRoll = g.t + 10;
        g.next = g.t + 1.6;
        g.event("SANTA HRYAPA");
      }
      return;
    }
    if (g.bs.some((b) => !b.dead && b.act === "Finish") && this.gun) {
      // The finishing shot forces a revolver draw, even during a shotgun reload.
      if (this.gun === 2) p.reload = 0;
      this.gun = 0;
      g.hand.mount.firedAt = -10;
      g.event("equip");
    }
    if (g.t >= this.call - 6 && g.t - dt < this.call - 6) g.event("cough");
    if (g.t >= this.call) {
      this.call += 24;
      g.event("Merry Christmas, dinner!");
    }
    if (!p.y && (g.input.x || g.input.z) && (this.step -= dt) <= 0) {
      this.step = 0.35;
      g.event("crunch");
    }
    this.drops = this.drops.filter((o) => {
      if (dist(o, p) > 2.8) return true;
      this.meat += 4;
      g.event("+4 MEAT");
      return false;
    });
    for (const o of this.props) {
      if (o.broken) {
        const prev = o.age;
        o.age += dt;
        if (o.kind === "tree" && prev < 0.83 && o.age >= 0.83)
          for (const b of g.bs)
            if (
              !b.dead &&
              dist(b, { x: clamp(b.x, o.x, o.x + 9), z: o.z }) < 3 &&
              b.lift < 3
            )
              g.damage(b, 160, false, "indirect");
        continue;
      }
      if (o.fire > 0) {
        o.fire -= dt;
        if (dist(p, o) < o.r + 1) g.hurt(9);
        for (const b of g.bs)
          if (
            !b.dead &&
            dist(o, b) < o.r + 2 &&
            b.lift < 1 &&
            Math.floor((o.fire + dt) * 3) !== Math.floor(o.fire * 3)
          )
            g.damage(b, 6, false, "indirect");
      }
      if (
        o.kind === "wire" &&
        g.spray.contacts.some((q) => q.kind === "ground" && dist(o, q) < 3)
      )
        o.fire = 3;
      for (const b of g.bs) {
        if (b.dead) continue;
        if (
          o.kind === "grinder" &&
          b.act === "Roll" &&
          b.time >= 0 &&
          g.t - this.lastRoll > 2 &&
          dist(o, b) < 6
        ) {
          this.lastRoll = g.t;
          this.explode(g, b, 3, 110);
        }
        if (
          b.act === "Laser eyes" &&
          b.time >= 0 &&
          o.kind !== "ice" &&
          o.kind !== "grinder"
        )
          for (const side of [-1, 1]) {
            const { o: m, a, len } = beam(b, side),
              x = o.x - m.x,
              z = o.z - m.z,
              k = x * Math.sin(a) + z * Math.cos(a);
            if (
              k > 0 &&
              k < len &&
              Math.abs(x * Math.cos(a) - z * Math.sin(a)) < o.r
            )
              o.fire = 4;
          }
      }
    }
    const b = g.bs[this.caster];
    if (this.pull > 0) {
      this.pull -= dt;
      if (!b.dead && !blocked(p, b) && dist(p, b) > 5) {
        const k = (dt * 12) / dist(p, b);
        move(p, (b.x - p.x) * k, (b.z - p.z) * k, 0.38);
      }
    }
    if (this.wind > 0) {
      this.wind -= dt;
      if (b.dead || b.act !== "Idle") this.wind = 0;
      else if (this.wind <= 0) {
        if (this.turn % 3 === 1)
          this.launch(
            "guts",
            b,
            2.6,
            Math.atan2(p.x - b.x, b.z - p.z),
            25,
            (8 * dist(b, p)) / 25 - 1.6 / Math.max(0.15, dist(b, p) / 25),
          );
        else if (this.turn % 3 === 2) {
          this.explode(g, b, 9, 0, 0x851300, true);
          for (let j = 0; j < 16; j++)
            this.launch("hail", b, 2, (j * Math.PI) / 8, 12, 4);
        } else {
          const a = Math.atan2(p.x - b.x, p.z - b.z);
          for (let j = 0; j < 4; j++)
            g.spray.emit(
              {
                ...b,
                act: "Spray",
                face: a,
                angle: a,
                time: j / 30,
                aim: { ...p },
              },
              (j - 1) / 30,
              g.t,
            );
        }
      }
    } else if (g.t > this.next) {
      const live = g.bs.filter(
        (b) => !b.dead && b.act === "Idle" && !blocked(b, p),
      );
      if (live.length) {
        this.caster = live[this.turn % live.length].i;
        this.turn++;
        this.wind = 1.25;
        live[(this.turn - 1) % live.length].wait = 1.5;
        this.next = g.t + 6 + Math.random() * 3;
        g.event(
          ["Hiccups", "Gut lasso · sidestep", "Indigestion · back away"][
            this.turn % 3
          ],
        );
      }
    }
    for (const s of [...this.shots]) {
      if (g.phase !== "fight") break;
      s.life -= dt;
      s.vy -= 16 * dt;
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      s.y += s.vy * dt;
      const target = s.friendly
        ? g.bs.find(
            (b) => !b.dead && dist(s, b) < 3 && Math.abs(s.y - b.lift - 3) < 3,
          )
        : undefined;
      const hit =
        !s.friendly && dist(s, p) < 1.1 && Math.abs(s.y - p.y - 1) < 1.55;
      const item =
        s.friendly &&
        this.props.find(
          (o) =>
            !o.broken &&
            ["tank", "gift", "snowman", "tree"].includes(o.kind) &&
            dist(o, s) < o.r &&
            s.y < o.y * 2,
        );
      if (inside(s)) {
        this.shots.splice(this.shots.indexOf(s), 1);
        continue;
      }
      if (!target && !hit && !item && s.y > 0 && s.life > 0) continue;
      this.shots.splice(this.shots.indexOf(s), 1);
      if (item && s.kind !== "ember") this.break(g, item);
      if (s.kind === "ember") {
        for (const o of this.props)
          if (o.kind === "fuel" && dist(o, s) < o.r + 1) o.fire = 7;
        continue;
      }
      if (s.kind === "guts") {
        if (hit) this.pull = 1;
        continue;
      }

      if (s.kind === "snow" && hit) this.freeze = 1.5;
      if (s.kind === "bomb" || s.kind === "ice")
        for (let j = 0; j < 10; j++)
          this.launch("shard", s, 0.55, j * 0.628, 12, 3, s.friendly);
      const r =
        s.kind === "bomb" ? 5 : s.kind === "gift" || s.kind === "ice" ? 3 : 1.3;
      if (s.kind === "shard") {
        if (target)
          g.damage(target, 5, false, s.friendly ? "direct" : "indirect");
        if (hit) g.hurt(4);
        continue;
      }
      if (hit) g.hurt(9);
      this.explode(
        g,
        s,
        r,
        s.friendly
          ? (s.kind === "bomb" ? 44 : 34) * (g.slots.power ? 2 : 1)
          : 0,
        s.kind === "ice" || s.kind === "snow" ? 0xc1ebff : 0x9c1313,
        !s.friendly && r > 2,
        s.friendly ? "direct" : "indirect",
      );
      if (s.kind === "turkey" && target) {
        move(target, s.vx * 0.28, s.vz * 0.28, 4.6);
      }
    }
  }
}
