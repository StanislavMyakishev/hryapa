import * as T from "three";
import { group, bake, box, orb, cyl, tip } from "../shapes";
import { barn, width } from "../yard";
import { grade } from "../retro";

const cream = 0xffefcf,
  coal = 0x150f21,
  jam = 0x94031b,
  flesh = 0xd44141;
const smooth = T.MathUtils.smoothstep;

// Sample in the merged prop's local space. The coarse crumbs and streaks
// remain fixed to the surface as the player moves.
function confectionMaterial() {
  const corruption = { value: 0 };
  const material = grade(
    new T.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.83,
    }),
  );
  const base = material.onBeforeCompile;
  material.onBeforeCompile = (shader, r) => {
    base.call(material, shader, r);
    shader.uniforms.decay = corruption;
    shader.vertexShader =
      "varying vec3 crumb;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ncrumb=position;",
      );
    shader.fragmentShader =
      "varying vec3 crumb;uniform float decay;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
    #include <color_fragment>
    vec3 pixel=floor(crumb*12.);
    float n=fract(dot(fract(pixel*.1031),fract(pixel.zxy*.13787)+31.32));
    float stripe=sin(pixel.x*.41+sin(pixel.z*.14))+sin(pixel.x*.91+pixel.z*.7);
    float stain=step(.16,diffuseColor.g)*smoothstep(.88,1.08,decay*.365+stripe*.34+n*.19+.16*cos(pixel.y*.17));
    diffuseColor.rgb*=.72+floor(n*4.)*.13;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29+.18*n,.004,.012),stain);
    `,
      );
  };
  return { material, corruption };
}

export function confections(parent: T.Group) {
  const { material, corruption } = confectionMaterial();
  const glow = new T.MeshBasicMaterial({ vertexColors: true });
  // Keep the entire figure outside the playable fence.
  const man = group(parent, -width - 5, 0, -22);
  man.name = "Snowman";
  man.rotation.y = 0.72;
  const body = group(man),
    head = group(man, 0, 10, 0);
  const mask = group(head),
    carrot = group(head),
    pig = group(head),
    eyes = group(head);
  pig.name = "Blood pig";
  const drips = group(head, 0, -0.6, 0);
  const snow = 0xecf5ff;
  orb(body, snow, 0, 2.1, 0, 3.8, 3.5, 3.8);
  orb(body, snow, 0, 6.1, 0, 3, 2.85, 3);
  for (const s of [-1, 1]) {
    box(body, 0x401823, s * 4, 7, 0, 0.32, 5, 0.37).rotation.z = -s * 0.94;
    box(body, 0x401823, s * 5.2, 8.35, 0, 0.24, 1.9, 0.26).rotation.z =
      -s * 0.21;
    orb(mask, coal, s * 0.9, 0.4, 2.32, 0.42, 0.49, 0.35);
    orb(eyes, 0xff9d19, s * 0.99, 0.54, 2.77, 0.39, 0.2, 0.15).rotation.z =
      s * 0.48;
    tip(pig, flesh, s * 1.94, 1.53, 0.1, 1.03, 3, 0.75).rotation.z = -s * 0.65;
    tip(pig, cream, s * 1.55, -0.84, 2.23, 0.38, 1.69, 0.34).rotation.z =
      -s * 0.29;
    orb(pig, coal, s * 0.52, -0.35, 3.52, 0.29, 0.48, 0.21);
    for (let i = 0; i < 4; i++) {
      const len = 0.9 + ((i * 7 + s + 2) % 5) * 0.49;
      box(
        drips,
        i % 2 ? jam : 0x5f0012,
        s * (0.42 + 0.32 * i),
        -len / 2,
        2.91 - i * 0.12,
        0.16 + i * 0.035,
        len,
        0.17,
      );
    }
  }
  for (let i = -2; i <= 2; i++)
    orb(mask, coal, i * 0.52, -1.34 + 0.1 * i * i, 2.21, 0.17);
  for (let i = 0; i < 3; i++)
    orb(body, coal, 0, 4.7 + i, 2.71 + (i === 1 ? 0.26 : 0), 0.32);
  cyl(body, jam, 0, 8.04, 0, 2.7, 0.98);
  box(body, jam, 1, 6.68, 2.95, 1.05, 3.2, 0.37).rotation.z = 0.21;
  orb(mask, snow, 0, 0, 0, 2.63, 2.61, 2.63);
  cyl(mask, coal, 0, 2.19, 0, 3, 0.37);
  cyl(mask, coal, 0, 3.38, 0, 1.92, 2.29);
  cyl(mask, jam, 0, 2.78, 0, 1.98, 0.5);
  tip(carrot, 0xff6812, 0, -0.28, 3.1, 0.42, 2.58).rotation.x = 1.48;
  orb(pig, flesh, 0, -0.32, 2.65, 1.49, 0.95, 0.94);
  for (const part of [body, mask, pig, drips, carrot]) bake(part, material);
  bake(eyes, glow);

  const house = group(parent, barn.x, 0, barn.z);
  house.rotation.y = barn.yaw;
  house.name = "Gingerbread";
  const icing = group(house, 0, 0, barn.h + 0.92),
    windows = group(house, 0, 0, barn.h + 1.18);
  const syrup = group(house, 0, 7.23, barn.h + 1.44);
  syrup.name = "Bleeding icing";
  for (const s of [-1, 1]) {
    const x = s * 5.39;
    box(icing, 0xa34b20, x, 3.73, -0.42, 3.65, 7.46, 0.63);
    for (let i = 0; i < 16; i++)
      cyl(
        icing,
        i % 2 ? cream : 0xca1127,
        s * 6.92,
        0.24 + i * 0.47,
        0,
        0.37,
        0.48,
      );
    box(icing, 0x48131a, x, 4.12, -0.04, 2.25, 3.1, 0.24);
    for (const dir of [-1, 1]) {
      box(icing, cream, x + dir * 1.16, 4.1, 0.05, 0.18, 3.42, 0.3);
      box(icing, cream, x, 4.1 + dir * 1.62, 0.06, 2.53, 0.2, 0.34);
      for (const row of [-1, 1])
        box(
          windows,
          0xffac37,
          x + dir * 0.52,
          4.12 + row * 0.72,
          0,
          0.88,
          1.25,
          0.1,
        );
    }
    for (let j = 0; j < 2; j++)
      box(
        icing,
        j ? cream : 0x7d2a13,
        s * 4,
        9.33 + j * 0.38,
        0,
        9.14,
        j ? 0.43 : 0.88,
        0.72,
      ).rotation.z = -s * 0.46;
    for (let j = 1; j <= 12; j++) {
      const y = 11.35 - j * 0.33;
      orb(
        icing,
        cream,
        s * j * 0.66,
        y,
        0.17,
        0.48,
        0.52 + (j % 3) * 0.17,
        0.41,
      );
      if (j % 2)
        orb(
          windows,
          [0xf42b21, 0x29f6b6, 0xffc42b][j % 3],
          s * j * 0.66,
          y,
          0.39,
          0.29,
        );
    }
  }
  for (let i = 0; i < 11; i++)
    box(
      icing,
      0xb75a23,
      0,
      6 + i * 0.48,
      -0.32,
      Math.min(14, 20 - i * 1.72),
      0.49,
      0.64,
    );
  for (let i = -10; i <= 10; i++) {
    orb(icing, cream, i * 0.66, 6.29, 0.21, 0.43, 0.54, 0.35);
    const len = 0.6 + Math.abs(Math.sin(i * 1.9)) * 2.4;
    box(
      syrup,
      i % 2 ? jam : 0x690414,
      i * 0.65,
      -len / 2,
      0,
      0.12 + 0.17 * Math.cos(i) ** 2,
      len,
      0.15,
    );
  }
  // A peppermint rosette fills the gable until the snout breaks through.
  cyl(icing, cream, 0, 8.51, 0.25, 1.63, 0.45).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    box(
      icing,
      0xbd1323,
      0.87 * Math.sin(a),
      0.87 * Math.cos(a) + 8.51,
      0.49,
      0.31,
      1.33,
      0.16,
    ).rotation.z = -a - 0.3;
  }
  bake(icing, material);
  bake(windows, glow);
  bake(syrup, material);
  return (level: number, t: number, reduced: boolean) => {
    corruption.value = level;
    const change = smooth(level, 1, 1.94);
    carrot.visible = change < 0.55;
    pig.visible = change > 0;
    pig.scale.setScalar(Math.max(0.001, change));
    eyes.visible = level > 0.64;
    drips.visible = level > 1.17;
    drips.scale.y = Math.max(0.001, smooth(level, 1.17, 2.86));
    head.rotation.z = -0.08 - change * 0.26;
    head.rotation.x =
      change *
      (0.13 + (reduced ? 0 : 0.052 * Math.sin(Math.floor(t * 9) * 0.35)));
    const melt = smooth(level, 1.74, 2.77);
    house.visible = melt < 1;
    house.position.y = -12.5 * melt * melt;
    windows.visible = level < 1.53;
    syrup.visible = level > 0.34;
    syrup.scale.y = Math.max(0.001, smooth(level, 0.34, 1.96));
  };
}
