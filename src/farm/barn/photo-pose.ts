import * as T from "three";
import { classicHand, classicShirt } from "../../player/classic-hands";
import { trousers } from "../../player/trousers";
import { group, bake } from "../../render/shapes";

const { smoothstep: ease, lerp } = T.MathUtils;
export const printSize = { width: 87, height: 66 };

// Fine paper grain and two soft contact shadows on the reverse. The pocket
// seam moves across the print while the hand slides off the trailing edge.
function paperBack(grip: T.Vector3) {
  const lip = { value: 0 };
  const reverse = new T.Mesh(
    new T.PlaneGeometry(printSize.width, printSize.height),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: { lip, grip: { value: grip } },
      vertexShader: `varying vec2 paper;
        void main(){
          paper=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `varying vec2 paper;
        uniform vec3 grip;
        uniform float lip;
        void main(){
          vec2 cell=floor(paper*3.);
          float grain=fract(52.982*fract(dot(cell,vec2(.06711,.00584))));
          vec2 pad=(paper-grip.xy-vec2(12.,1.))/vec2(28.,24.);
          float hand=exp(-dot(pad,pad))*smoothstep(-10.,0.,grip.z);
          float seam=smoothstep(lip-12.,lip+3.,paper.x);
          vec3 stock=vec3(.92,.849,.714)+.042*(grain-.5);
          gl_FragColor=vec4(stock*(1.-.24*hand-.48*seam),1.);
        }`,
    }),
  );
  reverse.position.z = -0.24;
  return { reverse, lip };
}

// The camera looks down past the collar. Local +Y points up the shirt,
// +Z faces out from the chest and +X is the wearer's left.
export function photoPose(eye: T.Group, scene: T.Group, photo: T.Group) {
  const chest = group(eye, 16, -8, -107);
  const tilt = 1.036;
  chest.rotation.set(-tilt, 0, Math.PI);
  const jeans = group(chest, -46);
  trousers(jeans);
  bake(jeans);
  chest.add(classicShirt);
  classicShirt.scale.setScalar(250);

  // The left palm and print travel together until the fingers let go.
  const card = group(scene);
  const pinch = group(card);
  const { reverse, lip } = paperBack(pinch.position);
  card.add(reverse);
  const left = classicHand(pinch, "PhotoGrip");
  left.scale.setScalar(198);
  card.scale.setScalar(0.49);
  const edge = printSize.width / 2;
  const half = edge * card.scale.x;
  const travel = half * 2 + 0.6;
  const pocket = new T.Vector3();
  const turn = new T.Quaternion();
  // Half a turn about the diagonal swaps the long and short edges.
  const faceIn = new T.Quaternion(Math.SQRT1_2, Math.SQRT1_2, 0, 0);
  const axis = new T.Vector3(1, 0, 0);

  const palm = group(scene);
  const right = classicHand(palm, "TearGrip");
  right.scale.setScalar(107);
  const tear = group(palm);
  const water = new T.Mesh(
    new T.SphereGeometry(1, 10, 7),
    new T.MeshStandardMaterial({
      color: 0xb9e8ff,
      transparent: true,
      opacity: 0.62,
      roughness: 0.16,
    }),
  );
  water.scale.set(0.85, 0.51, 0.65);
  const glint = new T.Mesh(
    new T.SphereGeometry(0.21, 6, 4),
    new T.MeshBasicMaterial({ color: 0xffffff }),
  );
  glint.position.set(-0.31, 0.27, 0.39);
  tear.add(water, glint);

  return (t: number, size: number, hp: number, reduced: boolean) => {
    // Brush the wet lower lid outwards and let the wrist turn away.
    const reach = ease(t, 0.42, 1.06);
    const wipe = ease(t, 1.02, 1.49);
    const away = ease(t, 1.5, 1.93);
    const bend = Math.sin(Math.PI * wipe);
    palm.visible = t > 0.42 && t < 1.92;
    palm.position.set(
      42 - 32 * reach + 9 * wipe + 32 * away,
      -78 + 77 * reach - 3 * wipe - 79 * away,
      4 + 42 * reach - 14 * wipe - 27 * away,
    );
    palm.rotation.set(
      -0.18 + 0.12 * wipe,
      -0.88 + 0.33 * reach - 0.26 * wipe,
      0.51 + 0.4 * reach - 0.29 * wipe,
      "ZXY",
    );
    right.pose(hp, bend);
    tear.visible = t > 1.19;
    tear.position.set(
      0.49 - 0.14 * bend,
      0.2 + 0.33 * bend,
      (hp < 20 ? -1.65 : hp < 60 ? -0.43 : 0.15) - 2.7 * bend,
    );
    tear.scale.setScalar(1.48 * ease(t, 1.19, 1.36));

    const settle = ease(t, 0, 0.56);
    const lower = ease(t, 0.51, 1.23);
    const roll = ease(t, 1.61, 2.24);
    const align = ease(t, 1.76, 2.41);
    const insert = ease(t, 2.41, 3.09);
    const open = ease(t, 2.48, 2.74);
    const withdraw = ease(t, 3.02, 3.37);
    const still = 1 - roll;
    const tremor = reduced ? 0 : 0.13 * Math.sin(t * 15) * settle * still;

    const distance = lerp(49 / Math.max(0.54, size), 59, settle) + 6 * lower;
    card.position.set(
      -2 * settle - 6 * lower + tremor,
      3 * (1 - settle) - 9 * lower,
      100 - distance,
    );

    // Roll the forearm about the left edge. The old right edge leads
    // into the pocket and the emulsion faces the shirt.
    const angle = 0.225 * (1 - ease(t, 2.25, 2.8));
    pocket.set(
      36,
      half * Math.cos(angle) - travel * insert,
      half * Math.sin(angle) - 0.58,
    );
    pocket
      .applyQuaternion(chest.quaternion)
      .add(chest.position)
      .add(eye.parent!.position);
    card.position.lerp(pocket, align);
    card.position.z += 9 * Math.sin(align * Math.PI);
    card.rotation.set(
      -0.11 * lower,
      0.1 * lower,
      0.052 + 0.04 * settle + 0.08 * lower + tremor * 0.012,
    );
    turn.setFromAxisAngle(axis, -tilt - angle).multiply(faceIn);
    card.quaternion.slerp(turn, roll);
    lip.value = edge + 18 * (1 - align) - (travel * insert) / card.scale.x;
    photo.visible = reverse.visible = insert < 1;
    photo.scale.copy(card.scale);
    photo.position.copy(card.position);
    photo.quaternion.copy(card.quaternion);

    // Draw the thumb clear first. The index and middle fingers continue
    // pushing the paper, then lift over the seam before the arm retreats.
    const push = ease(t, 2.72, 2.98);
    const lift = ease(t, 2.9, 3.0);
    pinch.visible = withdraw < 1;
    pinch.position.set(
      -edge - 11 * open - 17 * push - 160 * withdraw,
      -10 - 74 * withdraw,
      -11 * lift - 7 * withdraw,
    );
    pinch.rotation.z = 0.125 - 0.43 * roll + 0.12 * withdraw;
    left.pose(hp, open);
  };
}
