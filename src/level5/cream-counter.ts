import { finishRun } from "./level5-records";
import { CreamShift, serviceTime } from "./cream-shift";
import { glassForOrder, section } from "./cream-glass";
import { cueTrack } from "./television";
import { counterAudio } from "./counter-audio";
import * as T from "three";
import { group, box, cyl, ring, orb, bake } from "../render/shapes";
import { pourAudio } from "./pour-audio";

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const introDuration = 3.15;
const cues = { lift: 0.43, gulp: 0.86, steps: 1.12, slide: 1.7 };
const ease = (t: number) => T.MathUtils.smoothstep(t, 0, 1);

// Update the same vertex buffer as the level rises. Each horizontal ring
// samples the glass at its actual height, so the filled part never stretches.
function vessel(geometry: T.CylinderGeometry) {
  const position = geometry.getAttribute("position") as T.BufferAttribute;
  const unit = position.clone();
  position.setUsage(T.DynamicDrawUsage);
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 0.92, 0), 1.25);
  return (profile: number, level: number, inset: number) => {
    let row = -1,
      radius = 0,
      center = 0;
    for (let i = 0; i < position.count; i++) {
      const h = (unit.getY(i) + 0.5) * level;
      if (row !== h) {
        row = h;
        ({ radius, center } = section(profile, h));
        radius -= inset;
      }
      position.setXYZ(
        i,
        center + unit.getX(i) * radius,
        0.21 + h * 1.42,
        unit.getZ(i) * radius,
      );
    }
    position.needsUpdate = true;
  };
}

export type Customers = ReturnType<
  typeof import("../farm/view").classicCustomers
>;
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
  bake(desk);
  const guest = group(scene);
  const torso = group(guest);
  orb(torso, 0xd78e78, -1.47, 0.26, -0.46, 0.95, 0.89, 0.73);
  orb(torso, 0xb02f38, -1.47, 0.42, 0.13, 0.69, 0.38, 0.28);
  bake(torso);
  const hands = [-2.29, -0.65].map((x) => {
    const hand = group(guest, x, 0.42, 1.09);
    orb(hand, 0xd78e78, 0, 0, 0, 0.29, 0.17, 0.22);
    for (const offset of [-0.09, 0.09])
      orb(hand, 0x4f2b2c, offset, -0.04, 0.15, 0.095, 0.09, 0.13);
    bake(hand);
    const arm = group(guest, x, 0.39, -0.28);
    orb(arm, 0xd78e78, 0, 0, 0.5, 0.206, 0.17, 0.62);
    bake(arm);
    return { hand, arm, x };
  });
  for (const { head } of customers) {
    guest.add(head);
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
  const lip = group(cup, 0, 1.65);
  ring(lip, 0xffffff, 0, 0, 0, 0.59, 0.028).rotation.x = Math.PI / 2;
  ring(lip, 0xa9b8cb, 0, -0.045, 0, 0.59, 0.012).rotation.x = Math.PI / 2;
  const lipPaint = new T.MeshBasicMaterial({ vertexColors: true });
  bake(lip, lipPaint);
  bake(shell);
  const glass = new T.Mesh(
    new T.CylinderGeometry(1, 1, 1, 24, 40, true),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.18,
      color: 0x9beaff,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  const cream = new T.Mesh(
    new T.CylinderGeometry(1, 1, 1, 24, 40),
    new T.MeshStandardMaterial({
      color: 0xfff9df,
      flatShading: true,
      roughness: 0.65,
    }),
  );
  cup.add(glass, cream);
  const shapeGlass = vessel(glass.geometry);
  const shapeCream = vessel(cream.geometry);
  // Thin highlights follow the curve, including bends behind the cream.
  const sides = [
    { angle: -1.35, width: 0.033, low: 0, high: 1 },
    { angle: 1.55, width: 0.029, low: 0, high: 1 },
    { angle: -0.81, width: 0.034, low: 0.69, high: 0.94 },
    { angle: -0.81, width: 0.022, low: 0.6, high: 0.65 },
    { angle: 0.9, width: 0.021, low: 0.13, high: 0.45 },
  ].map((spec) => {
    const edge = new T.Mesh(
      new T.PlaneGeometry(1, 1, 1, 40),
      new T.MeshBasicMaterial({ side: T.DoubleSide }),
    );
    cup.add(edge);
    return { ...spec, edge };
  });
  const tints = [0x93dfff, 0x68f9db, 0xffa5dd, 0xb7a6ff, 0xffb98a, 0x76ceff];
  let lastGlass = -1,
    lastLevel = -1;
  function fill(profile: number, level: number) {
    if (profile === lastGlass && level === lastLevel) return;
    if (profile !== lastGlass) {
      shapeGlass(profile, 1, 0);
      const tint = tints[profile % tints.length];
      glass.material.color.setHex(tint);
      lipPaint.color.setHex(tint);
      for (const { angle, width, low, high, edge } of sides) {
        edge.material.color
          .setHex(tint)
          .lerp(new T.Color(0xffffff), low ? 0.73 : 0.33);
        const position = edge.geometry.attributes.position;
        for (let i = 0; i < position.count; i++) {
          const t = 1 - Math.floor(i / 2) / 40;
          const h = low + (high - low) * t;
          const { radius, center } = section(profile, h);
          position.setXYZ(
            i,
            center +
              Math.sin(angle) * radius +
              ((i % 2) - 0.5) * width * (low ? Math.sin(Math.PI * t) : 1),
            0.21 + 1.42 * h,
            Math.cos(angle) * radius + 0.012,
          );
        }
        position.needsUpdate = true;
      }
    }
    cream.visible = foam.visible = level > 0;
    if (level > 0) {
      shapeCream(profile, level, 0.025);
      const { center, radius } = section(profile, level);
      foam.position.set(center, 0.21 + 1.42 * level, 0);
      foam.scale.x = foam.scale.z = (radius - 0.02) / 0.57;
    }
    lastGlass = profile;
    lastLevel = level;
  }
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
  return {
    scene,
    camera,
    actor,
    customers,
    cup,
    fill,
    jet,
    guest,
    hands,
  };
}

export function setupCounter(
  render: T.WebGLRenderer,
  muted: () => boolean,
  make: () => Parameters<typeof counter>,
) {
  const dialog = document.querySelector<HTMLDialogElement>("#cream-counter")!;
  const canvas = dialog.querySelector("canvas")!,
    c = canvas.getContext("2d")!;
  const pause = dialog.querySelector("button")!;
  const sound = pourAudio();
  const fx = counterAudio();
  function audioStep(previous: number) {
    if (muted()) return;
    const age = serviceTime - game.reaction;
    if (!previous && game.reaction) {
      fx.play(
        game.earned === 10 ? "perfect" : game.earned ? "tip" : "miss",
        0.52,
        -0.24,
      );
    } else if (previous) {
      for (const name of ["lift", "gulp", "steps", "slide"] as const) {
        if (serviceTime - previous < cues[name] && age >= cues[name]) {
          const pan = { lift: 0.12, gulp: -0.32, steps: -0.65, slide: 0.42 };
          fx.play(
            name,
            name === "slide" ? 0.48 : 0.35,
            pan[name],
            name === "slide" ? 1 : [1, 1.1, 0.92][game.orders % 3],
          );
        }
      }
    }
  }
  const music = new Audio();
  music.preload = "none";
  music.loop = true;
  music.volume = 0.31;
  music.src = new URL("../assets/counter-music.wav", import.meta.url).href;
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
    record: ReturnType<typeof finishRun>,
    intro = 0,
    waiting = true,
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
  function perfect(age: number) {
    const t = clamp(age / 0.85);
    if (t >= 1) return;
    c.save();
    c.globalAlpha = clamp((1 - t) * 3);
    const x = 570,
      y = 207;
    if (!reduced.matches) {
      const glow = c.createRadialGradient(x, y, 0, x, y, 180);
      glow.addColorStop(0, "#fff8b6a0");
      glow.addColorStop(1, "#ffb90000");
      c.fillStyle = glow;
      c.fillRect(x - 180, y - 180, 360, 360);
      for (let i = 0; i < 24; i++) {
        const a = i * 2.4,
          d = 67 + ((i % 5) * 21 + 80) * (1 - (1 - t) ** 3);
        c.save();
        c.translate(x + Math.cos(a) * d, y + Math.sin(a) * d + 100 * t * t);
        c.rotate(a + t * 4);
        c.beginPath();
        for (let j = 0; j < 10; j++) {
          const r = (j % 2 ? 4 : 10) * (1.3 - 0.6 * t);
          c.lineTo(
            Math.cos((j * Math.PI) / 5) * r,
            Math.sin((j * Math.PI) / 5) * r,
          );
        }
        c.closePath();
        c.fillStyle = i % 3 ? "#ffd041" : "#fff7bc";
        c.fill();
        c.lineWidth = 1.5;
        c.strokeStyle = "#ac4a04";
        c.stroke();
        c.restore();
      }
    }
    text(
      "PERFECT!",
      400,
      113,
      reduced.matches ? 58 : 58 + 10 * Math.sin(t * Math.PI),
      gold,
    );
    text("+$10", 400, 156, 42);
    c.restore();
  }
  function draw() {
    const { scene, camera, actor, customers, cup, fill, jet } = set;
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
    const age = game.reaction ? serviceTime - game.reaction : 0;
    const reaction = reduced.matches
      ? 0
      : Math.sin(Math.PI * clamp(age / 0.76));
    const lift = ease((age - cues.lift) / 0.44);
    const sip = ease((age - cues.gulp) / 0.26);
    const exit = ease((age - cues.steps) / 0.57);
    const arriving = age >= cues.slide;
    const slideIn = arriving
      ? 1 - ease((age - cues.slide) / 0.43)
      : 1 - ease((intro - 2.7) / 0.45);
    const moving = !reduced.matches;
    const carry = arriving || !moving ? 0 : lift;
    const bounce = moving ? 0.055 * Math.sin(exit * 6 * Math.PI) : 0;
    set.guest.position.set(
      moving ? (arriving ? -3.8 * slideIn : -3.8 * exit) : 0,
      bounce,
      0,
    );
    const grip = carry * (1 - exit * 0.07);
    for (const { hand, arm, x } of set.hands) {
      hand.position.set(
        x + (x < -1 ? 0.17 : -0.17) * grip,
        0.42 + 0.45 * grip,
        1.09 + 0.18 * grip,
      );
      const reach = hand.position.clone().sub(arm.position);
      arm.scale.z = reach.length();
      arm.lookAt(hand.getWorldPosition(new T.Vector3()));
    }
    cup.position.set(
      1.34 -
        2.79 * carry +
        (moving ? 3.8 * (slideIn - (arriving ? 0 : exit)) : 0),
      0.31 + 0.09 * carry + bounce,
      1.22 * carry,
    );
    cup.rotation.x = moving && !arriving ? -0.26 * sip : 0;
    // Keep the Classic portrait until the last part of the pour. The same
    // expression frames as the farm cutscene signal surprise, then anger.
    const distance = game.target - game.amount;
    const tension = clamp(1 - distance / Math.min(0.22, game.target * 0.4));
    const over = distance < -0.08;
    const angry = over || (!!game.reaction && !game.earned);
    const expression = arriving
      ? -1
      : angry
        ? 32 + Math.min(44, Math.abs(distance) * 120)
        : game.reaction
          ? -1
          : tension > 0
            ? tension * 20
            : -1;
    customers.forEach(({ head, customerPose }, i) => {
      head.visible = (game.orders + Number(arriving)) % 3 === i;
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
    const level = arriving ? 0 : game.amount * (1 - 0.53 * sip);
    fill(glassForOrder(game.orders + Number(arriving)), level);
    jet.visible = game.flow > 0;
    const width = 0.028 + 0.069 * game.flow;
    jet.scale.set(width, 2.6 - (cup.position.y + 0.21 + 1.42 * level), width);
    render.render(scene, camera);
    c.imageSmoothingEnabled = false;
    c.drawImage(render.domElement, 0, 0, 800, 450);
    if (intro < introDuration) {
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
    } else if (!game.time) {
      c.fillStyle = "#1d0c20ba";
      c.fillRect(0, 0, 800, 450);
      text("SHIFT OVER", 400, 108, 68, gold);
      text("$" + game.tips + " IN TIPS", 400, 192, 65);
      const count = game.orders + Number(game.reaction > 0);
      text(count + (count === 1 ? " CREAM PIE" : " CREAM PIES"), 400, 237, 34);
      text("BEST   $" + record.best, 400, 313, 44, gold);
      if (record.improved) text("NEW RECORD!", 400, 365, 46, "#91ffce");
    } else {
      text("TIPS   $" + game.tips, 98, 42, 36, gold);
      text(Math.ceil(game.time) + " SEC", 707, 42, 36);
      if (game.reaction) {
        if (game.earned === 10 && age < 0.85) perfect(age);
        else if (age < 1.6) {
          text(game.verdict, 220, 80, 32, game.earned ? gold : "#ff7662");
          if (game.earned) text("+$" + game.earned, 214, 349, 45, "#91ff93");
        }
        text(arriving ? "NEXT ORDER" : "ORDER SERVED", 400, 432, 26);
      } else {
        text("CREAM PIE, PLEASE!", 220, 80, 32, gold);
        // Project the requested height onto the visible face of the glass.
        const { center, radius } = section(game.glass, game.target);
        const point = new T.Vector3(
          cup.position.x + center,
          0.52 + 1.42 * game.target,
          radius - 0.025,
        ).project(camera);
        const y = 225 * (1 - point.y),
          x = 400 * (1 + point.x);
        c.save();
        c.lineWidth = 7;
        c.strokeStyle = "#251326";
        c.beginPath();
        const half = radius * 129 + 13;
        c.moveTo(x - half, y);
        c.lineTo(x + half, y);
        c.stroke();
        c.strokeStyle = gold;
        c.lineWidth = 4;
        c.setLineDash([12, 5]);
        c.stroke();
        c.restore();
        text(
          Math.round(game.target * 100) + "%",
          Math.min(756, x + half + 32),
          y + 9,
          27,
          gold,
        );
        if (waiting) text("HOLD SPACE OR TOUCH TO POUR", 400, 432, 26);
      }
    }
    if (paused) {
      c.fillStyle = "#190c20a8";
      c.fillRect(0, 0, 800, 450);
      text("PAUSED", 400, 244, 65, gold);
    }
  }
  function start() {
    fx.stop();
    game = new CreamShift();
    music.currentTime = 0;
    playMusic();
    intro = acc = 0;
    waiting = true;
    paused = false;
    pause.textContent = "PAUSE";
    canvas.focus();
    draw();
  }
  function toggle() {
    if (!game.time) return start();
    paused = !paused;
    if (paused) {
      fx.stop();
      music.pause();
    } else playMusic();
    game.pressing = false;
    sound.stop();
    pause.textContent = paused ? "RESUME" : "PAUSE";
    canvas.focus();
    draw();
  }
  function press() {
    if (paused || !game.time || game.reaction || game.pressing) return;
    if (intro < introDuration) return;
    waiting = false;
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
    fx.stop();
    music.pause();
  };
  pause.onclick = toggle;
  window.addEventListener("blur", () => {
    if (dialog.open && !paused && game.time) toggle();
  });
  return {
    prepare() {
      if (!muted()) {
        fx.prepare(sound.prepare());
        cueTrack(music);
      }
      return {
        warm() {
          if (set) return;
          set = counter(...make());
          void render.compileAsync(set.scene, set.camera);
        },
        open() {
          set ??= counter(...make());
          dialog.showModal();
          start();
        },
      };
    },
    frame(dt: number) {
      if (!dialog.open) return false;
      if (!paused && game.time && (intro < introDuration || !waiting)) {
        acc += dt;
        while (acc >= 1 / 60) {
          acc -= 1 / 60;
          if (intro < introDuration) {
            intro = Math.min(introDuration, intro + 1 / 60);
            if (intro >= 2.7 && intro < 2.7 + 1 / 60 && !muted())
              fx.play("slide", 0.48, 0.42);
          } else if (!waiting) {
            const previous = game.reaction;
            game.step();
            audioStep(previous);
          }
        }
        if (game.reaction || !game.time) sound.stop();
        if (!game.time) {
          record = finishRun("cream-counter", game.tips);
          fx.stop();
          music.pause();
          pause.textContent = "REPLAY";
        }
        draw();
      }
      return true;
    },
  };
}
