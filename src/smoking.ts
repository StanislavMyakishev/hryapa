import { cigarettePose, classicHand } from "./classic-hands";
import * as T from "three";
import { makeBreath } from "./breath";
import { smoking as cue } from "./cigarette";
import { makeGrip, type HandPose } from "./grip";
import { makeLighter } from "./lighter";
import { bake, box, cyl, group } from "./shapes";
import type { Game } from "./sim";
import { slotRules } from "./slots";

const { smoothstep: ease, lerp: mix } = T.MathUtils;
const pinch: HandPose = {
  fingers: [
    [
      [40, -91, 128],
      [54, -71, 14],
      [30, -66, -30],
      [-5, -65, -54],
      [-54, -68, -61],
    ],
    [
      [48, -109, 132],
      [56, -105, 20],
      [26, -105, -30],
      [-10, -104, -52],
      [-56, -102, -57],
    ],
    [
      [45, -125, 137],
      [55, -141, 43],
      [31, -142, -5],
      [-28, -143, -8],
      [-44, -144, 40],
    ],
    [
      [32, -141, 144],
      [48, -172, 65],
      [26, -173, 17],
      [-29, -173, 20],
      [-44, -169, 61],
    ],
    [
      [6, -103, 139],
      [-34, -83, 106],
      [-58, -83, 80],
      [-65, -99, 43],
      [-56, -123, 12],
    ],
  ],
  flex(i, v) {
    // Separate the two fingertips when reaching for or flicking the filter.
    if (i < 2) v.y += (i === 0 ? 20 : -12) * ease(-v.z, 0, 64);
  },
};

const filter = 0.054;
function makeCigarette(root: T.Group) {
  // Everything pivots at the point between index and middle fingers.
  const roll = group(root);
  roll.name = "Cigarette";
  const mouthpiece = group(roll);
  cyl(mouthpiece, 0xd58432, 0, 0, 0.027, 0.0098, filter).rotation.x =
    Math.PI / 2;
  for (let i = 0; i < 64; i++) {
    const a = 2.4 * i;
    box(
      mouthpiece,
      i % 3 ? 0xffc674 : 0x904221,
      0.0097 * Math.cos(a),
      0.0097 * Math.sin(a),
      0.003 + ((i * 17) % 47) * 0.001,
      0.0011,
      0.0011,
      0.002,
    );
  }
  for (const z of [0.002, 0.006, 0.052])
    cyl(
      mouthpiece,
      z === 0.052 ? 0xe7bb78 : 0xffe6a4,
      0,
      0,
      z,
      0.0101,
      0.002,
    ).rotation.x = Math.PI / 2;
  cyl(mouthpiece, 0xf5dfb9, 0, 0, filter, 0.008, 0.001).rotation.x =
    Math.PI / 2;
  bake(mouthpiece);
  const paper = group(roll);
  cyl(paper, 0xfff0d7, 0, 0, -0.5, 0.0096, 1).rotation.x = Math.PI / 2;
  bake(paper).name = "Paper";
  const coal = group(roll);
  const ash = group(coal);
  cyl(ash, 0x522d1b, 0, 0, 0.003, 0.0098, 0.007).rotation.x = Math.PI / 2;
  cyl(ash, 0x655654, 0, 0, -0.008, 0.0098, 0.012).rotation.x = Math.PI / 2;
  for (let i = 0; i < 23; i++) {
    const a = i * 2.4;
    box(
      ash,
      [0xb1a69b, 0x4c433c, 0x807875][i % 3],
      0.0083 * Math.cos(a),
      0.0083 * Math.sin(a),
      -0.005 - (i % 4) * 0.002,
      0.004,
      0.004,
      0.004 + (i % 5) * 0.001,
    ).rotation.z = a;
  }
  bake(ash);
  const band = group(coal);
  cyl(band, 0xffdb9f, 0, 0, -0.001, 0.0104, 0.006).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    box(
      band,
      i % 2 ? 0xff481c : 0xffae72,
      Math.cos(a) * 0.0096,
      Math.sin(a) * 0.0096,
      -0.001,
      0.002,
      0.003,
      0.005 + (i % 5) * 0.001,
    ).rotation.z = a;
  }
  const fire = new T.MeshBasicMaterial({ vertexColors: true });
  bake(band, fire).name = "Ember";
  const resting = new T.Color(0x9a2c15),
    drawing = new T.Color(0xff7629);
  const end = new T.Vector3();
  return {
    roll,
    end,
    burn(amount: number, lit: boolean, heat: number) {
      const length = 0.142 - 0.033 * amount;
      paper.scale.z = length;
      coal.position.z = -length;
      band.visible = lit;
      fire.color.copy(resting).lerp(drawing, heat);
      band.scale.z = 0.8 + heat * 1.65;
      end
        .set(0, 0, (-length - 0.009) * roll.scale.z)
        .applyQuaternion(roll.quaternion)
        .add(roll.position);
    },
  };
}

export function smokingHand(camera: T.Camera) {
  const root = group(camera);
  root.name = "Smoking";
  const wrist = group(root),
    hand = group(wrist, -0.032, 0.084, 0.057);
  hand.scale.x = -1;
  const fingers = makeGrip(hand, pinch);
  const painted = classicHand(root, "WristL");
  const relaxed = new T.Euler();
  const lighter = makeLighter(root);
  const { roll, end, burn } = makeCigarette(root);
  const smoke = makeBreath(root);
  const light = new T.PointLight(0xff7125, 0, 0.265);
  root.add(light);
  const lips = new T.Vector3(-0.012, -0.151, -0.189);
  const contact = new T.Vector3();
  const mouth = new T.Quaternion().setFromEuler(
    new T.Euler(0.27, 0.64, 0, "YXZ"),
  );
  // Align the filter to the lips without spinning the wrist around it.
  const classicMouth = new T.Quaternion()
    .setFromUnitVectors(
      new T.Vector3(0, 0, 1).applyQuaternion(cigarettePose),
      new T.Vector3(0, 0, 1).applyQuaternion(mouth),
    )
    .multiply(cigarettePose);
  // Pitch the paper up from the lips to meet the lighter. Lifting the
  // whole cigarette would expose the filter floating above the screen edge.
  const lightingMouth = new T.Quaternion()
    .setFromAxisAngle(new T.Vector3(1, 0, 0).applyQuaternion(mouth), 0.29)
    .multiply(classicMouth);
  const rest = new T.Quaternion();

  return (g: Game, reduced: boolean) => {
    const c = g.cigarette;
    const wet = g.t - g.wetAt;
    const damp = wet < 0.6;
    // The bottle is below the frame for the last part of the Classic reward.
    // Bring the cigarette back during that tail so the end of the timer is seamless.
    const returnTime = 0.26;
    const healing =
      g.slots.result?.type === "heal" ? g.slots.result.left : undefined;
    root.visible =
      !!c &&
      (g.phase === "fight" || !!g.feeding) &&
      (healing === undefined || (!g.night && healing < returnTime));
    if (!c || !root.visible) return;
    const { phase, age } = c;
    const t = c.elapsed + (damp ? wet : 0);
    const start = phase === "lighting";
    const puff = phase === "puff";
    const toss = phase === "toss";
    const intake = puff ? age - cue.lift : 0;
    const heat = start
      ? ease(age, cue.light - 0.02, cue.light + 0.29) *
        (1 - ease(age, cue.breathe, cue.breathe + 0.39))
      : puff
        ? ease(intake, 0, 0.26)
        : 1 - ease(c.exhale, 0, 0.44);
    const lit = !damp && (!start || age >= cue.light);
    const raised = start
      ? 1 - ease(age, cue.pickup, cue.ready)
      : puff
        ? ease(age, 0, cue.lift)
        : phase === "lower"
          ? 1 - ease(age, 0, cue.lower)
          : 0;
    const reach = start ? ease(age, 1.79, cue.pickup) : 1;
    const wind = toss ? ease(age, 0, 0.14) - ease(age, 0.14, cue.release) : 0;
    const flick = toss ? ease(age, 0.14, cue.release) : 0;
    const withdraw = toss ? ease(age, cue.release, cue.release + 0.43) : 0;
    const sway = reduced ? 0 : 0.005 * Math.sin(t * 3);

    // Scale the filter and fingers together so the pinch stays closed throughout the draw.
    const classic = !g.night && painted.children.length > 0;
    const gripScale = mix(1, 0.7, raised);
    roll.scale.setScalar(classic ? gripScale * 0.9 : 1);
    // From below the camera to the corner of the mouth. The hand goes away
    // with the lighter and meets the same filter again before drawing back.
    const atLips = classic ? (start ? lightingMouth : classicMouth) : mouth;
    contact
      .set(0, 0, -filter * roll.scale.z)
      .applyQuaternion(atLips)
      .add(lips);
    if (start) {
      contact.y -= 0.24 * (1 - ease(age, 0, 0.33));
      if (classic) contact.y -= 0.018;
    }
    roll.position.set(
      (classic ? -0.31 : -0.318) - 0.044 * wind + 0.041 * flick,
      (classic ? -0.23 : -0.184) + sway - 0.06 * wind + 0.085 * flick,
      (classic ? -0.619 : -0.566) - 0.105 * flick,
    );
    roll.position.lerp(contact, raised);
    roll.position.y += 0.028 * Math.sin(Math.PI * raised);
    if (classic) {
      rest
        .setFromEuler(relaxed.set(0, 0, sway * 2 - 0.25 * flick, "ZYX"))
        .multiply(cigarettePose);
    } else {
      rest.setFromEuler(
        relaxed.set(0.57 + sway * 2, -0.23 - 0.24 * flick, 0, "YXZ"),
      );
    }
    roll.quaternion.copy(rest).slerp(atLips, raised);
    wrist.visible = reach > 0 && withdraw < 1;
    wrist.position.copy(roll.position);
    wrist.position.x -= 0.21 * (1 - reach) + 0.12 * withdraw;
    wrist.position.y -= 0.21 * (1 - reach) + 0.54 * withdraw;
    wrist.rotation.set(
      0.07 - 0.07 * raised,
      -0.48 - 0.2 * raised,
      0.22 + 0.12 * raised + 0.04 * wind - 0.26 * flick + 0.43 * withdraw,
      "YXZ",
    );
    wrist.scale.setScalar(mix(0.94, 0.64, raised));
    painted.visible = classic && wrist.visible;
    if (classic) {
      wrist.visible = false;
      painted.position.copy(wrist.position);
      painted.quaternion.copy(roll.quaternion);
      painted.scale.setScalar(gripScale);
      const spread = start
        ? 1 - ease(reach, 0.68, 1)
        : toss
          ? ease(age, cue.release - 0.045, cue.release + 0.07)
          : 0;
      painted.pose(g.p.hp, spread);
    } else fingers(g.p.hp, Math.max(1 - reach, flick));
    roll.visible = true;
    if (c.released) {
      const u = age - cue.release;
      if (g.night && g.night.stage !== "quiet") {
        // Blend out of the fingers onto the physical throw. Turning away
        // must leave the ember in the yard, and impact ends the flight.
        const ember = g.night.shots.find((s) => s.kind === "ember");
        if (ember) {
          contact.set(ember.x, ember.y, ember.z);
          roll.position.lerp(
            camera.worldToLocal(contact),
            ease(u, 0.045, 0.16),
          );
        } else roll.visible = false;
      } else {
        roll.position.x -= u * 1.18;
        roll.position.y += u * (1.44 - 4.9 * u);
        roll.position.z -= u * 1.87;
      }
      roll.rotateX(-16 * u);
      roll.rotateZ(-9 * u);
    }
    // The counter charges at the minimum draw. Ease the paper and the
    // glowing tip through that instant, including a partial final draw.
    const pending = puff
      ? Number(age >= cue.lift + cue.minimum) - ease(intake, 0, cue.maximum)
      : (1 - ease(c.duration, 0, cue.maximum)) * (1 - ease(c.exhale, 0, 0.34));
    burn(c.spent - c.drawSize * pending, lit, heat);
    const glow = lighter(
      start && !damp ? age : -1,
      g.p.hp,
      end,
      reduced,
      classic,
    );
    light.position.copy(glow ?? end);
    if (!glow) light.position.y -= 0.018;
    light.intensity =
      reduced || damp || !roll.visible
        ? 0
        : start && age > cue.strike + 0.06 && age < cue.close
          ? 0.011
          : lit
            ? 0.00055 + 0.003 * heat
            : 0;
    // Keep the coal bright during a draw. Only the rising trail stops.
    const inhaling = start ? age < cue.breathe : puff && intake >= 0;
    const trail = lit && !inhaling && c.exhale >= cue.trailDelay;
    smoke(c, t, end, trail, wet, reduced);
    // Stow the hand while the reels settle so a healing bottle has priority.
    const busy = g.slots.spin
      ? ease(g.slots.spin.age, slotRules.stop[2] - 0.32, slotRules.stop[2])
      : g.slots.result
        ? ease(g.slots.result.left, slotRules.hold - 0.32, slotRules.hold)
        : 0;
    const recovering = healing === undefined ? 0 : ease(healing, 0, returnTime);
    const loading = g.loading
      ? ease(g.loading.elapsed, 0, 0.34) * ease(g.loading.remaining, 0, 0.18)
      : 0;
    root.position.y =
      -0.63 *
      Math.max(busy, recovering, loading, damp ? ease(wet, 0.14, 0.53) : 0);
  };
}
