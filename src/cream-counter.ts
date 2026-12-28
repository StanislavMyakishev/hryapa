import * as T from "three";
import { group, box, cyl, ring, orb, bake } from "./shapes";
import { pourAudio } from "./pour-audio";

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const shiftLength = 60;
const targets = [0.62, 0.35, 0.81, 0.48, 0.72, 0.26, 0.56, 0.88, 0.42, 0.67];

export class CreamShift {
  time = shiftLength;
  orders = 0;
  tips = 0;
  amount = 0;
  flow = 0;
  pressing = false;
  idle = 0;
  reaction = 0;
  earned = 0;
  get target() {
    return targets[this.orders % targets.length];
  }
  get verdict() {
    if (this.amount >= 1) return "SPILLED!";
    if (this.earned === 10) return "PERFECT!";
    if (this.earned === 5) return "NICE!";
    return this.amount < this.target ? "TOO LITTLE!" : "TOO MUCH!";
  }
  step(dt: number) {
    if (!this.time) return;
    this.time = Math.max(0, this.time - dt);
    if (this.reaction > 0) {
      this.reaction = Math.max(0, this.reaction - dt);
      if (!this.reaction) {
        this.orders++;
        this.amount = this.idle = 0;
      }
      return;
    }
    // Pressure builds while held and a small amount keeps falling after release.
    this.flow = clamp(this.flow + (this.pressing ? 2.7 : -5.5) * dt);
    this.amount = Math.min(
      1,
      this.amount + this.flow * dt * (0.5 + 0.035 * (this.orders % 4)),
    );
    this.idle = this.pressing ? 0 : this.idle + dt;
    if (
      this.amount >= 1 ||
      (this.amount > 0 && (this.idle >= 0.55 || !this.time))
    ) {
      const error = Math.abs(this.target - this.amount);
      this.earned = error <= 0.035 ? 10 : error <= 0.08 ? 5 : 0;
      this.tips += this.earned;
      this.flow = 0;
      this.reaction = 1.05;
      this.pressing = false;
    }
  }
}

export type Customers = ReturnType<typeof import("./view").classicCustomers>;
function counter(hall: T.Group, seat: T.Group, customers: Customers) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 16 / 9, 0.05, 60);
  scene.background = new T.Color(0x592c31);
  scene.fog = new T.FogExp2(0x572d25, 0.06);
  scene.add(hall.clone(), new T.HemisphereLight(0xffefe3, 0xba8d88, 1.9));
  const key = new T.DirectionalLight(0xffebce, 2.1);
  key.position.set(-4, 7, 5);
  scene.add(key);
  const actor = seat.clone();
  actor.getObjectByName("rhythm-stream")!.visible = false;
  actor.position.set(1.34, 0.66, 0);
  actor.rotation.y = -0.23;
  scene.add(actor);
  const desk = group(scene);
  box(desk, 0x52242a, 0, -0.55, 1, 10, 1.48, 2.3);
  for (let i = 0; i < 5; i++)
    box(desk, 0x965333, 0, 0.24, i * 0.46, 10, 0.12, 0.45);
  box(desk, 0xec9943, 0, 0.17, 2.14, 10, 0.085, 0.06);
  orb(desk, 0xd78e78, -1.47, 0.26, -0.46, 0.95, 0.89, 0.73);
  orb(desk, 0xb02f38, -1.47, 0.42, 0.13, 0.69, 0.38, 0.28);
  for (const x of [-2.29, -0.65]) {
    orb(desk, 0xd78e78, x, 0.39, 0.39, 0.206, 0.17, 0.74);
    orb(desk, 0xd78e78, x, 0.42, 1.09, 0.29, 0.17, 0.22);
    for (const offset of [-0.09, 0.09])
      orb(desk, 0x4f2b2c, x + offset, 0.38, 1.24, 0.095, 0.09, 0.13);
  }
  bake(desk);
  for (const { head } of customers) {
    scene.add(head);
    head.scale.set(0.32, 0.33, 0.31);
  }
  const cup = group(scene, 1.34, 0.31, 0);
  const shell = group(cup);
  cyl(shell, 0xbd612e, 0, 0.1, 0, 0.67, 0.2);
  ring(shell, 0xf5ab54, 0, 0.2, 0, 0.61, 0.082).rotation.x = Math.PI / 2;
  for (let i = 0; i < 26; i++)
    orb(
      shell,
      0xffbb60,
      0.61 * Math.sin((i * Math.PI) / 13),
      0.24,
      0.61 * Math.cos((i * Math.PI) / 13),
      0.077,
      0.059,
      0.07,
    );
  ring(shell, 0xa0e0ec, 0, 1.65, 0, 0.59, 0.032).rotation.x = Math.PI / 2;
  for (const s of [-1, 1])
    box(shell, 0x92d9ed, s * 0.58, 0.93, 0, 0.036, 1.46, 0.032);
  bake(shell);
  const glass = new T.Mesh(
    new T.CylinderGeometry(0.59, 0.59, 1.45, 24, 1, true),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.2,
      color: 0x9beaff,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  glass.position.y = 0.93;
  cup.add(glass);
  const cream = group(cup, 0, 0.21);
  cyl(cream, 0xfff9df, 0, 0.5, 0, 0.565, 1);
  bake(cream);
  const foam = group(cup);
  for (let i = 0; i < 24; i++)
    orb(
      foam,
      0xfff9ef,
      0.5 * Math.sin((i * Math.PI) / 12),
      0,
      0.5 * Math.cos((i * Math.PI) / 12),
      0.076,
      0.046,
      0.078,
    );
  bake(foam);
  const jet = group(scene);
  cyl(jet, 0xfff8d9, 0, -0.5, 0, 1, 1);
  bake(jet);
  jet.position.set(1.34, 2.6, 0.02);
  return { scene, camera, actor, customers, cup, cream, foam, jet };
}

export function setupCounter(
  render: T.WebGLRenderer,
  muted: () => boolean,
  make: () => Parameters<typeof counter>,
) {
  const dialog = document.querySelector<HTMLDialogElement>("#cream-counter")!;
  const canvas = dialog.querySelector("canvas")!,
    c = canvas.getContext("2d")!;
  const [pause, menu] = dialog.querySelectorAll("button");
  const sound = pourAudio();
  const music = new Audio();
  music.preload = "none";
  music.loop = true;
  music.volume = 0.31;
  music.src = new URL("./assets/counter-music.wav", import.meta.url).href;
  function playMusic() {
    if (muted()) return;
    void music.play().catch((error) => {
      if (error.name !== "AbortError")
        console.warn("Counter music unavailable", error);
    });
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let set: ReturnType<typeof counter>,
    game: CreamShift,
    intro = 0,
    paused = false,
    acc = 0;
  const white = "#fff4dd",
    gold = "#ffcb55";
  function text(
    message: string,
    x: number,
    y: number,
    size: number,
    color = white,
  ) {
    c.font = size + 'px "Jersey 10",monospace';
    c.textAlign = "center";
    c.lineWidth = 5;
    c.strokeStyle = "#231324";
    c.strokeText(message, x, y);
    c.fillStyle = color;
    c.fillText(message, x, y);
  }
  function draw() {
    const { scene, camera, actor, customers, cup, foam, cream, jet } = set;
    const p = clamp((intro - 1.6) / 1.55);
    const slide = reduced.matches ? +(p >= 0.5) : p * p * (3 - 2 * p);
    camera.position.set(
      0.49 * (1 - slide),
      4.13 - 2.76 * slide,
      3.54 + 1.93 * slide,
    );
    camera.lookAt(camera.position.x, camera.position.y, 0);
    actor.rotation.y = -0.24 - 0.13 * Math.sin(Math.PI * p);
    actor.position.y =
      0.66 +
      (reduced.matches ? 0 : 0.025 * game.flow * Math.sin(game.time * 19));
    const reaction = reduced.matches
      ? 0
      : Math.sin((game.reaction * Math.PI) / 1.05);
    // Keep the Classic portrait until the last part of the pour. The same
    // expression frames as the farm cutscene signal surprise, then anger.
    const distance = game.target - game.amount;
    const tension = clamp(1 - distance / Math.min(0.22, game.target * 0.4));
    const over = distance < -0.08;
    const angry = over || (!!game.reaction && !game.earned);
    const expression = angry
      ? 32 + Math.min(44, Math.abs(distance) * 120)
      : game.reaction
        ? -1
        : tension > 0
          ? tension * 20
          : -1;
    customers.forEach(({ head, customerPose }, i) => {
      head.visible = game.orders % 3 === i;
      if (!head.visible) return;
      customerPose(expression, reduced.matches);
      head.position.set(
        -1.47,
        1.43 + 0.17 * reaction * (game.earned ? 1 : -1),
        -0.28,
      );
      head.rotation.set(
        0.06 + 0.16 * reaction,
        0.42 - 0.36 * Math.max(reaction, clamp((expression + 1) / 7)),
        game.earned ? 0.15 * reaction : -0.23 * reaction,
      );
    });
    const level = 1.42 * game.amount;
    cream.visible = foam.visible = level > 0;
    cream.scale.y = Math.max(0.001, level);
    foam.position.y = 0.21 + level;
    jet.visible = game.flow > 0;
    const width = 0.028 + 0.069 * game.flow;
    jet.scale.set(width, 2.6 - (cup.position.y + 0.21 + level), width);
    render.render(scene, camera);
    c.imageSmoothingEnabled = false;
    c.drawImage(render.domElement, 0, 0, 800, 450);
    if (intro < 3.15) {
      text("LEVEL 5", 113, 50, 37, gold);
      if (intro > 0.72 && slide < 0.65) {
        c.fillStyle = white;
        c.beginPath();
        c.roundRect(157, 309, 95, 78, 18);
        c.fill();
        c.beginPath();
        c.moveTo(187, 385);
        c.lineTo(201, 412);
        c.lineTo(218, 385);
        c.fill();
        text("!", 204, 370, 69, "#ff6e38");
      }
      text("SPACE / TAP TO SKIP", 400, 433, 24);
    } else if (!game.time) {
      c.fillStyle = "#1d0c20ba";
      c.fillRect(0, 0, 800, 450);
      text("SHIFT OVER", 400, 148, 72, gold);
      text("$" + game.tips + " IN TIPS", 400, 235, 60);
      const count = game.orders + Number(game.reaction > 0);
      text(count + (count === 1 ? " CREAM PIE" : " CREAM PIES"), 400, 298, 34);
    } else {
      text("TIPS   $" + game.tips, 98, 42, 36, gold);
      text(Math.ceil(game.time) + " SEC", 707, 42, 36);
      const good = game.earned > 0;
      text(
        game.reaction ? game.verdict : "CREAM PIE, PLEASE!",
        220,
        80,
        32,
        game.reaction && !good ? "#ff7662" : gold,
      );
      if (game.reaction)
        text("+$" + game.earned, 214, 349, 45, good ? "#91ff93" : white);
      // Project the requested height onto the visible face of the glass.
      const point = new T.Vector3(
        cup.position.x,
        0.52 + 1.42 * game.target,
        0.56,
      ).project(camera);
      const y = 225 * (1 - point.y),
        x = 400 * (1 + point.x);
      c.save();
      c.lineWidth = 7;
      c.strokeStyle = "#251326";
      c.beginPath();
      c.moveTo(x - 91, y);
      c.lineTo(x + 91, y);
      c.stroke();
      c.strokeStyle = gold;
      c.lineWidth = 4;
      c.setLineDash([12, 5]);
      c.stroke();
      c.restore();
      text(Math.round(game.target * 100) + "%", x + 123, y + 9, 27, gold);
      text(
        game.pressing ? "RELEASE TO SERVE" : "HOLD SPACE OR TOUCH TO POUR",
        400,
        432,
        26,
      );
    }
    if (paused) {
      c.fillStyle = "#190c20a8";
      c.fillRect(0, 0, 800, 450);
      text("PAUSED", 400, 244, 65, gold);
    }
  }
  function start() {
    game = new CreamShift();
    music.currentTime = 0;
    playMusic();
    intro = acc = 0;
    paused = false;
    pause.textContent = "PAUSE";
    canvas.focus();
    draw();
  }
  function toggle() {
    if (!game.time) return start();
    paused = !paused;
    if (paused) music.pause();
    else playMusic();
    game.pressing = false;
    sound.stop();
    pause.textContent = paused ? "RESUME" : "PAUSE";
    canvas.focus();
    draw();
  }
  function press() {
    if (paused || !game.time || game.reaction || game.pressing) return;
    if (intro < 3.15) {
      intro = 3.15;
      draw();
      return;
    }
    // A quick tap can start and finish between two simulation ticks.
    game.flow = Math.max(game.flow, 0.32);
    game.idle = 0;
    game.pressing = true;
    if (!muted()) sound.play();
  }
  function release() {
    game.pressing = false;
    sound.stop(true);
  }
  canvas.onpointerdown = (e) => {
    if (e.isPrimary) {
      canvas.setPointerCapture(e.pointerId);
      press();
    }
  };
  canvas.onpointerup = canvas.onpointercancel = (e) => {
    if (e.isPrimary) release();
  };
  dialog.onkeydown = (e) => {
    if (e.code === "Space" && e.target === canvas) {
      e.preventDefault();
      if (!e.repeat) press();
    }
    if (e.code === "KeyP" && !e.repeat) toggle();
  };
  dialog.onkeyup = (e) => {
    if (e.code === "Space") release();
  };
  dialog.onclose = () => {
    sound.stop();
    music.pause();
  };
  pause.onclick = toggle;
  menu.onclick = () => dialog.close();
  window.addEventListener("blur", () => {
    if (dialog.open && !paused && game.time) toggle();
  });
  return {
    open() {
      set ??= counter(...make());
      if (!muted()) sound.prepare();
      dialog.showModal();
      start();
    },
    frame(dt: number) {
      if (!dialog.open) return false;
      if (!paused && game.time) {
        acc += dt;
        while (acc >= 1 / 60) {
          acc -= 1 / 60;
          if (intro < 3.15) intro = Math.min(3.15, intro + 1 / 60);
          else game.step(1 / 60);
        }
        if (game.reaction || !game.time) sound.stop();
        if (!game.time) {
          music.pause();
          pause.textContent = "REPLAY";
        }
        draw();
      }
      return true;
    },
  };
}
