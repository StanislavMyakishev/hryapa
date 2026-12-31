import { clamp, smoothStep } from "../../../shared/math";
import type { Game } from "../../sim";
import {
  type Point,
  bridge,
  cap,
  coverBolts,
  handle,
  lockWell,
  oilPath,
  port,
  retainer,
  returnGrip,
  rockerBolts,
  scrap,
  seal,
  sealPath,
  torqueBand,
  spare,
  springWell,
  tray,
  turnGrip,
  workSeat,
} from "./bench";

type Part =
  | "lid"
  | "rockers"
  | "spring"
  | "keepers"
  | "burnt"
  | "valve"
  | "seal";
function transfer(
  part: Part,
  title: string,
  from: Point,
  to: Point,
  reach = 0.17,
) {
  return { kind: "carry" as const, part, title, from, to, reach };
}
function wrench(
  title: string,
  bolts: Point[],
  direction: number,
  travel: number,
  diagonal = false,
) {
  return { kind: "wrench" as const, title, bolts, direction, travel, diagonal };
}
function compressor(title: string, direction: number) {
  return {
    kind: "compressor" as const,
    title,
    direction,
    from: handle,
    travel: 0.36,
  };
}
const operations = {
  diagnose: { kind: "test", title: "Front cylinder", psi: 52 },
  uncover: wrench("Valve cover", coverBolts, 1, 0.34),
  coverOff: transfer("lid", "Lift the cover", cap, tray, 0.265),
  unbolt: wrench("Rocker shaft", rockerBolts, 1, 0.39),
  shaftOff: transfer("rockers", "Lift the rockers", bridge, tray, 0.215),
  compress: compressor("Exhaust spring", -1),
  unlock: transfer("keepers", "Extract the keepers", retainer, lockWell),
  ease: compressor("Release the spring", 1),
  springOff: transfer("spring", "Remove the spring", retainer, springWell),
  invert: {
    kind: "flip",
    title: "Turn the head over",
    direction: 1,
    from: turnGrip,
  },
  inspect: transfer("burnt", "Find the burnt valve", port, scrap, 0.15),
  brush: { kind: "brush", title: "Brush off carbon", from: port },
  insert: transfer("valve", "Fit the new valve", spare, port),
  lap: { kind: "lap", title: "Lap the seat", from: port },
  lift: transfer("valve", "Check the contact ring", port, spare),
  wipe: { kind: "wipe", title: "Wipe off the paste", from: port },
  oil: { kind: "oil", title: "Oil the valve stem", from: oilPath[0] },
  fit: transfer("valve", "Seat the clean valve", spare, port),
  upright: {
    kind: "flip",
    title: "Turn the head back",
    direction: -1,
    from: returnGrip,
  },
  springOn: transfer("spring", "Refit the spring", springWell, retainer),
  squeeze: compressor("Seat the retainer", -1),
  lock: transfer("keepers", "Refit the keepers", lockWell, retainer),
  relax: compressor("Release the compressor", 1),
  shaftOn: transfer("rockers", "Install the rockers", tray, bridge, 0.215),
  secure: wrench("Secure the shaft", rockerBolts, -1, 0.36),
  gasket: transfer("seal", "Fit a fresh gasket", seal, cap, 0.23),
  seatSeal: { kind: "seat", title: "Seat the gasket", from: sealPath[0] },
  close: transfer("lid", "Replace the cover", tray, cap, 0.265),
  snug: wrench("Snug in a cross", coverBolts, -1, 0.24, true),
  torque: wrench("Final torque", coverBolts, -1, torqueBand.max, true),
  retest: { kind: "test", title: "Compression check", psi: 148 },
  ready: { kind: "ready", title: "Bike repaired" },
} as const;
type Stage = keyof typeof operations;
const order = Object.keys(operations) as Stage[];
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const fullTurn = 0.39;

// A tool can land a little off the part. Follow the closest point of the
// actual work surface, keeping partial coverage when the player lets go.
class Surface {
  readonly coverage: number[];
  private point = { x: 0, y: 0 };
  constructor(
    readonly path: Point[],
    readonly closed: boolean,
  ) {
    this.coverage = path.map(() => 0);
  }
  contact(p: Point) {
    let best = 0.13 ** 2;
    let found = false;
    for (let i = this.closed ? 0 : 1; i < this.path.length; i++) {
      const a = this.path[i ? i - 1 : this.path.length - 1],
        b = this.path[i];
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const t = clamp(
        ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy),
      );
      const x = a.x + t * dx,
        y = a.y + t * dy;
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d >= best) continue;
      this.point.x = x;
      this.point.y = y;
      best = d;
      found = true;
    }
    return found ? this.point : undefined;
  }
  work(p: Point, dt: number, radius: number, duration: number) {
    let total = 0;
    for (let i = 0; i < this.path.length; i++) {
      if (distance(p, this.path[i]) <= radius)
        this.coverage[i] = clamp(this.coverage[i] + dt / duration);
      total += this.coverage[i];
    }
    return total / this.path.length;
  }
  get next() {
    return this.path[this.coverage.findIndex((n) => n < 1)] ?? this.path[0];
  }
}

export class Repair {
  private index = 0;
  get stage() {
    return order[this.index];
  }
  get op() {
    return operations[this.stage];
  }
  reached(stage: Stage) {
    return this.index >= order.indexOf(stage);
  }
  get title() {
    if (this.testing && this.progress === 1)
      return this.stage === "diagnose"
        ? "Low compression"
        : "Compression restored";
    return this.op.title;
  }
  get testing() {
    return this.op.kind === "test";
  }
  get onBench() {
    return !this.done && !this.testing;
  }
  get gauge() {
    if (this.op.kind !== "test") return 0;
    // The check valve holds pressure between compression strokes.
    const strokes = this.progress * 6;
    const pulse = Math.floor(strokes) + smoothStep((strokes % 1) * 2.8);
    return (this.op.psi * (1 - 0.54 ** pulse)) / (1 - 0.54 ** 6);
  }
  private readTime = 0;
  switching = 0;
  get blackout() {
    const t = this.switching || this.power;
    return t > 0 ? 1 - smoothStep((Math.abs(t - 0.45) - 0.055) / 0.31) : 0;
  }
  get done() {
    return this.power > 0;
  }
  power = 0;
  elapsed = 0;
  readonly cursor = { x: 0, y: -0.07 };
  grabbed = -1;
  readonly turns = [0, 0, 0, 0];
  readonly dirt = workSeat.map(() => 1);
  readonly oil = new Surface(oilPath, false);
  readonly gasket = new Surface(sealPath, true);
  get surface() {
    return this.stage === "oil"
      ? this.oil
      : this.stage === "seatSeal"
        ? this.gasket
        : undefined;
  }
  get contact() {
    return this.surface?.contact(this.cursor);
  }
  get inBand() {
    return this.stroke >= torqueBand.low && this.stroke <= torqueBand.high;
  }
  stroke = 0;
  progress = 0;
  private warning = 0;
  private lastTick = 0;
  private gripY = 0;
  private lastSide = 0;
  private rubbing = 0;
  private pendingSound = false;
  get rejected() {
    return this.warning > 0;
  }
  get count() {
    return this.turns.reduce((sum, n) => sum + Number(n === 1), 0);
  }
  get next() {
    const op = this.op;
    if (op.kind === "wrench")
      return op.bolts.find((_, i) => this.turns[i] < 1) ?? op.bolts[0];
    if (op.kind === "ready" || op.kind === "test") return cap;
    if (op.kind === "brush" || op.kind === "wipe") {
      const i = this.dirt.findIndex((n) => n > 0);
      if (i >= 0) return workSeat[i];
    }
    return this.surface?.next ?? op.from;
  }
  canTurn(i: number) {
    const op = this.op;
    return (
      op.kind === "wrench" &&
      i < op.bolts.length &&
      this.turns[i] < 1 &&
      (!op.diagonal || i === this.count)
    );
  }
  get target() {
    const op = this.op;
    if (this.done || this.switching || this.readTime) return -1;
    if (op.kind === "test") return 0;
    if (op.kind === "wrench") {
      // The generous hit areas overlap on the rocker shaft.
      let radius = 0.15;
      let closest = -1;
      for (let i = 0; i < op.bolts.length; i++) {
        if (!this.canTurn(i)) continue;
        const d = distance(this.cursor, op.bolts[i]);
        if (d >= radius) continue;
        radius = d;
        closest = i;
      }
      return closest;
    }
    if (op.kind === "brush" || op.kind === "wipe")
      return distance(this.cursor, port) < 0.25 ? 0 : -1;
    if (op.kind === "ready") return -1;
    if (this.surface) return this.contact ? 0 : -1;
    const r =
      op.kind === "carry" ? op.reach : op.kind === "flip" ? 0.25 : 0.175;
    return distance(this.cursor, op.from) < r ? 0 : -1;
  }
  get aligned() {
    return (
      this.op.kind === "carry" &&
      this.grabbed >= 0 &&
      distance(this.cursor, this.op.to) < 0.185
    );
  }
  get travel() {
    const op = this.op;
    if (op.kind !== "carry") return 0;
    const dx = op.to.x - op.from.x,
      dy = op.to.y - op.from.y;
    return smoothStep(
      ((this.cursor.x - op.from.x) * dx + (this.cursor.y - op.from.y) * dy) /
        (dx * dx + dy * dy),
    );
  }
  get compression() {
    switch (this.stage) {
      case "compress":
      case "squeeze":
        return this.progress;
      case "unlock":
      case "lock":
        return 1;
      case "ease":
      case "relax":
        return 1 - this.progress;
      default:
        return 0;
    }
  }
  get flipped() {
    if (this.stage === "invert") return smoothStep(this.progress);
    if (this.stage === "upright") return 1 - smoothStep(this.progress);
    return this.reached("inspect") && !this.reached("springOn") ? 1 : 0;
  }
  get clamped() {
    return (
      (this.reached("compress") && !this.reached("springOff")) ||
      (this.reached("squeeze") && !this.reached("shaftOn"))
    );
  }
  // The return stroke repositions the handle without backing the socket off.
  aim(u: number, v: number) {
    const p = this.cursor,
      oldX = p.x,
      oldY = p.y;
    p.x = u;
    p.y = 0.5 - v;
    if (this.grabbed < 0) return;
    const op = this.op;
    if (op.kind === "wrench" || op.kind === "compressor") {
      const dy = op.direction * (p.y - oldY);
      const old = this.stroke;
      this.stroke = clamp(old + dy, 0, torqueBand.max);
      // A dial wrench measures the current load, including the return motion.
      if (this.stage === "torque") return;
      const gain = Math.max(0, this.stroke - old) / op.travel;
      if (op.kind === "wrench")
        this.turns[this.grabbed] = clamp(this.turns[this.grabbed] + gain);
      else this.progress = clamp(this.progress + gain);
      if (
        (op.kind === "compressor" || dy < 0) &&
        Math.floor(old * 38) !== Math.floor(this.stroke * 38)
      )
        this.pendingSound = true;
    } else if (op.kind === "flip") {
      this.progress = clamp((op.direction * (p.y - this.gripY)) / fullTurn);
    } else if (op.kind === "lap") {
      // A rolling stick needs alternating passes. Jitter or holding still does no work.
      const offset = clamp(p.x - port.x, -0.16, 0.16);
      if (Math.abs(offset) > 0.105 && Math.sign(offset) !== this.lastSide) {
        this.lastSide = Math.sign(offset);
        this.progress = clamp((Math.round(this.progress * 12) + 1) / 12);
        this.pendingSound = true;
      }
    } else if (op.kind === "brush" || op.kind === "wipe") {
      const length = Math.hypot(p.x - oldX, p.y - oldY);
      if (!length) return;
      // Sweep the actual segment so fast mouse and touch event rates agree.
      const steps = Math.ceil(length / 0.013),
        d = length / steps;
      for (let j = 1; j <= steps; j++) {
        const x = oldX + ((p.x - oldX) * j) / steps,
          y = oldY + ((p.y - oldY) * j) / steps;
        if (Math.hypot(x - port.x, y - port.y) < 0.18) this.rubbing += d;
        for (let i = 0; i < workSeat.length; i++) {
          const a = workSeat[i];
          if (
            Math.hypot(x - a.x, y - a.y) < (op.kind === "brush" ? 0.062 : 0.084)
          )
            this.dirt[i] = Math.max(
              0,
              this.dirt[i] - d / (op.kind === "brush" ? 0.245 : 0.183),
            );
        }
      }
      this.progress = 1 - this.dirt.reduce((a, b) => a + b) / this.dirt.length;
      if (this.rubbing > 0.085) {
        this.pendingSound = true;
        this.rubbing = 0;
      }
    }
  }
  press() {
    if (this.grabbed >= 0 || this.done) return;
    this.grabbed = this.target;
    this.gripY = this.cursor.y;
    this.stroke = 0;
    this.warning = this.grabbed < 0 ? 1.2 : 0;
  }
  release(g: Game) {
    if (this.grabbed < 0) return;
    if (this.op.kind === "carry") {
      if (this.aligned) this.advance(g, "part");
      else this.warning = 1;
    } else if (this.stage === "torque" && !this.inBand) {
      this.warning = 1;
    } else {
      if (this.stage === "torque") this.turns[this.grabbed] = 1;
      this.check(g);
    }
    this.cancel();
  }
  cancel() {
    this.grabbed = -1;
    this.stroke = 0;
    if (this.op.kind === "flip") this.progress = 0;
    this.pendingSound = false;
  }
  private advance(g: Game, event: string) {
    this.cancel();
    this.index++;
    this.readTime = 0;
    this.turns.fill(0);
    this.progress = this.warning = this.lastSide = this.rubbing = 0;
    if (this.stage === "wipe") this.dirt.fill(1);
    g.event(event);
    if (this.stage === "ready") this.power = 1 / 60;
  }
  private check(g: Game) {
    const op = this.op;
    if (op.kind === "wrench") {
      const complete = this.count === op.bolts.length;
      if (!complete && (this.grabbed < 0 || this.turns[this.grabbed] !== 1))
        return;
      const sound = op.direction === 1 ? "unbolt" : "torque";
      if (complete && this.stage !== "torque") this.advance(g, sound);
      else {
        this.cancel();
        if (complete) this.switching = 1 / 60;
        g.event(sound);
      }
    } else if (this.progress >= 1) {
      this.advance(
        g,
        op.kind === "flip"
          ? "head down"
          : op.kind === "compressor"
            ? "torque"
            : "part",
      );
    }
  }
  step(g: Game, dt: number) {
    this.elapsed += dt;
    this.warning = Math.max(0, this.warning - dt);
    if (this.done) {
      const before = this.power;
      this.power += dt;
      if (before < 0.95 && this.power >= 0.95) g.event("ignition");
      return;
    }
    if (this.switching > 0) {
      const last = this.switching;
      this.switching += dt;
      if (last < 0.45 && this.switching >= 0.45) this.advance(g, "head down");
      if (this.switching >= 0.87) this.switching = 0;
      return;
    }
    if (this.readTime > 0) {
      this.readTime += dt;
      if (this.readTime >= 1.55) {
        if (this.stage === "diagnose") this.switching = dt;
        else this.advance(g, "part");
      }
      return;
    }
    // Pausing can release the wrench between the last stroke and this tick.
    if (this.grabbed < 0 && this.op.kind !== "wrench") return;
    if (this.testing) {
      const last = this.progress;
      this.progress = clamp(last + dt / 2.34);
      if (
        last === 0 ||
        (Math.floor(last * 6) !== Math.floor(this.progress * 6) &&
          this.progress < 1)
      )
        g.event("crank");
      if (this.progress === 1) {
        this.cancel();
        this.readTime = dt;
      }
      return;
    }
    const contact = this.contact;
    if (contact) {
      const last = this.progress;
      this.progress =
        this.stage === "oil"
          ? this.oil.work(contact, dt, 0.043, 0.62)
          : this.gasket.work(contact, dt, 0.068, 0.18);
      if (
        this.stage === "seatSeal" &&
        Math.floor(last * sealPath.length) !==
          Math.floor(this.progress * sealPath.length)
      )
        this.pendingSound = true;
    }
    if (this.pendingSound && this.elapsed - this.lastTick > 0.083) {
      const kind = this.op.kind;
      g.event(
        kind === "wrench" || kind === "compressor"
          ? "ratchet"
          : kind === "wipe" || kind === "seat"
            ? "cloth"
            : "brush",
      );
      this.pendingSound = false;
      this.lastTick = this.elapsed;
    }
    this.check(g);
  }
  hint(touch: boolean) {
    const op = this.op;
    const percent = " · " + Math.floor(this.progress * 100) + "%";
    switch (op.kind) {
      case "test":
        if (this.progress === 1)
          return (
            op.psi +
            " PSI · " +
            (this.stage === "diagnose" ? "Check the valves" : "Ready to start")
          );
        return (
          (touch ? "Hold to crank" : "Hold LMB to crank") +
          " · " +
          Math.round(this.gauge) +
          " PSI"
        );
      case "wrench":
        if (this.stage === "torque") {
          if (this.grabbed < 0)
            return this.rejected
              ? "Release when the needle is in orange"
              : "Pull down on the lit bolt · " +
                  this.count +
                  "/" +
                  op.bolts.length;
          if (this.inBand) return "Release in the orange band";
          return this.stroke > torqueBand.high
            ? "Ease back up to orange"
            : "Pull down to orange";
        }
        if (this.rejected && op.diagonal)
          return "Follow the diagonal · Lit bolt first";
        if (this.grabbed >= 0 && this.stroke > 0.15)
          return op.direction > 0
            ? "Slide back down · Pull up again"
            : "Slide back up · Pull down again";
        return (
          (op.direction > 0
            ? "Pull up on a bolt"
            : op.diagonal
              ? "Pull down on the lit bolt"
              : "Pull down on a bolt") +
          " · " +
          this.count +
          "/" +
          op.bolts.length
        );
      case "carry":
        if (this.aligned) return "Release";
        if (this.rejected)
          return this.stage === "inspect"
            ? "Look for the missing edge"
            : "Drag until the outline turns orange";
        if (this.stage === "inspect")
          return "Move the chipped valve to the tray";
        if (this.stage === "unlock" && this.grabbed < 0)
          return "Lift both halves into the tray";
        if (this.grabbed >= 0) return "Move to the white outline";
        if (this.stage === "coverOff") return "Drag onto the red cloth";
        if (this.stage === "shaftOff") return "Drag onto the cover";
        if (this.stage === "springOff") return "Drag to the left compartment";
        if (this.stage === "lift") return "Pull valve onto the mat";
        return "Drag into place";
      case "compressor":
        return (
          (op.direction > 0 ? "Pump handle up" : "Pump handle down") + percent
        );
      case "flip":
        return op.direction > 0 ? "Drag bottom edge up" : "Drag top edge down";
      case "brush":
      case "wipe":
        return "Scrub around the seat" + percent;
      case "lap":
        return (
          "Roll left and right · " + Math.round(this.progress * 12) + "/12"
        );
      case "oil":
        return "Hold and sweep along the stem" + percent;
      case "seat":
        return "Hold and press around the rim" + percent;
      case "ready":
        return "Engine test";
    }
  }
}
