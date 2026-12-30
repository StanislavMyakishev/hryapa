import * as T from "three";
import { noon } from "./duel";
import { barn, world } from "../yard";
import { bake, box, cyl, group, ring } from "../../render/shapes";

const { smoothstep, lerp } = T.MathUtils;
const tau = 2 * Math.PI;
const gold = 0xe6a13f,
  black = 0x251810,
  red = 0x9f100b;

function enamel() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 768;
  const c = canvas.getContext("2d")!;
  c.translate(384, 384);
  const dial = c.createRadialGradient(-100, -130, 15, 0, 0, 396);
  dial.addColorStop(0, "#fff9dd");
  dial.addColorStop(0.85, "#edd3a0");
  dial.addColorStop(1, "#b07b42");
  c.fillStyle = dial;
  c.fillRect(-384, -384, 768, 768);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.strokeStyle = "#784820";
  c.lineWidth = 4;
  for (const r of [363, 331, 217, 208]) {
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.stroke();
  }
  for (let i = 0; i < 60; i++) {
    c.save();
    c.rotate((i * tau) / 60);
    c.fillStyle = "#362217";
    if (i % 5 === 0) c.fillRect(-6, -362, 12, 34);
    else c.fillRect(-2, -357, 4, 17);
    c.restore();
  }
  for (let i = 1; i <= 12; i++) {
    const a = (i * tau) / 12;
    c.font = "bold 91px Georgia, serif";
    c.fillStyle = i === 12 ? "#a61912" : "#281709";
    c.fillText(String(i), Math.sin(a) * 272, -Math.cos(a) * 272 + 3);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

// Centre the dial over the louvres on the actual front gable.
export function barnClock(stage: T.Group) {
  const at = world(0, barn.h + 0.5);
  const clock = group(stage, at.x, 7.99, at.z - stage.position.z);
  clock.name = "High noon";
  clock.rotation.y = barn.yaw;
  const casework = group(clock);
  cyl(casework, black, 0, 0, 0, 1.52, 0.23).rotation.x = Math.PI / 2;
  ring(casework, gold, 0, 0, 0.135, 1.408, 0.087);
  ring(casework, black, 0, 0, 0.183, 1.327, 0.027);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * tau) / 12;
    cyl(
      casework,
      0x87512a,
      1.414 * Math.sin(a),
      1.414 * Math.cos(a),
      0.219,
      0.032,
      0.024,
    ).rotation.x = Math.PI / 2;
  }
  bake(casework);
  const dial = new T.Mesh(
    new T.CircleGeometry(1.34, 72),
    new T.MeshBasicMaterial({ map: enamel() }),
  );
  dial.position.z = 0.15;
  clock.add(dial);
  function hand(
    name: string,
    length: number,
    width: number,
    color: number,
    z: number,
  ) {
    const arm = group(clock, 0, 0, z);
    arm.name = name;
    box(arm, color, 0, (length - 0.22) / 2, 0, width, length + 0.22, 0.021);
    box(
      arm,
      color,
      0,
      length - 0.11,
      0,
      width * 1.14,
      width * 1.14,
      0.026,
    ).rotation.z = Math.PI / 4;
    bake(arm);
    return arm;
  }
  const hour = hand("Hour", 0.68, 0.112, black, 0.2);
  const minute = hand("Minute", 1.01, 0.058, black, 0.236);
  const second = hand("Second", 1.24, 0.025, red, 0.27);
  const pin = group(clock);
  cyl(pin, gold, 0, 0, 0.284, 0.088, 0.049).rotation.x = Math.PI / 2;
  bake(pin);
  function pose(t: number) {
    const left = Math.max(0, noon - t);
    // Each detent takes 95 ms. The final one also trips the minute hand.
    const ticks = Math.floor(left) + smoothstep(left % 1, 0, 0.095);
    second.rotation.z = (ticks * tau) / 60;
    minute.rotation.z = (smoothstep(left, 0, 0.095) * tau) / 60;
    hour.rotation.z = minute.rotation.z / 12;
  }
  function shot(cam: T.PerspectiveCamera, t: number) {
    const zoom = smoothstep(t, noon - 1.97, noon - 0.38);
    const eye = world(lerp(-1.36, 0, zoom), barn.h + lerp(11.9, 5.97, zoom));
    cam.position.set(eye.x, lerp(4.01, 7.96, zoom), eye.z);
    cam.fov = lerp(43, 38, zoom);
    cam.lookAt(at.x, lerp(9.14, 7.99, zoom), at.z);
  }
  return { pose, shot };
}
