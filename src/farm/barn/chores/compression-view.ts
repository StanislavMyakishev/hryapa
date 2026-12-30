import * as T from "three";
import { appleHand } from "../../../player/classic-hands";
import { bake, box, group, ring, shape } from "../../../render/shapes";
import { brass, bright, disc, iron, ink, steel } from "./engine-model";
import type { Repair } from "./repair";

const dialAngle = (psi: number) => Math.PI * (1.25 - (1.5 * psi) / 200);

function dial() {
  const face = document.createElement("canvas");
  face.width = face.height = 512;
  const c = face.getContext("2d")!;
  c.translate(256, 256);
  c.fillStyle = "#fff4d5";
  c.fillRect(-256, -256, 512, 512);
  c.strokeStyle = c.fillStyle = "#242328";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "bold 38px sans-serif";
  for (let psi = 0; psi <= 200; psi += 5) {
    const a = -dialAngle(psi);
    const x = Math.cos(a),
      y = Math.sin(a);
    const major = psi % 25 === 0;
    c.lineWidth = major ? 7 : 3;
    c.beginPath();
    c.moveTo(235 * x, 235 * y);
    c.lineTo((major ? 199 : 215) * x, (major ? 199 : 215) * y);
    c.stroke();
    if (major) c.fillText(String(psi), 152 * x, 152 * y);
  }
  c.font = "bold 28px sans-serif";
  c.fillText("PSI", 0, 68);
  c.font = "bold 21px sans-serif";
  c.fillStyle = "#9f3526";
  c.fillText("COMPRESSION", 0, 167);
  const texture = new T.CanvasTexture(face);
  texture.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(
    new T.CircleGeometry(0.142, 64),
    new T.MeshBasicMaterial({ map: texture }),
  );
}

export function compressionView(parent: T.Group) {
  const root = group(parent, 0.227, 1.121, 0.302);
  root.rotation.y = Math.PI / 2;
  const hose = group(root);
  disc(hose, iron, 0, 0, 0.037, 0.042, 0.082, true);
  disc(hose, brass, 0, 0, 0.09, 0.032, 0.086, true);
  const path = new T.CatmullRomCurve3([
    new T.Vector3(0, 0, 0.1),
    new T.Vector3(0, -0.062, 0.235),
    new T.Vector3(0.105, -0.264, 0.311),
    new T.Vector3(0.31, -0.337, 0.406),
    new T.Vector3(0.388, -0.196, 0.464),
  ]);
  shape(
    hose,
    new T.TubeGeometry(path, 27, 0.018, 8, false),
    ink,
    0,
    0,
    0,
    1,
    1,
    1,
  );
  bake(hose);
  const gauge = group(root, 0.388, 0.068, 0.464);
  const shell = group(gauge);
  box(shell, brass, 0, -0.199, 0, 0.055, 0.133, 0.061);
  box(shell, steel, 0, -0.247, 0, 0.064, 0.039, 0.068);
  disc(shell, ink, 0, 0, 0, 0.173, 0.057);
  for (let i = 0; i < 32; i++) {
    const a = (Math.PI * i) / 16;
    box(
      shell,
      iron,
      0.172 * Math.cos(a),
      0.172 * Math.sin(a),
      0,
      0.016,
      0.021,
      0.06,
    ).rotation.z = a;
  }
  ring(shell, bright, 0, 0, 0.034, 0.147, 0.009);
  const face = dial();
  face.position.z = 0.036;
  gauge.add(face);
  const needle = group(gauge, 0, 0, 0.043);
  box(needle, 0x961b0e, 0.047, 0, 0, 0.166, 0.008, 0.005);
  disc(shell, ink, 0, 0, 0.048, 0.016, 0.009);
  disc(shell, brass, 0, 0, 0.054, 0.008, 0.004);
  bake(shell);
  bake(needle);
  const grip = group(gauge, 0.011, -0.236, 0.048);
  grip.scale.set(-1.12, 1.12, 1.12);
  grip.rotation.set(0.24, 0.59, 0.52, "YXZ");
  const hand = appleHand(grip);
  return (b: Repair, active: boolean, reduced: boolean) => {
    root.visible = active && (b.testing || (b.done && b.power < 0.45));
    if (!root.visible) return;
    const pulse =
      reduced || b.grabbed < 0 ? 0 : Math.sin(b.progress * 12 * Math.PI);
    const psi = b.done ? 148 : b.gauge;
    needle.rotation.z = dialAngle(psi);
    gauge.rotation.z = 0.013 * pulse;
    gauge.position.y = 0.068 + 0.003 * pulse;
    hand.pose(100, 0.14 - 0.052 * pulse);
  };
}
