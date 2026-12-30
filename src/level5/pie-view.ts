import * as T from "three";
import { group, bake, orb, box, cyl, ring } from "../render/shapes";
import { colors, laneX, pieRadius, chart, durations, speed } from "./pie-chart";

export function pieView() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 16 / 9, 0.05, 60);
  scene.background = new T.Color(0x48272a);
  scene.fog = new T.FogExp2(0x60332b, 0.043);
  camera.position.set(0, 6.7, 10.6);
  camera.lookAt(0, 0.99, 1.6);
  scene.add(new T.HemisphereLight(0xffefe3, 0x987373, 1.7));
  const sun = new T.DirectionalLight(0xffebce, 2.2);
  sun.position.set(-4, 8, 5);
  scene.add(sun);
  const rim = new T.DirectionalLight(0xffb875, 2);
  rim.position.set(4, 4, -5);
  scene.add(rim);
  const steel = 0x51606b,
    dark = 0x24212a,
    gold = 0xffb724,
    red = 0xa83422,
    white = 0xfff6dc;
  const hall = group(scene);
  box(hall, 0x674331, 0, -1, 0, 30, 0.4, 30);
  for (let i = -16; i <= 16; i++) {
    box(hall, i % 2 ? 0x893828 : 0x9e4735, i * 0.62, 3, -6, 0.6, 10, 0.3);
    box(hall, 0x442d28, i * 0.62, 2, -5.8, 0.045, 10, 0.12);
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const x = s * (4.4 + j * 1.1);
      cyl(hall, j % 2 ? steel : red, x, 2, -3.6, 0.41, 8);
      for (let k = 0; k < 6; k++) cyl(hall, dark, x, k * 1.4, -3.6, 0.45, 0.12);
    }
    for (let j = 0; j < 8; j++) {
      const z = j * 1.25 - 5;
      box(hall, steel, s * 4.1, 0.02, z, 0.1, 1.8, 0.1);
      box(hall, 0x845131, s * 5.2, -0.25, z, 1.1, 1.1, 1.15);
      box(hall, 0xb87c41, s * 5.2, -0.25, z + 0.58, 1.2, 0.15, 0.1).rotation.z =
        0.76;
    }
    box(hall, gold, s * 4.1, 0.93, 0, 0.12, 0.12, 15);
    box(hall, gold, s * 4.1, 0.42, 0, 0.09, 0.09, 15);
    box(hall, 0x39211e, s * 1.9, 2.5, -5.5, 0.25, 7, 0.25);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++)
        box(
          hall,
          0xffcb82,
          s * (0.42 + 0.5 * i),
          1.6 + j * 0.65,
          -5.7,
          0.45,
          0.59,
          0.1,
        );
  }
  box(hall, steel, 0, 4.55, -0.56, 16, 0.22, 0.35);
  box(hall, gold, 0, 4.56, -0.37, 16, 0.07, 0.03);
  const tread = group(scene);
  for (let i = 0; i < 4; i++) {
    const x = laneX(i);
    box(hall, dark, x, -0.23, 0, 1.75, 0.4, 15);
    for (const s of [-1, 1])
      box(hall, colors[i], x + s * 0.82, 0.03, 0, 0.07, 0.1, 15);
    for (let j = -16; j <= 16; j++)
      box(tread, 0x44404a, x, 0, j * 0.45, 1.55, 0.06, 0.41);
    box(hall, colors[i], x, 0.06, 0, 1.55, 0.04, 0.16);
    ring(hall, colors[i], x, 0.075, 0, 0.68, 0.047).rotation.x = Math.PI / 2;
  }
  bake(hall);
  bake(tread);
  const carriage = group(scene),
    body = group(carriage);
  box(carriage, steel, 0, 3.32, -0.54, 0.18, 2.45, 0.18);
  box(carriage, red, 0, 4.48, -0.5, 0.9, 0.42, 0.55);
  box(carriage, steel, 0, 2, -0.4, 2.05, 0.14, 0.4);
  for (const s of [-1, 1])
    box(carriage, steel, s * 0.96, 3.2, -0.45, 0.08, 2.45, 0.09);
  box(carriage, dark, 0, 2.05, -0.36, 1.32, 0.2, 0.56);
  bake(carriage);
  carriage.add(body);
  const pink = 0xb32885,
    skin = 0xe99567;
  orb(body, pink, 0, 2.77, -0.06, 0.61, 0.8, 0.42);
  orb(body, white, 0, 2.83, 0.21, 0.33, 0.62, 0.22);
  for (let j = 0; j < 3; j++) orb(body, gold, 0, 2.56 + j * 0.19, 0.431, 0.046);
  for (const s of [-1, 1]) {
    orb(body, skin, s * 0.21, 2.04, 0.03, 0.26, 0.23, 0.26);
    orb(body, 0x67276b, s * 0.51, 2.13, 0.37, 0.31, 0.29, 0.61).rotation.y =
      s * 0.44;
    orb(body, 0x56215f, s * 0.78, 1.72, 0.8, 0.21, 0.54, 0.24).rotation.z =
      s * 0.16;
    orb(body, gold, s * 0.84, 1.33, 0.94, 0.24, 0.21, 0.39);
    box(body, dark, s * 0.84, 1.2, 0.95, 0.46, 0.1, 0.64);
    orb(body, pink, s * 0.63, 2.75, 0.1, 0.2, 0.49, 0.21).rotation.z = s * 0.4;
    orb(body, pink, s * 0.75, 2.47, 0.37, 0.19, 0.19, 0.43);
    orb(body, skin, s * 0.76, 2.42, 0.74, 0.19, 0.19, 0.21);
    for (let j = 0; j < 4; j++)
      orb(body, gold, s * (0.49 + j * 0.065), 3.12 - j * 0.14, 0.25, 0.041);
  }
  orb(body, skin, 0, 3.61, 0.12, 0.49, 0.55, 0.44);
  orb(body, skin, 0, 3.52, 0.55, 0.12, 0.13, 0.14);
  orb(body, 0x582330, 0, 3.33, 0.498, 0.14, 0.07, 0.05);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const angle = (i * Math.PI * 2) / 5;
      box(
        body,
        0xffce33,
        s * 0.224 + Math.sin(angle) * 0.223,
        3.72 + Math.cos(angle) * 0.223,
        0.57,
        0.105,
        0.17,
        0.054,
      ).rotation.z = Math.PI / 4 - angle;
      orb(
        body,
        i % 2 ? white : 0xff9fef,
        s * (0.42 + 0.084 * i),
        3.12 + 0.056 * i,
        0.08,
        0.146,
        0.15,
        0.13,
      );
    }
    box(body, gold, s * 0.245, 2.9, 0.406, 0.115, 0.77, 0.07).rotation.z =
      -s * 0.48;
    for (let i = 0; i < 6; i++)
      orb(body, white, s * (0.106 + i * 0.056), 2.63 + i * 0.103, 0.45, 0.032);
    orb(body, skin, s * 0.48, 3.6, 0.1, 0.1, 0.16, 0.12);
    orb(body, dark, s * 0.224, 3.72, 0.535, 0.213, 0.19, 0.09);
    ring(body, gold, s * 0.224, 3.72, 0.575, 0.2, 0.039);
    box(
      body,
      white,
      s * 0.224 - 0.056,
      3.78,
      0.626,
      0.09,
      0.04,
      0.02,
    ).rotation.z = 0.61;
    orb(body, gold, s * 0.5, 3.43, 0.16, 0.063);
  }
  box(body, gold, 0, 3.75, 0.56, 0.14, 0.05, 0.04);
  for (let j = -3; j <= 3; j++)
    orb(body, 0x14777a, j * 0.137, 4.09 - j * j * 0.024, 0.12, 0.21, 0.23, 0.4);
  orb(body, 0x23adaa, -0.13, 4.17, 0.23, 0.41, 0.19, 0.32).rotation.z = 0.25;
  bake(body);
  const stream = group(carriage);
  cyl(stream, white, 0, 1.11, 0, 0.09, 1.6);
  for (let j = 0; j < 6; j++)
    orb(
      stream,
      white,
      Math.cos(j * 2) * 0.21,
      0.36 + (j % 3) * 0.045,
      Math.sin(j * 2) * 0.2,
      0.07,
    );
  bake(stream);
  stream.name = "rhythm-stream";
  const crust = group(scene);
  cyl(crust, 0x241a1c, 0, 0.05, 0, 0.73, 0.02);
  cyl(crust, 0xb4592e, 0, 0.16, 0, pieRadius, 0.2);
  cyl(crust, 0xe29d57, 0, 0.26, 0, 0.6, 0.03);
  ring(crust, 0xcc7138, 0, 0.28, 0, 0.616, 0.086).rotation.x = Math.PI / 2;
  for (let j = 0; j < 28; j++)
    orb(
      crust,
      0xe2954e,
      0.62 * Math.cos((j * Math.PI) / 14),
      0.32,
      0.62 * Math.sin((j * Math.PI) / 14),
      0.08,
      0.055,
      0.083,
    );
  bake(crust);
  const cream = group(scene);
  orb(cream, white, 0, 0.294, 0, 0.59, 0.066, 0.59);
  bake(cream);
  const pies = chart.map((lane, i) => {
    const root = group(scene, laneX(lane), 0, 0);
    const length = durations[i] * speed;
    if (length) {
      const pan = group(root);
      const mid = length / 2;
      for (const end of [0, length]) {
        cyl(pan, 0xb4592e, 0, 0.16, end, pieRadius, 0.2);
        cyl(pan, 0xe29d57, 0, 0.26, end, 0.6, 0.03);
        for (let j = 0; j <= 12; j++) {
          const a = (j * Math.PI) / 12;
          orb(
            pan,
            0xe2954e,
            0.616 * Math.cos(a),
            0.31,
            end + (end ? 1 : -1) * 0.616 * Math.sin(a),
            0.095,
            0.075,
            0.097,
          );
        }
      }
      box(pan, 0xb4592e, 0, 0.16, mid, 1.34, 0.2, length);
      box(pan, 0xe29d57, 0, 0.26, mid, 1.2, 0.03, length);
      for (const side of [-1, 1]) {
        box(pan, 0xcc7138, side * 0.616, 0.29, mid, 0.16, 0.13, length);
        for (let j = 0.14; j < length; j += 0.175)
          orb(pan, 0xf2a958, side * 0.616, 0.32, j, 0.087, 0.065, 0.102);
      }
      for (let j = 0.56; j < length - 0.25; j += 0.48)
        box(pan, colors[lane], 0, 0.284, j, 0.17, 0.01, 0.17).rotation.y =
          Math.PI / 4;
      for (const z of [0, length])
        ring(pan, colors[lane], 0, 0.29, z, 0.36, 0.038).rotation.x =
          Math.PI / 2;
      bake(pan);
    } else root.add(i ? crust.clone() : crust);
    const filling = i ? cream.clone() : cream;
    root.add(filling);
    let ribbon;
    if (length) {
      ribbon = group(root);
      box(ribbon, white, 0, 0.315, 0, 1.13, 0.086, 1);
      bake(ribbon);
      const cap = cream.clone();
      root.add(cap);
      return { root, filling, ribbon, cap };
    }
    return { root, filling };
  });
  const streaks = Array.from({ length: 48 }, () => {
    const mark = cream.clone();
    scene.add(mark);
    return { mark, start: 0, end: 0, lane: 0 };
  });
  return { hall, scene, camera, carriage, body, tread, pies, stream, streaks };
}
